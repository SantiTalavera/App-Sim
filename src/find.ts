// Recuperar una ficha: por seña, código, hora del primer mensaje o características.
import { moments, today, yesterday, type Draft } from "./draft";
import { type Update } from "./interpret";
import {
  answer,
  dayOf,
  lastMove,
  local,
  minute,
  nameOf,
  situation,
  type Case,
} from "./model";
import { plain } from "./spoken";

const unset = "Sin determinar";
function terms(c: Case) {
  const first = c.events[0];
  const day = dayOf(first);
  const time = first.at === null ? "" : local(first.at).slice(11);
  return plain(
    [
      c.id,
      Number(c.id.slice(3)),
      c.ref,
      c.op,
      c.type,
      c.zone,
      first.detail,
      time,
      time.replace(":", ""),
      day.slice(8) + "/" + day.slice(5, 7),
      day === today() ? "hoy" : day === yesterday() ? "ayer" : "",
    ]
      .filter((x) => x && x !== unset)
      .join(" "),
  )
    .split(/\s+/)
    .map((w) => w.replace(/^[,.;]+|[,.;]+$/g, ""));
}
const recent = (a: Case, b: Case) => lastMove(b) - lastMove(a);

export function search(query: string, cases: Case[]) {
  const asked = plain(query)
    .split(/[\s,;]+/)
    .filter(Boolean);
  return cases
    .filter((c) => {
      const words = terms(c);
      return asked.every((q) => words.some((w) => w.startsWith(q)));
    })
    .sort(recent);
}

/** Fichas compatibles con una novedad. Ordena candidatas: nunca elige. */
export function locate({ cues }: Update, cases: Case[]) {
  const open = cases.filter((c) => situation(c) !== "unida");
  if (cues.id) return open.filter((c) => c.id.endsWith("-" + cues.id));
  const score = (c: Case) => {
    let points = 0;
    for (const field of ["op", "type", "zone"] as const) {
      if (cues[field] === unset || c[field] === unset) continue;
      if (c[field] !== cues[field]) return -1;
      points += 2;
    }
    const words = terms(c);
    const named = cues.words.filter((w) =>
      w.split(" ").every((x) => words.includes(x)),
    );
    points += named.length * 3;
    return situation(c) === "terminada" ? points / 2 : points;
  };
  return open
    .map((c) => ({ c, points: score(c) }))
    .filter((x) => x.points >= 0)
    .sort((a, b) => b.points - a.points || recent(a.c, b.c))
    .map((x) => x.c);
}

/** «calle 7 y 54», «diagonal 74», «12 y 60». No confunde horas ni ambientes. */
export const street =
  /(?<!\blas? )\b(?:calle|diagonal|diag|avenida|av) \d{1,3}(?: (?:y|e|entre) \d{1,3}(?: y \d{1,3})?)?\b|(?<!\blas? |\d)\b\d{1,3} (?:y|e) \d{1,3}\b(?! ?(?:hs|hora|minutos|anos))/;
const notice = /\b(?:aviso|codigo|publicacion|ref)\D{0,8}(\d{3,})\b/;
function marks(ref = "") {
  const t = plain(ref);
  return {
    streets: [...(t.match(street)?.[0].match(/\d+/g) ?? [])] as string[],
    notice: t.match(notice)?.[1] ?? "",
  };
}
/** Compara lugares: mismo, distinto, o no se sabe. «7» y «7 y 54» coinciden. */
function place(a?: string, b?: string): "mismo" | "otro" | "" {
  const [x, y] = [marks(a), marks(b)];
  if (x.notice && y.notice) return x.notice === y.notice ? "mismo" : "otro";
  if (!x.streets.length || !y.streets.length) return "";
  const [few, many] =
    x.streets.length < y.streets.length
      ? [x.streets, y.streets]
      : [y.streets, x.streets];
  return few.every((n) => many.includes(n)) ? "mismo" : "otro";
}
const clear = (v: string) => ![unset, "Varias", "Otra", "Otro"].includes(v);
const parts = ["op", "type", "zone"] as const;
/** Una sola diferencia conocida alcanza para que no sean el mismo pedido. */
export const differs = (
  a: Pick<Case, "op" | "type" | "zone" | "ref">,
  b: Pick<Case, "op" | "type" | "zone" | "ref">,
) =>
  place(a.ref, b.ref) === "otro" ||
  parts.some((k) => clear(a[k]) && clear(b[k]) && a[k] !== b[k]);

/** Horas leídas de un mensaje: si difieren en un minuto, son otras. */
const exact = (how?: string) =>
  ["chat", "captura", "tabla"].includes(how ?? "");
/**
 * Cuánto se parece una carga a una ficha.
 * «misma»: todo lo conocido coincide, incluido el minuto. Se pregunta.
 * «posible»: coincide la hora, pero falta con qué comparar. Se avisa.
 * «parecida»: otro momento y el mismo inmueble o búsqueda. Solo se ofrece.
 */
export type Likeness = "misma" | "posible" | "parecida" | "";
export function compare(d: Draft, c: Case): Likeness {
  const first = c.events[0];
  const { start, end } = moments(d);
  const gap =
    first.at !== null && start.at !== null && Number.isFinite(start.at)
      ? Math.abs(first.at - start.at) / minute
      : undefined;
  const other = differs(d, c);
  const h2 = answer(c);
  const both =
    d.reply === "si" && !!h2 && h2.at !== null && Number.isFinite(end.at);
  const sameReply = both && h2.at === end.at;
  if (gap === 0) {
    if (other) return sameReply ? "posible" : "";
    if (sameReply) return "misma";
    const equal =
      parts.every((k) => d[k] === c[k]) &&
      (place(d.ref, c.ref) === "mismo" ||
        (!marks(d.ref).streets.length && !marks(c.ref).streets.length));
    return equal && !both ? "misma" : "posible";
  }
  if (other) return "";
  // La misma respuesta y un pedido anterior: una captura que empieza después.
  if (sameReply && first.at! < start.at!) return "posible";
  if (
    gap !== undefined &&
    gap <= 2 &&
    first.detail === d.channel &&
    !(exact(d.how) && exact(first.how))
  )
    return "posible";
  const alike =
    place(d.ref, c.ref) === "mismo" ||
    (parts.every((k) => d[k] === c[k]) && clear(d.type) && clear(d.zone));
  return alike ? "parecida" : "";
}
/** Fichas que podrían ser el mismo pedido, sin las que ya se descartaron. */
export function similar(d: Draft, cases: Case[], not: string[] = []) {
  const all = cases
    .filter((c) => !c.same && !not.includes(c.id))
    .map((c) => ({ c, level: compare(d, c) }))
    .sort((a, b) => recent(a.c, b.c));
  const of = (l: Likeness) => all.filter((x) => x.level === l).map((x) => x.c);
  return {
    same: of("misma")[0],
    maybe: of("posible").slice(0, 3),
    alike: of("parecida").slice(0, 3),
  };
}
/** Pendientes de hoy que se verían iguales en la bandeja. */
export const lookSame = (d: Draft, cases: Case[]) =>
  cases.filter(
    (c) =>
      situation(c) === "responder" &&
      c.events[0].detail === d.channel &&
      c.op === d.op &&
      c.type === d.type &&
      c.zone === d.zone &&
      nameOf(c) !== d.ref.trim(),
  ).length;
