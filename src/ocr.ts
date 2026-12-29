// Lectura de capturas, íntegramente en el dispositivo.
// Primero encuentra las burbujas por su forma, sin importar el color, y después
// lee cada renglón por separado. No interpreta ni guarda la imagen.
import type { Message } from "./chat";
import { plain } from "./spoken";

type Box = { x0: number; y0: number; x1: number; y1: number };
type Side = "izquierda" | "derecha" | "";
type Tensor = { data: Float32Array; dims: readonly number[] };
type Runtime = {
  env: { wasm: { wasmPaths: string; numThreads: number } };
  Tensor: new (type: "float32", data: Float32Array, dims: number[]) => Tensor;
  InferenceSession: {
    create(model: Uint8Array): Promise<{
      run(input: { x: Tensor }): Promise<Record<string, Tensor>>;
      release(): Promise<void>;
    }>;
  };
};
/** Lee un renglón ya recortado. `sure` es falso si algún signo quedó en duda. */
type Reader = {
  read(line: HTMLCanvasElement): Promise<{ text: string; sure: boolean }>;
  close(): Promise<unknown>;
};

/** El archivo abierto con doble clic no puede cargar el lector. */
export const canRead = () => location.protocol.startsWith("http");

const tall = 48;
async function start(): Promise<Reader> {
  const base = new URL("ocr/", document.baseURI).href;
  const get = async (name: string) => {
    const r = await fetch(base + name);
    if (!r.ok) throw new Error("lector");
    return r;
  };
  const [ort, model, signs] = await Promise.all([
    import(/* @vite-ignore */ base + "ort.wasm.min.mjs") as Promise<Runtime>,
    get("letras.ort").then((r) => r.arrayBuffer()),
    get("signos.txt").then((r) => r.text()),
  ]);
  ort.env.wasm.wasmPaths = base;
  ort.env.wasm.numThreads = 1;
  const session = await ort.InferenceSession.create(new Uint8Array(model));
  // Git puede entregar el archivo con finales de línea de Windows.
  const list = signs.split(/\r?\n/);
  // El modelo conoce miles de signos orientales: solo se admiten los nuestros.
  const allowed = [0];
  for (let i = 1; i < list.length; i++)
    if (/^[\x21-\x7e¡¿°ºª€áéíóúüñÁÉÍÓÚÜÑ“”’–—…]$/.test(list[i]))
      allowed.push(i);
  return {
    async read(line) {
      const { width } = line;
      const { data } = line
        .getContext("2d", { willReadFrequently: true })!
        .getImageData(0, 0, width, tall);
      const input = new Float32Array(3 * tall * width);
      for (let i = 0; i < tall * width; i++)
        input[i] =
          input[i + tall * width] =
          input[i + 2 * tall * width] =
            data[i * 4] / 127.5 - 1;
      const out = Object.values(
        await session.run({
          x: new ort.Tensor("float32", input, [1, 3, tall, width]),
        }),
      )[0];
      const [, steps, size] = out.dims;
      const space = size - 1;
      let text = "";
      let before = 0;
      let sure = true;
      for (let t = 0; t < steps; t++) {
        const row = t * size;
        let best = space;
        for (const i of allowed)
          if (out.data[row + i] > out.data[row + best]) best = i;
        if (best && best !== before) {
          text += best === space ? " " : list[best];
          if (best !== space && out.data[row + best] < 0.5) sure = false;
        }
        before = best;
      }
      // Deja respirar a la pantalla entre renglones.
      await new Promise((done) => setTimeout(done));
      // «¡Gracias» suele leerse «jGracias».
      return { text: text.trim().replace(/^[ijl](?=[A-ZÁÉÍÓÚ])/, "¡"), sure };
    },
    close: () => session.release(),
  };
}

/** Lee las capturas en orden. Si una falla, conserva lo leído en las demás. */
export async function readImages(
  files: Blob[],
  progress: (n: number) => void = () => {},
  stop?: AbortSignal,
): Promise<{ messages: Message[]; failed: number }> {
  const reader = await start();
  try {
    let all: Message[] = [];
    let failed = 0;
    for (const [i, file] of files.entries()) {
      try {
        const found = await readOne(reader, file, (n) => {
          stop?.throwIfAborted();
          progress((i + n) / files.length);
        });
        for (const m of found) if (m.spot) m.spot.shot = i;
        all = join(all, found);
      } catch (error) {
        if (stop?.aborted) throw error;
        failed++;
      }
    }
    if (failed === files.length) throw new Error("imagen");
    return { messages: all, failed };
  } finally {
    await reader.close();
  }
}
const letters = (s: string) => plain(s).replace(/[^a-z0-9]/g, "");

/** El mismo mensaje visto en dos capturas, aunque el corte lo haya partido. */
function same(a: Message, b: Message) {
  if (a.who && b.who && a.who !== b.who) return false;
  if (a.time && b.time && a.time !== b.time) return false;
  const [x, y] = [letters(a.text), letters(b.text)];
  if (!x || !y) return !!a.time && a.time === b.time;
  const [short, long] = x.length < y.length ? [x, y] : [y, x];
  if (short.length < 8) return short === long;
  if (long.includes(short)) return true;
  let hits = 0;
  for (let i = 0; i + 4 <= short.length; i++)
    if (long.includes(short.slice(i, i + 4))) hits++;
  return hits / (short.length - 3) > 0.6;
}
/** Dos capturas seguidas suelen repetir mensajes en el corte. */
export function join(a: Message[], b: Message[]): Message[] {
  const shared = (x: Message[], y: Message[]) => {
    for (let n = Math.min(x.length, y.length); n > 0; n--)
      if (y.slice(0, n).every((m, i) => same(x[x.length - n + i], m))) return n;
    return 0;
  };
  let n = shared(a, b);
  // Elegidas al revés: la segunda termina donde empieza la primera.
  if (!n && shared(b, a)) [a, b, n] = [b, a, shared(b, a)];
  const middle = a.slice(a.length - n).map((m, i) => {
    const o = b[i];
    const time = m.time || o.time;
    return {
      ...m,
      time,
      day: m.day || o.day,
      text: m.text.length < o.text.length ? o.text : m.text,
      maybe: time ? undefined : [...(m.maybe ?? []), ...(o.maybe ?? [])],
      // El recorte útil es el que muestra la hora.
      spot: m.time || m.maybe?.length || !o.spot ? m.spot : o.spot,
    };
  });
  // Lo que sigue a un mensaje repetido hereda su día hasta el próximo separador.
  const day = middle.at(-1)?.day ?? "";
  const rest = b.slice(n).map((m) => (m.day ? m : { ...m, day }));
  return [...a.slice(0, a.length - n), ...middle, ...rest];
}

type Color = readonly [number, number, number];
type Page = {
  source: HTMLCanvasElement;
  data: Uint8ClampedArray;
  width: number;
  height: number;
};
/** Diferencia de color que todavía es el mismo color, con compresión. */
const near = 9;

async function readOne(
  reader: Reader,
  file: Blob,
  progress: (n: number) => void,
) {
  const image = await createImageBitmap(file);
  // Una captura larguísima se achica para no agotar la memoria del celular.
  const fit = Math.min(1, Math.sqrt(14e6 / (image.width * image.height)));
  const width = Math.round(image.width * fit);
  const height = Math.round(image.height * fit);
  const paper = canvas(width, height);
  paper.drawImage(image, 0, 0, width, height);
  image.close();
  const page: Page = {
    source: paper.canvas,
    data: paper.getImageData(0, 0, width, height).data,
    width,
    height,
  };
  const left = paneStart(page);
  const found = bubbles(page, left);
  let messages = await readBubbles(reader, page, found, left, progress);
  // Ningún globo con texto: los recuadros eran íconos o adornos.
  if (!messages.some((m) => m.text)) messages = await readRows(reader, page);
  progress(1);
  // Una hora anterior a la previa del mismo día se leyó mal: que la confirmen.
  let last = "";
  let day = "";
  for (const m of messages) {
    if (m.day !== day) [day, last] = [m.day, ""];
    if (!m.time) continue;
    if (m.time < last) [m.maybe, m.time] = [[m.time], ""];
    else last = m.time;
  }
  return messages;
}

const spotOf = ({ width, height }: Page, b: Box) => ({
  shot: 0,
  x: b.x0 / width,
  y: b.y0 / height,
  w: (b.x1 - b.x0) / width,
  h: (b.y1 - b.y0) / height,
});
const colorAt = ({ data, width }: Page, x: number, y: number): Color => {
  const i = 4 * (y * width + x);
  return [data[i], data[i + 1], data[i + 2]];
};
const apart = (a: Color, b: Color) =>
  Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2]));

/** En la computadora, la lista de chats queda a la izquierda: no se lee. */
function paneStart(page: Page) {
  const { width, height } = page;
  if (width < height * 0.9) return 0;
  for (let x = Math.round(width * 0.6); x > width * 0.15; x--) {
    let hits = 0;
    let rows = 0;
    for (let y = 0; y < height; y += 5) {
      rows++;
      if (apart(colorAt(page, x - 1, y), colorAt(page, x, y)) > 6) hits++;
    }
    if (hits / rows > 0.5) return x;
  }
  return 0;
}

type Bubble = Box & { color: Color };
/** Los cuatro lados son rectos: una mancha del fondo no los tiene. */
function squared(page: Page, o: Box, color: Color, pane: number) {
  const w = o.x1 - o.x0;
  const h = o.y1 - o.y0;
  const inset = Math.max(1, Math.round(pane * 0.004));
  const even = (
    from: number,
    to: number,
    at: (n: number) => [number, number],
    least: number,
  ) => {
    let on = 0;
    let all = 0;
    for (let n = Math.round(from); n < to; n++) {
      all++;
      if (apart(colorAt(page, ...at(n)), color) <= near * 2) on++;
    }
    return on >= all * least;
  };
  const near3 = [1, 2, 3].map((n) => n * inset);
  const side = (x: (d: number) => number) =>
    near3.some((d) =>
      even(o.y0 + h * 0.3, o.y1 - h * 0.3, (y) => [x(d), y], 0.8),
    );
  const level = (y: (d: number) => number) =>
    near3.some((d) =>
      even(o.x0 + w * 0.2, o.x1 - w * 0.2, (x) => [x, y(d)], 0.7),
    );
  return (
    side((d) => o.x0 + d) &&
    side((d) => o.x1 - d) &&
    level((d) => o.y0 + d) &&
    level((d) => o.y1 - d)
  );
}
/** Rectángulos de color parejo, del color que sea, que no ocupan todo el ancho. */
function bubbles(page: Page, left: number): Bubble[] {
  const { width, height, data } = page;
  const pane = width - left;
  const label = new Int32Array(width * height);
  const stack = new Int32Array(width * height);
  const found: Bubble[] = [];
  let id = 0;
  for (let sy = 2; sy < height; sy += 5)
    for (let sx = left + 2; sx < width; sx += 5) {
      const seed = sy * width + sx;
      if (label[seed]) continue;
      id++;
      const color = colorAt(page, sx, sy);
      const [r, g, b] = color;
      // En el modo oscuro el fondo y la burbuja casi no se distinguen.
      const reach = Math.max(...color) < 90 ? 6 : near;
      let top = 0;
      stack[top++] = seed;
      label[seed] = id;
      let [x0, x1, y0, y1, size] = [sx, sx, sy, sy, 0];
      const visit = (i: number) => {
        if (label[i]) return;
        const k = i * 4;
        if (
          Math.abs(data[k] - r) > reach ||
          Math.abs(data[k + 1] - g) > reach ||
          Math.abs(data[k + 2] - b) > reach
        )
          return;
        label[i] = id;
        stack[top++] = i;
      };
      while (top) {
        const i = stack[--top];
        const x = i % width;
        const y = (i - x) / width;
        size++;
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (y < y0) y0 = y;
        if (y > y1) y1 = y;
        if (x > left) visit(i - 1);
        if (x < width - 1) visit(i + 1);
        if (y > 0) visit(i - width);
        if (y < height - 1) visit(i + width);
      }
      if (x1 - x0 < pane * 0.03 || y1 - y0 < pane * 0.015) continue;
      // Un dibujo del fondo pegado al borde no agranda la burbuja.
      const columns = new Uint32Array(x1 - x0 + 1);
      const lines = new Uint32Array(y1 - y0 + 1);
      for (let y = y0; y <= y1; y++)
        for (let x = x0; x <= x1; x++)
          if (label[y * width + x] === id) {
            columns[x - x0]++;
            lines[y - y0]++;
          }
      const [cols, rows] = [columns.length * 0.3, lines.length * 0.35];
      const trim = (list: Uint32Array, least: number) => [
        list.findIndex((n) => n > least),
        list.length - 1 - [...list].reverse().findIndex((n) => n > least),
      ];
      const [cx, cy] = [trim(columns, rows), trim(lines, cols)];
      const whole: Box = { x0, x1, y0, y1 };
      const box = [
        whole,
        { x0: x0 + cx[0], x1: x0 + cx[1], y0: y0 + cy[0], y1: y0 + cy[1] },
      ].find(
        (o) =>
          o.x1 - o.x0 <= pane * 0.93 &&
          o.x1 - o.x0 >= pane * 0.03 &&
          o.y1 - o.y0 >= pane * 0.015 &&
          // Una foto deja apenas un marco del color de la burbuja.
          size >= (o.x1 - o.x0) * (o.y1 - o.y0) * 0.03 &&
          squared(page, o, color, pane),
      );
      if (box) found.push({ ...box, color: usual(page, box, color) });
    }
  // Lo que está adentro de otra (una cita, una foto) es parte de ella.
  const area = (b: Box) => (b.x1 - b.x0) * (b.y1 - b.y0);
  const outer: Bubble[] = [];
  for (const b of found.sort((a, b) => area(b) - area(a)))
    if (
      !outer.some((o) => {
        const x = (b.x0 + b.x1) / 2;
        const y = (b.y0 + b.y1) / 2;
        return x > o.x0 && x < o.x1 && y > o.y0 && y < o.y1;
      })
    )
      outer.push(b);
  return outer.sort((a, b) => a.y0 - b.y0);
}

/** El color más repetido: un solo píxel puede venir manchado por la compresión. */
function usual(page: Page, { x0, x1, y0, y1 }: Box, close: Color): Color {
  const counts = [0, 1, 2].map(() => new Uint32Array(256));
  for (let y = y0; y <= y1; y += 2)
    for (let x = x0; x <= x1; x += 2) {
      const c = colorAt(page, x, y);
      if (apart(c, close) <= near) c.forEach((v, i) => counts[i][v]++);
    }
  const [r, g, b] = counts.map((c) => c.indexOf(Math.max(...c)));
  return [r, g, b];
}

type Rows = { from: number; to: number }[];
/** Renglones con letra dentro de un rectángulo, y si hay una foto. */
function linesOf(page: Page, b: Bubble, skip: Rows = [], corner?: Box) {
  const lines: Rows = [];
  const blocks: Rows = [];
  const inks: number[] = [];
  const w = b.x1 - b.x0;
  const x0 = Math.round(b.x0 + w * 0.02);
  const x1 = Math.round(b.x1 - w * 0.02);
  let line = -1;
  let block = -1;
  for (let y = b.y0; y <= b.y1 + 1; y++) {
    let ink = 0;
    const out = y > b.y1 || skip.some((r) => y >= r.from && y <= r.to);
    const end = corner && y >= corner.y0 ? Math.min(x1, corner.x0) : x1;
    if (!out)
      for (let x = x0; x < end; x++)
        if (apart(colorAt(page, x, y), b.color) > near * 2.5) ink++;
    inks.push(ink);
    // Una foto llena el renglón; las letras no.
    const full = ink / (x1 - x0) > 0.72 && y > b.y0 + 2 && y < b.y1 - 2;
    if (full) {
      if (block < 0) block = y;
    } else if (block >= 0) {
      blocks.push({ from: block, to: y });
      block = -1;
    }
    if (ink > 1 && !full) {
      if (line < 0) line = y;
    } else if (line >= 0) {
      lines.push({ from: line, to: y });
      line = -1;
    }
  }
  const solid = blocks.filter((r) => r.to - r.from > w * 0.03);
  return { lines, solid, inks };
}
/** Un color que domina es una cita o una vista previa; muchos, una foto. */
function isPhoto(page: Page, b: Bubble, r: Rows[number]) {
  const count = new Map<string, number>();
  let all = 0;
  for (let y = r.from; y < r.to; y += 3)
    for (let x = b.x0; x < b.x1; x += 3) {
      const key = colorAt(page, x, y)
        .map((v) => v >> 4)
        .join();
      count.set(key, (count.get(key) ?? 0) + 1);
      all++;
    }
  return Math.max(...count.values()) < all * 0.45;
}
/** Alto habitual de un renglón: la medida para todo lo demás. */
function usualHeight(lines: Rows) {
  const heights = lines
    .map((l) => l.to - l.from)
    .filter((h) => h > 5)
    .sort((a, b) => a - b);
  return heights[Math.floor(heights.length * 0.6)] ?? 30;
}
/** Dos renglones que se tocan (una «g» y una «Á») se separan donde hay menos tinta. */
function split(lines: Rows, inks: number[], top: number, letter: number): Rows {
  return lines.flatMap(({ from, to }) => {
    const n = Math.round((to - from) / (letter * 1.35));
    if (n < 2) return [{ from, to }];
    const cuts = [from];
    for (let k = 1; k < n; k++) {
      const middle = from + ((to - from) * k) / n;
      let best = Math.round(middle);
      const reach = Math.round(letter * 0.3);
      for (let y = best - reach; y <= middle + reach; y++)
        if (inks[y - top] < inks[best - top]) best = y;
      cuts.push(best);
    }
    return cuts.map((c, i) => ({ from: c, to: cuts[i + 1] ?? to }));
  });
}
/** Un renglón que no tiene letras de verdad: puntos sueltos, un borde. */
const thin = (r: Rows[number], letter: number) => r.to - r.from < letter * 0.3;

async function readLines(
  reader: Reader,
  page: Page,
  b: Bubble,
  letter: number,
  skip: Rows,
  corner?: Box,
) {
  const { lines, solid, inks } = linesOf(page, b, skip, corner);
  const out: string[] = [];
  // Otro recorte del último renglón, para releer una hora que quedó ahí.
  let again = async () => "";
  for (const r of split(lines, inks, b.y0, letter)) {
    if (thin(r, letter)) continue;
    const box = {
      x0: b.x0,
      x1: corner && r.to > corner.y0 + 2 ? corner.x0 : b.x1,
      y0: r.from - letter * 0.08,
      y1: r.to + letter * 0.08,
    };
    const line = ink(page, box, b.color, [...skip, ...solid], true);
    if (!line) continue;
    out.push((await reader.read(line)).text);
    again = async () => {
      const x0 = Math.max(b.x0, b.x1 - letter * 7);
      const by = letter * 0.2;
      const near = { x0, x1: b.x1, y0: box.y0 - by, y1: box.y1 + by };
      const other = ink(page, near, b.color, [...skip, ...solid], true);
      return other ? (await reader.read(other)).text : "";
    };
  }
  return { lines: out, again };
}

async function readBubbles(
  reader: Reader,
  page: Page,
  found: Bubble[],
  left: number,
  progress: (n: number) => void,
) {
  const pane = page.width - left;
  const letter = usualHeight(found.flatMap((b) => linesOf(page, b).lines));
  const sides = found.map((b): Side | "centro" => {
    const l = (b.x0 - left) / pane;
    const r = (page.width - b.x1) / pane;
    if (Math.abs(l - r) > 0.04) return l < r ? "izquierda" : "derecha";
    return l > 0.12 ? "centro" : "";
  });
  // Todas del mismo ancho y en el mismo lugar: no es un chat de dos columnas.
  const talk = found.filter((_, i) => sides[i] !== "centro");
  const cards =
    talk.length > 2 &&
    talk.every(
      (b) =>
        Math.abs(b.x0 - talk[0].x0) < letter * 0.3 &&
        Math.abs(b.x1 - talk[0].x1) < letter * 0.3,
    );
  const out: Message[] = [];
  let day = "";
  let gap = false;
  let floor = 0;
  for (const [i, b] of found.entries()) {
    progress(i / found.length);
    // Un hueco sin explicación: quizás ahí hay un mensaje que no se vio.
    if (floor && b.y0 - floor > letter * 2.6) gap = true;
    if (sides[i] === "centro") {
      floor = b.y1;
      const { lines } = await readLines(reader, page, b, letter, []);
      const said = lines.join(" ");
      const own = letters(said);
      const mark = separator(said);
      if (mark) day = old(mark) ? "?" : mark;
      // Un cartelito corto que no se entendió puede haber sido una fecha.
      else if (
        own &&
        own.length < 26 &&
        !/mensaje|leid|cifrad|llamada/.test(own)
      )
        day = "?";
      continue;
    }
    const side =
      sides[i] ||
      // Ocupa todo el ancho: vale el color de las que sí tienen lado.
      (sides.find(
        (s, n) =>
          (s === "izquierda" || s === "derecha") &&
          apart(found[n].color, b.color) <= near,
      ) ??
        "");
    const blocks = linesOf(page, b).solid;
    const photo = blocks.some((r) => isPhoto(page, b, r));
    const skip = [...blocks, ...quotes(page, b, letter)];
    const clock = await readClock(reader, page, b, letter);
    const { lines, again } = await readLines(
      reader,
      page,
      b,
      letter,
      skip,
      clock.corner,
    );
    let { time, maybe } = clock;
    // Una tilde suelta quedó como renglón propio.
    while (lines.length > 1 && letters(lines[lines.length - 1]).length < 2)
      lines.pop();
    if (!clock.corner && lines.length) {
      // «4:34 p. m.» o una hora pegada al texto: está al final del renglón.
      const last = lines[lines.length - 1];
      const m = last.match(tailClock);
      if (m) {
        lines[lines.length - 1] = last.slice(0, m.index);
        const other = (await again()).match(tailClock);
        const both = [m, other].map((x) => (x ? clockOf(x) : ""));
        maybe = [...new Set(both.filter(Boolean))];
        time = both[0] === both[1] ? both[0] : "";
      }
    }
    // La onda de un audio, los emojis y los íconos no son palabras.
    let body = lines.flatMap((l) => l.split(/\s+/)).filter(Boolean);
    const word = (w: string) =>
      /[aeiou]/.test(plain(w)) &&
      letters(w).length > 1 &&
      (letters(w).length < 17 || /[./]/.test(w));
    const good = body.filter(word).length;
    const audio = body.some((w) => /^\W*\d{1,2}:\d{2}\W*$/.test(w));
    if (good < 3 && (audio || body.some((w) => letters(w).length > 16)))
      body = [];
    if (!good && !body.some((w) => /\d/.test(w))) body = [];
    const text = [
      ...(photo ? ["Imagen omitida."] : []),
      ...(audio && !body.length ? ["Audio omitido."] : []),
      ...body,
    ]
      .join(" ")
      .replace(/^[^\p{L}\p{N}¿¡$<]+|[\s|_~—–/-]+$/gu, "")
      .replace(/^Reenviado(?: muchas veces)?\b\s*|\s*\bEditad[oa]$/g, "");
    if (!time && !maybe?.length) {
      // Una mancha del fondo, la barra para escribir o el nombre del contacto.
      if (photo && (b.x0 <= left + 1 || b.x1 >= page.width - 2)) continue;
      if (letters(text).length < 3 || b.y0 < page.height * 0.08) continue;
      if (/^(?:escrib[ei]r? un )?(?:mensaje|message)$/.test(plain(text)))
        continue;
    }
    out.push({
      day,
      who: cards ? "" : side,
      ...(cards ? { unsure: true } : {}),
      text,
      time,
      ...(time ? {} : { maybe }),
      ...(gap && out.length ? { gap } : {}),
      spot: spotOf(page, b),
    });
    gap = false;
    floor = b.y1;
  }
  return out;
}
const clockOf = (m: RegExpMatchArray) =>
  toTime(m[1] + ":" + m[2] + (m[3] ? " " + m[3] + "m" : ""));
const tailClock =
  /(\d{1,2})[:.;](\d{2})(?:\s*([ap])\W*m?\W*)?(?:\s*[^\d\s]{1,3}){0,2}\s*$/i;

/** La hora se lee dos veces, con recortes distintos: deben coincidir. */
async function readClock(
  reader: Reader,
  page: Page,
  b: Bubble,
  letter: number,
): Promise<{ time: string; maybe?: string[]; corner?: Box }> {
  const spot = clockBox(page, b, letter);
  if (!spot) return { time: "", maybe: [] };
  const reads: string[] = [];
  const sure: string[] = [];
  let agreed = "";
  // «8:20» en un espacio donde entra «18:20»: se perdió el uno.
  const roomy = spot.x1 - spot.x0 > (spot.y1 - spot.y0) * 2.3;
  for (const by of [0.2, 0.34, 0.5]) {
    const line = ink(
      page,
      {
        x0: spot.x0 - letter * by,
        x1: spot.x1 + letter * by * 0.6,
        y0: spot.y0 - letter * by * 0.8,
        y1: spot.y1 + letter * by * 0.8,
      },
      b.color,
      [],
    );
    const got = line && (await reader.read(line));
    const m = got && got.text.match(/^\W*(\d{1,2})[:.;](\d{2})\W*$/);
    const time = m ? toTime(m[1] + ":" + m[2]) : "";
    if (got && got.sure && time && !(roomy && m![1].length < 2)) {
      if (sure.includes(time)) agreed = time;
      sure.push(time);
    }
    reads.push(time);
    if (agreed) break;
  }
  const all = [...new Set(reads.filter(Boolean))];
  if (!all.length) return { time: "", maybe: [] };
  const corner = {
    ...spot,
    x0: spot.x0 - letter * 0.25,
    y0: spot.y0 - letter * 0.15,
  };
  return agreed ? { time: agreed, corner } : { time: "", maybe: all, corner };
}
/** Dónde está la hora: el último grupo de letras de la esquina, sin las tildes. */
function clockBox(page: Page, b: Bubble, letter: number): Box | undefined {
  const top = Math.max(b.y0, Math.round(b.y1 - letter * 1.25));
  const bottom = b.y1 - 2;
  const start = Math.max(b.x0 + 2, Math.round(b.x1 - letter * 6));
  const inked = (x: number, y: number) =>
    apart(colorAt(page, x, y), b.color) > 40;
  const groups: { x0: number; x1: number }[] = [];
  const inset = Math.round(letter * 0.25);
  for (let x = b.x1 - inset; x >= start; x--) {
    let on = false;
    for (let y = top; y < bottom - inset / 2 && !on; y++) on = inked(x, y);
    if (!on) continue;
    const g = groups.at(-1);
    if (g && g.x0 - x < letter * 0.2) g.x0 = x;
    else groups.push({ x0: x, x1: x });
  }
  const g = groups
    .slice(0, 2)
    .find((g) => g.x1 - g.x0 > letter * 1.15 && g.x1 - g.x0 < letter * 2.9);
  if (!g) return undefined;
  const rows = [];
  for (let y = top; y < bottom; y++) {
    let on = false;
    for (let x = g.x0; x <= g.x1 && !on; x++) on = inked(x, y);
    if (on) rows.push(y);
  }
  return { ...g, y0: rows[0], y1: rows.at(-1)! };
}
/** Una cita lleva una barra vertical a la izquierda, más alta que una letra. */
function quotes(page: Page, b: Bubble, letter: number): Rows {
  const out: Rows = [];
  for (let x = b.x0 + 2; x < b.x0 + letter * 1.5; x++) {
    let from = -1;
    for (let y = b.y0; y <= b.y1; y++) {
      const on = y < b.y1 && apart(colorAt(page, x, y), b.color) > 40;
      if (on && from < 0) from = y;
      if (on || from < 0) continue;
      if (y - from > letter * 1.7) out.push({ from: from - 2, to: y + 2 });
      from = -1;
    }
  }
  return out;
}

/** Sin burbujas a la vista: renglones que terminan con la hora. */
async function readRows(reader: Reader, page: Page): Promise<Message[]> {
  const { width, height } = page;
  const all = { x0: 0, y0: 0, x1: width - 1, y1: height - 1 };
  const b = {
    ...all,
    color: usual(page, all, colorAt(page, 3, height >> 1)),
  };
  const { lines, inks } = linesOf(page, b);
  const letter = usualHeight(lines);
  const out: Message[] = [];
  const marked: boolean[] = [];
  let day = "";
  let open: string[] = [];
  let bottom = 0;
  let top = 0;
  let color = 0;
  for (const r of split(lines, inks, 0, letter)) {
    if (thin(r, letter)) continue;
    const pad = letter * 0.08;
    const line = ink(
      page,
      { ...all, y0: r.from - pad, y1: r.to + pad },
      b.color,
      [],
      true,
    );
    if (!line) continue;
    const { text, sure } = await reader.read(line);
    // Un salto grande separa mensajes.
    if (r.from - bottom > letter * 2.5) [open, color] = [[], 0];
    if (!open.length) top = r.from;
    bottom = r.to;
    for (let y = r.from; y < r.to; y += 2)
      for (let x = 0; x < width; x += 2) {
        const c = colorAt(page, x, y);
        if (c[1] - c[0] > 120 && c[1] - c[2] > 50) color++;
      }
    const mark = separator(text);
    if (mark) {
      [day, open, color] = [mark, [], 0];
      continue;
    }
    const m = text.match(tailClock);
    if (!m) {
      open.push(text);
      continue;
    }
    const time = clockOf(m);
    // Una marca de color o las tildes de «enviado», que van tras la hora.
    marked.push(
      color > letter * letter * 0.05 ||
        /\d\W*[^\s\d.,)]+$/.test(m[3] ? "" : m[0]),
    );
    out.push({
      day,
      time: sure ? time : "",
      who: "",
      text: [...open, text.slice(0, m.index)].join(" ").trim(),
      ...(sure ? {} : { maybe: [time].filter(Boolean) }),
      unsure: true,
      spot: spotOf(page, { ...all, y0: top, y1: r.to }),
    });
    [open, color] = [[], 0];
  }
  // Solo sirven si distinguen: unos con marca y otros sin.
  if (marked.includes(true) && marked.includes(false))
    out.forEach((m, i) => (m.who = marked[i] ? "derecha" : "izquierda"));
  return out;
}

function canvas(width: number, height: number) {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(width));
  c.height = Math.max(1, Math.round(height));
  return c.getContext("2d", { willReadFrequently: true })!;
}
/** Un renglón listo para leer: letra oscura sobre blanco, sea cual sea el color
    de origen, y recortado a donde hay tinta. */
function ink(page: Page, box: Box, color: Color, skip: Rows, trim = false) {
  const x = Math.max(0, Math.round(box.x0));
  const y = Math.max(0, Math.round(box.y0));
  const w = Math.min(page.width, Math.round(box.x1)) - x;
  const h = Math.min(page.height, Math.round(box.y1)) - y;
  if (w < 2 || h < 2) return undefined;
  const cut = canvas(w, h);
  cut.drawImage(page.source, x, y, w, h, 0, 0, w, h);
  const image = cut.getImageData(0, 0, w, h);
  const { data } = image;
  const far = new Uint8Array(w * h);
  const count = new Uint32Array(256);
  const warm = new Uint16Array(w);
  for (let row = 0; row < h; row++) {
    if (skip.some((r) => row + y >= r.from && row + y <= r.to)) continue;
    for (let i = row * w; i < (row + 1) * w; i++) {
      const c = [data[i * 4], data[i * 4 + 1], data[i * 4 + 2]] as const;
      far[i] = apart(c, color);
      if (c[0] - c[2] > 70 && c[0] > 150 && far[i] > near) warm[i - row * w]++;
    }
    // Afuera de las esquinas redondeadas asoma el fondo del chat.
    if (trim) {
      for (let i = row * w; i < (row + 1) * w && far[i] > near; i++) far[i] = 0;
      for (let i = (row + 1) * w - 1; i >= row * w && far[i] > near; i--)
        far[i] = 0;
    }
  }
  // Una mancha ancha de amarillos o rojos es un emoji: se borra entera.
  const blot = new Uint8Array(w);
  for (let i = 0, from = -1; i <= w; i++) {
    const on = i < w && warm[i] > h * 0.2;
    if (on && from < 0) from = i;
    if (on || from < 0) continue;
    if (i - from > h * 0.4)
      blot.fill(1, Math.max(0, from - 3), Math.min(w, i + 3));
    from = -1;
  }
  let [x0, x1] = [w, 0];
  for (let i = 0; i < far.length; i++) {
    if (blot[i % w]) far[i] = 0;
    count[far[i]]++;
    if (far[i] < 40) continue;
    x0 = Math.min(x0, i % w);
    x1 = Math.max(x1, i % w);
  }
  if (x1 <= x0) return undefined;
  // El contraste se mide con la letra más marcada, no con un píxel suelto.
  let top = 255;
  for (let sum = 0; top > 60 && sum < h; top--) sum += count[top];
  for (let i = 0; i < far.length; i++)
    data[i * 4] =
      data[i * 4 + 1] =
      data[i * 4 + 2] =
        255 * (1 - Math.min(1, far[i] / top));
  cut.putImageData(image, 0, 0);
  const pad = Math.round(h * 0.2);
  const from = Math.max(0, x0 - pad);
  const wide = Math.min(w, x1 + pad) - from;
  // Un poco de blanco a los costados: pegado al borde se pierde un signo.
  const side = tall * 0.25;
  const c = canvas(Math.min(3200, (wide * tall) / h) + side * 2, tall);
  c.fillStyle = "#fff";
  c.fillRect(0, 0, c.canvas.width, tall);
  c.imageSmoothingQuality = "high";
  c.drawImage(
    cut.canvas,
    from,
    0,
    wide,
    h,
    side,
    0,
    c.canvas.width - side * 2,
    tall,
  );
  return c.canvas;
}

const clockText = /^\W*(\d{1,2})[:.;-](\d{2})\W*(?:([ap])\W*m?\W*)?/i;
const days = "hoy|ayer|lunes|martes|miercoles|jueves|viernes|sabado|domingo";
const months =
  "enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre";

/** Una fecha de hace casi un año suele ser un número mal leído. */
const old = (day: string) =>
  /^\d/.test(day) && Math.abs(Date.now() - Date.parse(day)) > 300 * 864e5;
/** «Hoy», «Ayer», «lunes», «27 de diciembre de 2026» o «27/12/2026». */
function separator(text: string) {
  const mark = plain(text)
    .replace(/[^a-z0-9/ ]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .match(
      new RegExp(
        "^(?:(" +
          days +
          ")|(\\d{1,2}) de (" +
          months +
          ")(?: de)? (\\d{4})|(\\d{1,2})/(\\d{1,2})/(\\d{4}))$",
      ),
    );
  if (!mark) return "";
  return (
    mark[1] ??
    iso(
      mark[4] ?? mark[7],
      mark[3] ? String(months.split("|").indexOf(mark[3]) + 1) : mark[6],
      mark[2] ?? mark[5],
    )
  );
}
function toTime(text: string) {
  const m = text.match(clockText);
  if (!m) return "";
  let h = Number(m[1]);
  const half = m[3]?.toLowerCase();
  if (half === "p" && h < 12) h += 12;
  if (half === "a" && h === 12) h = 0;
  return h < 24 && Number(m[2]) < 60
    ? String(h).padStart(2, "0") + ":" + m[2]
    : "";
}
const iso = (y: string, m: string, d: string) =>
  y + "-" + m.padStart(2, "0") + "-" + d.padStart(2, "0");
