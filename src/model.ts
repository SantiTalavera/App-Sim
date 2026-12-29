export const roles = ["Oficina", "Asesor R07", "Asesor R12"];
export const channels = [
  "WhatsApp institucional",
  "WhatsApp del asesor",
  "Portal",
  "Teléfono",
  "Mensaje privado en redes",
];
export const operations = [
  "Alquiler",
  "Venta",
  "Alquiler temporario",
  "Tasación",
  "Varias",
  "Sin determinar",
];
export const types = [
  "Departamento",
  "Casa",
  "PH",
  "Terreno",
  "Local",
  "Oficina",
  "Quinta",
  "Cochera",
  "Fondo de comercio",
  "Otro",
  "Sin determinar",
];
export const actions = [
  "Información pertinente",
  "Aclaración necesaria",
  "Gestión concreta",
];
export const doubts = [
  "Posible duplicado",
  "Inicio dudoso",
  "Hora por verificar",
  "Seguimiento incompleto",
];
// Novedades: hitos opcionales después del arribo. No son cada mensaje.
export const steps = {
  wrote: "El interesado escribió",
  did: "Se le respondió",
  visit: "Visita coordinada",
  waiting: "Se espera al interesado",
  todo: "Queda por contactarlo",
};
// El silencio no es un resultado: «Sin más noticias» no afirma que desistió.
export const results = [
  "Se le dio la información",
  "Quedó en una visita",
  "Siguió el proceso comercial",
  "Desistió y lo dijo",
  "Sin más noticias",
  "Otro resultado",
];
export const unanswered = [
  "Desistió y lo dijo",
  "Decidimos no atenderla",
  "Otro resultado",
];
export const zones = [
  "Sin determinar",
  "La Plata",
  "City Bell",
  "Gonnet",
  "Villa Elisa",
  "Tolosa",
  "Quilmes",
  "Lanús",
  "CABA",
  "Otra",
];
export const minute = 60000;
export const clock = () => Math.floor(Date.now() / minute) * minute;
// Los controles de fecha representan hora de Buenos Aires incluso en otro huso.
export function local(time: number) {
  return new Date(time - 180 * minute).toISOString().slice(0, 16);
}
export function fromInput(value: string) {
  if (!value) return Number.NaN;
  return Date.parse(value + ":00-03:00");
}
export const label = (time: number, now: number) => {
  const d = local(time);
  return (
    (d.slice(0, 10) === local(now).slice(0, 10)
      ? ""
      : d.slice(8, 10) + "/" + d.slice(5, 7) + " · ") + d.slice(11)
  );
};
export function elapsed(ms: number) {
  const m = Math.floor(ms / minute);
  return m < 60 ? m + " min" : Math.floor(m / 60) + " h " + (m % 60) + " min";
}
export type Moment = { at: number } | { at: null; day: string; reason: string };

export const dayOf = (m: Moment) =>
  m.at === null ? m.day : local(m.at).slice(0, 10);
export const when = (m: Moment, now: number) =>
  m.at === null
    ? m.day.split("-").reverse().join("/") + " · sin hora"
    : label(m.at, now);
export function precedes(a: Moment, b: Moment) {
  return a.at !== null && b.at !== null ? a.at < b.at : dayOf(a) < dayOf(b);
}
export function duration(start: Moment, end: Moment) {
  if (
    start.at === null ||
    end.at === null ||
    !Number.isFinite(end.at - start.at) ||
    end.at < start.at
  )
    return null;
  return elapsed(end.at - start.at);
}
export type Hit = Moment & {
  kind:
    | "Arribo"
    | "Acuse"
    | "Pase"
    | "H2"
    | "Novedad"
    | "Cierre"
    | "Revisión"
    | "Aclaración"
    | "Corrección"
    | "Control";
  saved: number;
  by: string;
  detail: string;
  /** Forma de carga. Los registros anteriores no la tienen. */
  how?: string;
  /** Anulado por una corrección. Se conserva y deja de contar. */
  void?: true;
  /** Solo en correcciones: posición del hecho corregido y valores. */
  of?: number;
  changes?: Change[];
  /** Al unir, el `uid` de la ficha principal. Vacío si se separó. */
  main?: string;
};
export type Change = { field: string; before: string; after: string };
export type Case = {
  id: string;
  /** Identidad entre teléfonos. El código AS se repite en cada uno. */
  uid?: string;
  owner: string;
  type: string;
  zone: string;
  op: string;
  events: Hit[];
  doubt?: string;
  /** Seña opcional para reconocerla. Sin datos personales. */
  ref?: string;
  /** Código de la ficha principal cuando se verificó que es el mismo pedido.
      En los archivos del estudio, su `uid`. */
  same?: string;
  /** De dónde salió, si llegó por un aviso o un archivo. */
  origin?: Origin;
  /** Cambios de dos teléfonos que se contradicen. Solo en archivos unidos. */
  issues?: Issue[];
};
/** Conjunto al que pertenece un registro. Los ejemplos nunca se mezclan. */
export type Origin = "ejemplos" | "practica" | "desconocido";
export type Issue = {
  about: "union" | "hecho" | "datos";
  text: string;
  /** Hecho en disputa y sus versiones, para elegir una. */
  of?: number;
  values?: Hit[];
  /** Fichas principales propuestas; vacío es «no es la misma que otra». */
  mains?: string[];
};
/** Qué pudo revisar cada cuenta en un día y cuántas consultas contó aparte. */
export type Day = {
  /** «ausente» es de versiones anteriores: no aclaraba si no trabajó. */
  review: "todo" | "parte" | "no" | "libre" | "ausente";
  count?: number;
  /** Cuántas había cargadas al guardar este cierre. */
  loaded?: number;
  saved: number;
  /** Los cierres anteriores del mismo día, del más viejo al más nuevo. */
  before?: Omit<Day, "before">[];
};
/** Los cierres anteriores eran un texto. */
export type State = { cases: Case[]; days: Record<string, Day | string> };
export function readDay(d?: Day | string): Day | undefined {
  if (typeof d !== "string") return d;
  return {
    review: d.startsWith("Revisé")
      ? "todo"
      : d.includes("parcial")
        ? "parte"
        : "no",
    ...(d.includes("cero") ? { count: 0 } : {}),
    saved: 0,
  };
}
/** Consultas que esta cuenta recibió ese día. Las unidas no suman. */
export const arrivedOn = (cases: Case[], role: string, day: string) =>
  cases.filter(
    (c) => !c.same && c.events[0].by === role && dayOf(c.events[0]) === day,
  );
export const newId = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
export const hit = (
  kind: Hit["kind"],
  at: number | Moment,
  by: string,
  detail: string,
): Hit => ({
  kind,
  ...(typeof at === "number" ? { at } : at),
  by,
  detail,
  saved: Date.now(),
});
/** Las fichas anteriores no tienen uno: siempre sale igual de sus datos. */
export const oldId = (c: Case) => c.id + "-" + c.events[0].saved.toString(36);
export const answer = (c: Case) =>
  c.events.find((e) => e.kind === "H2" && !e.void);
/** Orden de los hechos. Sin hora, compara días y respeta el orden de carga. */
export function timeline(c: Case) {
  const sorted: Hit[] = [];
  for (const e of c.events) {
    let i = sorted.length;
    while (i > 0 && precedes(e, sorted[i - 1])) i--;
    sorted.splice(i, 0, e);
  }
  return sorted;
}
export type Situation =
  "responder" | "toca" | "espera" | "respondida" | "terminada" | "unida";
/** Se deduce de los hechos. La duda y el responsable son dimensiones aparte. */
export function situation(c: Case): Situation {
  if (c.same) return "unida";
  const last = timeline(c)
    .filter((e) => !e.void && ["H2", "Novedad", "Cierre"].includes(e.kind))
    .at(-1);
  if (last?.kind === "Cierre") return "terminada";
  if (!answer(c)) return "responder";
  if (last?.kind !== "Novedad") return "respondida";
  const step = last.detail.split(" · ")[0];
  return step === steps.wrote || step === steps.todo
    ? "toca"
    : step === steps.waiting
      ? "espera"
      : "respondida";
}
export const situationText: Record<Situation, string> = {
  responder: "Sin respuesta",
  toca: "Te toca a vos",
  espera: "Esperando al interesado",
  respondida: "Respondida",
  terminada: "Terminada",
  unida: "Unida a otra",
};
export function outcome(c: Case) {
  const valid = timeline(c).filter((e) => !e.void);
  if (situation(c) === "terminada")
    return valid.filter((e) => e.kind === "Cierre").at(-1)!.detail;
  return valid.some((e) => e.kind === "Novedad" && e.detail === steps.visit)
    ? steps.visit
    : undefined;
}
export const group = (c: Case) =>
  ({ responder: 0, toca: 1, espera: 1, respondida: 1, terminada: 2, unida: 2 })[
    situation(c)
  ];
/** Quien la recibió o derivó puede volver a encontrarla. */
export const involves = (c: Case, role: string) =>
  c.owner === role || c.events.some((e) => e.by === role);
export const lastMove = (c: Case) =>
  Math.max(
    ...c.events
      .filter((e) => !e.void && !["Corrección", "Control"].includes(e.kind))
      .map((e) => e.at ?? fromInput(dayOf(e) + "T00:00")),
  );

/** Coherencia temporal de toda la ficha, después de agregar o corregir. */
export function inconsistency(c: Case): string | undefined {
  const [start, ...rest] = c.events;
  const now = { at: clock() };
  if (precedes(now, start))
    return "La llegada todavía no ocurrió. Revisá la fecha y la hora.";
  const h2 = answer(c);
  const h2At = h2 ? c.events.indexOf(h2) : -1;
  let pass: Hit | undefined;
  for (const e of rest) {
    if (
      e.void ||
      !["Acuse", "Pase", "H2", "Novedad", "Cierre"].includes(e.kind)
    )
      continue;
    const name = "«" + eventName(e) + "»";
    if (precedes(now, e))
      return name + " todavía no ocurrió. Revisá la fecha y la hora.";
    if (precedes(e, start))
      return (
        name + " quedaría antes de la llegada (" + when(start, now.at) + ")."
      );
    if (e.kind === "Pase") {
      if (pass && precedes(e, pass))
        return "Los pases quedarían en otro orden.";
      pass = e;
    }
    if (!h2 || e === h2) continue;
    const index = c.events.indexOf(e);
    if (e.kind === "Pase" && index < h2At && precedes(h2, e))
      return (
        "La primera atención quedaría antes del pase (" + when(e, now.at) + ")."
      );
    const wrote = e.detail.startsWith(steps.wrote);
    if (
      ["Pase", "Novedad", "Cierre"].includes(e.kind) &&
      index > h2At &&
      !wrote &&
      precedes(e, h2)
    )
      return (
        name +
        " quedaría antes de la primera atención (" +
        when(h2, now.at) +
        ")."
      );
  }
}
export function eventName(e: Hit) {
  if (e.kind === "Novedad") return e.detail.split(" · ")[0];
  return {
    Arribo: "Consulta recibida",
    Acuse: "Saludo o aviso",
    Pase: "Consulta derivada",
    H2: "Primera atención",
    Cierre: "Atención terminada",
    Revisión: "Para revisar",
    Aclaración: "Revisión completada",
    Corrección: "Datos corregidos",
    Control: "Seguía sin respuesta",
  }[e.kind];
}
export const title = (c: Case) =>
  c.type === "Sin determinar"
    ? "Búsqueda general"
    : c.type + (c.zone === "Sin determinar" ? "" : " en " + c.zone);
/** La seña manda: es lo que la persona eligió para reconocerla. */
export const nameOf = (c: Case) => c.ref || title(c);
export function seed(now = clock()): State {
  function create(
    id: string,
    type: string,
    zone: string,
    op: string,
    channel: string,
    ago: number,
    owner = roles[0],
    doubt?: string,
  ): Case {
    const at = now - ago * minute;
    const events = [{ ...hit("Arribo", at, owner, channel), saved: at }];
    if (doubt) events.push({ ...hit("Revisión", at, owner, doubt), saved: at });
    return { id, uid: newId(), owner, type, zone, op, events, doubt };
  }
  const resolved = create("AS-047", "Casa", "Tolosa", "Venta", channels[3], 95);
  resolved.events.push({
    ...hit("H2", now - 76 * minute, roles[0], actions[1] + " · Teléfono"),
    saved: now - 75 * minute,
  });
  // Continúa desde ayer: ya tuvo primera atención y se espera al interesado.
  const ongoing = create(
    "AS-045",
    "PH",
    "Tolosa",
    "Alquiler",
    channels[0],
    1500,
  );
  ongoing.ref = "Con patio, aviso 4512";
  ongoing.events.push(
    {
      ...hit(
        "H2",
        now - 1470 * minute,
        roles[0],
        actions[0] + " · " + channels[0],
      ),
      saved: now - 1470 * minute,
    },
    {
      ...hit("Novedad", now - 1440 * minute, roles[0], steps.waiting),
      saved: now - 1440 * minute,
    },
  );
  return {
    days: {},
    cases: [
      create("AS-052", "Departamento", "La Plata", "Alquiler", channels[0], 8),
      create("AS-051", "Casa", "City Bell", "Venta", channels[2], 21),
      create("AS-050", "PH", "Gonnet", "Alquiler", channels[3], 42),
      create("AS-049", "Terreno", "Villa Elisa", "Venta", channels[0], 75),
      create(
        "AS-048",
        "Casa",
        "City Bell",
        "Venta",
        channels[2],
        83,
        roles[0],
        doubts[0],
      ),
      resolved,
      create(
        "AS-046",
        "Local",
        "La Plata",
        "Alquiler",
        channels[1],
        35,
        roles[1],
      ),
      ongoing,
    ],
  };
}
