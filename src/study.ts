// Tablas del estudio: consultas, hechos y cobertura. Nunca la seña ni nada que
// la persona haya escrito con sus palabras. También el aviso de derivación.
import {
  arrivedOn,
  dayOf,
  fromInput,
  local,
  minute,
  oldId,
  precedes,
  readDay,
  timeline,
  type Case,
  type Day,
  type Hit,
  type Moment,
  type Origin,
  type State,
} from "./model";
import { replies } from "./merge";

/** Situaciones distintas para el análisis. La app no las pregunta así. */
export function observation(c: Case): string {
  const { h2, options } = replies(c);
  if (options.length) return "Respuestas en conflicto";
  if (h2)
    return h2.at !== null && c.events[0].at !== null
      ? "Respuesta con hora"
      : "Respuesta sin hora confiable";
  const valid = timeline(c).filter((e) => !e.void);
  const end = valid
    .filter((e) => e.kind === "Cierre" || e.kind === "Novedad")
    .at(-1);
  if (end?.kind === "Cierre")
    return (
      {
        "Desistió y lo dijo": "Desistió sin respuesta",
        "Decidimos no atenderla": "Se decidió no atender",
      }[end.detail] ?? "Terminada sin respuesta"
    );
  if (c.doubt === "Seguimiento incompleto") return "Seguimiento perdido";
  return lastCheck(c) ? "Sin respuesta comprobada" : "Sin respuesta registrada";
}
export const lastCheck = (c: Case) =>
  c.events.filter((e) => e.kind === "Control" && !e.void).at(-1);

const gap = (a?: Moment, b?: Moment) =>
  a && b && a.at !== null && b.at !== null && b.at >= a.at
    ? Math.round((b.at - a.at) / minute)
    : "";
const stamp = (m?: Moment) =>
  !m ? "" : m.at === null ? m.day : local(m.at).replace("T", " ");
const precision = (m?: Moment) =>
  !m
    ? ""
    : m.at !== null
      ? "minuto"
      : m.reason.startsWith("Aproximada")
        ? "aproximada"
        : "solo fecha";
const names = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
const weekday = (day: string) => new Date(day + "T00:00:00Z").getUTCDay();
/** Horario administrativo de referencia. No es la disponibilidad de nadie. */
function officeHours(m: Moment) {
  if (m.at === null) return "";
  const n = weekday(dayOf(m));
  const h = Number(local(m.at).slice(11, 13));
  return n > 0 && n < 6 && h >= 9 && h < 17 ? "no" : "sí";
}

/** Lo que impide usar la fila tal como está. Vacío si no hay nada pendiente. */
function toReview(c: Case, disputed: boolean, unsafe: boolean) {
  const start = c.events[0];
  const { h2 } = replies(c);
  return [
    ...(disputed ? ["Respuestas con horas distintas"] : []),
    ...(c.issues ?? []).map(
      (i) =>
        i.text + (i.values ? " (" + i.values.map(stamp).join(" / ") + ")" : ""),
    ),
    ...(!unsafe && h2 && precedes(h2, start)
      ? ["La respuesta figura antes que la llegada"]
      : []),
    ...(c.doubt ? [c.doubt] : []),
  ].join(" | ");
}
type Row = Record<string, string | number>;
export function episodes({ cases }: State): Row[] {
  return cases
    .filter((c) => !c.same)
    .sort(
      (a, b) =>
        (a.events[0].at ?? fromInput(dayOf(a.events[0]) + "T00:00")) -
        (b.events[0].at ?? fromInput(dayOf(b.events[0]) + "T00:00")),
    )
    .map((c) => {
      const first = c.events[0];
      const { h2: found, options } = replies(c);
      // Una hora en disputa no puede salir como si estuviera decidida.
      const unsafe =
        options.length > 0 ||
        !!c.issues?.some((i) =>
          i.values?.some((e) => ["Arribo", "H2", "Acuse"].includes(e.kind)),
        );
      const h2 = unsafe ? undefined : found;
      const start = c.issues?.some((i) =>
        i.values?.some((e) => e.kind === "Arribo"),
      )
        ? undefined
        : first;
      const valid = timeline(c).filter((e) => !e.void);
      const passes = valid.filter((e) => e.kind === "Pase");
      const before = passes.filter(
        (p) => !h2 || c.events.indexOf(p) < c.events.indexOf(h2),
      );
      const state = observation(c);
      const check = lastCheck(c);
      const [action = "", via = ""] = h2?.detail.split(" · ") ?? [];
      return {
        episodio: c.uid ?? oldId(c),
        codigo: c.id,
        origen: c.origin ?? "desconocido",
        recibio: first.by,
        responsable: c.owner,
        canal: first.detail,
        operacion: c.op,
        inmueble: c.type,
        zona: c.zone,
        llegada: stamp(start),
        precision_llegada: precision(start),
        dia: names[weekday(dayOf(first))],
        fuera_de_horario: start ? officeHours(start) : "",
        estado: state,
        respuesta: stamp(h2),
        precision_respuesta: precision(h2),
        respondio: h2?.by ?? "",
        accion: action,
        canal_respuesta: via,
        demora_min: gap(first, h2),
        // Solo es una cota si alguien comprobó que seguía sin respuesta.
        cota_min: state === "Sin respuesta comprobada" ? gap(start, check) : "",
        ultimo_control: stamp(check),
        saludo_previo_min: gap(
          start,
          valid.find((e) => e.kind === "Acuse"),
        ),
        derivaciones: passes.length,
        hasta_derivar_min: gap(start, before.at(0)),
        desde_ultima_derivacion_min: gap(before.at(-1), h2),
        respuestas_en_conflicto: options.length ? "sí" : "",
        respuestas_posibles: options
          .map((e) => stamp(e) + " (" + e.by + ")")
          .join(" | "),
        demoras_posibles: options.map((e) => gap(start, e)).join(" | "),
        revisar: toReview(c, options.length > 0, unsafe),
        duda: c.doubt ?? "",
        correcciones: c.events.filter((e) => e.kind === "Corrección").length,
        forma_de_carga: first.how ?? "",
        cargada_despues_min: gap(start, { at: first.saved }),
      };
    });
}
export function hits({ cases }: State): Row[] {
  return cases.flatMap((c) =>
    c.events.map((e, n) => ({
      episodio: c.uid ?? oldId(c),
      codigo: c.id,
      origen: c.origin ?? "desconocido",
      unida_a: c.same ?? "",
      n: n + 1,
      hecho: e.kind,
      cuando: stamp(e),
      precision: precision(e),
      quien: e.by,
      detalle: e.detail,
      anulado: e.void ? "sí" : "",
      corrige: e.of === undefined ? "" : e.of + 1,
      cambios: (e.changes ?? [])
        .map((x) => x.field + ": " + x.before + " → " + x.after)
        .join(" | "),
      cargado: stamp({ at: e.saved }),
      forma: e.how ?? "",
    })),
  );
}
const reviews = {
  todo: "Revisó todo",
  parte: "Revisó una parte",
  no: "No pudo revisar",
  libre: "No trabajó ese día",
  // De versiones anteriores: no distinguía franco de día sin responder.
  ausente: "No atendió ese día (sin aclarar)",
};
/** Contado contra cargado. Una diferencia pide mirar; no prueba un olvido. */
export function matching(d: Day | undefined, loaded: number) {
  if (!d) return "Sin cierre";
  if (d.count === undefined) return "Sin conteo";
  if (loaded > d.count) return "Más cargadas que contadas";
  if (loaded < d.count) return "Menos cargadas que contadas";
  return d.loaded !== undefined && d.loaded !== d.count
    ? "Coincide, con cambios posteriores"
    : "Coincide";
}
/** Un renglón por cuenta y día. Sin cierre no es «cero consultas». */
export function coverage({ cases, days }: State): Row[] {
  const split = (k: string) => [k.slice(0, -10), k.slice(-10)];
  const keys = new Set([
    ...Object.keys(days),
    ...cases
      .filter((c) => !c.same)
      .map((c) => c.events[0].by + dayOf(c.events[0])),
  ]);
  return [...keys]
    .map(split)
    .sort((a, b) => a[1].localeCompare(b[1]) || a[0].localeCompare(b[0]))
    .map(([who, day]) => {
      const d = readDay(days[who + day]);
      const loaded = arrivedOn(cases, who, day).length;
      const counted = d?.count;
      const then = d?.loaded;
      const versions = [...(d?.before ?? []), ...(d ? [d] : [])];
      return {
        cuenta: who,
        dia: day,
        revision: d ? reviews[d.review] : "Sin cierre",
        contadas: counted ?? "",
        cargadas_al_cerrar: then ?? "",
        cargadas: loaded,
        diferencia_al_cerrar:
          counted === undefined || then === undefined ? "" : then - counted,
        diferencia: counted === undefined ? "" : loaded - counted,
        situacion: matching(d, loaded),
        cierres: versions.length,
        contadas_antes: versions
          .slice(0, -1)
          .map((x) => x.count ?? "-")
          .join(" | "),
        cerrado: d?.saved ? stamp({ at: d.saved }) : "",
      };
    });
}
/** CSV para Excel en español: punto y coma, y sin fórmulas activas. */
export function csv(rows: Row[]) {
  if (!rows.length) return "";
  const cell = (v: string | number) => {
    const t = String(v).replace(/^([=+@-])/, "'$1");
    return /[;"\n]/.test(t) ? '"' + t.replaceAll('"', '""') + '"' : t;
  };
  return (
    "\ufeff" +
    [Object.keys(rows[0]), ...rows.map((r) => Object.values(r))]
      .map((r) => r.map(cell).join(";"))
      .join("\r\n")
  );
}

/** Aviso para que quien recibe una derivación no tenga que cargarla de nuevo. */
const mark = "APPSIM1.";
export function ticket(c: Case, text: string, origin: Origin) {
  const { doubt: _, ...rest } = c;
  const plain = { ...rest, origin: c.origin ?? origin };
  const bytes = new TextEncoder().encode(JSON.stringify(plain));
  const code = btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
  return (
    text +
    "\n\nPara recibirla, copiá este mensaje y pegalo en App-Sim.\n" +
    mark +
    code
  );
}
const isHit = (e: Hit) =>
  !!e &&
  typeof e.kind === "string" &&
  typeof e.detail === "string" &&
  typeof e.by === "string" &&
  Number.isFinite(e.saved) &&
  (Number.isFinite(e.at) || (e.at === null && /^\d{4}-\d\d-\d\d$/.test(e.day)));
export function readTicket(text: string): Case | undefined {
  const code = text.match(/APPSIM1\.([\w-]+)/)?.[1];
  if (!code) return;
  try {
    const raw = atob(code.replaceAll("-", "+").replaceAll("_", "/"));
    const c: Case = JSON.parse(
      new TextDecoder().decode(Uint8Array.from(raw, (x) => x.charCodeAt(0))),
    );
    const good =
      [c.id, c.uid, c.owner, c.op, c.type, c.zone].every(
        (x) => typeof x === "string",
      ) &&
      Array.isArray(c.events) &&
      c.events.length > 0 &&
      c.events.every(isHit) &&
      c.events[0].kind === "Arribo";
    // Los avisos anteriores no decían de qué lista salieron.
    return good ? { ...c, origin: c.origin ?? "desconocido" } : undefined;
  } catch {
    return;
  }
}
