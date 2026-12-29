// Conversación pegada, compartida o leída de una captura.
// Los mensajes viven solo en memoria: de acá sale un borrador, nunca el texto.
import {
  blank,
  earlierThan,
  emptyTime,
  ownWhatsApp,
  today,
  unread,
  unseen,
  type Draft,
  type How,
  type TimeDraft,
} from "./draft";
import { compare, similar, street } from "./find";
import { blankFollow, newItem, type FollowDraft } from "./followup";
import { readSearch } from "./interpret";
import {
  actions,
  dayOf,
  doubts,
  local,
  minute,
  steps,
  timeline,
  type Case,
} from "./model";
import {
  announces,
  author,
  clean,
  request,
  resolves,
  type Verdict,
} from "./speech";
import type { Spot } from "./Shot";
import { plain } from "./spoken";

export type Message = {
  /** AAAA-MM-DD, un día relativo a la captura («ayer», «lunes»), «?» si había
      una fecha que no se pudo leer, o vacío. */
  day: string;
  time: string;
  who: string;
  text: string;
  /** Lecturas posibles cuando la hora no se vio bien. */
  maybe?: string[];
  /** No se pudo ver con seguridad quién lo escribió. */
  unsure?: boolean;
  /** Antes de este puede faltar uno que la captura no dejó leer. */
  gap?: boolean;
  /** La hora no se lee ni mirando la captura. */
  lost?: boolean;
  /** Recorte de la captura donde se ve. */
  spot?: Spot;
};
export type Chat = {
  messages: Message[];
  how: How;
  /** Capturas de origen, para compararlas. Solo en memoria. */
  images?: Blob[];
  /** Capturas elegidas que no se pudieron abrir. */
  failed?: number;
};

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
    if (!base || m.day === "?") return { ...m, day: "" };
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

const stamp = (m: Message) => m.day + "T" + m.time;
export type Pick = {
  arrival: number;
  reply: number;
  /** Mensaje anterior que quizás ya era la respuesta: se pregunta. */
  maybe?: number;
  /** No hay certeza de que sea el primer pedido. */
  start?: boolean;
  /** No se entiende si pide algo sobre un inmueble. */
  weak?: boolean;
  /** Desde qué mensajes parece empezar otro pedido. */
  others?: number[];
  /** La persona avisó que hay pedidos anteriores a lo que se ve. */
  earlier?: boolean;
  /** Nadie confirmó que no hubo respuesta: solo que no se ve. */
  unseen?: boolean;
  /** Pregunta sin contestar: no se completa la ficha. */
  ask?: string;
  notes: string[];
};
type Theirs = (m: Message) => boolean;
const by = (client: string | Theirs): Theirs =>
  typeof client === "string" ? (m) => m.who === client : client;

/** Lo que el interesado dijo desde nuestro último mensaje con contenido. */
export function open(messages: Message[], i: number, theirs: Theirs) {
  const said: string[] = [];
  for (let n = i - 1; n >= 0; n--)
    if (theirs(messages[n])) said.unshift(messages[n].text);
    else if (resolves(messages[n].text, "").value === "sí") break;
  return said.join(". ");
}
export const verdict = (
  messages: Message[],
  i: number,
  theirs: Theirs,
): Verdict => resolves(messages[i].text, open(messages, i, theirs));

const at = (m: Message) =>
  m.day && m.time ? Date.parse(stamp(m) + "Z") : Number.NaN;
/** Primera respuesta con evidencia, y si antes hubo un mensaje que no se entiende. */
export function firstReply(
  messages: Message[],
  client: string | Theirs,
  from: number,
  skip: number[] = [],
): { reply: number; maybe?: number } {
  const theirs = by(client);
  let maybe: number | undefined;
  for (let i = from + 1; i < messages.length; i++) {
    if (theirs(messages[i]) || skip.includes(i)) continue;
    const { value } = verdict(messages, i, theirs);
    if (value === "duda") maybe ??= i;
    if (value !== "sí") continue;
    // Dos minutos de diferencia no justifican una pregunta.
    const near =
      maybe !== undefined &&
      at(messages[i]) - at(messages[maybe]) <= 2 * minute;
    return { reply: i, ...(maybe === undefined || near ? {} : { maybe }) };
  }
  return { reply: -1, ...(maybe === undefined ? {} : { maybe }) };
}

/** Propone llegada y primera respuesta. */
export function propose(
  messages: Message[],
  client: string | Theirs,
  skip: number[] = [],
): Pick {
  const notes: string[] = [];
  const mine = by(client);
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
  const range = messages.map((_, i) => i).filter((i) => i >= start);
  const asks = (i: number) =>
    mine(messages[i]) ? request(messages[i].text) : "";
  const strong = range.find((i) => asks(i) === "fuerte");
  const weak = range.find((i) => asks(i) === "dudoso");
  const arrival = strong ?? weak ?? -1;
  if (arrival < 0) return { arrival, reply: -1, notes };
  // Lo primero que se ve ya es una continuación: el pedido puede ser anterior.
  const first = messages[range[0]];
  const cut =
    !mine(first) ||
    /^(?:si|no|dale|ok|perfecto|gracias|y|tambien|ahi)\b/.test(
      clean(first.text),
    );
  return {
    arrival,
    ...firstReply(messages, mine, arrival, skip),
    ...(strong === undefined ? { weak: true } : cut ? { start: true } : {}),
    notes,
  };
}

/** Una vez resuelto quién es quién, solo quedan dos partes. */
export const theirs = "interesado";
export const ours = "inmobiliaria";

/** Quiénes consultan, por lo que escribe cada uno. */
function askers(messages: Message[], people: string[]) {
  const score = (who: string) =>
    messages
      .filter((m) => m.who === who)
      .reduce(
        (n, m) =>
          n + { interesado: 1, inmobiliaria: -1, "": 0 }[author(m.text)],
        0,
      );
  const all = people
    .map((who) => ({ who, n: score(who) }))
    .sort((a, b) => b.n - a.n);
  if (all.length < 2) return people;
  // Una pareja que busca junta son dos interesados.
  if (all.length > 2) return all.filter((p) => p.n > 0).map((p) => p.who);
  return all[0].n > all[1].n ? [all[0].who] : [];
}
const sidesOf = ["izquierda", "derecha", ""];
const onScreen = (people: string[]) => people.every((p) => sidesOf.includes(p));
const house =
  /\b(?:keymex|inmobiliaria|propiedades|bienes raices|negocios inmobiliarios|asesor(?:a|es)?)\b|^(?:tu|vos|yo|you)$/;
/** Quiénes son de la inmobiliaria por su nombre. Si no alcanza, nadie. */
function named(people: string[], own = "") {
  const mine = people.filter((p) => p === own || house.test(plain(p)));
  return mine.length < people.length ? mine : [];
}
/** Quién consulta y si hace falta que la persona lo confirme. */
export function whoIsWho(
  messages: Message[],
  own = "",
): { clients: string[]; sure: boolean } {
  const people = [...new Set(messages.map((m) => m.who))];
  const content = askers(messages, people);
  if (people.length === 1 && !onScreen(people)) {
    // Escribió uno solo: un pedido sin responder o una respuesta suelta.
    const [who] = people;
    if (who === own || house.test(plain(who)))
      return { clients: [], sure: true };
    const asked = messages.some((m) => request(m.text) === "fuerte");
    const said = messages.some((m) => author(m.text) === ours);
    return { clients: said && !asked ? [] : [who], sure: asked !== said };
  }
  if (!onScreen(people)) {
    const mine = named(people, own);
    if (mine.length) {
      const rest = people.filter((p) => !mine.includes(p));
      const asking = rest.filter((p) => content.includes(p));
      return { clients: asking.length ? asking : rest, sure: true };
    }
    // Sin un nombre conocido, uno tiene que pedir y el otro no.
    const first = messages.find((m) => request(m.text) === "fuerte")?.who;
    const says = (who: string, what: string) =>
      messages.some((m) => m.who === who && author(m.text) === what);
    const clear =
      content.length > 0 &&
      content.every((p) => says(p, theirs)) &&
      (people.length > 2 || content[0] === first);
    return {
      clients: clear || !first ? content : [first],
      sure: clear,
    };
  }
  // En una captura, lo recibido va a la izquierda.
  const authors = messages.map((m) => author(m.text));
  const both = authors.includes(theirs) && authors.includes(ours);
  const against = people.length > 1 && !content.includes("izquierda");
  return {
    clients: ["izquierda"],
    sure:
      !messages.some((m) => m.unsure || !m.who) &&
      // Todo de un lado, pero parecen hablar dos: el dibujo no alcanza.
      !(both && people.length === 1) &&
      !(both && against),
  };
}
/** Varios chats pegados juntos: uno por interesado, si no se entremezclan. */
export function conversations(messages: Message[], own = "") {
  const people = [...new Set(messages.map((m) => m.who))];
  const span = (who: string) => {
    const at = messages.flatMap((m, i) => (m.who === who ? [i] : []));
    return [at[0], at[at.length - 1]];
  };
  const apart = (list: string[]) =>
    list.every((p, i) => !i || span(p)[0] > span(list[i - 1])[1]);
  const mine = named(people, own);
  if (!mine.length)
    mine.push(
      ...people
        .filter((p) => apart(people.filter((o) => o !== p)))
        .filter((_, i, all) => all.length === 1 && i === 0),
    );
  const clients = people.filter((p) => !mine.includes(p));
  if (onScreen(people) || !mine.length || clients.length < 2 || !apart(clients))
    return [];
  const starts = clients.map((p, n) => {
    if (!n) return 0;
    // Si la hora retrocede entre uno y otro, ahí empieza el chat siguiente.
    const [from, to] = [span(clients[n - 1])[1], span(p)[0]];
    for (let i = from + 1; i < to; i++)
      if (at(messages[i]) < at(messages[i - 1])) return i;
    return to;
  });
  return starts.map((from, n) => ({
    messages: assign(messages.slice(from, starts[n + 1]), [clients[n]]),
  }));
}
/** Deja a cada mensaje de un lado u otro. `flip` son las correcciones. */
export const assign = (
  messages: Message[],
  clients: string[],
  flip: number[] = [],
): Message[] =>
  messages.map((m, i) => {
    const mine = m.who ? clients.includes(m.who) : author(m.text) !== ours;
    return { ...m, who: mine !== flip.includes(i) ? theirs : ours };
  });

/** Sobre una ficha existente solo cuenta lo que todavía no estaba. */
export function proposeNext(
  messages: Message[],
  client: string | Theirs,
  c: Case,
  skip: number[] = [],
): Pick {
  const from = after(messages, c);
  const mine = by(client);
  return {
    arrival: messages.findIndex((m, i) => i >= from && mine(m)),
    ...firstReply(messages, mine, from - 1, skip),
    notes: [],
  };
}
const actionAt = (messages: Message[], i: number, client: string) =>
  verdict(messages, i, by(client)).action;

export const toAnswer = (
  { messages, how }: Chat,
  reply: number,
  client = theirs,
): Draft => ({
  ...blank(),
  reply: "si",
  action: actionAt(messages, reply, client),
  end: timeOf(messages[reply]),
  how,
  notes: [],
});

function timeOf(m: Message): TimeDraft {
  if (m.lost) return { ...emptyTime(m.day), dateOnly: true, reason: unread };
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

/** Seña del inmueble que ya está en el pedido. Una casa a tasar es del interesado. */
const markOf = (said: string) => {
  const own = readSearch(said).op === "Tasación";
  const rooms = said.match(
    /\b\d (?:ambientes|dormitorios|habitaciones)\b/,
  )?.[0];
  const extra = said.match(
    /\bcon (?:patio|balcon|parrilla|cochera|pileta|jardin|terraza|quincho)\b/,
  )?.[0];
  const found =
    said.match(
      /\b(?:aviso|codigo|publicacion|ref) (?:nro |numero )?\d+\b/,
    )?.[0] ??
    (own
      ? ""
      : (said.match(street)?.[0] ?? [rooms, extra].filter(Boolean).join(" ")));
  return found && found[0].toUpperCase() + found.slice(1);
};

export function toDraft(
  { messages, how }: Chat,
  { arrival, reply, notes, earlier, unseen: hidden }: Pick,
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
    start: earlier
      ? {
          ...emptyTime(messages[arrival].day),
          hint: { said: earlierThan, options: [], about: false },
        }
      : timeOf(messages[arrival]),
    doubt: earlier ? doubts[1] : "",
    // Que no se vea una respuesta no prueba que no existió.
    reply: reply >= 0 ? "si" : hidden ? "" : "no",
    action: reply < 0 ? "" : actionAt(messages, reply, client),
    end: reply < 0 ? emptyTime() : timeOf(messages[reply]),
    ...readSearch(said),
    ref: markOf(said),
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

const about = (text: string) => {
  const t = plain(text);
  return { ...readSearch(t), street: t.match(street)?.[0] ?? "" };
};
/** Dónde parece empezar otro pedido. Que lo sea lo decide una persona. */
export function others(messages: Message[], first: Pick): number[] {
  const found: number[] = [];
  let { arrival, reply } = first;
  while (arrival >= 0 && reply >= 0) {
    const mine = (i: number) => messages[i].who === theirs;
    const before = about(
      messages
        .slice(arrival, reply)
        .filter((m) => m.who === theirs)
        .map((m) => m.text)
        .join(" . "),
    );
    let told = false;
    const next = messages.findIndex((m, i) => {
      if (i <= reply || !mine(i)) return false;
      told ||= announces(m.text);
      if (request(m.text) !== "fuerte") return false;
      const now = about(m.text);
      return (
        told ||
        (["op", "type", "zone", "street"] as const).some(
          (k) =>
            now[k] &&
            before[k] &&
            now[k] !== "Sin determinar" &&
            before[k] !== "Sin determinar" &&
            now[k] !== before[k],
        )
      );
    });
    if (next < 0) break;
    found.push(next);
    arrival = next;
    reply = firstReply(messages, theirs, next).reply;
  }
  return found;
}
/** Un borrador por pedido, para revisar juntos. */
export function toDrafts(chat: Chat, starts: number[], role: string): Draft[] {
  const from = [0, ...starts];
  return from.flatMap((start, n) => {
    const messages = chat.messages.slice(start, from[n + 1]);
    const pick = propose(messages, theirs);
    if (pick.arrival < 0) return [];
    // Con una duda sin resolver, no se afirma ni que respondieron ni que no.
    const open =
      pick.maybe !== undefined || (chat.how === "captura" && pick.reply < 0);
    const d = toDraft(
      { ...chat, messages },
      open ? { ...pick, reply: -1, unseen: true } : pick,
      role,
    );
    return [
      {
        ...d,
        doubt: pick.weak || pick.start ? doubts[1] : d.doubt,
        said: [pick.arrival, open ? -1 : pick.reply]
          .filter((i) => i >= 0)
          .map((i) => messages[i].text.slice(0, 90)),
      },
    ];
  });
}
/** La ficha donde ya está este pedido, o las que podrían serlo. */
export function relate(
  { messages, how }: Chat,
  pick: Pick,
  cases: Case[],
  role: string,
) {
  const found =
    pick.arrival < 0
      ? { maybe: [], alike: [] }
      : similar(toDraft({ messages, how }, pick, role), cases);
  if ("same" in found && found.same) return found;
  // El chat puede traer, antes o después, el pedido que abrió otra ficha.
  const same = cases.find((c) =>
    messages.some((m, i) => {
      if (i === pick.arrival || !holds([m], c)) return false;
      const reply = firstReply(messages, theirs, i);
      const d = toDraft(
        { messages, how },
        { ...reply, arrival: i, notes: [] },
        role,
      );
      return compare(d, c) === "misma";
    }),
  );
  return { ...found, same };
}
/** El interesado escribió en el minuto en que llegó esta ficha. */
export const holds = (messages: Message[], c: Case) =>
  !c.same &&
  c.events[0].at !== null &&
  messages.some((m) => m.who === theirs && stamp(m) === local(c.events[0].at!));
/** Por qué una conversación no parece de esta ficha. Nunca decide sola. */
export function clash(messages: Message[], c: Case): string | undefined {
  const known = messages.filter((m) => m.day && m.time);
  if (!known.length) return;
  const first = c.events[0];
  const last = known[known.length - 1];
  const came = first.at === null ? dayOf(first) + "T00:00" : local(first.at);
  if (stamp(last) < came)
    return "Todos los mensajes son anteriores a la llegada de " + c.id + ".";
  const near = known.some(
    (m) =>
      first.at !== null &&
      m.who === theirs &&
      Math.abs(
        at(m) - at({ ...m, day: came.slice(0, 10), time: came.slice(11) }),
      ) <=
        2 * minute,
  );
  if (near) return;
  // Por teléfono o portal, el primer pedido no está en este chat.
  if (
    first.at !== null &&
    first.detail.includes("WhatsApp") &&
    stamp(known[0]) < came
  )
    return "En este chat nadie escribió a la hora en que llegó " + c.id + ".";
  const now = about(
    messages
      .filter((m) => m.who === theirs)
      .map((m) => m.text)
      .join(" . "),
  );
  const unlike = (["op", "type", "zone"] as const).find(
    (k) =>
      ![now[k], c[k]].includes("Sin determinar") &&
      ![now[k], c[k]].includes("Varias") &&
      now[k] !== c[k],
  );
  if (unlike)
    return (
      "El chat habla de «" +
      now[unlike] +
      "» y " +
      c.id +
      " es «" +
      c[unlike] +
      "»."
    );
}

/** Primer mensaje posterior al último hecho de la ficha. */
export function after(messages: Message[], c: Case) {
  const last = timeline(c)
    .filter(
      (e) => !e.void && !["Revisión", "Corrección", "Control"].includes(e.kind),
    )
    .at(-1)!;
  const limit = last.at === null ? dayOf(last) + "T99" : local(last.at);
  const i = messages.findIndex((m) => m.day && m.time && stamp(m) > limit);
  return i < 0 ? messages.length : i;
}
export function toFollow(
  { messages, how }: Chat,
  { arrival, reply, notes }: Pick,
  client = theirs,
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
        actionAt(messages, reply, client) === actions[2]
          ? steps.visit
          : steps.did,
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
