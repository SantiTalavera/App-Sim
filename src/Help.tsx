import { FileUp, Layers, MessagesSquare, X } from "lucide-react";
import { clock, local, minute } from "./model";

/** Un chat inventado, con horas recientes para que se lea como uno de hoy. */
export function sample() {
  const line = (ago: number, who: string, text: string) => {
    const [y, m, d, time] = local(clock() - ago * minute).split(/[-T]/);
    return `[${time}, ${+d}/${+m}/${y}] ${who}: ${text}`;
  };
  return [
    line(48, "Interesado de ejemplo", "Hola, buen día"),
    line(
      47,
      "Interesado de ejemplo",
      "Quería saber si sigue disponible el departamento de calle 7 y 54 en La Plata para alquilar",
    ),
    line(46, "Inmobiliaria de ejemplo", "¡Hola! Ya te averiguo"),
    line(
      29,
      "Inmobiliaria de ejemplo",
      "Sí, está disponible. El alquiler es de $450.000 más expensas",
    ),
  ].join("\n");
}
const topics: [string, string][] = [
  [
    "Cargar una consulta",
    "Tocá Nueva. Pegá el chat copiado, elegí una o varias capturas, o contala en una frase. Con «A mano» completás los datos vos.",
  ],
  [
    "Todavía no respondí",
    "Guardala igual: queda en Sin respuesta. Cuando contestes, tocá Ya respondí en esa consulta y poné la hora.",
  ],
  [
    "Derivarla",
    "Abrí la consulta y tocá Derivar. La espera se sigue contando desde que llegó. Para probar cómo la ve la otra persona, cambiá el perfil de arriba.",
  ],
  [
    "Hubo una novedad",
    "En una respondida tocá Novedad: volvió a escribir, coordinaron una visita o terminó. No hace falta anotar cada mensaje.",
  ],
  [
    "Me equivoqué",
    "Abrí la consulta y tocá el lápiz del dato. Se corrige y el valor anterior queda anotado.",
  ],
  [
    "Encontrar una consulta",
    "Buscá por la hora en que llegó (0916), la zona, el inmueble o el código.",
  ],
  [
    "Cerrar la jornada",
    "En Jornada contá las consultas nuevas mirando tus canales. Después la app compara con lo cargado; si no coincide, se puede guardar igual.",
  ],
];
type Props = {
  tryChat: () => void;
  spaces: () => void;
  data: () => void;
  close: () => void;
};

export function Help({ tryChat, spaces, data, close }: Props) {
  return (
    <div className="panel">
      <div className="modalHead">
        <h2 id="heading">Ayuda</h2>
        <button type="button" aria-label="Cerrar" onClick={close}>
          <X />
        </button>
      </div>
      <p>
        App-Sim anota cuándo llegó cada consulta y cuándo tuvo su primera
        respuesta. Es un prototipo: usá solo datos inventados.
      </p>
      <button type="button" className="primary" onClick={tryChat}>
        <MessagesSquare />
        Probar con un chat de ejemplo
      </button>
      <div className="topics">
        {topics.map(([name, text]) => (
          <details key={name} name="ayuda">
            <summary>{name}</summary>
            <p>{text}</p>
          </details>
        ))}
      </div>
      <div className="more-actions">
        <button type="button" className="outline" onClick={spaces}>
          <Layers />
          Empezar de cero o cambiar de lista
        </button>
        <button type="button" className="outline" onClick={data}>
          <FileUp />
          Exportar o unir datos
        </button>
      </div>
    </div>
  );
}
