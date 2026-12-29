import { Clock3 } from "lucide-react";
import {
  approximate,
  asMoment,
  isNear,
  nowTime,
  tidy,
  earlierThan,
  unseen,
  today,
  validTime,
  yesterday,
  type TimeDraft,
} from "./draft";
import { clock } from "./model";
import { Choices } from "./Choices";

const reasons = [
  "Hora no visible",
  "Sin acceso al registro",
  "No recuerdo la hora",
  "Los horarios no coinciden",
];

type Props = {
  name: string;
  legend: string;
  draft: TimeDraft;
  /** Día vigente: puede deducirse de la llegada aunque nadie lo haya tocado. */
  day?: string;
  exact?: boolean;
  change: (next: TimeDraft) => void;
};

export function EventTime({
  name,
  legend,
  draft,
  day = draft.day,
  exact,
  change,
}: Props) {
  const quick = day === today() ? "hoy" : day === yesterday() ? "ayer" : "otra";
  const { at } = asMoment({ ...draft, day });
  const future = at !== null && at > clock();
  const { hint } = draft;
  const options = (hint?.options ?? []).filter(
    (o) =>
      !day ||
      (asMoment({ ...draft, day, time: o, dateOnly: false }).at ?? 0) <=
        clock(),
  );
  const wrong = draft.time.length === 5 && !validTime(draft.time);
  return (
    <fieldset className="eventTime">
      <legend>{legend}</legend>
      <Choices
        name={name + "Day"}
        label="Día"
        value={day && quick}
        options={[
          ["hoy", "Hoy"],
          ["ayer", "Ayer"],
          ["otra", "Otra fecha"],
        ]}
        change={(v) =>
          change({
            ...draft,
            day:
              v === "hoy"
                ? today()
                : v === "ayer"
                  ? yesterday()
                  : // Anteayer es solo el punto de partida del calendario.
                    dayBeforeYesterday(),
          })
        }
      />
      {day && quick === "otra" && (
        <input
          type="date"
          name={name + "Date"}
          aria-label="Fecha"
          max={today()}
          value={day}
          onChange={(e) =>
            e.target.value && change({ ...draft, day: e.target.value })
          }
        />
      )}
      {draft.dateOnly ? (
        <Choices
          name={name + "Reason"}
          label="¿Por qué falta la hora?"
          showLabel
          value={draft.reason}
          options={[
            ...(isNear(draft.reason) ? [draft.reason] : []),
            ...reasons,
          ].map((r) => [r, r])}
          change={(reason) => change({ ...draft, reason })}
        />
      ) : (
        <div className="clock">
          <input
            name={name}
            inputMode="numeric"
            autoComplete="off"
            placeholder="hh:mm"
            aria-label={legend + " Hora, 4 números"}
            aria-invalid={wrong || future}
            value={draft.time}
            onFocus={(e) => e.target.select()}
            onChange={(e) => {
              const raw = e.target.value.replace(/[^\d:.]/g, "").slice(0, 5);
              change({
                ...draft,
                time: /^\d{4}$/.test(raw) ? tidy(raw) : raw,
              });
            }}
            onBlur={() =>
              tidy(draft.time) !== draft.time &&
              change({ ...draft, time: tidy(draft.time) })
            }
          />
          <button
            type="button"
            className="outline"
            onClick={() => change(nowTime())}
          >
            <Clock3 />
            Ahora
          </button>
        </div>
      )}
      {hint && !draft.time && !draft.dateOnly && (
        <div
          className="hinted"
          role="group"
          aria-label={"Confirmar " + hint.said}
        >
          <p>
            {options.length
              ? hint.about
                ? "Dijiste «" +
                  hint.said +
                  "». Si ves la hora exacta, escribila."
                : hint.said === unseen
                  ? "No vi bien la hora. Elegila o escribila mirando tu captura."
                  : "¿Qué hora fue «" + hint.said + "»?"
              : hint.said === unseen
                ? "No se ve la hora en la captura. Escribila."
                : hint.said === earlierThan
                  ? "El primer pedido es anterior a lo que trajiste. Poné cuándo fue o indicá que no lo sabés."
                  : "No pude tomar «" + hint.said + "». Escribí la hora."}
          </p>
          {options.map((o) => (
            <span key={o}>
              {!hint.about && (
                <button
                  type="button"
                  className="outline"
                  onClick={() => change({ ...draft, time: o })}
                >
                  {o} exacta
                </button>
              )}
              {hint.said !== unseen && (
                <button
                  type="button"
                  className="outline"
                  onClick={() => change(approximate(draft, o))}
                >
                  Cerca de las {o}
                </button>
              )}
            </span>
          ))}
        </div>
      )}
      {wrong && !draft.dateOnly && (
        <p className="error">Esa hora no existe. Van 4 números, como 1015.</p>
      )}
      {future && !draft.dateOnly && (
        <p className="error fix">
          Esa hora todavía no pasó.
          {day === today() && (
            <button
              type="button"
              onClick={() => change({ ...draft, day: yesterday() })}
            >
              Fue ayer
            </button>
          )}
        </p>
      )}
      {!exact && (
        <label className="tick">
          <input
            type="checkbox"
            name={name + "DateOnly"}
            checked={draft.dateOnly}
            onChange={(e) => change({ ...draft, dateOnly: e.target.checked })}
          />
          No sé la hora
        </label>
      )}
    </fieldset>
  );
}

function dayBeforeYesterday() {
  const d = new Date(yesterday() + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() - 1);
  return d.toISOString().slice(0, 10);
}
