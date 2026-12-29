import { useState, type ReactNode } from "react";
import { ListPlus } from "lucide-react";
import { Choices } from "./Choices";
import {
  greeting,
  laterDay,
  moments,
  needsSameMinute,
  personal,
  viaOf,
  type Draft,
} from "./draft";
import { EventTime } from "./EventTime";
import { lookSame } from "./find";
import { actionOptions, channelName, channelOptions } from "./labels";
import { channels, dayOf, doubts, types, zones, type Case } from "./model";

const unset = "Sin determinar";
type Props = {
  draft: Draft;
  role: string;
  cases: Case[];
  target?: Case;
  change: (patch: Partial<Draft>) => void;
  /** Fichas parecidas, junto a los datos que las hacen parecidas. */
  children?: ReactNode;
};

/** Todos los datos, para cargar a mano o corregir lo leído. */
export function ByHand({
  draft: d,
  role,
  cases,
  target,
  change,
  children,
}: Props) {
  const [opened, open] = useState(false);
  const extra = opened || d.type !== unset || d.zone !== unset || !!d.doubt;
  const same = target ? 0 : lookSame(d, cases);
  const { start } = moments(d, target);
  const greeted = !!target?.events.some((e) => e.kind === "Acuse" && !e.void);
  const select = (label: string, name: "type" | "zone", options: string[]) => (
    <label>
      {label}
      <select
        name={name}
        value={d[name]}
        onChange={(e) => change({ [name]: e.target.value })}
      >
        {options.map((x) => (
          <option key={x}>{x}</option>
        ))}
      </select>
    </label>
  );
  return (
    <>
      {!target && (
        <>
          <fieldset>
            <legend>¿Por dónde llegó?</legend>
            <Choices
              name="channel"
              label="Canal de llegada"
              value={d.channel}
              options={channelOptions}
              change={(channel) => change({ channel })}
            />
          </fieldset>
          <EventTime
            name="start"
            legend="¿Cuándo llegó?"
            draft={d.start}
            change={(start) => change({ start })}
          />
          <fieldset>
            <legend>¿Qué busca?</legend>
            <Choices
              name="op"
              label="Operación"
              value={d.op}
              options={[
                ["Alquiler", "Alquiler"],
                ["Venta", "Venta"],
                ["Alquiler temporario", "Temporario"],
                ["Tasación", "Tasación"],
                ["Varias", "Varias"],
                [unset, "No sé"],
              ]}
              change={(op) => change({ op })}
            />
          </fieldset>
          <label>
            Una seña para reconocerla <span className="optional">opcional</span>
            <input
              name="ref"
              maxLength={40}
              autoComplete="off"
              placeholder="Ej.: 2 amb. con balcón, aviso 4512"
              value={d.ref}
              onChange={(e) => change({ ref: e.target.value })}
            />
            <span className={personal(d.ref) ? "help error" : "help"}>
              {personal(d.ref) ||
                (same > 0 && !d.ref
                  ? "Tenés " +
                    (same === 1 ? "otra igual" : same + " iguales") +
                    " por responder. Una seña ayuda a distinguirla."
                  : "Del inmueble o del aviso. Sin nombres ni teléfonos.")}
            </span>
          </label>
          {children}
          <fieldset>
            <legend>¿Ya le respondieron?</legend>
            <Choices
              name="reply"
              label="Respuesta"
              className="two"
              value={d.reply}
              options={[
                ["no", "Todavía no"],
                ["si", "Sí"],
              ]}
              change={(v) => change({ reply: v as Draft["reply"] })}
            />
          </fieldset>
        </>
      )}
      {(!!target || d.reply === "si") && (
        <>
          <fieldset>
            <legend>¿Qué hicieron primero?</legend>
            <Choices
              name="action"
              label="Primera acción"
              className="two"
              value={d.action}
              options={actionOptions.filter(
                ([v]) => v !== greeting || !greeted,
              )}
              change={(action) => change({ action })}
            />
            {greeted && (
              <span className="help">
                El saludo o aviso ya está anotado y no cuenta como respuesta.
              </span>
            )}
          </fieldset>
          <EventTime
            name="end"
            legend={
              d.action === greeting
                ? "¿Cuándo saludaron?"
                : "¿Cuándo respondieron?"
            }
            draft={d.end}
            day={laterDay(
              d.end,
              target ? dayOf(target.events[0]) : d.start.day,
            )}
            change={(end) => change({ end })}
          />
          <label className="inline">
            Respondieron por
            <select
              name="via"
              value={viaOf(d, role, target)}
              onChange={(e) => change({ via: e.target.value })}
            >
              <option disabled value="">
                Elegí el canal
              </option>
              {channels.map((c) => (
                <option key={c} value={c}>
                  {channelName(c)}
                </option>
              ))}
            </select>
          </label>
          {needsSameMinute(d, target) && (
            <label className="tick">
              <input
                type="checkbox"
                name="sameMinute"
                checked={d.sameMinute === String(start.at)}
                onChange={(e) =>
                  change({
                    sameMinute: e.target.checked ? String(start.at) : "",
                  })
                }
              />
              Sí, llegó y se respondió en el mismo minuto
            </label>
          )}
        </>
      )}
      {!target && !extra && (
        <button type="button" className="more" onClick={() => open(true)}>
          <ListPlus />
          Agregar inmueble, zona o una duda
        </button>
      )}
      {!target && extra && (
        <>
          <div className="pair">
            {select("Inmueble", "type", types)}
            {select("Zona", "zone", zones)}
          </div>
          <label>
            ¿Algo para revisar?
            <select
              name="doubt"
              value={d.doubt}
              onChange={(e) => change({ doubt: e.target.value })}
            >
              <option value="">Nada, está claro</option>
              {doubts.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
        </>
      )}
    </>
  );
}
