import { useState } from "react";
import { Check, X } from "lucide-react";
import { Capture } from "./Capture";
import { Choices } from "./Choices";
import { greeting, moments, problems, type Draft } from "./draft";
import { similar } from "./find";
import { actionOptions, channelName, channelOptions } from "./labels";
import { clock, duration, when, type Case } from "./model";

const unset = "Sin determinar";
type Props = {
  role: string;
  cases: Case[];
  drafts: Draft[];
  /** Columnas que no se leyeron y filas sin fecha. */
  ignored?: string[];
  skipped?: number;
  /** Algo que no entró en la lista. */
  note?: string;
  save: (drafts: Draft[]) => void;
  close: () => void;
};

/** Candidatas de una carga múltiple. Solo se guardan las marcadas. */
export function Several({
  role,
  cases,
  drafts,
  ignored = [],
  skipped = 0,
  note,
  save,
  close,
}: Props) {
  const table = drafts[0]?.how === "tabla";
  const twin = (d: Draft) => similar(d, cases, d.apart);
  // Dos chats distintos a la misma hora son dos personas, no una repetida.
  const repeats = (d: Draft, i: number, all: Draft[]) =>
    d.how !== "chat" &&
    d.how !== "captura" &&
    all.findIndex(
      (o) =>
        !!o.start.time &&
        o.start.time === d.start.time &&
        o.start.day === d.start.day &&
        o.op === d.op &&
        o.type === d.type,
    ) !== i &&
    !!d.start.time;
  // Sin decisión de la persona, `on` se deduce con los datos vigentes.
  const [rows, setRows] = useState<{ d: Draft; on?: boolean }[]>(() =>
    drafts.map((d) => ({ d })),
  );
  const [editing, edit] = useState<number>();
  const patch = (i: number, next: Partial<(typeof rows)[0]>) =>
    setRows((old) => old.map((r, n) => (n === i ? { ...r, ...next } : r)));
  if (editing !== undefined)
    return (
      <Capture
        role={role}
        cases={cases}
        initial={rows[editing].d}
        nested
        save={(d) => {
          patch(editing, { d, on: true });
          edit(undefined);
        }}
        resume={() => {}}
        close={() => edit(undefined)}
      />
    );
  const all = rows.map((r) => r.d);
  // Una señal del CRM no es un pedido hasta que alguien lo verifica.
  const chosen = ({ d, on }: (typeof rows)[0], i: number) =>
    !problems(d, role).length &&
    (on ?? (!table && !twin(d).same && !repeats(d, i, all)));
  const ready = rows.filter(chosen);
  const missing = rows.some((r) => !r.d.channel);
  return (
    <form
      className="capture several"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (ready.length) save(ready.map((r) => r.d));
      }}
    >
      <div className="modalHead">
        <h2 id="heading">
          {table ? "Señales para verificar" : rows.length + " consultas"}
        </h2>
        <button type="button" aria-label="Cerrar" onClick={close}>
          <X />
        </button>
      </div>
      {table && (
        <p className="note">
          Una fila puede ser solo un clic. Marcá las que comprobaste que son un
          pedido.
          {ignored.length > 0 && " No leí: " + ignored.join(", ") + "."}
          {skipped > 0 && " Filas sin fecha reconocible: " + skipped + "."}
        </p>
      )}
      {note && <p className="note">{note}</p>}
      {missing && (
        <Choices
          name="allChannel"
          label="¿Por dónde llegaron las que no lo dicen?"
          showLabel
          value=""
          options={channelOptions}
          change={(channel) =>
            setRows((old) =>
              old.map((r) =>
                r.d.channel ? r : { ...r, d: { ...r.d, channel } },
              ),
            )
          }
        />
      )}
      {rows.map((row, i) => {
        const { d } = row;
        const on = chosen(row, i);
        const left = problems(d, role);
        const { same, maybe } = twin(d);
        const { start, end } = moments(d);
        const known = start.at === null || Number.isFinite(start.at);
        const wait = duration(start, end);
        const name =
          [d.op, d.type, d.zone].filter((x) => x !== unset).join(" · ") ||
          "Consulta";
        return (
          <div className="candidate" key={i}>
            <label className="tick">
              <input
                type="checkbox"
                name={"pick" + i}
                disabled={left.length > 0}
                checked={on}
                onChange={(e) => patch(i, { on: e.target.checked })}
              />
              <span>
                <b>
                  {known
                    ? when(start, clock())
                    : (d.start.hint?.said ?? "Sin hora")}
                  {" · "}
                  {name}
                </b>
                <small>
                  {d.reply === "no"
                    ? "Pendiente"
                    : d.reply === "si"
                      ? d.action === greeting
                        ? "Solo un saludo · Pendiente"
                        : wait
                          ? "Respondida en " + wait
                          : "Respondida"
                      : "Falta saber si respondieron"}
                  {d.channel && " · " + channelName(d.channel)}
                </small>
              </span>
            </label>
            {d.said?.map((text, n) => (
              <q key={n}>{text}</q>
            ))}
            {same && (
              <p className="help">
                Parece la misma que {same.id}, de{" "}
                {when(same.events[0], clock())}.
                {!on && " Marcala solo si es otra."}
              </p>
            )}
            {!same && maybe.length > 0 && (
              <p className="help">
                Llegó casi a la misma hora que {maybe[0].id}. Fijate que no sea
                la misma.
              </p>
            )}
            {!same && repeats(d, i, all) && (
              <p className="help">Parece repetida en esta misma lista.</p>
            )}
            {!d.reply && (
              <Choices
                name={"reply" + i}
                label="¿Ya le respondieron?"
                showLabel
                className="two"
                value=""
                options={[
                  ["no", "Todavía no"],
                  ["si", "Sí"],
                ]}
                change={(v) =>
                  patch(i, { d: { ...d, reply: v as Draft["reply"] } })
                }
              />
            )}
            {d.reply === "si" && !d.action && (
              <Choices
                name={"action" + i}
                label="¿Qué hicieron primero?"
                showLabel
                className="two"
                value=""
                options={actionOptions}
                change={(action) => patch(i, { d: { ...d, action } })}
              />
            )}
            {left.length > 0 && (
              <p className="help">{left.map((p) => p.text).join(" ")}</p>
            )}
            <button type="button" className="more" onClick={() => edit(i)}>
              Revisar datos
            </button>
          </div>
        );
      })}
      <div className="bar">
        <p className="estimate">Solo se guardan las marcadas.</p>
        <button className="primary save" disabled={!ready.length}>
          <Check />
          {ready.length
            ? "Guardar " + ready.length + " de " + rows.length
            : "Marcá alguna para guardar"}
        </button>
      </div>
    </form>
  );
}
