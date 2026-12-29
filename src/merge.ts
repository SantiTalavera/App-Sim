// Archivos del estudio: qué sale de cada teléfono y cómo se vuelven a juntar.
// Manda la historia, no la fecha del archivo: una copia que contiene todos los
// hechos de otra es posterior. Si dos copias cambiaron cada una por su lado,
// se conservan las dos versiones y queda una marca para revisar.
import {
  dayOf,
  eventName,
  hit,
  oldId,
  readDay,
  timeline,
  type Case,
  type Day,
  type Hit,
  type Issue,
  type Origin,
  type State,
} from "./model";

export type Package = {
  app: "app-sim";
  version: 1 | 2;
  made: number;
  origin: Origin;
  cases: Case[];
  days: Record<string, Day>;
};

const joined = "Es la misma que ";
const apart = "No era la misma que ";
/** El código AS se repite en cada teléfono: afuera, todo se nombra por `uid`. */
function named(cases: Case[]) {
  const uid = new Map(cases.map((c) => [c.id, c.uid ?? oldId(c)]));
  const known = new Set(uid.values());
  const of = (code: string) =>
    known.has(code) ? code : (uid.get(code) ?? code);
  return cases.map((c) => ({
    ...c,
    uid: c.uid ?? oldId(c),
    ...(c.same ? { same: of(c.same) } : {}),
    events: c.events.map((e) =>
      e.kind !== "Aclaración" || e.main !== undefined
        ? e
        : e.detail.startsWith(joined)
          ? { ...e, main: of(e.detail.slice(joined.length)) }
          : e.detail.startsWith(apart)
            ? { ...e, main: "" }
            : e,
    ),
  }));
}

/** Copia sin señas. Las correcciones de datos no arrastran la anterior. */
export function pack({ cases, days }: State, origin: Origin): Package {
  return {
    app: "app-sim",
    version: 2,
    made: Date.now(),
    origin,
    cases: named(cases).map(({ ref: _, ...c }) => ({
      ...c,
      origin: c.origin ?? origin,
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
    if (p.app !== "app-sim" || !Array.isArray(p.cases)) return;
    // La primera versión del archivo no decía si eran ejemplos.
    const origin: Origin = p.origin ?? "desconocido";
    const cases = named(p.cases).map((c) => ({
      ...c,
      origin: c.origin ?? origin,
    }));
    return { ...p, origin, cases, days: p.days ?? {} };
  } catch {
    return;
  }
}

/** Identidad de cada hecho. Corregirlo no la cambia; dos iguales se numeran. */
function keysOf(c: Case) {
  const seen = new Map<string, number>();
  return c.events.map((e) => {
    // Una corrección puede convertir una respuesta en saludo: es el mismo hecho.
    const kind = e.kind === "Acuse" ? "H2" : e.kind;
    const base = [kind, e.by, e.saved].join("|");
    const n = seen.get(base) ?? 0;
    seen.set(base, n + 1);
    return base + "|" + n;
  });
}
type Copy = { c: Case; keys: string[]; has: Set<string> };
const copyOf = (c: Case): Copy => {
  const keys = keysOf(c);
  return { c, keys, has: new Set(keys) };
};
const within = (a: Set<string>, b: Set<string>) =>
  [...a].every((k) => b.has(k));
/** Texto comparable: el orden de los campos no hace distinto a un dato. */
const text = (v: unknown) =>
  JSON.stringify(v, (_, x) =>
    x && typeof x === "object" && !Array.isArray(x)
      ? Object.fromEntries(Object.entries(x).sort())
      : x,
  );

/** Las copias que ninguna otra contiene. El resultado no depende del orden. */
function latest(list: Case[]): Copy[] {
  const copies = [...new Map(list.map((c) => [text(c), copyOf(c)]))]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([, x]) => x);
  return copies.filter(
    (a, i) =>
      !copies.some(
        (b, j) =>
          a !== b &&
          within(a.has, b.has) &&
          // Misma historia: queda la que conserva la duda, o la primera. Si los
          // hechos no son iguales, siguen las dos y se avisa.
          (b.has.size > a.has.size ||
            (text(a.c.events) === text(b.c.events) &&
              (!!b.c.doubt === !!a.c.doubt ? j < i : !!b.c.doubt))),
      ),
  );
}
/** Decisiones que ninguna copia muestra reemplazadas por otra posterior. */
function standing(copies: Copy[], test: (e: Hit) => boolean): Hit[] {
  const found = new Map<string, Hit>();
  const past = new Set<string>();
  for (const { c, keys } of copies) {
    const own = keys.filter((k, i) => {
      if (!test(c.events[i])) return false;
      found.set(k, c.events[i]);
      return true;
    });
    own.slice(0, -1).forEach((k) => past.add(k));
  }
  return [...found].filter(([k]) => !past.has(k)).map(([, e]) => e);
}

function combine(copies: Copy[]): Case {
  const doubt = standing(
    copies,
    (e) => ["Revisión", "Aclaración"].includes(e.kind) && e.detail !== reviewed,
  ).find((e) => e.kind === "Revisión")?.detail;
  if (copies.length === 1)
    return { ...copies[0].c, doubt: copies[0].c.doubt ?? doubt };
  const issues: Issue[] = copies.flatMap(({ c }) => c.issues ?? []);
  /** El valor con más correcciones encima; si hay dos ramas, se avisa. */
  function pick<T>(
    versions: { value: T; fixes: Set<string>; at: number }[],
    clash: (values: T[]) => void,
  ) {
    const top = versions.filter(
      (a) =>
        !versions.some(
          (b) => b.fixes.size > a.fixes.size && within(a.fixes, b.fixes),
        ),
    );
    const values = [
      ...new Map(top.map((v) => [text(v.value), v.value])).values(),
    ];
    if (values.length > 1) clash(values);
    return top.reduce((a, b) =>
      b.at > a.at || (b.at === a.at && text(b.value) > text(a.value)) ? b : a,
    ).value;
  }
  const fixesOn = ({ c, keys }: Copy, target?: string) => {
    const found = keys.filter((_, i) => {
      const e = c.events[i];
      return (
        e.kind === "Corrección" &&
        (target === undefined ? e.of === undefined : keys[e.of!] === target)
      );
    });
    return {
      fixes: new Set(found),
      at: Math.max(0, ...found.map((k) => Number(k.split("|")[2]))),
    };
  };
  const all = [...new Set(copies.flatMap((x) => x.keys))];
  const where = new Map<string, string>();
  const events = all.map((k) => {
    const holders = copies.filter((x) => x.has.has(k));
    const e = pick(
      holders.map((x) => ({
        value: x.c.events[x.keys.indexOf(k)],
        ...fixesOn(x, k),
      })),
      (values) =>
        values[0].kind !== "Corrección" &&
        issues.push({
          about: "hecho",
          text:
            "«" +
            eventName(values[0]) +
            "» se corrigió distinto en dos teléfonos",
          values,
          of: all.indexOf(k),
        }),
    );
    if (e.of !== undefined) {
      const from = holders[0];
      where.set(k, from.keys[from.c.events[from.keys.indexOf(k)].of!]);
    }
    // En un mismo instante manda el orden en que se cargaron.
    const n = Math.min(...holders.map((x) => x.keys.indexOf(k)));
    return { k, e, n };
  });
  events.sort(
    (a, b) =>
      Number(b.e.kind === "Arribo") - Number(a.e.kind === "Arribo") ||
      a.e.saved - b.e.saved ||
      a.n - b.n ||
      (a.k < b.k ? -1 : 1),
  );
  const order = events.map((x) => x.k);
  for (const i of issues)
    if (i.about === "hecho" && !copies.some((x) => x.c.issues?.includes(i)))
      i.of = order.indexOf(all[i.of!]);
  const data = pick(
    copies.map((x) => ({
      value: { op: x.c.op, type: x.c.type, zone: x.c.zone },
      ...fixesOn(x),
    })),
    () =>
      issues.push({
        about: "datos",
        text: "Operación, inmueble o zona se corrigieron distinto en dos teléfonos",
      }),
  );
  const links = [
    ...new Set(
      standing(copies, (e) => e.main !== undefined).map((e) => e.main!),
    ),
  ];
  if (links.length > 1)
    issues.push({
      about: "union",
      text: "Dos teléfonos decidieron distinto si es la misma que otra consulta",
      mains: links,
    });
  const passes = events.filter(({ e }) => e.kind === "Pase" && !e.void);
  const base = copies[0].c;
  return {
    id: base.id,
    uid: base.uid,
    origin: base.origin,
    ...data,
    owner:
      passes.at(-1)?.e.detail.replace(/^A /, "") ??
      copies.map((x) => x.c.owner).sort()[0],
    events: events.map(({ k, e }) =>
      where.has(k) ? { ...e, of: order.indexOf(where.get(k)!) } : e,
    ),
    // Ante la contradicción siguen siendo dos: unir de más pierde un arribo.
    same: links.length === 1 && links[0] ? links[0] : undefined,
    doubt,
    ...(issues.length
      ? { issues: [...new Map(issues.map((i) => [text(i), i])).values()] }
      : {}),
  };
}

const plainDay = ({ before: _, ...d }: Day) => d;
/** Cierres del mismo día en varios archivos: se conservan todas las versiones. */
function combineDays(list: Day[]): Day {
  const all = [
    ...new Map(
      list
        .flatMap((d) => [...(d.before ?? []), plainDay(d)])
        .map((d) => [text([d.saved, d.review, d.count]), d]),
    ).values(),
  ].sort((a, b) => a.saved - b.saved || (text(a) < text(b) ? -1 : 1));
  const before = all.slice(0, -1);
  return { ...all.at(-1)!, ...(before.length ? { before } : {}) };
}

/** Une archivos de varios teléfonos. Repetirlos o cambiar el orden da igual. */
export function merge(packs: Package[]): State {
  const cases = new Map<string, Case[]>();
  const days = new Map<string, Day[]>();
  const add = <T>(map: Map<string, T[]>, k: string, v: T) =>
    map.set(k, [...(map.get(k) ?? []), v]);
  for (const p of packs) {
    for (const c of p.cases) add(cases, c.uid!, c);
    for (const [k, d] of Object.entries(p.days)) add(days, k, d);
  }
  const list = [...cases.values()].map((copies) => combine(latest(copies)));
  return {
    cases: rooted(list).sort((a, b) => (a.uid! < b.uid! ? -1 : 1)),
    days: Object.fromEntries(
      [...days].sort().map(([k, d]) => [k, combineDays(d)]),
    ),
  };
}
/** Cada grupo de fichas unidas aporta un arribo: ni cero ni dos. */
function rooted(cases: Case[]): Case[] {
  const by = new Map(cases.map((c) => [c.uid!, c]));
  const start = (c: Case) => c.events[0].at ?? Number.MAX_SAFE_INTEGER;
  return cases.map((c) => {
    if (!c.same) return c;
    const path = [c];
    for (let next = by.get(c.same); next; next = by.get(next.same ?? "")) {
      if (path.includes(next)) {
        // A unida a B y B unida a A: cuenta la que llegó primero.
        const ring = path.slice(path.indexOf(next));
        const main = ring.reduce((a, b) =>
          start(b) < start(a) || (start(b) === start(a) && b.uid! < a.uid!)
            ? b
            : a,
        );
        return { ...c, same: c === main ? undefined : main.uid };
      }
      path.push(next);
    }
    const end = path.at(-1)!;
    if (end === c || end.same)
      return {
        ...c,
        same: undefined,
        issues: [
          ...(c.issues ?? []),
          {
            about: "union" as const,
            text: "Está unida a una consulta que no vino en estos archivos",
          },
        ],
      };
    return { ...c, same: end.uid };
  });
}

/** Respuestas vigentes. Más de una hora distinta es un desacuerdo. */
export function replies(c: Case): { h2?: Hit; options: Hit[] } {
  const valid = timeline(c).filter((e) => e.kind === "H2" && !e.void);
  const timed = valid.filter((e) => e.at !== null);
  const rival = [...new Map(timed.map((e) => [e.at, e])).values()];
  const days = new Set(valid.map(dayOf));
  // Una con hora y otra sin hora del mismo día cuentan el mismo hecho.
  if (rival.length < 2 && days.size < 2)
    return { h2: rival[0] ?? valid[0], options: [] };
  return { options: rival.length > 1 ? rival : valid };
}

/** El equipo eligió cuál fue la primera. La otra queda anulada y a la vista. */
export function settleReply(c: Case, chosen: Hit): Case {
  const events = [...c.events];
  c.events.forEach((e, i) => {
    if (e.kind !== "H2" || e.void || e === chosen) return;
    if (e.at !== null && e.at === chosen.at) return;
    events[i] = { ...e, void: true };
    events.push({
      ...hit("Corrección", Date.now(), "Equipo", "No fue la primera respuesta"),
      saved: Date.now() + events.length,
      of: i,
      changes: [{ field: "Vigencia", before: "Vigente", after: "Anulado" }],
    });
  });
  return { ...c, events };
}
const reviewed = "Revisado al unir archivos";
/** El equipo revisó un desacuerdo y eligió una versión. */
export function settle(c: Case, issue: Issue, choice?: Hit | string): Case {
  const rest = c.issues?.filter((i) => i !== issue);
  const events = [...c.events];
  if (issue.about === "hecho" && issue.of !== undefined && choice)
    events[issue.of] = choice as Hit;
  events.push(
    issue.about === "union"
      ? {
          ...hit("Aclaración", Date.now(), "Equipo", reviewed),
          main: choice as string,
        }
      : {
          ...hit("Corrección", Date.now(), "Equipo", reviewed),
          ...(issue.of === undefined ? {} : { of: issue.of }),
          changes: [],
        },
  );
  return {
    ...c,
    events,
    issues: rest?.length ? rest : undefined,
    ...(issue.about === "union"
      ? { same: (choice as string) || undefined }
      : {}),
  };
}
