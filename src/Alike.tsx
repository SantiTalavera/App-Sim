import type { Draft } from "./draft";
import { similar } from "./find";
import { channelName } from "./labels";
import { clock, doubts, nameOf, when, type Case } from "./model";

type Props = {
  draft: Draft;
  role: string;
  cases: Case[];
  /** Es la misma: se sigue en la ficha que ya estaba. */
  pick: (c: Case) => void;
  change: (patch: Partial<Draft>) => void;
};

/**
 * Fichas que podrían ser el mismo pedido. Se muestran según la evidencia y
 * nunca se eligen solas. Lo descartado no se vuelve a preguntar.
 */
export function Alike({ draft, role, cases, pick, change }: Props) {
  const { same, maybe, alike } = similar(draft, cases, draft.apart);
  const near = same ? [same, ...maybe] : maybe;
  if (!near.length && !alike.length) return;
  const list = (cases: Case[]) =>
    cases.map((c) => (
      <button type="button" key={c.id} onClick={() => pick(c)}>
        <b>{nameOf(c)}</b>
        <span>
          {c.id} · {when(c.events[0], clock())} ·{" "}
          {channelName(c.events[0].detail)}
          {c.owner !== role && " · La tiene " + c.owner}
        </span>
      </button>
    ));
  if (!near.length)
    return (
      <details className="twins alike">
        <summary>
          {alike.length === 1
            ? "Hay una parecida ya cargada"
            : "Hay " + alike.length + " parecidas ya cargadas"}
        </summary>
        <p>Si es la misma persona con el mismo pedido, seguí ahí.</p>
        {list(alike)}
      </details>
    );
  return (
    <div className="twins" role="group" aria-label="Posible repetida">
      <p>
        <b>
          {same
            ? "Parece que ya está cargada."
            : near.length === 1
              ? "Hay otra que llegó casi a la misma hora."
              : "Hay otras que llegaron casi a la misma hora."}
        </b>{" "}
        Tocala solo si es la misma.
      </p>
      {list(near)}
      <div>
        <button
          type="button"
          onClick={() =>
            change({
              apart: [...(draft.apart ?? []), ...near.map((c) => c.id)],
              ...(draft.doubt === doubts[0] ? { doubt: "" } : {}),
            })
          }
        >
          Es otra consulta
        </button>
        {!draft.doubt && (
          <button type="button" onClick={() => change({ doubt: doubts[0] })}>
            No estoy seguro
          </button>
        )}
      </div>
    </div>
  );
}
