import { useState } from "react";
import { ArrowRight, Check, RotateCcw, Trash2, X } from "lucide-react";
import type { State } from "./model";
import { backup, hasOld, spaceNames, type Space } from "./store";

const about: Record<Space, string> = {
  ejemplos: "Consultas inventadas para conocer la app.",
  practica: "Empieza vacía, para probar con cargas propias.",
  anteriores:
    "Lo cargado con versiones previas. Puede mezclar ejemplos y pruebas.",
};
type Props = {
  space: Space;
  db: State;
  enter: (s: Space) => void;
  restore: () => void;
  empty: () => void;
  recover: (db: State) => void;
  close: () => void;
};

/** Listas separadas: lo que se prueba en una no aparece en las otras. */
export function Spaces({
  space,
  db,
  enter,
  restore,
  empty,
  recover,
  close,
}: Props) {
  const [asking, ask] = useState(false);
  const lost = space === "practica" ? backup() : undefined;
  const n = db.cases.length;
  const list: Space[] = [
    "ejemplos",
    "practica",
    ...(hasOld() ? ["anteriores" as const] : []),
  ];
  return (
    <div className="panel">
      <div className="modalHead">
        <h2 id="heading">¿Qué lista querés usar?</h2>
        <button type="button" aria-label="Cerrar" onClick={close}>
          <X />
        </button>
      </div>
      <div className="spaces">
        {list.map((s) => (
          <button
            type="button"
            key={s}
            aria-pressed={s === space}
            onClick={() => (s === space ? close() : enter(s))}
          >
            <span>
              <b>{spaceNames[s]}</b>
              {about[s]}
            </span>
            {s === space ? <Check /> : <ArrowRight />}
          </button>
        ))}
      </div>
      <p className="help">
        Cambiar de lista no borra nada. Cada una se guarda por separado en este
        dispositivo.
      </p>
      {space === "ejemplos" && (
        <button type="button" className="outline" onClick={restore}>
          <RotateCcw />
          Restaurar los ejemplos
        </button>
      )}
      {space === "practica" &&
        n > 0 &&
        (asking ? (
          <div className="question" role="group" aria-label="Confirmar vaciado">
            <p>
              <b>
                ¿Vaciar {n === 1 ? "la consulta" : "las " + n + " consultas"} de
                la práctica?
              </b>{" "}
              Queda una copia para recuperarlas.
            </p>
            <div>
              <button type="button" onClick={empty}>
                Sí, vaciar
              </button>
              <button type="button" onClick={() => ask(false)}>
                No
              </button>
            </div>
          </div>
        ) : (
          <button type="button" className="outline" onClick={() => ask(true)}>
            <Trash2 />
            Vaciar la práctica
          </button>
        ))}
      {lost && !n && (
        <button type="button" className="outline" onClick={() => recover(lost)}>
          <RotateCcw />
          Recuperar lo que vacié ({lost.cases.length})
        </button>
      )}
    </div>
  );
}
