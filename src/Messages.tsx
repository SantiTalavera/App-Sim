import { useEffect, useState } from "react";
import {
  dated,
  firstReply,
  needsDay,
  propose,
  proposeNext,
  sense,
  type Chat,
  type Pick,
} from "./chat";
import { Choices } from "./Choices";
import { today, yesterday } from "./draft";
import { answer, type Case } from "./model";

type Props = {
  chat: Chat;
  target?: Case;
  /** Se informa cada cambio: el botón principal vive en el formulario. */
  change: (chat: Chat, pick: Pick) => void;
  discard: () => void;
};
const side: Record<string, string> = {
  izquierda: "Los de la izquierda",
  derecha: "Los de la derecha",
};
const visible = 14;

/** Los mensajes leídos, con la llegada y la respuesta propuestas a la vista. */
export function Messages({ chat, target, change, discard }: Props) {
  const people = [...new Set(chat.messages.map((m) => m.who))];
  const [client, setClient] = useState(
    people.includes("izquierda") ? "izquierda" : people[0],
  );
  const [base, setBase] = useState("");
  const [chosen, choose] = useState<Pick>();
  const [all, showAll] = useState(false);
  const messages = dated(chat.messages, base);
  const pending = !!target && !answer(target);
  const pick =
    chosen ??
    (target
      ? proposeNext(messages, client, target)
      : propose(messages, client));
  useEffect(
    () => change({ ...chat, messages }, pick),
    [client, base, chosen, chat],
  );
  const start = Math.max(0, (pick.arrival < 0 ? pick.reply : pick.arrival) - 4);
  const shown = messages
    .map((m, i) => ({ m, i }))
    .filter(({ i }) => all || (i >= start && i < start + visible));
  const arrivalName = target ? "Escribió" : "Llegada";
  const replyName = target && !pending ? "Respondimos" : "Primera respuesta";
  function tap(i: number, theirs: boolean) {
    if (theirs) {
      if (pending) return;
      if (target)
        return choose({ ...pick, arrival: pick.arrival === i ? -1 : i });
      return choose({
        arrival: i,
        reply: firstReply(messages, client, i),
        notes: [],
      });
    }
    choose({ ...pick, reply: pick.reply === i ? -1 : i, notes: [] });
  }
  return (
    <div className="messages">
      {chat.how === "captura" && (
        <p className="note">
          Lectura experimental: compará con tu captura. La imagen ya se
          descartó.
        </p>
      )}
      {people.length > 1 && (
        <Choices
          name="client"
          label="¿Quién consulta?"
          showLabel
          value={client}
          options={people.slice(0, 4).map((p) => [p, side[p] ?? p])}
          change={(v) => {
            setClient(v);
            choose(undefined);
          }}
        />
      )}
      {needsDay(chat.messages) && (
        <div className="shotDay">
          <Choices
            name="shotDay"
            label="¿De qué día es la captura?"
            showLabel
            value={
              !base
                ? ""
                : base === today()
                  ? "hoy"
                  : base === yesterday()
                    ? "ayer"
                    : "otra"
            }
            options={[
              ["hoy", "Hoy"],
              ["ayer", "Ayer"],
              ["otra", "Otra fecha"],
            ]}
            change={(v) => {
              choose(undefined);
              setBase(
                v === "hoy"
                  ? today()
                  : v === "ayer"
                    ? yesterday()
                    : "2000-01-01",
              );
            }}
          />
          {base && base !== today() && base !== yesterday() && (
            <input
              type="date"
              aria-label="Fecha de la captura"
              max={today()}
              value={base === "2000-01-01" ? "" : base}
              onChange={(e) => setBase(e.target.value || "2000-01-01")}
            />
          )}
        </div>
      )}
      <p className="help">
        {pending
          ? "Tocá el mensaje con la primera respuesta concreta."
          : "Tocá un mensaje para cambiar lo que propuse."}
      </p>
      {!all && shown.length < messages.length && (
        <button type="button" className="more" onClick={() => showAll(true)}>
          Ver los {messages.length} mensajes
        </button>
      )}
      <div className="bubbles">
        {shown.map(({ m, i }) => {
          const theirs = m.who === client;
          const kind = sense(m.text, !theirs);
          const mark =
            i === pick.arrival && !pending
              ? arrivalName
              : i === pick.reply
                ? replyName
                : "";
          const before = messages[i - 1];
          return (
            <div key={i} className={theirs ? "theirs" : "ours"}>
              {m.day && m.day !== before?.day && (
                <p className="day">{m.day.split("-").reverse().join("/")}</p>
              )}
              <button
                type="button"
                aria-pressed={!!mark}
                onClick={() => tap(i, theirs)}
              >
                {mark && <b>{mark}</b>}
                <span>{m.text || "Mensaje sin texto"}</span>
                <small>
                  {m.time ||
                    (m.maybe?.length ? m.maybe.join(" o ") : "sin hora")}
                  {!mark &&
                    ["saludo", "automático", "aviso", "adjunto"].includes(
                      kind,
                    ) &&
                    " · " + kind}
                </small>
              </button>
            </div>
          );
        })}
      </div>
      {!pending && pick.reply < 0 && !target && (
        <p className="help">Queda pendiente: no hay una respuesta concreta.</p>
      )}
      <button type="button" className="more" onClick={discard}>
        Descartar y empezar de nuevo
      </button>
    </div>
  );
}
