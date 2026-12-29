import { useEffect, useState, type ReactNode } from "react";
import {
  assign,
  dated,
  firstReply,
  needsDay,
  others,
  ours,
  propose,
  proposeNext,
  theirs,
  verdict,
  whoIsWho,
  type Chat,
  type Message,
  type Pick,
} from "./chat";
import { Choices } from "./Choices";
import { tidy, today, validTime, yesterday } from "./draft";
import { answer, local, type Case } from "./model";
import { Shot } from "./Shot";
import type { Act } from "./speech";
import { preferences } from "./store";

type Props = {
  chat: Chat;
  target?: Case;
  /** Se informa cada cambio: el botón principal vive en el formulario. */
  change: (chat: Chat, pick: Pick, mine?: string) => void;
  discard: () => void;
  /** Pasar a la ficha completa, si ya hay algo propuesto. */
  edit?: () => void;
  /** Lo que se va a guardar, entre las dudas y la conversación. */
  children?: ReactNode;
};
const side: Record<string, string> = {
  izquierda: "Los de la izquierda",
  derecha: "Los de la derecha",
};
const visible = 14;
/** Por qué un mensaje nuestro no cuenta como respuesta. */
const plainly: Partial<Record<Act, string>> = {
  saludo: "saludo",
  automático: "automático",
  derivación: "derivación",
  disculpa: "disculpa",
  promesa: "aviso",
  presentación: "presentación",
  "no sabe": "todavía no sabe",
};
const timeText = (m: Message) =>
  m.time || (m.maybe?.length ? m.maybe.join(" o ") + "?" : "sin hora");

/** Los mensajes leídos, con la llegada y la respuesta propuestas a la vista. */
export function Messages({
  chat,
  target,
  change,
  discard,
  edit,
  children,
}: Props) {
  const people = [...new Set(chat.messages.map((m) => m.who))];
  const guess = whoIsWho(chat.messages, preferences().name);
  const [clients, setClients] = useState(guess.clients);
  const [flip, setFlip] = useState<number[]>([]);
  // Sin lados claros, la persona confirma quién escribió qué antes de seguir.
  const [known, setKnown] = useState(guess.sure);
  const [base, setBase] = useState("");
  const [chosen, choose] = useState<Pick>();
  const [skip, setSkip] = useState<number[]>([]);
  const [first, setFirst] = useState<"" | "sí" | "antes" | "no">("");
  const [apart, setApart] = useState<"" | "sí" | "no">("");
  const [last, setLast] = useState(-1);
  const [all, showAll] = useState(false);
  /** Horas que la persona leyó de la captura. Vacía: tampoco se ve. */
  const [seenAt, setSeenAt] = useState<Record<number, string>>({});
  const [typed, type] = useState("");
  const [original, showOriginal] = useState(false);

  const shot = chat.how === "captura";
  const messages = assign(
    dated(
      chat.messages.map((m, i) =>
        i in seenAt ? { ...m, time: seenAt[i], lost: !seenAt[i] } : m,
      ),
      base,
    ),
    clients,
    flip,
  );
  const pending = !!target && !answer(target);
  const read: Pick =
    chosen ??
    (target
      ? proposeNext(messages, theirs, target, skip)
      : propose(messages, theirs, skip));
  // Nadie pidió nada: no hay llegada que marcar.
  const found: Pick =
    first === "no" ? { arrival: -1, reply: -1, notes: [] } : read;
  const doubtful = known && found.maybe !== undefined ? found.maybe : -1;
  const early =
    known &&
    doubtful < 0 &&
    !target &&
    !!(found.start || found.weak) &&
    !first &&
    !chosen;
  const from = target
    ? Math.max(
        0,
        messages.findIndex(
          (m) =>
            m.who === theirs &&
            target.events[0].at !== null &&
            m.day + "T" + m.time === local(target.events[0].at),
        ),
      )
    : found.arrival;
  const more =
    known && doubtful < 0 && !early && (!target || pending)
      ? others(messages, { ...found, arrival: from })
      : [];
  const asked = doubtful >= 0 || early || (more.length > 0 && !apart);
  // Solo importan las horas de la llegada y de la respuesta.
  const timeless =
    known && !asked
      ? [target && pending ? -1 : found.arrival, found.reply].find(
          (i) =>
            i >= 0 &&
            !messages[i].time &&
            !messages[i].lost &&
            !(i === found.arrival && first === "antes"),
        )
      : undefined;
  const pick: Pick = {
    ...found,
    ...(first === "antes" ? { earlier: true } : {}),
    ...(shot && !chosen && found.reply < 0 ? { unseen: true } : {}),
    ...(apart === "sí" ? { others: more } : {}),
    ask: !known
      ? shot
        ? "Primero confirmá quién escribió cada mensaje."
        : "Primero elegí quién consulta."
      : asked || timeless !== undefined
        ? "Falta que contestes la pregunta de arriba."
        : undefined,
  };
  useEffect(
    () =>
      change(
        { ...chat, messages },
        pick,
        known && !shot && people.length <= 2
          ? people.find((p) => !clients.includes(p))
          : undefined,
      ),
    [clients, flip, known, base, chosen, skip, first, apart, seenAt, chat],
  );
  function setTime(i: number, time: string) {
    setSeenAt({ ...seenAt, [i]: time });
    type("");
  }
  function restart() {
    choose(undefined);
    setSkip([]);
    setFirst("");
    setApart("");
    setLast(-1);
  }
  function swap(i: number) {
    restart();
    setFlip(flip.includes(i) ? flip.filter((n) => n !== i) : [...flip, i]);
  }
  function tap(i: number) {
    if (!known) return shot ? swap(i) : undefined;
    setFirst("");
    setApart("");
    setLast(i);
    const { maybe: _, start: __, ...now } = found;
    if (messages[i].who === ours)
      return choose({ ...now, reply: now.reply === i ? -1 : i, notes: [] });
    if (pending) return;
    if (target) return choose({ ...now, arrival: now.arrival === i ? -1 : i });
    choose({ arrival: i, ...firstReply(messages, theirs, i, skip), notes: [] });
  }

  const start = Math.max(
    0,
    Math.min(
      ...[found.arrival, found.reply, doubtful].filter((i) => i >= 0),
      messages.length - 1,
    ) - 4,
  );
  const shown = messages
    .map((m, i) => ({ m, i }))
    .filter(({ i }) => all || (i >= start && i < start + visible));
  const arrivalName = target ? "Escribió" : "Llegada";
  const replyName = target && !pending ? "Respondimos" : "Primera respuesta";
  const quote = (i: number) => (
    <blockquote key={i}>
      {messages[i].text || "Mensaje sin texto"}
      <small>{timeText(messages[i])}</small>
    </blockquote>
  );
  // La conversación completa solo aparece cuando hace falta mirarla.
  const needed = (!known && shot) || (target ? found.reply : found.arrival) < 0;
  const [seen, see] = useState(false);
  const open = seen || needed;
  return (
    <div className="messages">
      {shot && (
        <>
          {!!chat.failed && (
            <p className="note">
              {chat.failed === 1
                ? "No pude abrir una de las capturas."
                : "No pude abrir " + chat.failed + " capturas."}{" "}
              Lo demás está leído.
            </p>
          )}
          {original &&
            chat.images?.map((image, i) => <Shot key={i} image={image} />)}
        </>
      )}
      {(!known || open) &&
        people.length === 2 &&
        !chat.messages.some((m) => m.unsure) && (
          <Choices
            name="client"
            label="¿Quién hace la consulta?"
            showLabel
            value={known ? (clients[0] ?? "") : ""}
            options={people.map((p) => [p, side[p] ?? p])}
            change={(v) => {
              restart();
              setFlip([]);
              setClients([v]);
              setKnown(true);
            }}
          />
        )}
      {!shot && people.length === 1 && (!known || open) && (
        <Choices
          name="client"
          label={"¿Quién es " + people[0] + "?"}
          showLabel
          value={!known ? "" : clients.length ? "interesado" : "nuestro"}
          options={[
            ["interesado", "Quien consulta"],
            ["nuestro", "La inmobiliaria"],
          ]}
          change={(v) => {
            restart();
            setFlip([]);
            setClients(v === "interesado" ? people : []);
            setKnown(true);
          }}
        />
      )}
      {(!known || open) && people.length > 2 && !shot && (
        <div
          className="choices"
          role="group"
          aria-label="¿Quiénes hacen la consulta?"
        >
          <span className="caption">¿Quiénes hacen la consulta?</span>
          {people.map((p) => (
            <label key={p}>
              <input
                type="checkbox"
                name="client"
                checked={clients.includes(p)}
                onChange={() => {
                  restart();
                  setClients(
                    clients.includes(p)
                      ? clients.filter((x) => x !== p)
                      : [...clients, p],
                  );
                  setKnown(true);
                }}
              />
              <span>{p}</span>
            </label>
          ))}
        </div>
      )}
      {!known && shot && (
        <div className="question" role="group" aria-label="Quién escribió">
          <p>
            <b>No se ve bien quién escribió cada mensaje.</b> Dejé a la derecha
            los que parecen nuestros. Tocá los que estén del lado equivocado.
          </p>
          <div>
            <button type="button" onClick={() => setKnown(true)}>
              Ya está bien
            </button>
          </div>
        </div>
      )}
      {needsDay(chat.messages) && (
        <div className="shotDay">
          <Choices
            name="shotDay"
            label={
              chat.messages.some((m) => m.day)
                ? "¿De qué día es la captura?"
                : "¿De qué día son estos mensajes?"
            }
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
            change={(v) =>
              setBase(
                v === "hoy"
                  ? today()
                  : v === "ayer"
                    ? yesterday()
                    : "2000-01-01",
              )
            }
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
      {doubtful >= 0 && (
        <div className="question" role="group" aria-label="Respuesta dudosa">
          <p>
            <b>¿Con este mensaje ya empezaron a resolver el pedido?</b>
          </p>
          {quote(doubtful)}
          <div>
            <button
              type="button"
              onClick={() => {
                const { maybe: _, ...now } = found;
                choose({ ...now, reply: doubtful });
              }}
            >
              Sí, ya era una respuesta
            </button>
            <button
              type="button"
              onClick={() => {
                if (chosen)
                  choose({
                    arrival: chosen.arrival,
                    ...firstReply(messages, theirs, chosen.arrival, [
                      ...skip,
                      doubtful,
                    ]),
                    notes: chosen.notes,
                  });
                setSkip([...skip, doubtful]);
              }}
            >
              No, todavía no
            </button>
          </div>
        </div>
      )}
      {early && found.arrival >= 0 && (
        <div className="question" role="group" aria-label="Primer pedido">
          <p>
            {found.weak ? (
              <b>¿Acá pidió algo sobre un inmueble?</b>
            ) : (
              <>
                <b>¿Este fue el primer pedido?</b> La conversación parece venir
                de antes.
              </>
            )}
          </p>
          {quote(found.arrival)}
          <div>
            <button type="button" onClick={() => setFirst("sí")}>
              {found.weak ? "Sí" : "Sí, empezó acá"}
            </button>
            <button
              type="button"
              onClick={() => setFirst(found.weak ? "no" : "antes")}
            >
              {found.weak ? "No, no es una consulta" : "No, hay anteriores"}
            </button>
          </div>
        </div>
      )}
      {more.length > 0 && !apart && (
        <div className="question" role="group" aria-label="Otro pedido">
          <p>
            <b>Más adelante parece pedir otra cosa.</b> ¿Es una consulta nueva o
            sigue con la misma búsqueda?
          </p>
          {more.map(quote)}
          <div>
            <button type="button" onClick={() => setApart("sí")}>
              Es otra consulta
            </button>
            <button type="button" onClick={() => setApart("no")}>
              Sigue la misma
            </button>
          </div>
        </div>
      )}
      {timeless !== undefined && (
        <div className="question" role="group" aria-label="Hora dudosa">
          <p>
            <b>
              {timeless === found.arrival
                ? target
                  ? "¿A qué hora escribió?"
                  : "¿A qué hora llegó este mensaje?"
                : "¿A qué hora se respondió?"}
            </b>{" "}
            No pude leerla bien.
          </p>
          {chat.images && messages[timeless].spot ? (
            <Shot
              image={chat.images[messages[timeless].spot.shot]}
              spot={messages[timeless].spot}
            />
          ) : (
            quote(timeless)
          )}
          <div>
            {messages[timeless].maybe?.map((time) => (
              <button
                type="button"
                key={time}
                onClick={() => setTime(timeless, time)}
              >
                {time}
              </button>
            ))}
            <input
              name="seenAt"
              inputMode="numeric"
              autoComplete="off"
              aria-label="Escribir la hora, 4 números"
              placeholder="hh:mm"
              value={typed}
              onChange={(e) => {
                const raw = e.target.value.replace(/[^\d:.]/g, "").slice(0, 5);
                const time = tidy(raw);
                if (raw.length > 3 && time.length === 5 && validTime(time))
                  setTime(timeless, time);
                else type(raw);
              }}
            />
            <button type="button" onClick={() => setTime(timeless, "")}>
              No se ve
            </button>
          </div>
          {typed.length > 3 && (
            <p className="error">Esa hora no existe. Van 4 números.</p>
          )}
        </div>
      )}
      {known && !target && found.arrival < 0 && (
        <div className="question" role="status">
          <p>
            <b>No encontré un pedido sobre un inmueble.</b> Si es una charla
            personal, no hay nada que cargar. Si hubo un pedido, tocá ese
            mensaje.
          </p>
        </div>
      )}
      {!pick.ask && children}
      <div className="links">
        {!open && (
          <button type="button" className="more" onClick={() => see(true)}>
            Ver mensajes
          </button>
        )}
        {!!chat.images?.length && (
          <button
            type="button"
            className="more"
            aria-expanded={original}
            onClick={() => showOriginal(!original)}
          >
            {original
              ? "Ocultar captura"
              : chat.images.length > 1
                ? "Ver capturas"
                : "Ver captura"}
          </button>
        )}
        {edit && (
          <button type="button" className="more" onClick={edit}>
            Editar todo
          </button>
        )}
        <button type="button" className="more" onClick={discard}>
          Usar otro chat
        </button>
      </div>
      {open && known && (
        <p className="help">
          {pending
            ? "Tocá el mensaje con la primera respuesta."
            : "Tocá un mensaje para cambiar la llegada o la respuesta."}
        </p>
      )}
      {open && !all && shown.length < messages.length && (
        <button type="button" className="more" onClick={() => showAll(true)}>
          Ver los {messages.length} mensajes
        </button>
      )}
      {open && (
        <div className="bubbles">
          {shown.map(({ m, i }) => {
            const mine = m.who === ours;
            const said = mine
              ? verdict(messages, i, (o) => o.who === theirs)
              : undefined;
            const mark = !known
              ? ""
              : i === pick.arrival && !pending
                ? arrivalName
                : i === pick.reply
                  ? replyName
                  : "";
            const why = said && !said.value ? plainly[said.act] : undefined;
            return (
              <div key={i} className={mine ? "ours" : "theirs"}>
                {m.gap && <p className="day">Acá puede faltar un mensaje</p>}
                {m.day && m.day !== messages[i - 1]?.day && (
                  <p className="day">{m.day.split("-").reverse().join("/")}</p>
                )}
                <button
                  type="button"
                  aria-pressed={!!mark}
                  onClick={() => tap(i)}
                >
                  {mark && <b>{mark}</b>}
                  <span>{m.text || "Mensaje sin texto"}</span>
                  <small>
                    {timeText(m)}
                    {!mark && why && " · " + why}
                  </small>
                </button>
                {known && last === i && (
                  <button
                    type="button"
                    className="more"
                    onClick={() => swap(i)}
                  >
                    {mine
                      ? "Lo escribió el interesado"
                      : "Lo escribimos nosotros"}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
