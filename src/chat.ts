// Conversación pegada, compartida o leída de una captura.
// Los mensajes viven solo en memoria: de acá sale un borrador, nunca el texto.
import {
  blank,
  emptyTime,
  ownWhatsApp,
  today,
  unseen,
  type Draft,
  type How,
  type TimeDraft,
} from "./draft";
import { blankFollow, newItem, type FollowDraft } from "./followup";
import { readSearch } from "./interpret";
import {
  actions,
  dayOf,
  local,
  minute,
  steps,
  timeline,
  type Case,
} from "./model";
import { plain } from "./spoken";

export type Message = {
  /** AAAA-MM-DD, un día relativo a la captura («ayer», «lunes») o vacío. */
  day: string;
  time: string;
  who: string;
  text: string;
  /** Lecturas posibles cuando la hora no se vio bien. */
  maybe?: string[];
};
export type Chat = { messages: Message[]; how: How };

const date = "(\\d{1,4})[/.-](\\d{1,2})(?:[/.-](\\d{2,4}))?";
const time = "(\\d{1,2})[:.](\\d{2})(?:[:.]\\d{2})?(?: ?([ap])\\.? ?m\\.?)?";
// iPhone y Android al exportar, varios mensajes copiados y WhatsApp Web.
const dateFirst = new RegExp(
  "^\\[?" + date + ",? +" + time + "\\]?(?: -|:)? (.*)$",
  "i",
);
const timeFirst = new RegExp("^\\[" + time + ",? +" + date + "\\] (.*)$", "i");

export function readChat(raw: string): Message[] {
  const text = raw
    .replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g, "")
    .replace(/[\u00a0\u202f]/g, " ");
  const rows: { date: string[]; time: string; who: string; text: string }[] =
    [];
  let system = false;
  for (const line of text.split(/\r?\n/)) {
    const a = line.trim().match(dateFirst);
    const b = a ? null : line.trim().match(timeFirst);
    const m = a
      ? { d: a.slice(1, 4), t: a.slice(4, 7), rest: a[7] }
      : b
        ? { d: b.slice(4, 7), t: b.slice(1, 4), rest: b[7] }
        : undefined;
    if (!m) {
      if (!rows.length && line.trim() && !system) return [];
      if (!system && line.trim()) rows[rows.length - 1].text += " " + line;
      continue;
    }
    const said = m.rest.match(/^([^:]{1,60}): ?(.*)$/);
    // Avisos de la aplicación: no los escribió nadie.
    system = !said;
    if (!said) continue;
    let h = Number(m.t[0]);
    const half = m.t[2]?.toLowerCase();
    if (half === "p" && h < 12) h += 12;
    if (half === "a" && h === 12) h = 0;
    rows.push({
      date: m.d,
      time:
        h < 24 && Number(m.t[1]) < 60
          ? String(h).padStart(2, "0") + ":" + m.t[1]
          : "",
      who: said[1].trim(),
      text: said[2].trim(),
    });
  }
  // Día/mes salvo que los propios datos muestren lo contrario.
  const american = rows.some((r) => +r.date[1] > 12 && +r.date[0] <= 12);
  return rows.map(({ date: [a, b, c], time, who, text }) => {
    const [y, m, d] =
      a.length === 4
        ? [a, b, c ?? ""]
        : american
          ? [c ?? "", a, b]
          : [c ?? "", b, a];
    const pad = (n: string) => n.padStart(2, "0");
    let day = (y || today().slice(0, 4)).padStart(4, "20");
    day += "-" + pad(m) + "-" + pad(d);
    if (!y && day > today()) day = Number(day.slice(0, 4)) - 1 + day.slice(4);
    const real = new Date(day + "T00:00:00Z");
    const valid = !isNaN(+real) && real.toISOString().slice(0, 10) === day;
    return { day: valid ? day : "", time, who, text };
  });
}

const weekdays = [
  "domingo",
  "lunes",
  "martes",
  "miercoles",
  "jueves",
  "viernes",
  "sabado",
];
/** Una captura dice «Hoy» o «lunes»: hay que saber de qué día es. */
export const needsDay = (messages: Message[]) =>
  messages.some((m) => !/^\d/.test(m.day));
export function dated(messages: Message[], base: string): Message[] {
  const back = (n: number) => {
    const d = new Date(base + "T00:00:00Z");
    d.setUTCDate(d.getUTCDate() - n);
    return d.toISOString().slice(0, 10);
  };
  // Antes del primer separador visible el día no se conoce.
  const named = messages.some((m) => m.day);
  return messages.map((m) => {
    if (/^\d/.test(m.day)) return m;
    if (!base) return { ...m, day: "" };
    if (!m.day) return { ...m, day: named ? "" : base };
    const n =
      m.day === "hoy"
        ? 0
        : m.day === "ayer"
          ? 1
          : (new Date(base + "T00:00:00Z").getUTCDay() -
              weekdays.indexOf(m.day) +
              7) %
              7 || 7;
    return { ...m, day: back(n) };
  });
}

export type Sense =
  "pedido" | "saludo" | "automático" | "aviso" | "adjunto" | "respuesta";
const automatic =
  /gracias por (?:comunicarte|comunicarse|contactar|contactarte|escribir|tu mensaje|su mensaje|tu consulta)|\ben breve\b|a la brevedad|horarios? de atencion|fuera de(?:l)? horario|mensaje automatico|(?:te|le) (?:responderemos|contactaremos|atenderemos)|asistente virtual/;
const attached =
  /^(?:<?(?:multimedia|media|audio|imagen|video|sticker|documento|foto) omitid[oa]>?|<.*omitted>|se elimino este mensaje|eliminaste este mensaje|llamada (?:de voz )?perdida)/;
const handoff =
  /\b(?:te|le|lo|la) (?:paso con|derivo|va a (?:contactar|escribir|llamar|responder)|contacta|escribe)\b|\bpaso tu (?:contacto|consulta|numero)\b|\b(?:ya|ahora|enseguida) (?:te|le) (?:respondo|contesto|confirmo|averiguo|paso)\b|\b(?:dejame|deja que) (?:ver|consult|averigu|pregunt)|\b(?:lo|te|le) (?:consulto|averiguo)\b|\b(?:aguardame|esperame|un momento|un minuto)\b/;
const small =
  /\b(?:hola|holis|buen(?:as|os|a)?|dias?|tardes?|noches?|que tal|como (?:estas?|va|andas|estan|le va|te va)|todo bien|gracias|muchas|ok|oka|dale|listo|perfecto|genial|un gusto|encantad[oa]|bienvenid[oa]|soy \w+|me llamo \w+|mi nombre es \w+|saludos|de keymex|de la inmobiliaria)\b/g;
const facts =
  /\$|\busd\b|\bu\$s\b|\d{3,}|\brequisitos\b|\bexpensas\b|\bgarantia\b|\bambientes?\b|\bm2\b|\bmetros\b|\bdisponible\b|\breservad[oa]\b|\balquilad[oa]\b|\bvendid[oa]\b|\bqueda (?:en|sobre|a)\b|\bacepta\b|\bprecio\b|\bvalor\b|https?:|\b(?:te|le) (?:mando|envio|paso|adjunto|comparto)\b|^si\b|^no\b/;
const deal =
  /\b(?:coordin|agend|reserv)(?:amos|e|o|ado|ada)\b|\b(?:te|los|las|la|lo) espero\b|\bte esperamos\b|\bnos vemos\b|\bvisita (?:confirmada|agendada|coordinada)\b/;

/** Qué parece cada mensaje. Es una sugerencia visible, no una clasificación final. */
export function sense(text: string, ours: boolean): Sense {
  const t = plain(text).replace(/\s+/g, " ").trim();
  if (!t || attached.test(t)) return "adjunto";
  if (ours && automatic.test(t)) return "automático";
  const rest = t
    .replace(small, " ")
    .split(/[^a-z0-9$]+/)
    .filter((w) => w.length > 1);
  const informs = facts.test(t.replace(small, " ").trim());
  if (rest.length <= 2 && !informs && !deal.test(t)) return "saludo";
  if (ours && handoff.test(t) && !/\$|\d{3,}/.test(t)) return "aviso";
  return ours ? "respuesta" : "pedido";
}
/** Acción solo si es clara. Si hay más de una lectura queda para elegir. */
export function actionOf(text: string) {
  const parts = plain(text).match(/[^?.!]+[?.!]*/g) ?? [];
  const asks = parts.filter((p) => p.includes("?"));
  const says = parts.filter((p) => !p.includes("?"));
  if (says.some((p) => deal.test(p))) return actions[2];
  if (says.some((p) => facts.test(p.replace(small, " ").trim())))
    return actions[0];
  // Proponer una visita puede ser gestión o pregunta.
  if (asks.some((p) => /visita|coordin|conocerl[oa]|verl[oa]/.test(p)))
    return "";
  return asks.some((p) => sense(p, true) === "respuesta") ? actions[1] : "";
}

const stamp = (m: Message) => m.day + "T" + m.time;
export type Pick = { arrival: number; reply: number; notes: string[] };

/** Propone llegada y primera respuesta desde `from`. */
export function propose(messages: Message[], client: string): Pick {
  const notes: string[] = [];
  let start = 0;
  for (let i = 1; i < messages.length; i++) {
    const [a, b] = [messages[i - 1], messages[i]];
    if (
      a.day &&
      b.day &&
      Date.parse(b.day) - Date.parse(a.day) >= 7 * 1440 * minute
    )
      start = i;
  }
  if (start)
    notes.push(
      "Hay más de una semana sin mensajes. Tomé desde el " +
        messages[start].day.split("-").reverse().join("/") +
        ".",
    );
  const theirs = (i: number) => messages[i].who === client;
  const range = messages.map((_, i) => i).filter((i) => i >= start);
  const arrival =
    range.find(
      (i) => theirs(i) && sense(messages[i].text, false) === "pedido",
    ) ??
    range.find(theirs) ??
    -1;
  if (arrival < 0) return { arrival, reply: -1, notes };
  if (range.some((i) => i < arrival && theirs(i)))
    notes.push("El primer mensaje no contenía un pedido.");
  if (!theirs(range[0]))
    notes.push(
      "El primer mensaje visible es de la inmobiliaria. Verificá si el pedido llegó antes o por otro lado.",
    );
  const reply = firstReply(messages, client, arrival);
  const skipped = range.filter(
    (i) => i > arrival && !theirs(i) && (reply < 0 || i < reply),
  ).length;
  if (skipped)
    notes.push(
      "Salteé " +
        (skipped === 1 ? "un mensaje" : skipped + " mensajes") +
        " sin respuesta concreta: saludo, aviso, automático o adjunto.",
    );
  return { arrival, reply, notes };
}

/** Primer mensaje nuestro que empieza a resolver, después de `from`. */
export const firstReply = (messages: Message[], client: string, from: number) =>
  messages.findIndex(
    (m, i) =>
      i > from && m.who !== client && sense(m.text, true) === "respuesta",
  );
/** Sobre una ficha existente solo cuenta lo que todavía no estaba. */
export function proposeNext(
  messages: Message[],
  client: string,
  c: Case,
): Pick {
  const from = after(messages, c);
  return {
    arrival: messages.findIndex((m, i) => i >= from && m.who === client),
    reply: firstReply(messages, client, from - 1),
    notes: [],
  };
}
export const toAnswer = ({ messages, how }: Chat, reply: number): Draft => ({
  ...blank(),
  reply: "si",
  action: actionOf(messages[reply].text),
  end: timeOf(messages[reply]),
  how,
  notes: [],
});

function timeOf(m: Message): TimeDraft {
  const t = { ...emptyTime(m.day), time: m.time };
  return m.time
    ? t
    : {
        ...t,
        hint: {
          said: unseen,
          options: m.maybe ?? [],
          about: false,
        },
      };
}

export function toDraft(
  { messages, how }: Chat,
  { arrival, reply, notes }: Pick,
  role: string,
): Draft {
  const client = messages[arrival].who;
  const said = messages
    .slice(arrival, reply < 0 ? undefined : reply + 1)
    .filter((m) => m.who === client)
    .map((m) => plain(m.text))
    .join(" . ");
  const portal = /\bzona ?prop\b|\bargen ?prop\b|\bmercado ?libre\b/.test(said);
  return {
    ...blank(ownWhatsApp(role)),
    start: timeOf(messages[arrival]),
    reply: reply < 0 ? "no" : "si",
    action: reply < 0 ? "" : actionOf(messages[reply].text),
    end: reply < 0 ? emptyTime() : timeOf(messages[reply]),
    ...readSearch(said),
    ref:
      said.match(
        /\b(?:aviso|codigo|publicacion|ref) (?:nro |numero )?\d+\b/,
      )?.[0] ?? "",
    how,
    notes: [
      ...notes,
      "Tomé tu WhatsApp. Cambialo si la conversación era de otra cuenta.",
      ...(portal
        ? ["Nombra un portal, pero el mensaje llegó por esta conversación."]
        : []),
    ],
  };
}

/** Primer mensaje posterior al último hecho de la ficha. */
export function after(messages: Message[], c: Case) {
  const last = timeline(c)
    .filter((e) => !e.void && e.kind !== "Revisión" && e.kind !== "Corrección")
    .at(-1)!;
  const limit = last.at === null ? dayOf(last) + "T99" : local(last.at);
  const i = messages.findIndex((m) => m.day && m.time && stamp(m) > limit);
  return i < 0 ? messages.length : i;
}
export function toFollow(
  { messages, how }: Chat,
  { arrival, reply, notes }: Pick,
): FollowDraft {
  const items = [];
  if (arrival >= 0)
    items.push({
      ...newItem(steps.wrote),
      time: timeOf(messages[arrival]),
      at: arrival,
    });
  if (reply >= 0)
    items.push({
      ...newItem(
        actionOf(messages[reply].text) === actions[2] ? steps.visit : steps.did,
      ),
      time: timeOf(messages[reply]),
      at: reply,
    });
  return {
    ...blankFollow(),
    items: items
      .sort((a, b) => a.at - b.at)
      .map(({ step, time }) => ({ step, time })),
    how,
    notes: [...notes, "Tomé solo lo posterior a lo que ya estaba registrado."],
  };
}

/** Lo pegado no se guarda ni como borrador. */
export const isPasted = (text: string) =>
  text.length > 2000 || text.includes("\t") || readChat(text).length > 0;
