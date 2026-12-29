// Novedades y correcciones sobre una ficha existente.
// Nunca crean un arribo ni otra primera atención.
import {
  asMoment,
  emptyTime,
  incomplete,
  personal,
  today,
  type Draft,
  type How,
  type Problem,
  type TimeDraft,
} from "./draft";
import {
  answer,
  clock,
  eventName,
  hit,
  inconsistency,
  local,
  oldId,
  precedes,
  situation,
  steps,
  type Case,
  type Change,
  type Hit,
  type Moment,
} from "./model";

export const closing = "Cierre";
export type Item = { step: string; time: TimeDraft };
export type FollowDraft = {
  items: Item[];
  result: string;
  via: string;
  text: string;
  notes: string[] | null;
  how?: How;
};
export const blankFollow = (): FollowDraft => ({
  items: [],
  result: "",
  via: "",
  text: "",
  notes: null,
});
export const newItem = (step: string): Item => ({
  step,
  time: emptyTime(today()),
});

/** Qué se puede registrar según la ficha y quién la mira. */
export function allowed(c: Case, role: string) {
  if (c.owner !== role) return [steps.wrote];
  // Antes de la primera atención, responder es «Registrar atención».
  if (!answer(c)) return [steps.wrote, closing];
  return [...Object.values(steps), closing];
}
const stepName = (step: string) =>
  step === closing ? "del cierre" : "de «" + step + "»";

export function addSteps(c: Case, d: FollowDraft, role: string): Case {
  return {
    ...c,
    events: [
      ...c.events,
      ...d.items.map((i) => ({
        ...(i.step === closing
          ? hit("Cierre", asMoment(i.time), role, d.result)
          : hit(
              "Novedad",
              asMoment(i.time),
              role,
              i.step + (i.step === steps.wrote && d.via ? " · " + d.via : ""),
            )),
        how: d.how ?? "botones",
      })),
    ],
  };
}
export function followProblems(c: Case, d: FollowDraft, role: string) {
  if (!d.items.length)
    return [{ name: "step", text: "Falta elegir qué pasó." }];
  const found: Problem[] = d.items.flatMap((i, n) =>
    incomplete(i.time, "time" + n, stepName(i.step)),
  );
  if (d.items.some((i) => i.step === closing) && !d.result)
    found.push({ name: "result", text: "Falta elegir cómo terminó." });
  if (found.length) return found;
  const text = inconsistency(addSteps(c, d, role));
  return text ? [{ name: "time0", text }] : [];
}

const stamp = (m: Moment) =>
  m.at === null
    ? m.day.split("-").reverse().join("/") + " sin hora"
    : local(m.at).replace(/(\d+)-(\d+)-(\d+)T/, "$3/$2/$1 ");
const momentOf = (e: Hit): Moment =>
  e.at === null ? { at: null, day: e.day, reason: e.reason } : { at: e.at };
export const timeDraftOf = (e: Moment): TimeDraft =>
  e.at === null
    ? { day: e.day, time: "", dateOnly: true, reason: e.reason }
    : { ...emptyTime(local(e.at).slice(0, 10)), time: local(e.at).slice(11) };

export type Fix = {
  moment?: Moment;
  kind?: Hit["kind"];
  detail?: string;
  void?: boolean;
};
/** Cambia el valor vigente y deja el anterior en un registro de corrección. */
export function amend(
  c: Case,
  index: number,
  fix: Fix,
  role: string,
  motive: string,
): Case {
  const old = c.events[index];
  const moment = fix.moment ?? momentOf(old);
  const next = {
    kind: fix.kind ?? old.kind,
    detail: fix.detail ?? old.detail,
    by: old.by,
    saved: old.saved,
    ...(old.how ? { how: old.how } : {}),
    ...moment,
    ...((fix.void ?? old.void) ? { void: true as const } : {}),
  } as Hit;
  const changes: Change[] = [];
  const note = (field: string, before: string, after: string) =>
    before !== after && changes.push({ field, before, after });
  note("Hora", stamp(momentOf(old)), stamp(moment));
  if (old.at === null && next.at === null)
    note("Motivo sin hora", old.reason, next.reason);
  note("Tipo", eventName(old), eventName(next));
  note("Detalle", old.detail, next.detail);
  note(
    "Vigencia",
    old.void ? "Anulado" : "Vigente",
    next.void ? "Anulado" : "Vigente",
  );
  if (!changes.length) return c;
  const events = [...c.events];
  events[index] = next;
  events.push({
    ...hit("Corrección", clock(), role, motive),
    of: index,
    changes,
  });
  return { ...c, events };
}
/** Impide correcciones que rompan la secuencia o dejen dos primeras atenciones. */
export function amendProblem(before: Case, after: Case) {
  if (after.events.filter((e) => e.kind === "H2" && !e.void).length > 1)
    return "Ya hay una primera atención registrada. Corregí esa antes.";
  const text = inconsistency(after);
  return text === inconsistency(before) ? undefined : text;
}

type Data = Pick<Case, "op" | "type" | "zone"> & { ref: string };
export function amendData(c: Case, data: Data, role: string): Case {
  const changes: Change[] = [];
  const note = (field: string, before: string, after: string) =>
    before !== after && changes.push({ field, before, after });
  // Agregar una seña que faltaba no corrige nada.
  if (c.ref) note("Seña", c.ref, data.ref.trim() || "Sin seña");
  note("Operación", c.op, data.op);
  note("Inmueble", c.type, data.type);
  note("Zona", c.zone, data.zone);
  const next = { ...c, ...data, ref: data.ref.trim() || undefined };
  return changes.length
    ? {
        ...next,
        events: [
          ...c.events,
          {
            ...hit("Corrección", clock(), role, "Datos de la consulta"),
            changes,
          },
        ],
      }
    : next;
}
export const dataProblem = (data: Data) => personal(data.ref);

/** Mismo pedido cargado dos veces: cuenta el arribo más antiguo. */
export function joinProblem(c: Case, main: Case | undefined, cases: Case[]) {
  if (!main) return "Elegí la otra consulta.";
  const [a, b] = [c.events[0], main.events[0]];
  if (cases.some((x) => x.same === c.id))
    return "Esta ficha ya tiene otra unida. Elegí unir la otra a esta.";
  if (a.at === null || b.at === null)
    return "A una de las dos le falta la hora de llegada. Corregila o dejá la duda marcada.";
  if (a.at < b.at)
    return main.id + " llegó después. Abrí esa ficha y unila a " + c.id + ".";
  const [own, other] = [answer(c), answer(main)];
  if (own && (!other || precedes(own, other)))
    return (
      "La primera atención está en esta ficha. Registrala o corregila antes en " +
      main.id +
      "."
    );
}
export function join(c: Case, main: Case, role: string): Case {
  return {
    ...c,
    same: main.id,
    doubt: undefined,
    events: [
      ...c.events,
      {
        ...hit("Aclaración", clock(), role, "Es la misma que " + main.id),
        main: main.uid ?? oldId(main),
      },
    ],
  };
}
export function split(c: Case, role: string): Case {
  return {
    ...c,
    same: undefined,
    events: [
      ...c.events,
      {
        ...hit("Aclaración", clock(), role, "No era la misma que " + c.same),
        main: "",
      },
    ],
  };
}

/** Lo leído en una frase, llevado a lo que esa ficha admite. */
export function fit(
  u: { draft: FollowDraft; reply?: Draft },
  c: Case,
  role: string,
): { answer: Draft } | { follow: FollowDraft } {
  const ours = [steps.did, steps.visit];
  const notes = [...(u.draft.notes ?? [])];
  if (c.owner === role && situation(c) !== "unida" && !answer(c) && u.reply) {
    const others = u.draft.items.filter((i) => i.time !== u.reply!.end);
    if (others.length)
      notes.push(
        "Guardá primero la atención. Después sumá como novedad: " +
          others.map((i) => i.step.toLowerCase()).join(", ") +
          ".",
      );
    return { answer: { ...u.reply, notes } };
  }
  const can = allowed(c, role);
  const items = u.draft.items.filter((i) => can.includes(i.step));
  if (items.length < u.draft.items.length)
    notes.push(
      c.owner !== role
        ? "La tiene " +
            c.owner +
            ". Solo podés avisar que el interesado escribió."
        : "Todavía no tiene primera atención. " +
            (u.draft.items.some((i) => ours.includes(i.step))
              ? "Registrala antes."
              : "Lo demás se registra después."),
    );
  return { follow: { ...u.draft, items, notes } };
}
