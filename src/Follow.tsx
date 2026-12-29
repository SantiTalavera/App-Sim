import { useEffect, useRef, useState, type FormEvent } from "react";
import { Check, Sparkles, X } from "lucide-react";
import { channelName } from "./Capture";
import {
  clash,
  isPasted,
  readChat,
  toAnswer,
  toFollow,
  type Chat,
  type Pick as Marked,
} from "./chat";
import { Choices } from "./Choices";
import {
  draftKey,
  keepDraft,
  keepMode,
  nowTime,
  readMode,
  savedDraft,
  tidy,
  today,
  type Draft,
  type Mode,
} from "./draft";
import { EventTime } from "./EventTime";
import {
  addSteps,
  allowed,
  blankFollow,
  closing,
  fit,
  followProblems,
  newItem,
  type FollowDraft,
} from "./followup";
import { Intake } from "./Intake";
import { interpretUpdate } from "./interpret";
import { Messages } from "./Messages";
import {
  answer,
  channels,
  clock,
  nameOf,
  results,
  situation,
  situationText,
  steps,
  unanswered,
  when,
  type Case,
} from "./model";

const labels: Record<string, string> = {
  [steps.wrote]: "Me escribió",
  [steps.did]: "Le respondí",
  [steps.visit]: "Coordinamos una visita",
  [steps.waiting]: "Espero su respuesta",
  [steps.todo]: "Tengo que contactarlo",
  [closing]: "Terminó la atención",
};
const timeLegend: Record<string, string> = {
  [steps.wrote]: "¿Cuándo escribió?",
  [steps.did]: "¿Cuándo respondiste?",
  [steps.visit]: "¿Cuándo la coordinaron?",
  [steps.waiting]: "¿Desde cuándo esperás?",
  [steps.todo]: "¿Desde cuándo?",
  [closing]: "¿Cuándo terminó?",
};

type Props = {
  role: string;
  target: Case;
  initial?: FollowDraft;
  /** Conversación ya leída que corresponde a esta ficha. */
  chat?: Chat;
  save: (c: Case) => void;
  /** La frase describía la primera atención de una consulta pendiente. */
  answerWith: (draft: Draft) => void;
  /** El chat no era de esta ficha. */
  asNew: (chat: Chat) => void;
  close: () => void;
};

export function Follow({
  role,
  target,
  initial,
  chat: given,
  save,
  answerWith,
  asNew,
  close,
}: Props) {
  const id = draftKey(role, target) + "/novedad";
  const [d, setDraft] = useState<FollowDraft>(
    () => initial ?? savedDraft(id, blankFollow()) ?? blankFollow(),
  );
  const [mode, setMode] = useState<Mode>(() =>
    given ? "escribir" : initial ? "tocar" : d.notes ? "escribir" : readMode(),
  );
  const [chat, setChat] = useState(given);
  const [marked, mark] = useState<{ chat: Chat; pick: Marked }>();
  // Si se llegó desde la sugerencia, la persona ya eligió la ficha.
  const [sure, confirm] = useState(!!given);
  const wrong =
    chat && marked && !sure ? clash(marked.chat.messages, target) : undefined;
  const [error, warn] = useState("");
  const form = useRef<HTMLFormElement>(null);
  const empty = !d.items.length && !d.text;
  useEffect(
    () => keepDraft(id, empty || isPasted(d.text) ? undefined : d),
    [d, id, empty],
  );
  const set = (patch: Partial<FollowDraft>) => {
    warn("");
    setDraft((old) => ({ ...old, ...patch }));
  };
  const asking = mode === "escribir" && d.notes === null;
  const can = allowed(target, role);
  const has = (step: string) => d.items.some((i) => i.step === step);
  const only = d.items.length === 1 ? d.items[0] : undefined;
  // «Fue ahora» es explícito en el botón. No se ofrece si la hora vino de un texto.
  const instant =
    !!only &&
    d.notes === null &&
    !only.time.time &&
    !only.time.dateOnly &&
    only.time.day === today();

  function pasted(text: string) {
    const messages = readChat(text);
    if (messages.length) setChat({ messages, how: "chat" });
    return messages.length > 0;
  }
  function read() {
    if (chat && marked) {
      const { chat: read, pick } = marked;
      if (wrong) return warn("Primero elegí una de las opciones.");
      if (pick.ask) return warn(pick.ask);
      if (target.owner === role && !answer(target) && pick.reply >= 0) {
        keepDraft(id);
        return answerWith(toAnswer(read, pick.reply));
      }
      const next = toFollow(read, pick);
      const items = next.items.filter((i) => can.includes(i.step));
      return items.length
        ? set({ ...next, items })
        : warn("Tocá el mensaje que querés registrar.");
    }
    if (!d.text.trim())
      return warn("Escribí, dictá o pegá qué pasó, o elegí una captura.");
    if (pasted(d.text)) return set({ text: "" });
    const next = fit(interpretUpdate(d.text, role), target, role);
    if ("answer" in next) {
      keepDraft(id);
      return answerWith(next.answer);
    }
    set(next.follow);
  }
  function submit(e: FormEvent) {
    e.preventDefault();
    if (asking) return read();
    const ready = {
      ...d,
      items: d.items.map((i) => ({
        ...i,
        time: instant ? nowTime() : { ...i.time, time: tidy(i.time.time) },
      })),
    };
    const [first] = followProblems(target, ready, role);
    if (first) {
      warn(first.text);
      form.current
        ?.querySelector<HTMLElement>('[name="' + first.name + '"]')
        ?.focus();
      return;
    }
    keepDraft(id);
    save(addSteps(target, ready, role));
  }
  return (
    <form ref={form} className="capture" onSubmit={submit} noValidate>
      <div className="modalHead">
        <h2 id="heading">¿Qué pasó?</h2>
        <button type="button" aria-label="Cerrar" onClick={close}>
          <X />
        </button>
      </div>
      <p className="hint">
        {target.id} · {nameOf(target)} · Llegó {when(target.events[0], clock())}
        {target.owner !== role && " · La tiene " + target.owner}
      </p>
      <Choices
        name="mode"
        label="Forma de carga"
        className="segmented"
        value={mode}
        options={[
          ["tocar", "Con botones"],
          ["escribir", "Texto, chat o captura"],
        ]}
        change={(v) => {
          setMode(v as Mode);
          keepMode(v as Mode);
          warn("");
        }}
      />
      {asking ? (
        chat ? (
          <>
            {wrong && (
              <div className="question" role="group" aria-label="Otra ficha">
                <p>
                  <b>Este chat no parece de {target.id}.</b> {wrong}
                </p>
                <div>
                  <button type="button" onClick={() => asNew(chat)}>
                    Cargarlo como consulta nueva
                  </button>
                  <button type="button" onClick={() => confirm(true)}>
                    Sí es de {target.id}
                  </button>
                </div>
              </div>
            )}
            <Messages
              chat={chat}
              target={target}
              change={(chat, pick) => {
                mark({ chat, pick });
                warn("");
              }}
              discard={() => {
                setChat(undefined);
                mark(undefined);
              }}
            />
          </>
        ) : (
          <Intake
            label="Contá qué pasó o traé la conversación"
            value={d.text}
            placeholder="Me respondió a las 1530 y coordinamos una visita"
            help="Escribí, dictá con el teclado o pegá mensajes copiados de WhatsApp. Solo lo importante. Se lee en este dispositivo; el dictado depende de tu teclado."
            change={(text) => set({ text })}
            enter={read}
            pasted={pasted}
            found={setChat}
          />
        )
      ) : (
        <>
          {d.notes && (
            <div className="reading">
              <p>
                {d.text
                  ? "«" + d.text + "»"
                  : "Leído de la conversación. Los mensajes no se guardan."}
                <button
                  type="button"
                  onClick={() => {
                    setMode("escribir");
                    set({ notes: null });
                  }}
                >
                  {chat ? "Volver a los mensajes" : "Editar texto"}
                </button>
              </p>
              <ul>
                {[
                  ...d.notes,
                  ...followProblems(target, d, role).map((p) => p.text),
                ].map((n) => (
                  <li key={n}>{n}</li>
                ))}
              </ul>
            </div>
          )}
          <div className="steps">
            {can.map((step) => (
              <button
                type="button"
                key={step}
                name="step"
                aria-pressed={has(step)}
                onClick={() =>
                  set({
                    items: has(step)
                      ? d.items.filter((i) => i.step !== step)
                      : [...d.items, newItem(step)],
                  })
                }
              >
                {labels[step]}
              </button>
            ))}
          </div>
          {has(closing) && (
            <fieldset>
              <legend>¿Cómo terminó?</legend>
              <Choices
                name="result"
                label="Resultado"
                className="two"
                value={d.result}
                options={(answer(target) ? results : unanswered).map((r) => [
                  r,
                  r,
                ])}
                change={(result) => set({ result })}
              />
              {d.result === results[4] && (
                <span className="help">
                  No significa que desistió. Si vuelve a escribir, la retomás
                  acá.
                </span>
              )}
            </fieldset>
          )}
          {d.items.map((item, n) => (
            <EventTime
              key={item.step}
              name={"time" + n}
              legend={timeLegend[item.step]}
              draft={item.time}
              change={(time) =>
                set({
                  items: d.items.map((i) => (i === item ? { ...i, time } : i)),
                })
              }
            />
          ))}
          {has(steps.wrote) && (
            <label className="inline">
              Por dónde
              <select
                name="via"
                value={d.via}
                onChange={(e) => set({ via: e.target.value })}
              >
                <option value="">Sin indicar</option>
                {channels.map((c) => (
                  <option key={c} value={c}>
                    {channelName(c)}
                  </option>
                ))}
              </select>
            </label>
          )}
        </>
      )}
      <div className="bar">
        {error ? (
          <p className="error" role="alert">
            {error}
          </p>
        ) : (
          !asking &&
          !empty && (
            <p className="estimate" aria-live="polite">
              {followProblems(target, d, role).length
                ? ""
                : "Queda: " +
                  situationText[situation(addSteps(target, d, role))]}
            </p>
          )
        )}
        <div className="barButtons">
          <button className="primary save">
            {asking ? <Sparkles /> : <Check />}
            {asking
              ? "Leer la novedad"
              : instant
                ? "Fue ahora, guardar"
                : "Guardar novedad"}
          </button>
        </div>
      </div>
    </form>
  );
}
