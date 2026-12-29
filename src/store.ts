// Dónde se guarda. Los ejemplos y la práctica viven en claves distintas:
// cambiar de uno a otro no borra ni mezcla nada.
import { oldId, seed, type Origin, type State } from "./model";

/** Preferencias de este teléfono. Nunca se envían con los datos. */
const own = "app-sim.preferencias.v1";
type Preferences = {
  role?: string;
  /** Cómo figura quien usa este teléfono en sus propios chats. */
  name?: string;
  space?: Space;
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

export type Space = "ejemplos" | "practica" | "anteriores";
const keys: Record<Space, string> = {
  ejemplos: "app-sim.ejemplos.v1",
  practica: "app-sim.practica.v1",
  // Hasta la versión 04 había una sola lista: ejemplos y cargas mezcladas.
  anteriores: "app-sim.prototipo.v1",
};
export const spaceNames: Record<Space, string> = {
  ejemplos: "Ejemplos",
  practica: "Práctica",
  anteriores: "Registros anteriores",
};
export const originOf = (s: Space): Origin =>
  s === "anteriores" ? "desconocido" : s;
export const keyOf = (s: Space) => keys[s];
const copyOf = (s: Space, what: "ilegible" | "respaldo") =>
  keys[s].replace("v1", what);

function read(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
export const hasOld = () => !!read(keys.anteriores);

let space: Space | undefined;
export function currentSpace(): Space {
  if (space) return space;
  const last = preferences().space;
  space =
    last && last in keys && (last !== "anteriores" || hasOld())
      ? last
      : hasOld()
        ? "anteriores"
        : "ejemplos";
  return space;
}
export function enter(next: Space) {
  space = next;
  prefer({ space: next });
}
/** Los borradores de versiones anteriores no tenían prefijo. */
export const draftSpace = () =>
  currentSpace() === "anteriores" ? "" : currentSpace() + ":";

export function parse(json: string): State {
  const db: State = JSON.parse(json);
  if (!Array.isArray(db.cases)) throw new Error("Registro ilegible");
  return {
    days: db.days ?? {},
    cases: db.cases.map((c) => (c.uid ? c : { ...c, uid: oldId(c) })),
  };
}
const empty = (): State => ({ cases: [], days: {} });
export function load(s: Space): State {
  const json = read(keys[s]);
  try {
    if (json) return parse(json);
  } catch {
    // Lo que no se pudo leer se conserva aparte: quizás se recupera.
    if (!read(copyOf(s, "ilegible"))) write(copyOf(s, "ilegible"), json!);
  }
  return s === "ejemplos" ? seed() : empty();
}
function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}
export const store = (s: Space, db: State) =>
  write(keys[s], JSON.stringify(db));

/** Antes de vaciar la práctica queda una copia, por si fue un error. */
export const backUp = (db: State) =>
  write(copyOf("practica", "respaldo"), JSON.stringify(db));
export function backup(): State | undefined {
  try {
    const db = parse(read(copyOf("practica", "respaldo")) ?? "");
    return db.cases.length ? db : undefined;
  } catch {
    return;
  }
}
