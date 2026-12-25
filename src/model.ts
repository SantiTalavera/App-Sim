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
  kind: "Arribo" | "Acuse" | "Pase" | "H2" | "Revisión" | "Aclaración";
  saved: number;
  by: string;
  detail: string;
};
export type Case = {
  id: string;
  owner: string;
  type: string;
  zone: string;
  op: string;
  events: Hit[];
  doubt?: string;
};
export type State = { cases: Case[]; days: Record<string, string> };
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
export const answer = (c: Case) => c.events.find((e) => e.kind === "H2");
export function timeline(c: Case) {
  if (c.events.some((e) => e.at === null)) return c.events;
  return [...c.events].sort((a, b) => a.at! - b.at!);
}
export const group = (c: Case) => (c.doubt ? 1 : answer(c) ? 2 : 0);
export const title = (c: Case) =>
  c.type === "Sin determinar"
    ? "Búsqueda general"
    : c.type + (c.zone === "Sin determinar" ? "" : " en " + c.zone);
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
    return { id, owner, type, zone, op, events, doubt };
  }
  const resolved = create("AS-047", "Casa", "Tolosa", "Venta", channels[3], 95);
  resolved.events.push({
    ...hit("H2", now - 76 * minute, roles[0], actions[1] + " · Teléfono"),
    saved: now - 75 * minute,
  });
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
    ],
  };
}
export const key = "app-sim.prototipo.v1";
export function load(): State {
  try {
    const json = localStorage.getItem(key);
    if (json) return JSON.parse(json);
  } catch {
    /* Modo sin persistencia */
  }
  return seed();
}
