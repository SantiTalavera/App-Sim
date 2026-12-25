import { clock, fromInput, local, type Moment } from "./model";

export const currentTime = () => ({
  value: local(clock()),
  dateOnly: false,
  reason: "",
});
type Draft = ReturnType<typeof currentTime>;
export function asMoment(draft: Draft): Moment {
  return draft.dateOnly
    ? { at: null, day: draft.value.slice(0, 10), reason: draft.reason }
    : { at: fromInput(draft.value) };
}

type Props = {
  name: string;
  event: string;
  draft: Draft;
  change: (next: Draft) => void;
};

export function EventTime({ name, event, draft, change }: Props) {
  const { value, dateOnly, reason } = draft;
  return (
    <div className="eventTime">
      <label>
        {dateOnly ? "Fecha" : "Fecha y hora"} {event}
        <input
          name={name}
          required
          type={dateOnly ? "date" : "datetime-local"}
          value={dateOnly ? value.slice(0, 10) : value}
          onChange={(e) => change({ ...draft, value: e.target.value })}
        />
      </label>
      <label className="tick">
        <input
          type="checkbox"
          name={name + "DateOnly"}
          checked={dateOnly}
          onChange={(e) =>
            change({
              ...draft,
              dateOnly: e.target.checked,
              value: !e.target.checked && !value.includes("T") ? "" : value,
            })
          }
        />
        Solo conozco la fecha
      </label>
      {dateOnly && (
        <label>
          ¿Por qué falta la hora?
          <select
            required
            name={name + "Reason"}
            value={reason}
            onChange={(e) => change({ ...draft, reason: e.target.value })}
          >
            <option disabled value="">
              Elegí el motivo
            </option>
            <option>Hora no visible</option>
            <option>Sin acceso al registro</option>
            <option>No recuerdo la hora</option>
            <option>Los horarios no coinciden</option>
          </select>
        </label>
      )}
    </div>
  );
}
