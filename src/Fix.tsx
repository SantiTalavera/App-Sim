import { useState, type FormEvent } from "react";
import { Check, X } from "lucide-react";
import { actionOptions, channelOptions } from "./Capture";
import { Choices } from "./Choices";
import {
  asMoment,
  greeting,
  incomplete,
  personal,
  tidy,
  type Problem,
} from "./draft";
import { EventTime } from "./EventTime";
import {
  amend,
  amendData,
  amendProblem,
  dataProblem,
  timeDraftOf,
} from "./followup";
import {
  answer,
  channels,
  duration,
  eventName,
  operations,
  results,
  situation,
  situationText,
  steps,
  types,
  unanswered,
  zones,
  type Case,
} from "./model";

const motives = [
  "Me equivoqué al cargar",
  "Lo verifiqué en el canal",
  "Me lo aclararon",
];

type Props = {
  role: string;
  target: Case;
  /** Posición del hecho; sin ella se corrigen los datos de la consulta. */
  index?: number;
  save: (c: Case) => void;
  close: () => void;
};

export function Fix({ role, target, index, save, close }: Props) {
  const event = index === undefined ? undefined : target.events[index];
  const [main, tail = ""] = event ? event.detail.split(" · ") : [""];
  const [time, setTime] = useState(() =>
    timeDraftOf(event ?? target.events[0]),
  );
  const [value, setValue] = useState(main);
  const [via, setVia] = useState(tail);
  const [motive, setMotive] = useState(motives[0]);
  const [data, setData] = useState({
    ref: target.ref ?? "",
    op: target.op,
    type: target.type,
    zone: target.zone,
  });
  const [zero, confirmZero] = useState(false);
  const [error, warn] = useState("");
  const reply = event?.kind === "H2" || event?.kind === "Acuse";

  function apply(cancel?: boolean): Case {
    if (index === undefined || !event) return amendData(target, data, role);
    if (cancel !== undefined)
      return amend(target, index, { void: cancel }, role, motive);
    // «Aviso de derivación» es también un saludo: se conserva si no cambió.
    const detail = value + (via ? " · " + via : "");
    const kind = reply
      ? value === greeting || (value === main && event.kind === "Acuse")
        ? "Acuse"
        : "H2"
      : event.kind;
    const moment = asMoment({ ...time, time: tidy(time.time) });
    return amend(target, index, { moment, kind, detail }, role, motive);
  }
  const missing: Problem[] = event
    ? incomplete({ ...time, time: tidy(time.time) }, "at", "")
    : [];
  const after = missing.length ? undefined : apply();
  const h2 = after && answer(after);
  const wait = after && h2 && duration(after.events[0], h2);
  const sameMinute = !!h2 && h2.at !== null && h2.at === after!.events[0].at;
  const wasSame = answer(target)?.at === target.events[0].at;

  function finish(next: Case) {
    const problem = event ? amendProblem(target, next) : dataProblem(data);
    if (problem) return warn(problem);
    if (next === target) return close();
    save(next);
  }
  function submit(e: FormEvent) {
    e.preventDefault();
    if (missing.length || !after)
      return warn(missing[0].text.replace(/ \./, "."));
    if (reply && value !== greeting && !via && event?.kind === "H2")
      return warn("Falta elegir por dónde respondieron.");
    const problem = event && amendProblem(target, after);
    if (problem) return warn(problem);
    if (sameMinute && !wasSame && !zero)
      return warn("Confirmá que fue en el mismo minuto.");
    finish(after);
  }
  const select = (
    label: string,
    name: "op" | "type" | "zone",
    options: string[],
  ) => (
    <label>
      {label}
      <select
        name={name}
        value={data[name]}
        onChange={(e) => setData({ ...data, [name]: e.target.value })}
      >
        {options.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </select>
    </label>
  );
  return (
    <form
      className="capture"
      onSubmit={submit}
      onChange={() => warn("")}
      noValidate
    >
      <div className="modalHead">
        <h2 id="heading">{event ? "Corregir" : "Datos de la consulta"}</h2>
        <button type="button" aria-label="Cerrar" onClick={close}>
          <X />
        </button>
      </div>
      <p className="hint">
        {target.id}
        {event && " · " + eventName(event)}
      </p>
      {event?.void ? (
        <p>
          Este hecho está anulado y no cuenta. Podés restaurarlo si la anulación
          fue un error.
        </p>
      ) : event ? (
        <>
          {event.kind === "Arribo" && (
            <fieldset>
              <legend>¿Por dónde llegó?</legend>
              <Choices
                name="value"
                label="Canal de llegada"
                value={value}
                options={channelOptions}
                change={setValue}
              />
            </fieldset>
          )}
          {reply && (
            <fieldset>
              <legend>¿Qué hicieron?</legend>
              <Choices
                name="value"
                label="Acción"
                className="two"
                value={
                  event.kind === "Acuse" && value === main ? greeting : value
                }
                options={actionOptions}
                change={setValue}
              />
            </fieldset>
          )}
          {event.kind === "Novedad" && (
            <Choices
              name="value"
              label="Novedad"
              className="two"
              value={value}
              options={Object.values(steps).map((x) => [x, x])}
              change={(v) => {
                setValue(v);
                if (v !== steps.wrote) setVia("");
              }}
            />
          )}
          {event.kind === "Cierre" && (
            <Choices
              name="value"
              label="Resultado"
              className="two"
              value={value}
              options={(answer(target) ? results : unanswered).map((x) => [
                x,
                x,
              ])}
              change={setValue}
            />
          )}
          <EventTime
            name="at"
            legend="¿Cuándo fue?"
            draft={time}
            exact={event.kind === "Pase"}
            change={(t) => {
              setTime(t);
              warn("");
            }}
          />
          {reply && (
            <label className="inline">
              Respondieron por
              <select
                name="via"
                value={via}
                onChange={(e) => setVia(e.target.value)}
              >
                <option value="">Sin indicar</option>
                {channels.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </label>
          )}
          {sameMinute && !wasSame && (
            <label className="tick">
              <input
                type="checkbox"
                name="sameMinute"
                checked={zero}
                onChange={(e) => confirmZero(e.target.checked)}
              />
              Sí, llegó y se respondió en el mismo minuto
            </label>
          )}
        </>
      ) : (
        <>
          <label>
            Una seña para reconocerla <span className="optional">opcional</span>
            <input
              name="ref"
              maxLength={40}
              autoComplete="off"
              placeholder="Ej.: 2 amb. con balcón, aviso 4512"
              value={data.ref}
              onChange={(e) => setData({ ...data, ref: e.target.value })}
            />
            <span className={personal(data.ref) ? "help error" : "help"}>
              {personal(data.ref) ||
                "Del inmueble o del aviso. Sin nombres ni teléfonos."}
            </span>
          </label>
          {select("Operación", "op", operations)}
          <div className="pair">
            {select("Inmueble", "type", types)}
            {select("Zona", "zone", zones)}
          </div>
        </>
      )}
      {event && (
        <fieldset>
          <legend>¿Por qué lo corregís?</legend>
          <Choices
            name="motive"
            label="Motivo"
            value={motive}
            options={motives.map((m) => [m, m])}
            change={setMotive}
          />
        </fieldset>
      )}
      {event &&
        event.kind !== "Arribo" &&
        event.kind !== "Pase" &&
        !event.void && (
          <button
            type="button"
            className="more danger"
            onClick={() => finish(apply(true))}
          >
            No corresponde a esta consulta: anular
          </button>
        )}
      <div className="bar">
        {error ? (
          <p className="error" role="alert">
            {error}
          </p>
        ) : (
          event &&
          after && (
            <p className="estimate" aria-live="polite">
              {!event.void &&
                (h2
                  ? wait
                    ? "Espera: " + wait
                    : "Espera sin calcular"
                  : "Queda: " + situationText[situation(after)])}
            </p>
          )
        )}
        <div className="barButtons">
          {event?.void ? (
            <button
              type="button"
              className="primary save"
              onClick={() => finish(apply(false))}
            >
              Restaurar
            </button>
          ) : (
            <button className="primary save">
              <Check />
              {event ? "Guardar corrección" : "Guardar datos"}
            </button>
          )}
        </div>
      </div>
    </form>
  );
}
