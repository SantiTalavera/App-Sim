import {
  ArrowRightLeft,
  Building2,
  Car,
  CheckCheck,
  Flag,
  House,
  MessageCirclePlus,
  Search,
  Store,
  Trees,
} from "lucide-react";
import { channelName } from "./labels";
import {
  answer,
  group,
  local,
  nameOf,
  situation,
  situationText,
  title,
  types,
  when,
  type Case,
} from "./model";

const unset = "Sin determinar";
const typeIcon = (type: string) =>
  ({
    Departamento: Building2,
    Oficina: Building2,
    Terreno: Trees,
    Quinta: Trees,
    Local: Store,
    "Fondo de comercio": Store,
    Cochera: Car,
    [unset]: Search,
  })[type] ?? House;

type Props = {
  item: Case;
  role: string;
  now: number;
  chosen: boolean;
  /** El encabezado del grupo ya dice el día. */
  dated: boolean;
  /** Lista mezclada: hay que decir en qué está cada una. */
  mixed: boolean;
  open: () => void;
  /** Acción principal, si le corresponde a esta cuenta. */
  act?: () => void;
};

/** Una consulta en la bandeja: qué es, por dónde llegó, cuándo y qué falta. */
export function Row({
  item: c,
  role,
  now,
  chosen,
  dated,
  mixed,
  open,
  act,
}: Props) {
  const first = c.events[0];
  const Icon = typeIcon(c.type);
  const done = !!answer(c);
  const pass = c.events.filter((e) => e.kind === "Pase" && !e.void).at(-1);
  return (
    <div className={"record " + (chosen ? "chosen" : "")}>
      <button className="openRecord" onClick={open}>
        <span className={"square tone" + (types.indexOf(c.type) % 4)}>
          <Icon size={21} />
        </span>
        <span className="copy">
          <strong>{nameOf(c)}</strong>
          {c.ref && c.type !== unset && <span className="sub">{title(c)}</span>}
          <span className="sub">
            {c.op !== unset && c.op + " · "}
            {channelName(first.detail)}
          </span>
          {pass && c.owner === role && (
            <span className="sub">
              <ArrowRightLeft size={13} />
              Derivada por {pass.by}
            </span>
          )}
          {mixed && (
            <span className="sub">
              {c.owner === role
                ? situationText[situation(c)]
                : "La tiene " + c.owner}
            </span>
          )}
          {c.doubt && (
            <span className="sub warn">
              <Flag size={13} />
              {c.doubt}
            </span>
          )}
        </span>
        <span className="edge">
          <b>
            {dated && first.at !== null
              ? local(first.at).slice(11)
              : dated
                ? "Sin hora"
                : when(first, now)}
          </b>
          {c.id}
        </span>
      </button>
      {act && group(c) < 2 && (
        <button
          className="quick"
          aria-label={(done ? "Novedad " : "Ya respondí ") + c.id}
          onClick={act}
        >
          {done ? <MessageCirclePlus size={18} /> : <CheckCheck size={18} />}
          {done ? "Novedad" : "Ya respondí"}
        </button>
      )}
    </div>
  );
}
