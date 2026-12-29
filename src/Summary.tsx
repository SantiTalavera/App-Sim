import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { moments, personal, type Draft } from "./draft";
import { channelName, did } from "./labels";
import {
  channels,
  clock,
  duration,
  operations,
  types,
  when,
  zones,
  type Case,
} from "./model";

type Props = {
  draft: Draft;
  target?: Case;
  /** Textos citados: con la frase a la vista, confirmar es revisar. */
  asked?: string;
  replied?: string;
  change: (patch: Partial<Draft>) => void;
};

/** Lo que se va a guardar, en una sola mirada. */
export function Summary({ draft: d, target, asked, replied, change }: Props) {
  const [open, show] = useState(false);
  const { start, end } = moments(d, target);
  const known = (m: typeof start) => m.at === null || Number.isFinite(m.at);
  const time = (m: typeof start) =>
    known(m) ? when(m, clock()) : "Falta la hora";
  const wait = d.reply === "si" ? duration(start, end) : null;
  const facts = [channelName(d.channel), d.op, d.type, d.zone, d.ref].filter(
    (x) => x && x !== "Sin determinar",
  );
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
            <b>{time(start)}</b>
            {asked && <q>{asked}</q>}
          </dd>
        </div>
        <div>
          <dt>Respuesta</dt>
          <dd>
            <b>
              {d.reply === "si"
                ? time(end)
                : d.reply === "no"
                  ? "Todavía no"
                  : "No se ve en la captura"}
            </b>
            {d.reply === "no" && (
              <span>No hay una respuesta concreta en este chat</span>
            )}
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
        <button
          type="button"
          className="facts"
          aria-expanded={open}
          onClick={() => show(!open)}
        >
          <span>{facts.join(" · ")}</span>
          <b>
            {open ? "Listo" : "Cambiar"}
            <ChevronDown size={15} />
          </b>
        </button>
      )}
      {!target && open && (
        <>
          <div className="pair">
            {select("Llegó por", "channel", channels)}
            {select("Operación", "op", operations)}
            {select("Inmueble", "type", types)}
            {select("Zona", "zone", zones)}
          </div>
          <label>
            Seña del inmueble
            <input
              name="quick-ref"
              maxLength={40}
              autoComplete="off"
              value={d.ref}
              onChange={(e) => change({ ref: e.target.value })}
            />
            {personal(d.ref) && (
              <span className="help error">{personal(d.ref)}</span>
            )}
          </label>
        </>
      )}
    </section>
  );
}
