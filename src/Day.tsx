import { useState, type FormEvent } from "react";
import { Check, Minus, Plus, X } from "lucide-react";
import { Choices } from "./Choices";
import { today, yesterday } from "./draft";
import {
  arrivedOn,
  clock,
  dayOf,
  nameOf,
  readDay,
  situation,
  when,
  type Case,
  type Day as Closing,
  type State,
} from "./model";

/** Los últimos siete días en que esta cuenta ya estaba registrando. */
export function openDays({ cases, days }: State, role: string) {
  const first = cases
    .filter((c) => c.events[0].by === role)
    .map((c) => dayOf(c.events[0]))
    .concat(
      Object.keys(days)
        .filter((k) => k.startsWith(role))
        .map((k) => k.slice(-10)),
    )
    .sort()[0];
  const list: string[] = [];
  const d = new Date(today() + "T00:00:00Z");
  for (let n = 0; n < 7; n++) {
    const day = d.toISOString().slice(0, 10);
    if (n && (!first || day < first)) break;
    list.push(day);
    d.setUTCDate(d.getUTCDate() - 1);
  }
  return list;
}
export const unclosed = (db: State, role: string) =>
  openDays(db, role).filter((d) => d !== today() && !db.days[role + d]);

export const dayName = (day: string) =>
  day === today()
    ? "Hoy"
    : day === yesterday()
      ? "Ayer"
      : new Intl.DateTimeFormat("es-AR", {
          weekday: "short",
          day: "numeric",
          timeZone: "UTC",
        }).format(new Date(day + "T00:00:00Z"));

type Props = {
  db: State;
  role: string;
  day?: string;
  save: (day: string, closing: Closing, checked: string[]) => void;
  add: (day: string) => void;
  answer: (c: Case) => void;
  send: () => void;
  close: () => void;
};

/** Primero se cuenta mirando los canales; recién después se compara. */
export function Day({
  db,
  role,
  day: initial,
  save,
  add,
  answer,
  send,
  close,
}: Props) {
  const days = openDays(db, role);
  const [day, setDay] = useState(initial ?? today());
  const saved = readDay(db.days[role + day]);
  const [review, setReview] = useState<string>(saved?.review ?? "");
  const [count, setCount] = useState(String(saved?.count ?? ""));
  const [checked, check] = useState(false);
  const [error, warn] = useState("");
  const loaded = arrivedOn(db.cases, role, day).length;
  const pending = db.cases.filter(
    (c) => c.owner === role && situation(c) === "responder",
  );
  const counting = review === "todo" || review === "parte";
  const n = count === "" ? undefined : Number(count);
  function go(next: string) {
    const d = readDay(db.days[role + next]);
    setDay(next);
    setReview(d?.review ?? "");
    setCount(String(d?.count ?? ""));
    warn("");
  }
  function submit(e: FormEvent) {
    e.preventDefault();
    if (!review) return warn("Falta indicar si pudiste revisar.");
    if (counting && n === undefined)
      return warn("Falta el número. Si no entró ninguna, poné 0.");
    if (counting && n! < loaded)
      return warn(
        "Ya hay " +
          loaded +
          (loaded === 1 ? " cargada" : " cargadas") +
          " de ese día. Contalas también, o revisá si alguna está repetida.",
      );
    save(
      day,
      {
        review: review as Closing["review"],
        ...(counting ? { count: n } : {}),
        saved: Date.now(),
      },
      checked ? pending.map((c) => c.id) : [],
    );
  }
  const step = (by: number) => {
    warn("");
    setCount(String(Math.max(0, (n ?? (by > 0 ? -1 : 0)) + by)));
  };
  return (
    <form className="capture" onSubmit={submit} noValidate>
      <div className="modalHead">
        <h2 id="heading">Cierre de jornada</h2>
        <button type="button" aria-label="Cerrar" onClick={close}>
          <X />
        </button>
      </div>
      {days.length > 1 && (
        <Choices
          name="day"
          label="Día"
          value={day}
          options={days.map((d) => [
            d,
            dayName(d) + (db.days[role + d] ? " ✓" : ""),
          ])}
          change={go}
        />
      )}
      <fieldset>
        <legend>¿Pudiste mirar tus chats, llamadas y portales?</legend>
        <Choices
          name="review"
          label="Revisión"
          className="two"
          value={review}
          options={[
            ["todo", "Sí, todo"],
            ["parte", "Solo una parte"],
            ["no", "No pude"],
            ["ausente", "No atendí ese día"],
          ]}
          change={(v) => {
            warn("");
            setReview(v);
          }}
        />
      </fieldset>
      {counting && (
        <fieldset>
          <legend>
            {review === "todo"
              ? "¿Cuántas consultas nuevas te entraron?"
              : "¿Cuántas consultas nuevas viste?"}
          </legend>
          <div className="stepper">
            <button
              type="button"
              className="outline"
              aria-label="Una menos"
              onClick={() => step(-1)}
            >
              <Minus />
            </button>
            <input
              name="count"
              inputMode="numeric"
              autoComplete="off"
              aria-label="Cantidad de consultas nuevas"
              placeholder="0"
              value={count}
              onChange={(e) => {
                warn("");
                setCount(e.target.value.replace(/\D/g, "").slice(0, 3));
              }}
            />
            <button
              type="button"
              className="outline"
              aria-label="Una más"
              onClick={() => step(1)}
            >
              <Plus />
            </button>
          </div>
          <span className="help">
            Contalas mirando tus canales, estén cargadas o no. Quien sigue un
            pedido anterior no es nueva.
          </span>
          {n !== undefined && n >= loaded && (
            <p className="note" role="status">
              {n === 0
                ? "Queda como un día sin consultas."
                : n === loaded
                  ? "Coincide con lo cargado."
                  : "Hay " +
                    loaded +
                    (loaded === 1 ? " cargada" : " cargadas") +
                    ". " +
                    (n - loaded === 1
                      ? "Falta 1."
                      : "Faltan " + (n - loaded) + ".") +
                    " Si no llegás a cargarlas, igual sirve saberlo."}
              {n > loaded && (
                <button type="button" onClick={() => add(day)}>
                  Cargar ahora
                </button>
              )}
            </p>
          )}
        </fieldset>
      )}
      {day === today() && pending.length > 0 && (
        <fieldset>
          <legend>
            {pending.length === 1
              ? "Una figura sin respuesta"
              : pending.length + " figuran sin respuesta"}
          </legend>
          <ul className="pendingList">
            {pending.slice(0, 6).map((c) => (
              <li key={c.id}>
                <span>
                  <b>{nameOf(c)}</b>
                  <small>
                    {c.id} · {when(c.events[0], clock())}
                  </small>
                </span>
                <button type="button" onClick={() => answer(c)}>
                  Ya respondí
                </button>
              </li>
            ))}
          </ul>
          {pending.length > 6 && (
            <span className="help">
              Y {pending.length - 6} más en la lista.
            </span>
          )}
          <label className="tick">
            <input
              type="checkbox"
              name="checked"
              checked={checked}
              onChange={(e) => check(e.target.checked)}
            />
            Me fijé y {pending.length === 1 ? "sigue" : "todas siguen"} así
          </label>
          <span className="help">No hace falta responderlas para cerrar.</span>
        </fieldset>
      )}
      <button type="button" className="more" onClick={send}>
        Enviar los datos al equipo
      </button>
      <div className="bar">
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button className="primary save">
          <Check />
          Guardar cierre
        </button>
      </div>
    </form>
  );
}
