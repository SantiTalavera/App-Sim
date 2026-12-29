import { useState, type FormEvent } from "react";
import { Check, Send, X } from "lucide-react";
import {
  asMoment,
  emptyTime,
  laterDay,
  lastPassOf,
  tidy,
  timeProblem,
} from "./draft";
import { EventTime } from "./EventTime";
import { join, joinProblem } from "./followup";
import {
  answer,
  clock,
  dayOf,
  doubts,
  hit,
  inconsistency,
  nameOf,
  roles,
  when,
  type Case,
} from "./model";

export type StepName = "pass" | "flag" | "clear";
const names: Record<StepName, [title: string, button: string]> = {
  pass: ["Derivar consulta", "Derivar"],
  flag: ["Marcar una duda", "Marcar"],
  clear: ["Revisar duda", "Guardar"],
};
type Props = {
  what: StepName;
  item: Case;
  role: string;
  known: Case[];
  cases: Case[];
  save: (c: Case, text: string) => void;
  close: () => void;
};

/** Pasos cortos sobre una consulta: derivar, marcar o resolver una duda. */
export function Step({ what, item, role, known, cases, save, close }: Props) {
  const [time, setTime] = useState(emptyTime);
  const [error, warn] = useState("");
  const first = item.events[0];
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const values = new FormData(e.currentTarget);
    const get = (k: string) => String(values.get(k) ?? "");
    const c = { ...item, events: [...item.events] };
    if (what === "flag") {
      c.doubt = get("reason");
      if (!c.doubt) return warn("Elegí qué hay que verificar.");
      c.events.push(hit("Revisión", clock(), role, c.doubt));
      return save(c, "Marcada para revisar");
    }
    if (what === "clear") {
      if (get("verdict") === "ok") {
        c.doubt = undefined;
        c.events.push(hit("Aclaración", clock(), role, "Duda aclarada"));
        return save(c, "Duda resuelta");
      }
      const main = cases.find((x) => x.id === get("verdict"));
      const problem = joinProblem(item, main, cases);
      return problem
        ? warn(problem)
        : save(join(item, main!, role), item.id + " quedó unida a " + main!.id);
    }
    const dest = get("dest");
    if (!dest) return warn("Elegí a quién se la derivaste.");
    const day = laterDay(time, dayOf(first));
    const end = asMoment({ ...time, day, time: tidy(time.time) });
    if (!Number.isFinite(end.at))
      return warn("Falta el día o la hora. Van 4 números, como 1015.");
    const order = timeProblem(first, end, lastPassOf(item));
    if (order) return warn(order.text);
    if (get("ack"))
      c.events.push(hit("Acuse", end, role, "Aviso de derivación"));
    c.events.push(hit("Pase", end, role, "A " + dest));
    const wrong = inconsistency(c);
    if (wrong) return warn(wrong);
    c.owner = dest;
    save(c, c.id + " pasó a " + dest);
  }
  return (
    <form onSubmit={submit} onChange={() => warn("")} noValidate>
      <div className="modalHead">
        <h2 id="heading">{names[what][0]}</h2>
        <button type="button" aria-label="Cerrar" onClick={close}>
          <X />
        </button>
      </div>
      <p className="about">
        <b>{nameOf(item)}</b>
        <span>
          {item.id} · Llegó {when(first, clock())}
        </span>
      </p>
      {what === "pass" && (
        <>
          <label>
            Derivar a
            <select name="dest" defaultValue="">
              <option disabled value="">
                Elegí a quién
              </option>
              {roles
                .filter((r) => r !== role)
                .map((r) => (
                  <option key={r}>{r}</option>
                ))}
            </select>
          </label>
          <EventTime
            name="end"
            legend="¿Cuándo la derivaste?"
            exact
            draft={time}
            day={laterDay(time, dayOf(first))}
            change={setTime}
          />
          {!answer(item) && (
            <label className="tick">
              <input type="checkbox" name="ack" />
              Le avisé al interesado en ese momento
            </label>
          )}
          <p className="help">
            {answer(item)
              ? "La primera respuesta no cambia."
              : "La espera sigue contando desde que llegó."}
          </p>
        </>
      )}
      {what === "flag" && (
        <label>
          ¿Qué hay que verificar?
          <select name="reason" defaultValue="">
            <option disabled value="">
              Elegí una opción
            </option>
            {doubts.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
      )}
      {what === "clear" && (
        <>
          <label>
            ¿Qué verificaste sobre «{item.doubt}»?
            <select name="verdict" defaultValue="ok">
              <option value="ok">Está bien como está</option>
              {known
                .filter((c) => c.id !== item.id && !c.same)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    Es la misma que {c.id} · {nameOf(c)} ·{" "}
                    {when(c.events[0], clock())}
                  </option>
                ))}
            </select>
          </label>
          <p className="help">
            Si es la misma, quedan unidas y cuentan una sola vez. Se pueden
            separar después.
          </p>
        </>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <button className="primary save">
        {what === "pass" ? <Send /> : <Check />}
        {names[what][1]}
      </button>
    </form>
  );
}
