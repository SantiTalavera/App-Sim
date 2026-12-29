import { Fragment } from "react";
import {
  ArrowLeft,
  ArrowRightLeft,
  CheckCheck,
  Clock3,
  Flag,
  Pencil,
  RotateCcw,
  Send,
} from "lucide-react";
import { greeting, today, yesterday } from "./draft";
import {
  answer,
  dayOf,
  duration,
  eventName,
  label,
  local,
  nameOf,
  outcome,
  situation,
  situationText,
  timeline,
  title,
  when,
  type Case,
  type Hit,
} from "./model";
import { channelName } from "./labels";
import { Scene } from "./Scene";

type Props = {
  item: Case;
  role: string;
  now: number;
  joined: Case[];
  /** Aviso para quien la recibe en otro teléfono. */
  hand: () => void;
  back: () => void;
  open: (id: string) => void;
  act: (
    what: "answer" | "pass" | "follow" | "flag" | "clear" | "data" | "split",
  ) => void;
  fix: (index: number) => void;
};
const dayName = (day: string) =>
  day === today()
    ? "Hoy"
    : day === yesterday()
      ? "Ayer"
      : day.split("-").reverse().join("/");
const origins: Record<string, string> = {
  texto: "contado en un texto",
  chat: "leído de un chat",
  captura: "leído de una captura",
  lote: "cargado junto con otras",
  tabla: "tomado de una planilla",
};
const fixable = (e: Hit) =>
  ["Arribo", "Acuse", "Pase", "H2", "Novedad", "Cierre"].includes(e.kind);

export function Detail({
  item,
  role,
  now,
  joined,
  hand,
  back,
  open,
  act,
  fix,
}: Props) {
  const first = item.events[0];
  const h2 = answer(item);
  const wait = h2 && duration(first, h2);
  const state = situation(item);
  const result = outcome(item);
  const mine = item.owner === role;
  const fixes = (e: Hit) =>
    item.events.filter(
      (x) => x.kind === "Corrección" && x.of === item.events.indexOf(e),
    );
  const events = timeline(item).filter(
    (e) => e.kind !== "Corrección" || e.of === undefined,
  );
  return (
    <article>
      <button className="back" onClick={back}>
        <ArrowLeft />
        Consultas
      </button>
      <div className="image">
        <Scene type={item.type} />
        <b>{item.id}</b>
      </div>
      <div className="inside">
        <small>
          {item.op}
          {item.ref && " · " + title(item)}
        </small>
        <div className="headline">
          <h2>{nameOf(item)}</h2>
          {mine && (
            <button aria-label="Editar datos" onClick={() => act("data")}>
              <Pencil size={16} />
              {!item.ref && "Poner seña"}
            </button>
          )}
        </div>
        <p className="origin">
          Llegó {when(first, now)} · {channelName(first.detail)}
          <br />
          {mine ? "La tenés vos" : "La tiene " + item.owner}
        </p>
        <div className={"status " + (h2 ? "ok" : "")}>
          {h2 ? <CheckCheck /> : <Clock3 />}
          {h2
            ? wait
              ? "Atención en " + wait
              : "Atendida · Demora sin calcular"
            : state === "terminada"
              ? "Sin primera atención"
              : first.at === null
                ? "Sin respuesta · Sin hora de arribo"
                : "Sin respuesta registrada"}
        </div>
        {(h2 || state === "terminada" || state === "unida") && (
          <div className={"state " + state}>
            {state === "unida"
              ? "Unida a " + item.same
              : mine || state !== "toca"
                ? situationText[state]
                : "Le toca a " + item.owner}
            {result && " · " + result}
          </div>
        )}
        {item.doubt && (
          <p className="issue">
            <Flag size={16} /> {item.doubt}
          </p>
        )}
        {joined.map((c) => (
          <p className="issue" key={c.id}>
            {c.id} es el mismo pedido y no suma otro arribo.
            <button onClick={() => open(c.id)}>Ver</button>
          </p>
        ))}
        <div className="actions">
          {state === "unida" ? (
            <>
              <button className="primary" onClick={() => open(item.same!)}>
                Ver {item.same}
              </button>
              {mine && (
                <button className="outline" onClick={() => act("split")}>
                  No era la misma
                </button>
              )}
            </>
          ) : !mine ? (
            <>
              <button className="primary" onClick={() => act("follow")}>
                Volvió a escribir
              </button>
              <button className="outline" onClick={hand}>
                <Send />
                Avisarle
              </button>
            </>
          ) : state === "terminada" ? (
            <button className="outline" onClick={() => act("follow")}>
              <RotateCcw />
              Retomar
            </button>
          ) : (
            <>
              <button
                className="primary"
                onClick={() => act(h2 ? "follow" : "answer")}
              >
                <CheckCheck />
                {h2 ? "Sumar novedad" : "Ya respondí"}
              </button>
              <button className="outline" onClick={() => act("pass")}>
                <ArrowRightLeft />
                Derivar
              </button>
            </>
          )}
          {mine && state !== "unida" && (
            <div className="minor">
              {state === "responder" && (
                <button className="flag" onClick={() => act("follow")}>
                  Otra novedad
                </button>
              )}
              <button
                className="flag"
                onClick={() => act(item.doubt ? "clear" : "flag")}
              >
                <Flag size={15} />
                {item.doubt ? "Revisar duda" : "Marcar duda"}
              </button>
            </div>
          )}
        </div>
        <h3>Actividad</h3>
        {item.events.some((e) => e.at === null) && (
          <p className="note">
            Falta una hora. El orden dentro de ese día puede no ser exacto.
          </p>
        )}
        {events.map((event, n) => {
          const index = item.events.indexOf(event);
          const day = dayOf(event);
          return (
            <Fragment key={index}>
              {(!n || day !== dayOf(events[n - 1])) && (
                <p className="day">{dayName(day)}</p>
              )}
              <div
                className={
                  "event" +
                  (event.void ? " void" : "") +
                  (event.kind === "H2" ? " key" : "")
                }
              >
                <time>
                  {event.at === null
                    ? when(event, now)
                    : local(event.at).slice(11)}
                </time>
                <i />
                <div>
                  <b>{eventName(event)}</b>
                  {event.void && <em>Anulado</em>}
                  <p>
                    {event.detail
                      .replace(greeting + " · ", "")
                      .split(" · ")
                      .filter((x) => x !== eventName(event))
                      .map(channelName)
                      .concat(event.by)
                      .join(" · ")}
                  </p>
                  {event.at === null && <p>{event.reason}</p>}
                  {event.changes?.map((c) => (
                    <p key={c.field}>
                      {c.field}: {c.before} → {c.after}
                    </p>
                  ))}
                  {(event.at === null ||
                    event.saved - event.at >= 60000 ||
                    origins[event.how ?? ""]) && (
                    <p>
                      Carga {label(event.saved, now)}
                      {origins[event.how ?? ""] &&
                        " · " + origins[event.how ?? ""]}
                    </p>
                  )}
                  {fixes(event).map((f, n) => (
                    <p className="fixed" key={n}>
                      Corregido {when(f, now)} · {f.by} · {f.detail}
                      {f.changes!.map((c) => (
                        <span key={c.field}>
                          {c.field}: {c.before} → {c.after}
                        </span>
                      ))}
                    </p>
                  ))}
                </div>
                {mine && state !== "unida" && fixable(event) && (
                  <button
                    className="pen"
                    aria-label={"Corregir " + eventName(event)}
                    onClick={() => fix(index)}
                  >
                    <Pencil size={15} />
                  </button>
                )}
              </div>
            </Fragment>
          );
        })}
      </div>
    </article>
  );
}
