// Lo que sale del teléfono para el estudio: hechos, horas y cobertura.
// Nunca la seña ni nada que la persona haya escrito con sus palabras.
import {
  arrivedOn,
  dayOf,
  fromInput,
  local,
  minute,
  oldId,
  readDay,
  timeline,
  type Case,
  type Day,
  type Hit,
  type Moment,
  type State,
} from "./model";

export type Package = {
  app: "app-sim";
  version: 1;
  made: number;
  cases: Case[];
  days: Record<string, Day>;
};

/** Copia sin señas. Las correcciones de datos no arrastran la anterior. */
export function pack({ cases, days }: State): Package {
  return {
    app: "app-sim",
    version: 1,
    made: Date.now(),
    cases: cases.map(({ ref: _, ...c }) => ({
      ...c,
      events: c.events.map((e) =>
        e.changes
          ? { ...e, changes: e.changes.filter((x) => x.field !== "Seña") }
          : e,
      ),
    })),
    days: Object.fromEntries(
      Object.entries(days).map(([k, d]) => [k, readDay(d)!]),
    ),
  };
}
export function unpack(text: string): Package | undefined {
  try {
    const p = JSON.parse(text);
    return p.app === "app-sim" && Array.isArray(p.cases) ? p : undefined;
  } catch {
    return;
  }
}

// Una corrección puede convertir una respuesta en saludo: es el mismo hecho.
const family = (e: Hit) => (e.kind === "Acuse" ? "H2" : e.kind);
const sameHit = (a: Hit, b: Hit) =>
  family(a) === family(b) && a.saved === b.saved && a.by === b.by;
/** Une archivos de varios teléfonos. Una ficha derivada sigue siendo una. */
export function merge(packs: Package[]): State {
  const cases = new Map<string, Case>();
  const days: Record<string, Day> = {};
  for (const p of [...packs].sort((a, b) => a.made - b.made)) {
    for (const c of p.cases) {
      const id = c.uid ?? oldId(c);
      const old = cases.get(id);
      if (!old) {
        cases.set(id, c);
        continue;
      }
      // La copia con más correcciones es la vigente; se suma lo que no tenía.
      const fixes = (x: Case) =>
        x.events.filter((e) => e.kind === "Corrección").length;
      const [base, extra] = fixes(old) > fixes(c) ? [old, c] : [c, old];
      const events = [...base.events];
      for (const e of extra.events)
        if (!base.events.some((b) => sameHit(b, e)))
          events.push(
            e.of === undefined
              ? e
              : {
                  ...e,
                  of: events.findIndex((x) => sameHit(x, extra.events[e.of!])),
                },
          );
      const pass = events
        .filter((e) => e.kind === "Pase" && !e.void)
        .sort((a, b) => a.saved - b.saved)
        .at(-1);
      cases.set(id, {
        ...base,
        same: base.same ?? extra.same,
        owner: pass ? pass.detail.replace(/^A /, "") : base.owner,
        events,
      });
    }
    for (const [k, d] of Object.entries(p.days))
      if (!days[k] || days[k].saved <= d.saved) days[k] = d;
  }
  return { cases: [...cases.values()], days };
}

/** Si dos teléfonos anotaron respuestas distintas, vale la que ocurrió antes. */
const answer = (c: Case) => timeline(c).find((e) => e.kind === "H2" && !e.void);
const h2All = (c: Case) => c.events.filter((e) => e.kind === "H2" && !e.void);
/** Seis situaciones distintas para el análisis. La app no las pregunta así. */
export function observation(c: Case): string {
  const h2 = answer(c);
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
      const h2 = answer(c);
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
        recibio: first.by,
        responsable: c.owner,
        canal: first.detail,
        operacion: c.op,
        inmueble: c.type,
        zona: c.zone,
        llegada: stamp(first),
        precision_llegada: precision(first),
        dia: names[weekday(dayOf(first))],
        fuera_de_horario: officeHours(first),
        estado: state,
        respuesta: stamp(h2),
        precision_respuesta: precision(h2),
        respondio: h2?.by ?? "",
        accion: action,
        canal_respuesta: via,
        demora_min: gap(first, h2),
        // Solo es una cota si alguien comprobó que seguía sin respuesta.
        cota_min: state === "Sin respuesta comprobada" ? gap(first, check) : "",
        ultimo_control: stamp(check),
        saludo_previo_min: gap(
          first,
          valid.find((e) => e.kind === "Acuse"),
        ),
        derivaciones: passes.length,
        hasta_derivar_min: gap(first, before.at(0)),
        desde_ultima_derivacion_min: gap(before.at(-1), h2),
        respuestas_en_conflicto: h2All(c).length > 1 ? "sí" : "",
        duda: c.doubt ?? "",
        correcciones: c.events.filter((e) => e.kind === "Corrección").length,
        forma_de_carga: first.how ?? "",
        cargada_despues_min: gap(first, { at: first.saved }),
      };
    });
}
export function hits({ cases }: State): Row[] {
  return cases.flatMap((c) =>
    c.events.map((e, n) => ({
      episodio: c.uid ?? oldId(c),
      codigo: c.id,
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
  ausente: "No atendió ese día",
};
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
      return {
        cuenta: who,
        dia: day,
        revision: d ? reviews[d.review] : "Sin cierre",
        contadas: d?.count ?? "",
        cargadas: loaded,
        faltan: d?.count === undefined ? "" : Math.max(0, d.count - loaded),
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
export function ticket(c: Case, text: string) {
  const { doubt: _, ...plain } = c;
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
    return good ? c : undefined;
  } catch {
    return;
  }
}
