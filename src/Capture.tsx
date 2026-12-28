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
  problems,
  readMode,
  savedDraft,
  tidy,
  viaOf,
  type Draft,
  type Mode,
} from "./draft";
import { Choices } from "./Choices";
import { EventTime } from "./EventTime";
import { lookSame, similar } from "./find";
import { interpret } from "./interpret";
import {
  actions,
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
  save: (draft: Draft, again: boolean) => void;
  /** Decidió que no es nueva: sigue en la ficha existente. */
  resume: (c: Case, draft: Draft) => void;
  close: () => void;
};

export function Capture(props: Props) {
  const { role, cases, target, initial, carry, notice, save, resume, close } =
    props;
  const id = draftKey(role, target);
  const fresh = () => ({ ...blank(ownWhatsApp(role)), ...carry });
  const [recovered, setRecovered] = useState(
    () => !initial && !!savedDraft(id, blank()),
  );
  const [d, setDraft] = useState<Draft>(
    () => initial ?? savedDraft(id, blank()) ?? fresh(),
  );
  const [mode, setMode] = useState<Mode>(() =>
    target
      ? "tocar"
      : initial
        ? initial.notes
          ? "escribir"
          : "tocar"
        : readMode(),
  );
  const [error, warn] = useState("");
  const [extra, showExtra] = useState(
    d.type !== unset || d.zone !== unset || !!d.doubt,
  );
  const form = useRef<HTMLFormElement>(null);
  const touched = JSON.stringify(d) !== JSON.stringify(fresh());
  const pristine = useRef(!initial && !recovered);
  useEffect(() => {
    // Una apertura sin cambios no deja borrador.
    if (!pristine.current) keepDraft(id, touched ? d : undefined);
  }, [d, id, touched]);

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
  const twins = target ? [] : similar(d, cases);
  const same = target ? 0 : lookSame(d, cases);
  const known = (m: typeof start) => m.at === null || Number.isFinite(m.at);

  function read() {
    if (!d.text.trim()) return warn("Escribí o dictá qué pasó.");
    const next = interpret(d.text, role);
    set(next);
    showExtra(next.type !== unset || next.zone !== unset || !!next.doubt);
    form.current?.parentElement?.scrollTo(0, 0);
  }
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (asking) return read();
    const button = (e.nativeEvent as SubmitEvent).submitter;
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
    keepDraft(id);
    save(ready, button?.getAttribute("value") === "otra");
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

  return (
    <form ref={form} className="capture" onSubmit={submit} noValidate>
      <div className="modalHead">
        <h2 id="heading">{target ? "Registrar atención" : "Nueva consulta"}</h2>
        <button type="button" aria-label="Cerrar" onClick={close}>
          <X />
        </button>
      </div>
      {target && (
        <p className="hint">
          {target.id} · {nameOf(target)} · Llegó{" "}
          {when(target.events[0], clock())}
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
          Seguís con lo que habías empezado.
          <button
            type="button"
            onClick={() => {
              setRecovered(false);
              showExtra(false);
              set(fresh());
            }}
          >
            Empezar de cero
          </button>
        </p>
      )}
      {!target && (
        <Choices
          name="mode"
          label="Forma de carga"
          className="segmented"
          value={mode}
          options={[
            ["tocar", "Con botones"],
            ["escribir", "Escribir o dictar"],
          ]}
          change={(v) => {
            setMode(v as Mode);
            keepMode(v as Mode);
            warn("");
          }}
        />
      )}
      {mode === "escribir" && !target && asking && (
        <label>
          Contá qué pasó, con las horas
          <textarea
            name="text"
            rows={3}
            value={d.text}
            placeholder="WhatsApp alquiler 1015, respondí 1028, envié requisitos"
            onChange={(e) => set({ text: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                read();
              }
            }}
          />
          <span className="help">
            Para dictar, usá el micrófono del teclado. No pongas nombres ni
            teléfonos.
          </span>
        </label>
      )}
      {(mode === "escribir" || target) && d.notes && (
        <div className="reading">
          <p>
            «{d.text}»
            {!target && (
              <button type="button" onClick={() => set({ notes: null })}>
                <Pencil size={14} />
                Editar texto
              </button>
            )}
          </p>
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
              {twins.length > 0 && (
                <div className="twins">
                  <p>¿Ya estaba cargada? Si es el mismo pedido, seguí ahí.</p>
                  {twins.map((c) => (
                    <button
                      type="button"
                      key={c.id}
                      onClick={() => resume(c, d)}
                    >
                      <b>{nameOf(c)}</b>
                      <span>
                        {c.id} · {when(c.events[0], clock())}
                        {c.owner !== role && " · La tiene " + c.owner}
                      </span>
                    </button>
                  ))}
                  {!d.doubt && (
                    <button
                      type="button"
                      className="unsure"
                      onClick={() => {
                        set({ doubt: doubts[0] });
                        showExtra(true);
                      }}
                    >
                      No estoy seguro
                    </button>
                  )}
                </div>
              )}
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
          <button className="primary save">
            {asking ? <Sparkles /> : <Check />}
            {asking
              ? "Completar la ficha"
              : target
                ? "Guardar atención"
                : "Guardar consulta"}
          </button>
          {!target && !asking && (
            <button className="outline again" value="otra">
              Guardar y cargar otra
            </button>
          )}
        </div>
      </div>
    </form>
  );
}
