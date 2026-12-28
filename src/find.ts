// Recuperar una ficha: por seña, código, hora del primer mensaje o características.
import { asMoment, today, yesterday, type Draft } from "./draft";
import { type Update } from "./interpret";
import {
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

const words = (text: string) =>
  plain(text)
    .split(/[^a-z0-9]+/)
    .filter((w) => (w.length > 3 || /^\d{2,}$/.test(w)) && !generic.has(w));
const generic = new Set([
  "calle",
  "aviso",
  "ambientes",
  "departamento",
  "casa",
]);

/** Fichas que podrían ser el mismo pedido. Solo se sugieren. */
export function similar(d: Draft, cases: Case[]): Case[] {
  const { at } = asMoment(d.start);
  const ref = words(d.ref);
  return cases
    .filter((c) => {
      if (c.same) return false;
      const first = c.events[0];
      const twin =
        first.detail === d.channel &&
        first.at !== null &&
        at !== null &&
        Math.abs(first.at - at) <= 2 * minute;
      const other = words(c.ref ?? "");
      const clash =
        d.op !== unset && c.op !== unset && d.op !== c.op && c.op !== "Varias";
      const alike =
        d.type !== unset &&
        d.zone !== unset &&
        d.type === c.type &&
        d.zone === c.zone;
      return twin || (!clash && (alike || ref.some((w) => other.includes(w))));
    })
    .sort(recent)
    .slice(0, 3);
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
