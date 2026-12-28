// Lectura experimental de capturas, íntegramente en el dispositivo.
// Extrae mensajes con lado y hora. No interpreta ni conserva la imagen.
import type { Message } from "./chat";
import { plain } from "./spoken";

type Box = { x0: number; y0: number; x1: number; y1: number };
type Word = { text: string; confidence: number; bbox: Box };
type Line = { words: Word[]; bbox: Box };
type Side = "izquierda" | "derecha" | "";
type Reader = {
  setParameters(p: Record<string, string>): Promise<unknown>;
  recognize(
    image: HTMLCanvasElement,
    options?: object,
    output?: object,
  ): Promise<{
    data: {
      blocks: { paragraphs: { lines: Line[] }[] }[] | null;
      text: string;
    };
  }>;
  terminate(): Promise<unknown>;
};

/** El archivo abierto con doble clic no puede cargar el lector. */
export const canRead = () => location.protocol.startsWith("http");

async function start(progress: (n: number) => void): Promise<Reader> {
  const base = new URL("ocr/", document.baseURI).href;
  const module = await import(/* @vite-ignore */ base + "tesseract.esm.min.js");
  return module.default.createWorker("spa", 1, {
    workerPath: base + "worker.min.js",
    corePath: base,
    langPath: base,
    workerBlobURL: false,
    cacheMethod: "none",
    logger: (m: { status: string; progress: number }) =>
      m.status === "recognizing text" && progress(m.progress),
  });
}

/** Lee las capturas en orden. Devuelve los mensajes y descarta las imágenes. */
export async function readImages(
  files: Blob[],
  progress: (n: number) => void = () => {},
): Promise<Message[]> {
  let done = 0;
  const reader = await start((n) => progress((done + n) / files.length));
  try {
    const all: Message[] = [];
    for (const file of files) {
      const found = await readOne(reader, file);
      // Dos capturas seguidas suelen repetir mensajes en el corte.
      for (const m of found)
        if (
          !all.some(
            (o) =>
              o.time &&
              o.time === m.time &&
              o.who === m.who &&
              letters(o.text).slice(0, 24) === letters(m.text).slice(0, 24),
          )
        )
          all.push(m);
      done++;
    }
    return all;
  } finally {
    await reader.terminate();
  }
}
const letters = (s: string) => plain(s).replace(/[^a-z0-9]/g, "");

async function readOne(reader: Reader, file: Blob) {
  const image = await createImageBitmap(file);
  const { width, height } = image;
  // Las letras chicas de la hora necesitan unos 30 px de alto.
  const scale = Math.min(3, Math.max(1, 2000 / width));
  const source = canvas(width, height);
  source.drawImage(image, 0, 0);
  image.close();
  const pixels = source.getImageData(0, 0, width, height).data;
  const at = (x: number, y: number) => {
    const i =
      4 *
      (Math.min(height - 1, Math.max(0, Math.round(y))) * width +
        Math.min(width - 1, Math.max(0, Math.round(x))));
    return [pixels[i], pixels[i + 1], pixels[i + 2]] as const;
  };

  const { data } = await (async () => {
    const page = enhance(source.canvas, 0, 0, width, height, scale);
    await reader.setParameters({
      tessedit_pageseg_mode: "11",
      tessedit_char_whitelist: "",
    });
    return reader.recognize(page, {}, { blocks: true, text: false });
  })();
  const lines = (data.blocks ?? [])
    .flatMap((b) => b.paragraphs.flatMap((p) => p.lines))
    .flatMap((l) => l.words)
    .filter((w) => w.text.trim())
    .map((w) => ({
      ...w,
      bbox: {
        x0: w.bbox.x0 / scale,
        x1: w.bbox.x1 / scale,
        y0: w.bbox.y0 / scale,
        y1: w.bbox.y1 / scale,
      },
    }));
  return assemble(lines, width, height, at, async (box) => {
    // Segunda lectura, solo de la hora y solo con números.
    const pad = (box.y1 - box.y0) * 0.6;
    const x = Math.max(0, box.x0 - pad);
    const y = Math.max(0, box.y0 - pad);
    const w = Math.min(width, box.x1 + pad) - x;
    const h = Math.min(height, box.y1 + pad) - y;
    await reader.setParameters({
      tessedit_pageseg_mode: "7",
      tessedit_char_whitelist: "0123456789:",
    });
    const zoom = Math.min(8, 48 / (box.y1 - box.y0));
    const { data } = await reader.recognize(
      enhance(source.canvas, x, y, w, h, zoom),
    );
    return data.text;
  });
}

function canvas(width: number, height: number) {
  const c = document.createElement("canvas");
  c.width = Math.round(width);
  c.height = Math.round(height);
  return c.getContext("2d", { willReadFrequently: true })!;
}
/** Recorte ampliado en grises, siempre con letra oscura sobre fondo claro. */
function enhance(
  from: HTMLCanvasElement,
  x: number,
  y: number,
  w: number,
  h: number,
  scale: number,
) {
  const c = canvas(w * scale, h * scale);
  c.imageSmoothingQuality = "high";
  c.drawImage(from, x, y, w, h, 0, 0, c.canvas.width, c.canvas.height);
  const image = c.getImageData(0, 0, c.canvas.width, c.canvas.height);
  const { data } = image;
  let sum = 0;
  for (let i = 0; i < data.length; i += 4) {
    const v = 0.3 * data[i] + 0.59 * data[i + 1] + 0.11 * data[i + 2];
    data[i] = data[i + 1] = data[i + 2] = v;
    sum += v;
  }
  if (sum / (data.length / 4) < 128)
    for (let i = 0; i < data.length; i += 4)
      data[i] = data[i + 1] = data[i + 2] = 255 - data[i];
  c.putImageData(image, 0, 0);
  return c.canvas;
}

const clockText = /^\W*(\d{1,2})[:.;-](\d{2})\W*(?:([ap])\W*m?\W*)?/i;
const days = "hoy|ayer|lunes|martes|miercoles|jueves|viernes|sabado|domingo";
const months =
  "enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre";

/** Reagrupa palabras por burbuja usando la posición y el color de fondo. */
async function assemble(
  words: Word[],
  width: number,
  height: number,
  at: (x: number, y: number) => readonly [number, number, number],
  again: (box: Box) => Promise<string>,
): Promise<Message[]> {
  // Filas: palabras a la misma altura.
  const rows: Word[][] = [];
  for (const w of [...words].sort(
    (a, b) => a.bbox.y0 + a.bbox.y1 - b.bbox.y0 - b.bbox.y1,
  )) {
    const mid = (w.bbox.y0 + w.bbox.y1) / 2;
    const row = rows.find((r) => {
      const last = r[r.length - 1].bbox;
      return mid > last.y0 && mid < last.y1;
    });
    if (row) row.push(w);
    else rows.push([w]);
  }
  const background = (box: Box) => {
    // Color más repetido alrededor del texto: el de la burbuja.
    const count = new Map<string, number>();
    const h = box.y1 - box.y0;
    for (let n = 0; n <= 20; n++)
      for (const y of [box.y0 - h * 0.25, box.y1 + h * 0.25]) {
        const key = at(box.x0 + ((box.x1 - box.x0) * n) / 20, y)
          .map((v) => v >> 2)
          .join();
        count.set(key, (count.get(key) ?? 0) + 1);
      }
    const [top] = [...count].sort((a, b) => b[1] - a[1]);
    return top[0].split(",").map((v) => Number(v) * 4);
  };
  const sideOf = (box: Box): Side => {
    const [r, g, b] = background(box);
    if (g - (r + b) / 2 > 9) return "derecha";
    const left = box.x0 / width;
    const right = 1 - box.x1 / width;
    if (left < 0.12) return "izquierda";
    return right < 0.1 && left > 0.2 ? "derecha" : "";
  };

  const out: Message[] = [];
  let day = "";
  let open: { side: Side; text: string[]; box: Box } | undefined;
  const flush = async () => {
    const last = open;
    open = undefined;
    if (!last?.text.join("").trim()) return;
    // No se vio la hora: se busca en la esquina inferior derecha.
    const { box } = last;
    const h = box.y1 - box.y0;
    const color = background(box);
    let edge = box.x1;
    const y = box.y1 + h * 0.3;
    while (
      edge < width - 1 &&
      at(edge + 1, y).every((v, i) => Math.abs(v - color[i]) < 14)
    )
      edge++;
    const time = toTime(
      await again({
        x0: Math.max(box.x0, edge - h * 5),
        x1: edge - h * (last.side === "derecha" ? 1.4 : 0.3),
        y0: box.y0 + h * 0.3,
        y1: box.y1 + h * 0.5,
      }),
    );
    out.push({
      day,
      time: "",
      who: last.side,
      text: last.text.join(" "),
      ...(time ? { maybe: [time] } : {}),
    });
  };
  for (const row of rows) {
    row.sort((a, b) => a.bbox.x0 - b.bbox.x0);
    const box = {
      x0: row[0].bbox.x0,
      x1: Math.max(...row.map((w) => w.bbox.x1)),
      y0: Math.min(...row.map((w) => w.bbox.y0)),
      y1: Math.max(...row.map((w) => w.bbox.y1)),
    };
    const text = row.map((w) => w.text).join(" ");
    const simple = plain(text)
      .replace(/[^a-z0-9/ ]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    const center = (box.x0 + box.x1) / 2 / width;
    // Separador de día, centrado y corto.
    const mark = simple.match(
      new RegExp(
        "^(?:(" +
          days +
          ")|(\\d{1,2}) de (" +
          months +
          ")(?: de)? (\\d{4})|(\\d{1,2})/(\\d{1,2})/(\\d{4}))$",
      ),
    );
    if (mark && center > 0.4 && center < 0.6) {
      await flush();
      day = mark[1]
        ? mark[1]
        : iso(
            mark[4] ?? mark[7],
            mark[3] ? String(months.split("|").indexOf(mark[3]) + 1) : mark[6],
            mark[2] ?? mark[5],
          );
      continue;
    }
    // La barra de estado y el nombre del contacto no se leen.
    if (box.y0 < height * 0.1) continue;
    // La hora sola en su renglón no toca ningún borde: sigue la burbuja abierta.
    const inside =
      open &&
      box.y0 - open.box.y1 < (open.box.y1 - open.box.y0) * 1.6 &&
      background(open.box).every(
        (v, i) => Math.abs(v - background(box)[i]) < 9,
      );
    const side = sideOf(box) || (inside ? open!.side : "");
    if (!side) continue;
    // La hora cierra la burbuja: es lo último de la fila, abajo a la derecha.
    let end = -1;
    for (let i = row.length - 1; i >= 0; i--)
      if (clockText.test(row[i].text)) {
        const rest = row
          .slice(i + 1)
          .map((w) => w.text)
          .join("");
        if (letters(rest).replace(/^[ap]m?/, "").length <= 4) end = i;
        break;
      }
    if (
      open &&
      (open.side !== side || box.y0 - open.box.y1 > (box.y1 - box.y0) * 1.6)
    )
      await flush();
    open ??= { side, text: [], box };
    open.box = box;
    open.text.push(
      (end < 0 ? row : row.slice(0, end)).map((w) => w.text).join(" "),
    );
    if (end < 0) continue;
    const tail = row
      .slice(end)
      .map((w) => w.text)
      .join(" ");
    const first = toTime(tail);
    // El «p. m.» solo aparece en la primera lectura.
    const half = tail.match(/^\W*\d{1,2}\D\d{2}\W*([ap])\W*m/i)?.[1] ?? "";
    const second = toTime(
      (await again(row[end].bbox)).trim() + (half && " " + half + "m"),
    );
    const sure = first && first === second;
    out.push({
      day,
      time: sure ? first : "",
      who: side,
      text: open.text.join(" ").trim(),
      // Dos lecturas distintas: se ofrecen ambas y decide la persona.
      ...(sure ? {} : { maybe: [...new Set([first, second].filter(Boolean))] }),
    });
    open = undefined;
  }
  await flush();
  return out;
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
