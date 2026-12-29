// Borrador único de captura. Toda modalidad (toques, texto) termina acá:
// las mismas validaciones y la misma operación de registro.
import {
  channels,
  clock,
  dayOf,
  fromInput,
  hit,
  local,
  minute,
  newId,
  precedes,
  roles,
  type Case,
  type Hit,
  type Moment,
} from "./model";

/** Hora dicha sin precisión: se ofrece para confirmar, nunca se completa sola. */
export type Hint = { said: string; options: string[]; about: boolean };
/** La hora no se leyó con seguridad en una captura. */
export const unseen = "la hora de la captura";
/** El pedido empezó antes de lo que muestra la conversación traída. */
export const earlierThan = "el primer pedido";
export type TimeDraft = {
  day: string;
  time: string;
  dateOnly: boolean;
  reason: string;
  hint?: Hint;
};
/** De dónde salió lo registrado. */
export type How = "botones" | "texto" | "chat" | "captura" | "lote" | "tabla";
export type Draft = {
  channel: string;
  start: TimeDraft;
  reply: "" | "no" | "si";
  action: string;
  via: string;
  end: TimeDraft;
  op: string;
  type: string;
  zone: string;
  ref: string;
  doubt: string;
  sameMinute: string;
  text: string;
  // null mientras el texto no se haya interpretado.
  notes: string[] | null;
  how?: How;
  /** Lo que se dijo, para revisar una lista. Vive en memoria: no se guarda. */
  said?: string[];
};
export type Problem = { name: string; text: string };

// Un saludo se conserva como acuse y nunca termina la espera.
export const greeting = "Saludo o aviso";

export const today = () => local(clock()).slice(0, 10);
export const yesterday = () => local(clock() - 1440 * minute).slice(0, 10);
export const emptyTime = (day = ""): TimeDraft => ({
  day,
  time: "",
  dateOnly: false,
  reason: "",
});
export const nowTime = (): TimeDraft => ({
  ...emptyTime(today()),
  time: local(clock()).slice(11),
});
export const blank = (channel = ""): Draft => ({
  channel,
  start: emptyTime(today()),
  reply: "",
  action: "",
  via: "",
  end: emptyTime(),
  op: "Sin determinar",
  type: "Sin determinar",
  zone: "Sin determinar",
  ref: "",
  doubt: "",
  sameMinute: "",
  text: "",
  notes: null,
});

/** 915, 0915, 9:15 o 9.15 pasan a 09:15. Lo incompleto queda como se escribió. */
export function tidy(raw: string) {
  const m = raw.trim().match(/^(\d{1,2})[:.]?(\d{2})$/);
  return m ? m[1].padStart(2, "0") + ":" + m[2] : raw;
}
export const validTime = (time: string) =>
  /^([01]\d|2[0-3]):[0-5]\d$/.test(time);
export function asMoment(t: TimeDraft): Moment {
  if (t.dateOnly) return { at: null, day: t.day, reason: t.reason };
  return {
    at: t.day && validTime(t.time) ? fromInput(t.day + "T" + t.time) : NaN,
  };
}
/** Si el pedido llegó hoy, la respuesta solo pudo ser hoy. En otro caso se pregunta. */
export const laterDay = (t: TimeDraft, startDay: string) =>
  t.day || (startDay === today() ? startDay : "");

export const ownWhatsApp = (role: string) =>
  role === roles[0] ? channels[0] : channels[1];
export function viaOf(d: Draft, role: string, target?: Case) {
  if (d.via) return d.via;
  if (target && target.events[0].by !== role) return ownWhatsApp(role);
  const channel = target ? target.events[0].detail : d.channel;
  // En un portal se recibe, pero no se sabe por dónde se respondió.
  return channel === "Portal" ? "" : channel;
}

export function moments(d: Draft, target?: Case) {
  const start: Moment = target ? target.events[0] : asMoment(d.start);
  const startDay = target ? dayOf(target.events[0]) : d.start.day;
  const end = asMoment({ ...d.end, day: laterDay(d.end, startDay) });
  return { start, end };
}

const near = "Aproximada: cerca de las ";
/** Una hora aproximada conserva el día y no participa en ninguna duración. */
export const approximate = (t: TimeDraft, time: string): TimeDraft => ({
  ...t,
  time: "",
  dateOnly: true,
  reason: near + time,
});
export const isNear = (reason: string) => reason.startsWith(near);

/** Freno para lo que parece un teléfono o un mail. No detecta nombres. */
export const personal = (ref: string) =>
  /@/.test(ref) || /\d(?:[\s().-]*\d){8}/.test(ref)
    ? "La seña parece un teléfono o un mail. Usá algo del inmueble o del aviso."
    : "";
export function incomplete(
  t: TimeDraft,
  name: string,
  what: string,
): Problem[] {
  if (!t.day)
    return [{ name: name + "Day", text: "Falta el día " + what + "." }];
  if (t.dateOnly)
    return t.reason
      ? []
      : [
          {
            name: name + "Reason",
            text: "Falta indicar por qué no se sabe la hora " + what + ".",
          },
        ];
  if (validTime(t.time)) return [];
  return [
    {
      name,
      text: t.time
        ? "Revisá la hora " + what + ". Van 4 números, por ejemplo 1015."
        : (t.hint ? "Falta confirmar la hora " : "Falta la hora ") + what + ".",
    },
  ];
}

/** Orden temporal común a respuestas y pases. */
export function timeProblem(
  start: Moment,
  end?: Moment,
  lastPass?: Hit,
): Problem | undefined {
  const now = { at: clock() };
  const future = "Revisá la fecha y la hora. El evento todavía no ocurrió.";
  if (precedes(now, start)) return { name: "start", text: future };
  if (!end) return;
  if (precedes(now, end)) return { name: "end", text: future };
  if (precedes(end, start))
    return {
      name: "end",
      text: "Quedó anterior al pedido. Revisá la fecha y la hora.",
    };
  if (lastPass && precedes(end, lastPass))
    return {
      name: "end",
      text: "Es anterior al último pase. Revisá quién atendió primero o marcá una duda en la ficha.",
    };
}
export const lastPassOf = (c?: Case) =>
  c?.events.filter((e) => e.kind === "Pase" && !e.void).at(-1);

/** Todo lo que impide guardar, en el orden de la pantalla. */
export function problems(d: Draft, role: string, target?: Case): Problem[] {
  const found: Problem[] = [];
  const replied = target || d.reply === "si";
  const { start, end } = moments(d, target);
  if (!target) {
    if (!d.channel)
      found.push({ name: "channel", text: "Falta elegir por dónde llegó." });
    found.push(...incomplete(d.start, "start", "de llegada"));
    if (!d.reply)
      found.push({ name: "reply", text: "Falta indicar si ya respondieron." });
  }
  if (replied) {
    if (!d.action)
      found.push({
        name: "action",
        text: "Falta elegir qué hicieron primero.",
      });
    const startDay = target ? dayOf(target.events[0]) : d.start.day;
    found.push(
      ...incomplete(
        { ...d.end, day: laterDay(d.end, startDay) },
        "end",
        "de respuesta",
      ),
    );
    if (!viaOf(d, role, target))
      found.push({ name: "via", text: "Falta elegir por dónde respondieron." });
  }
  if (!target && personal(d.ref))
    found.push({ name: "ref", text: personal(d.ref) });
  if (found.length) return found;
  const order = timeProblem(
    start,
    replied ? end : undefined,
    lastPassOf(target),
  );
  if (order) return [order];
  if (needsSameMinute(d, target) && d.sameMinute !== String(start.at))
    return [
      { name: "sameMinute", text: "Confirmá que fue en el mismo minuto." },
    ];
  return [];
}
export function needsSameMinute(d: Draft, target?: Case) {
  const { start, end } = moments(d, target);
  return (
    (target || d.reply === "si") &&
    d.action !== greeting &&
    start.at !== null &&
    start.at === end.at
  );
}

export const nextId = (cases: Case[]) =>
  "AS-" +
  String(
    Math.max(0, ...cases.map((x) => Number(x.id.slice(3)) || 0)) + 1,
  ).padStart(3, "0");
/** Única operación de registro: abre una ficha o agrega el hecho a la existente. */
export function record(
  d: Draft,
  role: string,
  cases: Case[],
  target?: Case,
): Case {
  const { start, end } = moments(d, target);
  const how = d.how ?? "botones";
  const events = target
    ? [...target.events]
    : [{ ...hit("Arribo", start, role, d.channel), how }];
  if (target || d.reply === "si")
    events.push({
      ...hit(
        d.action === greeting ? "Acuse" : "H2",
        end,
        role,
        d.action + " · " + viaOf(d, role, target),
      ),
      how,
    });
  if (target) return { ...target, events };
  if (d.doubt) events.push(hit("Revisión", clock(), role, d.doubt));
  return {
    id: nextId(cases),
    uid: newId(),
    owner: role,
    op: d.op,
    type: d.type,
    zone: d.zone,
    ref: d.ref.trim() || undefined,
    events,
    doubt: d.doubt || undefined,
  };
}

// Los borradores sobreviven a cambiar de aplicación, cerrar o recargar.
const store = "app-sim.borradores.v1";
const modeStore = "app-sim.modalidad.v1";
function readDrafts(): Record<string, object> {
  try {
    return JSON.parse(localStorage.getItem(store) ?? "{}");
  } catch {
    return {};
  }
}
export const draftKey = (role: string, target?: Case) =>
  role + "/" + (target?.id ?? "nueva");
/** `base` completa los campos que un borrador anterior todavía no tenía. */
export function savedDraft<T extends object>(id: string, base: T) {
  const saved = readDrafts()[id];
  return saved && ({ ...base, ...saved } as T);
}
export function keepDraft(id: string, draft?: object) {
  try {
    const all = readDrafts();
    if (draft) all[id] = draft;
    else delete all[id];
    localStorage.setItem(store, JSON.stringify(all));
  } catch {
    /* Modo sin persistencia */
  }
}
export function clearDrafts() {
  try {
    localStorage.removeItem(store);
  } catch {
    /* Modo sin persistencia */
  }
}
export type Mode = "tocar" | "escribir";
export function readMode(): Mode {
  try {
    if (localStorage.getItem(modeStore) === "escribir") return "escribir";
  } catch {
    /* Modo sin persistencia */
  }
  return "tocar";
}
export function keepMode(mode: Mode) {
  try {
    localStorage.setItem(modeStore, mode);
  } catch {
    /* Modo sin persistencia */
  }
}

/** Preferencias de este teléfono. Nunca se envían con los datos. */
const own = "app-sim.preferencias.v1";
type Preferences = {
  role?: string;
  /** Cómo figura quien usa este teléfono en sus propios chats. */
  name?: string;
};
export function preferences(): Preferences {
  try {
    return JSON.parse(localStorage.getItem(own) ?? "{}");
  } catch {
    return {};
  }
}
export function prefer(patch: Preferences) {
  try {
    localStorage.setItem(own, JSON.stringify({ ...preferences(), ...patch }));
  } catch {
    /* Modo sin persistencia */
  }
}
