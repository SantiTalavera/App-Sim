import { channelName } from "./Capture";
import { greeting, moments, type Draft } from "./draft";
import {
  actions,
  channels,
  clock,
  duration,
  operations,
  types,
  when,
  zones,
  type Case,
} from "./model";

const did: Record<string, string> = {
  [actions[0]]: "Dio información",
  [actions[1]]: "Pidió un dato necesario",
  [actions[2]]: "Hizo una gestión",
  [greeting]: "Solo saludó",
};
type Props = {
  draft: Draft;
  target?: Case;
  /** Textos citados: con la frase a la vista, confirmar es revisar. */
  asked?: string;
  replied?: string;
  change: (patch: Partial<Draft>) => void;
  edit: () => void;
};

/** Lo que se va a guardar, en una sola mirada. */
export function Summary({
  draft: d,
  target,
  asked,
  replied,
  change,
  edit,
}: Props) {
  const { start, end } = moments(d, target);
  const known = (m: typeof start) => m.at === null || Number.isFinite(m.at);
  const wait = d.reply === "si" ? duration(start, end) : null;
  const select = (
    label: string,
    name: "channel" | "op" | "type" | "zone",
    options: string[],
  ) => (
    <label>
      {label}
      <select
        name={"quick-" + name}
        value={d[name]}
        onChange={(e) => change({ [name]: e.target.value })}
      >
        {options.map((o) => (
          <option key={o} value={o}>
            {name === "channel" ? channelName(o) : o}
          </option>
        ))}
      </select>
    </label>
  );
  return (
    <section className="summary" aria-label="Lo que se va a guardar">
      <dl>
        <div>
          <dt>Llegó</dt>
          <dd>
            <b>{known(start) ? when(start, clock()) : "Falta la hora"}</b>
            {asked && <q>{asked}</q>}
          </dd>
        </div>
        <div>
          <dt>Respuesta</dt>
          <dd>
            <b>
              {d.reply === "si"
                ? known(end)
                  ? when(end, clock())
                  : "Falta la hora"
                : d.reply === "no"
                  ? "Todavía no hay una concreta"
                  : "No se ve una concreta"}
            </b>
            {d.reply === "si" && (
              <span>
                {did[d.action] ?? "Falta elegir qué hicieron"}
                {wait && " · " + wait + " después"}
              </span>
            )}
            {d.reply === "si" && replied && <q>{replied}</q>}
          </dd>
        </div>
      </dl>
      {!target && (
        <div className="pair">
          {select("Llegó por", "channel", channels)}
          {select("Operación", "op", operations)}
          {select("Inmueble", "type", types)}
          {select("Zona", "zone", zones)}
        </div>
      )}
      <button type="button" className="more" onClick={edit}>
        Editar todos los datos
      </button>
    </section>
  );
}
