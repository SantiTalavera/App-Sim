// Varias consultas de una sola carga: una frase larga, un listado o una tabla.
// Devuelve candidatas separadas. Nunca guarda ni completa lo que falta.
import { blank, emptyTime, type Draft } from "./draft";
import { interpret, readSearch } from "./interpret";
import { channels, doubts } from "./model";
import { plain, spoken } from "./spoken";

const hasTime = (d: Draft["start"]) => !!d.time || !!d.hint?.options.length;

/** Dos o más consultas, o nada si el texto cuenta una sola. */
export function splitBatch(text: string, role: string): Draft[] {
  const groups = pairs(text) ?? sentences(text, role);
  if (groups.length < 2) return [];
  let dated = false;
  return groups.map((part) => {
    const d = interpret(part, role);
    const own =
      /\b(?:hoy|ayer|anteayer|anoche|esta (?:manana|tarde|noche)|\d{1,2}[/-]\d{1,2})\b/.test(
        plain(part),
      );
    // «Ayer 23:40 venta. 11:20 alquiler»: el segundo día no se adivina.
    if (dated && !own) {
      d.start.day = "";
      d.notes = d
        .notes!.filter((n) => !n.startsWith("No dijiste el día"))
        .concat("No queda claro de qué día es.");
    }
    dated ||= own;
    return { ...d, how: "lote" as const };
  });
}

/** «Entraron dos consultas de alquiler, una a las 10:15 y otra a las 10:40.» */
function pairs(text: string) {
  const t = spoken(text);
  // Lo que se dice de todas vale para cada una.
  const all = t.match(
    /[,.;]?\s*(?:y )?(?:(?:todavia |aun )?no (?:le |les )?(?:respondi|conteste|atendi)(?: a)? ning\w+|(?:las dos|ambas|todas)[^.,;]*pendientes?|ninguna[^.,;]*respuesta)[^.;]*/,
  );
  const body = all ? t.replace(all[0], "") : t;
  const marks = [
    ...body.matchAll(
      /(?:^|[,.;:]| y| e)\s*(?:la |el )?(?:una?|uno|otr[ao]|primer[ao]?|segund[ao]|tercer[ao]?)(?= (?:a|de|por|tipo|como|en|para|llego|entro|fue|hoy|ayer|\d))/g,
    ),
  ];
  if (marks.length < 2) return;
  const parts = marks.map((m, i) =>
    body.slice(m.index! + m[0].length, marks[i + 1]?.index),
  );
  // «por una casa y otra…» no separa consultas si cada parte no tiene su hora.
  if (!parts.every((p) => /\blas? \d{1,2}\b|\d{1,2}[:.]?\d{2}/.test(p))) return;
  const shared = body.slice(0, marks[0].index);
  return parts.map((p) =>
    (shared + " " + p + (all ? " pendiente" : ""))
      .replace(/\b(?:\d+|dos|tres|cuatro|cinco) (?=consultas)/g, "")
      .trim(),
  );
}

function sentences(text: string, role: string) {
  const pieces = text
    .split(/\n+|;|\.(?=\s|$)/)
    .map((p) => p.replace(/^[\s\-•*]+|\s+$/g, ""))
    .filter((p) => /[a-z0-9]/i.test(p));
  const groups: string[] = [];
  let shared = "";
  for (const piece of pieces) {
    const d = interpret(piece, role);
    if (hasTime(d.start) || d.start.dateOnly) groups.push(piece);
    else if (groups.length) groups[groups.length - 1] += ", " + piece;
    // Un encabezado como «Ayer, portal:» vale para lo que sigue.
    else shared += piece.replace(/:$/, "") + " ";
  }
  return groups.map((g) => shared + g);
}

const fields: Record<string, RegExp> = {
  when: /^(?:fecha(?: y hora)?(?: de)?(?: (?:creacion|ingreso|alta|consulta|contacto|la consulta))?|creado(?: el)?|ingreso|recibid[oa])$/,
  time: /^(?:hora|horario)(?: de \w+)?$/,
  origin: /^(?:origen|medio|canal|fuente|portal|procedencia)(?: .*)?$/,
  op: /^(?:tipo de )?operacion$/,
  type: /^(?:tipo(?: de (?:propiedad|inmueble))?|inmueble)$/,
  zone: /^(?:zona|ubicacion|barrio|localidad|ciudad)$/,
  code: /^(?:codigo|cod|referencia|ref|id)(?: .*)?$|^publicacion$/,
};
export type Table = { drafts: Draft[]; ignored: string[]; skipped: number };

/** Celdas pegadas de una planilla o un CSV con encabezados reconocibles. */
export function readTable(raw: string): Table | undefined {
  const text = raw.replace(/^\ufeff/, "").trim();
  const head = text.split(/\r?\n/, 1)[0];
  const mark = ["\t", ";", ","].find((c) => head.split(c).length > 2);
  if (!mark) return;
  const [titles, ...rows] = cells(text, mark);
  const names = titles.map((t) =>
    plain(t)
      .replace(/[^a-z ]/g, " ")
      .replace(/\s+/g, " ")
      .trim(),
  );
  const index: Record<string, number> = {};
  for (const [field, re] of Object.entries(fields)) {
    const i = names.findIndex(
      (n, i) => re.test(n) && !Object.values(index).includes(i),
    );
    if (i >= 0) index[field] = i;
  }
  if (index.when === undefined || !rows.length) return;
  let skipped = 0;
  const drafts = rows.flatMap((row) => {
    const get = (f: string) => row[index[f]]?.trim() ?? "";
    const start = readDate(get("when") + " " + get("time"));
    if (!start) {
      skipped++;
      return [];
    }
    const origin = get("origin");
    const known = readSearch(
      plain([get("op"), get("type"), get("zone")].join(" . ")),
    );
    const code = get("code").replace(/[^\w -]/g, "");
    const d: Draft = {
      ...blank(channelOf(origin)),
      ...known,
      start,
      ref: code ? "Código " + code.slice(0, 25) : "",
      // La fila puede ser un clic: hay que verificar que hubo un pedido.
      doubt: doubts[1],
      how: "tabla",
      notes: [
        "Es una señal del CRM. Verificá que haya habido un pedido y su hora real.",
        ...(origin && !channelOf(origin)
          ? [
              "El origen «" +
                origin.slice(0, 30) +
                "» no dice por dónde escribió.",
            ]
          : []),
      ],
    };
    return [d];
  });
  const used = Object.values(index);
  return {
    drafts,
    skipped,
    ignored: titles.filter((t, i) => t.trim() && !used.includes(i)),
  };
}
function channelOf(origin: string) {
  const o = plain(origin);
  if (/zona ?prop|argen ?prop|mercado ?libre|portal/.test(o))
    return channels[2];
  if (/telefono|llamad/.test(o)) return channels[3];
  if (/instagram|facebook|redes/.test(o)) return channels[4];
  return "";
}
/** Fecha y hora de planilla. Sin hora, o con 00:00, queda solo el día. */
function readDate(value: string) {
  const m = value
    .trim()
    .match(
      /^(?:(\d{4})-(\d{1,2})-(\d{1,2})|(\d{1,2})[/-](\d{1,2})[/-](\d{4}|\d{2}))(?:[ T,]+(.*))?$/,
    );
  if (!m) return;
  const [y, mo, d] = m[1] ? [m[1], m[2], m[3]] : [m[6], m[5], m[4]];
  const day =
    y.padStart(4, "20") + "-" + mo.padStart(2, "0") + "-" + d.padStart(2, "0");
  const real = new Date(day + "T00:00:00Z");
  if (isNaN(+real) || real.toISOString().slice(0, 10) !== day) return;
  const clock = plain(m[7] ?? "").match(
    /(\d{1,2}):(\d{2})(?::\d{2})?(?: ?([ap])\.? ?m)?/,
  );
  let h = Number(clock?.[1]);
  if (clock?.[3] === "p" && h < 12) h += 12;
  if (clock?.[3] === "a" && h === 12) h = 0;
  const time = clock ? String(h).padStart(2, "0") + ":" + clock[2] : "00:00";
  return time === "00:00"
    ? { ...emptyTime(day), dateOnly: true, reason: "Hora no visible" }
    : { ...emptyTime(day), time };
}
function cells(text: string, mark: string) {
  const rows: string[][] = [[""]];
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    const row = rows[rows.length - 1];
    if (c === '"') {
      if (quoted && text[i + 1] === '"') row[row.length - 1] += text[++i];
      else quoted = !quoted;
    } else if (!quoted && c === mark) row.push("");
    else if (!quoted && c === "\n") rows.push([""]);
    else if (c !== "\r") row[row.length - 1] += c;
  }
  return rows.filter((r) => r.some((x) => x.trim()));
}
