import { useEffect, useRef, useState, type FormEvent } from "react";
import { Check, ListPlus, Pencil, Sparkles, X } from "lucide-react";
import {
  blank,
  draftKey,
  greeting,
  keepDraft,
  keepMode,
  laterDay,
  moments,
  needsSameMinute,
  personal,
  ownWhatsApp,
  prefer,
  preferences,
  problems,
  readMode,
  savedDraft,
  tidy,
  viaOf,
  type Draft,
  type Mode,
} from "./draft";
import { readTable, splitBatch, type Table } from "./batch";
import {
  clash,
  conversations,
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
import { EventTime } from "./EventTime";
import { lookSame, similar } from "./find";
import { fit } from "./followup";
import { Intake } from "./Intake";
import { interpret, interpretUpdate } from "./interpret";
import { Messages } from "./Messages";
import { readTicket } from "./study";
import { Summary } from "./Summary";
import {
  actions,
  answer,
  channels,
  clock,
  dayOf,
  doubts,
  duration,
  nameOf,
  types,
  when,
  zones,
  type Case,
} from "./model";
import { plain } from "./spoken";

export const channelOptions: [string, string][] = [
  [channels[0], "WhatsApp oficina"],
  [channels[1], "WhatsApp asesor"],
  [channels[2], "Portal"],
  [channels[3], "Teléfono"],
  [channels[4], "Redes"],
];
export const actionOptions: [string, string][] = [
  [actions[0], "Dar información"],
  [actions[1], "Pedir un dato necesario"],
  [actions[2], "Hacer una gestión"],
  [greeting, "Solo saludar o avisar"],
];
const unset = "Sin determinar";
/** «El de la casa volvió a escribir» habla de algo ya cargado. */
const later = /\b(?:volvio|volvieron) a\b|\bconfirmo que\b|^(?:el|la|lo) del? /;
export const channelName = (c: string) =>
  channelOptions.find(([v]) => v === c)?.[1] ?? c;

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
  const apart = nested || !!incoming || !!given;
  const [recovered, setRecovered] = useState(
    () => !initial && !apart && !!savedDraft(id, blank()),
  );
  const [d, setDraft] = useState<Draft>(() =>
    incoming
      ? { ...fresh(), text: incoming.text }
      : (initial ?? (apart ? undefined : savedDraft(id, blank())) ?? fresh()),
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
  /** La persona ya dijo si el chat es o no de la ficha. */
  const [sure, confirm] = useState(false);
  const [error, warn] = useState("");
  const [extra, showExtra] = useState(
    d.type !== unset || d.zone !== unset || !!d.doubt,
  );
  const form = useRef<HTMLFormElement>(null);
  const touched = JSON.stringify(d) !== JSON.stringify(fresh());
  const pristine = useRef(!initial && !recovered);
  useEffect(() => {
    // Una apertura sin cambios no deja borrador.
    if (!pristine.current && !apart)
      keepDraft(id, touched && !isPasted(d.text) ? d : undefined);
  }, [d, id, touched, apart]);
  useEffect(() => {
    if (incoming?.text && pasted(incoming.text)) set({ text: "" });
  }, []);

  const set = (patch: Partial<Draft>) => {
    pristine.current = false;
    warn("");
    setDraft((old) => ({ ...old, ...patch }));
  };
  const asking = mode === "escribir" && d.notes === null;
  const replied = !!target || d.reply === "si";
  const { start, end } = moments(d, target);
  const left = problems(d, role, target);
  const via = viaOf(d, role, target);
  const same = target ? 0 : lookSame(d, cases);
  const known = (m: typeof start) => m.at === null || Number.isFinite(m.at);

  function propose(next: Draft) {
    set(next);
    showExtra(next.type !== unset || next.zone !== unset || !!next.doubt);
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
      const own = groups.find(({ messages }) => {
        const pick = pickFrom(messages, theirs);
        return relate(messages, pick, [target]);
      });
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
  // Una ficha cargada con la misma hora, o un chat que no es de esta ficha.
  const twin =
    pick && !target && !sure ? relate(readMessages, pick, cases) : undefined;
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
      if (split.length) return several?.(toDrafts(marked!.chat, split, role));
      // Si falta algo, se completa en la ficha; si no, ya se revisó acá.
      return problems(proposed, role, target).length
        ? propose(proposed)
        : finish(proposed, again);
    }
    if (!d.text.trim())
      return warn("Escribí, dictá o pegá qué pasó, o elegí una captura.");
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
    if (!apart) keepDraft(id);
    finish(ready, again);
  }

  const wait = duration(start, end);
  const summary =
    !target && !d.reply
      ? ""
      : replied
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

  /** Fichas parecidas: se sugieren, nunca se eligen solas. */
  const alike = (draft: Draft) => {
    const list = similar(draft, cases);
    if (!list.length) return;
    return (
      <div className="twins">
        <p>¿Ya estaba cargada? Si es el mismo pedido, seguí ahí.</p>
        {list.map((c) => (
          <button
            type="button"
            key={c.id}
            onClick={() => resume(c, draft, chat && marked?.chat)}
          >
            <b>{nameOf(c)}</b>
            <span>
              {c.id} · {when(c.events[0], clock())}
              {c.owner !== role && " · La tiene " + c.owner}
            </span>
          </button>
        ))}
        {!draft.doubt && (
          <button
            type="button"
            className="unsure"
            onClick={() => {
              const patch = { doubt: doubts[0] };
              if (asking) return setOver({ ...over, ...patch });
              set(patch);
              showExtra(true);
            }}
          >
            No estoy seguro
          </button>
        )}
      </div>
    );
  };
  /** Hay una pregunta arriba: el botón no compite con ella. */
  const waiting = asking && !!chat && !proposed && !nothing;
  const incompleteChat =
    !!proposed && problems(proposed, role, target).length > 0;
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
              showExtra(false);
              set(fresh());
            }}
          >
            Descartarla
          </button>
        </p>
      )}
      {!nested && (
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
            if (!target) keepMode(v as Mode);
            warn("");
          }}
        />
      )}
      {asking && !chat && (
        <Intake
          label={
            target
              ? "Contá qué hiciste o traé la conversación"
              : "Contá qué pasó o traé la conversación"
          }
          value={d.text}
          files={incoming?.files}
          placeholder={
            target
              ? "Le mandé los requisitos a las 1028"
              : "WhatsApp alquiler 1015, respondí 1028, envié requisitos"
          }
          help="Escribí, dictá con el teclado o pegá mensajes copiados de WhatsApp. También varias consultas juntas. Se lee en este dispositivo; el dictado depende de tu teclado."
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
                <b>Este chat ya está en {twin.id}.</b> {nameOf(twin)}, llegó{" "}
                {when(twin.events[0], clock())}
                {answer(twin)
                  ? ". Ya tiene su primera respuesta."
                  : ". Falta la primera respuesta."}
              </p>
              <div>
                <button
                  type="button"
                  onClick={() => resume(twin, proposed ?? d, marked!.chat)}
                >
                  Seguir en {twin.id}
                </button>
                {!!pick?.others?.length && (
                  <button
                    type="button"
                    onClick={() => setChat(rest(pick.others![0]))}
                  >
                    Cargar solo el pedido nuevo
                  </button>
                )}
                <button type="button" onClick={() => confirm(true)}>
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
                      change={(patch) => setOver({ ...over, ...patch })}
                      edit={() => propose(proposed)}
                    />
                    {!target && alike(proposed)}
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
                {chat ? "Volver a los mensajes" : "Editar texto"}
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
              <li>Entendí todo. Verificalo antes de guardar.</li>
            )}
          </ul>
        </div>
      )}
      {!asking && (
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
                  change={(channel) => set({ channel })}
                />
              </fieldset>
              <EventTime
                name="start"
                legend="¿Cuándo llegó?"
                draft={d.start}
                change={(start) => set({ start })}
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
                    ["Varias", "Varias"],
                    [unset, "No sé"],
                  ]}
                  change={(op) => set({ op })}
                />
              </fieldset>
              <label>
                Una seña para reconocerla{" "}
                <span className="optional">opcional</span>
                <input
                  name="ref"
                  maxLength={40}
                  autoComplete="off"
                  placeholder="Ej.: 2 amb. con balcón, aviso 4512"
                  value={d.ref}
                  onChange={(e) => set({ ref: e.target.value })}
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
              {!nested && alike(d)}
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
                  change={(v) => set({ reply: v as Draft["reply"] })}
                />
              </fieldset>
            </>
          )}
          {replied && (
            <>
              <fieldset>
                <legend>¿Qué hicieron primero?</legend>
                <Choices
                  name="action"
                  label="Primera acción"
                  className="two"
                  value={d.action}
                  options={actionOptions.filter(
                    ([v]) =>
                      v !== greeting ||
                      !target?.events.some(
                        (e) => e.kind === "Acuse" && !e.void,
                      ),
                  )}
                  change={(action) => set({ action })}
                />
                {target?.events.some((e) => e.kind === "Acuse" && !e.void) && (
                  <span className="help">
                    Un saludo o un aviso todavía no cuenta.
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
                change={(end) => set({ end })}
              />
              <label className="inline">
                Respondieron por
                <select
                  name="via"
                  value={via}
                  onChange={(e) => set({ via: e.target.value })}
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
                      set({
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
            <button
              type="button"
              className="more"
              onClick={() => showExtra(true)}
            >
              <ListPlus />
              Agregar inmueble, zona o una duda
            </button>
          )}
          {!target && extra && (
            <>
              <div className="pair">
                <label>
                  Inmueble
                  <select
                    name="type"
                    value={d.type}
                    onChange={(e) => set({ type: e.target.value })}
                  >
                    {types.map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Zona
                  <select
                    name="zone"
                    value={d.zone}
                    onChange={(e) => set({ zone: e.target.value })}
                  >
                    {zones.map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </label>
              </div>
              <label>
                ¿Algo para revisar?
                <select
                  name="doubt"
                  value={d.doubt}
                  onChange={(e) => set({ doubt: e.target.value })}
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
                  : asking && incompleteChat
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
            (!asking || (!!proposed && !split.length && !incompleteChat)) && (
              <button className="outline again" value="otra">
                Guardar y cargar otra
              </button>
            )}
        </div>
      </div>
    </form>
  );
}
