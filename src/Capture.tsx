import { useEffect, useRef, useState, type FormEvent } from "react";
import { Check, Pencil, Sparkles, X } from "lucide-react";
import { Alike } from "./Alike";
import { ByHand } from "./ByHand";
import {
  blank,
  draftKey,
  greeting,
  keepDraft,
  keepMode,
  moments,
  ownWhatsApp,
  problems,
  readMode,
  savedDraft,
  tidy,
  type Draft,
  type Mode,
} from "./draft";
import { readTable, splitBatch, type Table } from "./batch";
import {
  clash,
  conversations,
  holds,
  isPasted,
  propose as pickFrom,
  others,
  ours,
  readChat,
  relate,
  theirs,
  toAnswer,
  toDraft,
  toDrafts,
  type Chat,
  type Pick as Marked,
} from "./chat";
import { Choices } from "./Choices";
import { fit } from "./followup";
import { Intake } from "./Intake";
import { interpret, interpretUpdate } from "./interpret";
import { modeOptions } from "./labels";
import { Messages } from "./Messages";
import { answer, clock, duration, nameOf, when, type Case } from "./model";
import { prefer, preferences } from "./store";
import { plain } from "./spoken";
import { readTicket } from "./study";
import { Summary } from "./Summary";

/** «El de la casa volvió a escribir» habla de algo ya cargado. */
const later = /\b(?:volvio|volvieron) a\b|\bconfirmo que\b|^(?:el|la|lo) del? /;

type Props = {
  role: string;
  cases: Case[];
  target?: Case;
  /** Borrador a corregir después de haber guardado. */
  initial?: Draft;
  /** Canal y día que se repiten al cargar varias seguidas. */
  carry?: Pick<Draft, "channel" | "start">;
  /** Confirmación de la ficha anterior al cargar varias seguidas. */
  notice?: { text: string; undo: () => void };
  /** `rest` es otro pedido que venía en el mismo chat. */
  save: (draft: Draft, again: boolean, rest?: Chat) => void;
  /** Decidió que no es nueva: sigue en la ficha existente. */
  resume: (c: Case, draft: Draft, chat?: Chat) => void;
  /** Una candidata de una carga múltiple: se devuelve sin registrar. */
  nested?: boolean;
  /** Lo que llegó compartido desde otra aplicación. */
  incoming?: { text: string; files: File[] };
  /** Conversación ya leída. */
  chat?: Chat;
  /** El texto, la planilla o los chats traían varias consultas. */
  several?: (drafts: Draft[], table?: Table, note?: string) => void;
  /** El chat no era de esta ficha. */
  asNew?: (chat: Chat) => void;
  /** Pegaron el aviso de una derivación. */
  receive?: (c: Case) => void;
  /** Hablaba de una consulta que ya estaba. */
  asUpdate?: (text: string) => void;
  close: () => void;
};

export function Capture(props: Props) {
  const {
    role,
    cases,
    target,
    initial,
    carry,
    notice,
    nested,
    incoming,
    chat: given,
    several,
    asNew,
    receive,
    asUpdate,
    save,
    resume,
    close,
  } = props;
  const id = draftKey(role, target);
  const fresh = () => ({ ...blank(ownWhatsApp(role)), ...carry });
  // Lo que llega de afuera no toca una carga a medio hacer.
  const aside = nested || !!incoming || !!given;
  const [recovered, setRecovered] = useState(
    () => !initial && !aside && !!savedDraft(id, blank()),
  );
  const [d, setDraft] = useState<Draft>(() =>
    incoming
      ? { ...fresh(), text: incoming.text }
      : (initial ?? (aside ? undefined : savedDraft(id, blank())) ?? fresh()),
  );
  const [mode, setMode] = useState<Mode>(() =>
    incoming || given
      ? "escribir"
      : target || nested
        ? "tocar"
        : initial
          ? initial.notes
            ? "escribir"
            : "tocar"
          : readMode(),
  );
  // La conversación vive solo acá: al cerrar, desaparece.
  const [chat, setChat] = useState(given);
  const [marked, mark] = useState<{
    chat: Chat;
    pick: Marked;
    mine?: string;
  }>();
  /** Correcciones hechas sobre el resumen. */
  const [over, setOver] = useState<Partial<Draft>>({});
  /** La persona ya dijo que el chat es de la ficha. */
  const [sure, confirm] = useState(false);
  const [error, warn] = useState("");
  const form = useRef<HTMLFormElement>(null);
  const touched = JSON.stringify(d) !== JSON.stringify(fresh());
  const pristine = useRef(!initial && !recovered);
  useEffect(() => {
    // Una apertura sin cambios no deja borrador.
    if (!pristine.current && !aside)
      keepDraft(id, touched && !isPasted(d.text) ? d : undefined);
  }, [d, id, touched, aside]);
  useEffect(() => {
    if (incoming?.text && pasted(incoming.text)) set({ text: "" });
  }, []);

  const set = (patch: Partial<Draft>) => {
    pristine.current = false;
    warn("");
    setDraft((old) => ({ ...old, ...patch }));
  };
  const amend = (patch: Partial<Draft>) => {
    warn("");
    setOver((old) => ({ ...old, ...patch }));
  };
  const asking = mode === "escribir" && d.notes === null;
  const { start, end } = moments(d, target);
  const left = problems(d, role, target);
  const known = (m: typeof start) => m.at === null || Number.isFinite(m.at);

  function propose(next: Draft) {
    set(next);
    form.current?.parentElement?.scrollTo(0, 0);
  }
  /** Un chat, o varios pegados juntos. */
  function take(next: Chat) {
    const groups = conversations(next.messages, preferences().name);
    warn("");
    setOver({});
    confirm(false);
    if (groups.length < 2) return setChat(next);
    if (target) {
      const own = groups.find((g) => holds(g.messages, target));
      return own
        ? setChat({ ...next, messages: own.messages })
        : warn("Son varios chats y ninguno parece de " + target.id + ".");
    }
    const drafts = groups.map(({ messages }) =>
      toDrafts(
        { ...next, messages },
        others(messages, pickFrom(messages, theirs)),
        role,
      ),
    );
    const none = drafts.filter((g) => !g.length).length;
    if (none === groups.length)
      return warn(
        "Son " + groups.length + " chats y en ninguno encontré un pedido.",
      );
    several?.(
      drafts.flat(),
      undefined,
      none
        ? (none === 1
            ? "En 1 chat no encontré un pedido"
            : "En " + none + " chats no encontré un pedido") +
            ". Si lo hubo, cargalo aparte."
        : undefined,
    );
  }
  function pasted(text: string) {
    const c = !target && readTicket(text);
    if (c && receive) {
      receive(c);
      return true;
    }
    const messages = readChat(text);
    if (!messages.length) return false;
    take({ messages, how: "chat" });
    return true;
  }
  const pick = marked?.pick;
  const readMessages = chat && marked ? marked.chat.messages : [];
  const rejected = over.apart ?? [];
  // El mismo pedido ya cargado, o un chat que no es de esta ficha.
  const twin =
    chat && marked && pick && !target
      ? relate(
          marked.chat,
          pick,
          cases.filter((c) => !rejected.includes(c.id)),
          role,
        ).same
      : undefined;
  const wrong = target && !sure ? clash(readMessages, target) : undefined;
  const proposed: Draft | undefined =
    !chat ||
    !marked ||
    !pick ||
    pick.ask ||
    twin ||
    wrong ||
    (target ? pick.reply : pick.arrival) < 0
      ? undefined
      : {
          ...(target
            ? toAnswer(marked.chat, pick.reply)
            : toDraft(marked.chat, pick, role)),
          ...over,
        };
  const split = !target && proposed ? (pick?.others ?? []) : [];
  const nothing =
    !!pick && !pick.ask && !target && pick.arrival < 0 && !twin && !!chat;
  /** Desde dónde sigue el otro pedido del mismo chat. */
  const rest = (from?: number): Chat | undefined =>
    from === undefined || !marked
      ? undefined
      : { ...marked.chat, messages: marked.chat.messages.slice(from) };
  function finish(draft: Draft, again: boolean) {
    if (marked?.mine && ![ours, theirs].includes(marked.mine))
      prefer({ name: marked.mine });
    save(draft, again, target && rest(pick?.others?.[0]));
  }
  function read(again = false) {
    if (chat) {
      if (nothing) return close();
      if (wrong || twin) return warn("Primero elegí una de las opciones.");
      if (pick?.ask) return warn(pick.ask);
      if (!proposed) return warn("Tocá el mensaje con la primera respuesta.");
      if (split.length)
        return several?.(
          toDrafts(marked!.chat, split, role).map((x, i) => ({
            ...x,
            // Dónde empieza el otro pedido lo acaba de confirmar la persona.
            doubt: i ? "" : x.doubt,
            apart: over.apart,
          })),
        );
      // Si falta algo, se completa en la ficha; si no, ya se revisó acá.
      return problems(proposed, role, target).length
        ? propose(proposed)
        : finish(proposed, again);
    }
    if (!d.text.trim())
      return warn("Escribí o pegá qué pasó, o elegí una captura.");
    if (pasted(d.text)) return set({ text: "" });
    if (target) {
      const next = fit(interpretUpdate(d.text, role), target, role);
      return "answer" in next
        ? propose(next.answer)
        : warn("No encontré una respuesta. Contá qué hiciste y a qué hora.");
    }
    const table = readTable(d.text);
    if (table?.drafts.length) return several?.(table.drafts, table);
    const batch = splitBatch(d.text, role);
    if (batch.length) return several?.(batch);
    propose(interpret(d.text, role));
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const button = (e.nativeEvent as SubmitEvent).submitter;
    const again = button?.getAttribute("value") === "otra";
    if (asking) return read(again);
    // Enter puede llegar antes de salir del campo de hora.
    const ready = {
      ...d,
      start: { ...d.start, time: tidy(d.start.time) },
      end: { ...d.end, time: tidy(d.end.time) },
    };
    const [first] = problems(ready, role, target);
    if (first) {
      setDraft(ready);
      warn(first.text);
      const field = form.current?.querySelector<HTMLElement>(
        '[name="' + first.name + '"]',
      );
      field?.focus({ preventScroll: true });
      (field?.closest("fieldset") ?? field)?.scrollIntoView({
        block: "center",
      });
      return;
    }
    if (!aside) keepDraft(id);
    finish(ready, again);
  }

  const wait = duration(start, end);
  const summary =
    !target && !d.reply
      ? ""
      : target || d.reply === "si"
        ? d.action === greeting
          ? "Queda pendiente. Un saludo o un aviso no cuenta como respuesta."
          : !known(start) || !known(end)
            ? ""
            : start.at === null || end.at === null
              ? "Espera sin calcular · Falta una hora"
              : wait
                ? "Espera: " + wait
                : "Revisá los horarios"
        : known(start)
          ? "Queda pendiente · Llegó " + when(start, clock())
          : "Queda pendiente";

  /** Hay una pregunta arriba: el botón no compite con ella. */
  const waiting = asking && !!chat && !proposed && !nothing;
  const incomplete = !!proposed && problems(proposed, role, target).length > 0;
  return (
    <form ref={form} className="capture" onSubmit={submit} noValidate>
      <div className="modalHead">
        <h2 id="heading">
          {target
            ? "Primera respuesta"
            : nested
              ? "Revisar consulta"
              : "Nueva consulta"}
        </h2>
        <button type="button" aria-label="Cerrar" onClick={close}>
          <X />
        </button>
      </div>
      {target && (
        <p className="about">
          <b>{nameOf(target)}</b>
          <span>
            {target.id} · Llegó {when(target.events[0], clock())}
          </span>
        </p>
      )}
      {notice && !touched && (
        <p className="note saved" role="status">
          <Check /> {notice.text}
          <button type="button" onClick={notice.undo}>
            Corregir
          </button>
        </p>
      )}
      {recovered && touched && (
        <p className="note" role="status">
          Quedó una carga sin terminar
          {d.start.time && ", de las " + d.start.time}.
          <button
            type="button"
            onClick={() => {
              setRecovered(false);
              setDraft(fresh());
            }}
          >
            Descartarla
          </button>
        </p>
      )}
      {!nested && !chat && (
        <Choices
          name="mode"
          label="Forma de carga"
          className="segmented"
          value={mode}
          options={modeOptions}
          change={(v) => {
            setMode(v as Mode);
            if (!target) keepMode(v as Mode);
            warn("");
          }}
        />
      )}
      {asking && !chat && (
        <Intake
          label={
            target
              ? "Pegá el chat o contá qué hiciste"
              : "Pegá el chat o contalo"
          }
          value={d.text}
          files={incoming?.files}
          placeholder={
            target
              ? "Le mandé los requisitos a las 1028"
              : "WhatsApp alquiler 1015, respondí 1028, envié requisitos"
          }
          help="Podés traer varios chats o contar varias consultas juntas. Se lee en este dispositivo y los mensajes no se guardan."
          change={(text) => set({ text })}
          enter={read}
          pasted={pasted}
          found={take}
        />
      )}
      {asking && chat && (
        <>
          {wrong && target && (
            <div className="question" role="group" aria-label="Otra ficha">
              <p>
                <b>Este chat no parece de {target.id}.</b> {wrong}
              </p>
              <div>
                <button
                  type="button"
                  onClick={() => asNew?.(pick?.ask ? chat : marked!.chat)}
                >
                  Cargarlo como consulta nueva
                </button>
                <button type="button" onClick={() => confirm(true)}>
                  Sí es de {target.id}
                </button>
              </div>
            </div>
          )}
          {twin && (
            <div className="question" role="group" aria-label="Ya cargada">
              <p>
                <b>Parece el mismo pedido que {twin.id}.</b> {nameOf(twin)},
                llegó {when(twin.events[0], clock())}
                {answer(twin) ? ", ya respondida." : ", sin respuesta."}
              </p>
              <div>
                <button
                  type="button"
                  onClick={() => resume(twin, proposed ?? d, marked!.chat)}
                >
                  Es la misma
                </button>
                {!!pick?.others?.length && (
                  <button
                    type="button"
                    onClick={() => setChat(rest(pick.others![0]))}
                  >
                    Cargar solo el pedido nuevo
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => amend({ apart: [...rejected, twin.id] })}
                >
                  Es otra consulta
                </button>
              </div>
            </div>
          )}
          <div hidden={!!wrong}>
            <Messages
              key={chat.messages.length + (chat.messages[0]?.text ?? "")}
              chat={chat}
              target={target}
              change={(chat, pick, mine) => {
                mark({ chat, pick, mine });
                warn("");
              }}
              edit={
                proposed && !split.length ? () => propose(proposed) : undefined
              }
              discard={() => {
                setChat(undefined);
                mark(undefined);
              }}
            >
              {proposed && split.length > 0 ? (
                <p className="note">
                  Son {split.length + 1} consultas. Las revisás juntas en el
                  próximo paso.
                </p>
              ) : (
                proposed && (
                  <>
                    <Summary
                      draft={proposed}
                      target={target}
                      asked={
                        target ? undefined : readMessages[pick!.arrival]?.text
                      }
                      replied={readMessages[pick!.reply]?.text}
                      change={amend}
                    />
                    {!target && (
                      <Alike
                        draft={proposed}
                        role={role}
                        cases={cases}
                        pick={(c) => resume(c, proposed, marked!.chat)}
                        change={amend}
                      />
                    )}
                  </>
                )
              )}
            </Messages>
          </div>
        </>
      )}
      {(mode === "escribir" || target || nested) && d.notes && (
        <div className="reading">
          <p>
            {d.text
              ? "«" + d.text + "»"
              : d.how === "tabla"
                ? "Leído de una planilla."
                : "Leído de la conversación. Los mensajes no se guardan."}
            {mode === "escribir" && (d.text || chat) && (
              <button type="button" onClick={() => set({ notes: null })}>
                <Pencil size={14} />
                {chat ? "Volver al chat" : "Editar texto"}
              </button>
            )}
          </p>
          {asUpdate && !target && later.test(plain(d.text)) && (
            <p>
              Parece una novedad.
              <button type="button" onClick={() => asUpdate(d.text)}>
                Buscar la consulta ya cargada
              </button>
            </p>
          )}
          <ul>
            {[...d.notes, ...left.map((p) => p.text)].map((n) => (
              <li key={n}>{n}</li>
            ))}
            {!d.notes.length && !left.length && (
              <li>No falta nada. Revisalo antes de guardar.</li>
            )}
          </ul>
        </div>
      )}
      {!asking && (
        <ByHand
          draft={d}
          role={role}
          cases={cases}
          target={target}
          change={set}
        >
          {!nested && (
            <Alike
              draft={d}
              role={role}
              cases={cases}
              pick={(c) => resume(c, d, chat && marked?.chat)}
              change={set}
            />
          )}
        </ByHand>
      )}
      <div className="bar">
        {error ? (
          <p className="error" role="alert">
            {error}
          </p>
        ) : (
          !asking && (
            <p className="estimate" aria-live="polite">
              {summary}
            </p>
          )
        )}
        <div className="barButtons">
          <button className={(waiting ? "outline" : "primary") + " save"}>
            {asking && !proposed && !nothing ? <Sparkles /> : <Check />}
            {nothing
              ? "No cargar nada"
              : asking && !chat
                ? "Leer"
                : asking && split.length
                  ? "Revisar las " + (split.length + 1)
                  : asking && incomplete
                    ? "Completar lo que falta"
                    : asking && !proposed
                      ? "Continuar"
                      : nested
                        ? "Listo"
                        : target
                          ? "Guardar respuesta"
                          : "Guardar consulta"}
          </button>
          {!target &&
            !nested &&
            (!asking || (!!proposed && !split.length && !incomplete)) && (
              <button className="outline again" value="otra">
                Guardar y cargar otra
              </button>
            )}
        </div>
      </div>
    </form>
  );
}
