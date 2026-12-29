import { useState } from "react";
import { FileDown, Files, Send, X } from "lucide-react";
import { today } from "./draft";
import {
  merge,
  pack,
  replies,
  settle,
  settleReply,
  unpack,
  type Package,
} from "./merge";
import {
  clock,
  eventName,
  nameOf,
  when,
  type Case,
  type Hit,
  type Origin,
  type State,
} from "./model";
import { preferences } from "./store";
import { coverage, csv, episodes, hits } from "./study";

function download(file: File) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
}
/** La hoja de compartir del teléfono, o una descarga si no existe. */
async function send(file: File) {
  if (navigator.canShare?.({ files: [file] }))
    try {
      await navigator.share({ files: [file] });
      return "Archivo entregado a la aplicación que elegiste.";
    } catch (e) {
      if ((e as Error).name === "AbortError") return "No se envió.";
    }
  download(file);
  return "Archivo descargado. Mandalo como adjunto.";
}

/** Estados y cobertura. A propósito, no compara personas. */
function Totals({ db }: { db: State }) {
  const rows = episodes(db);
  const states = new Map<string, number>();
  for (const r of rows)
    states.set(String(r.estado), (states.get(String(r.estado)) ?? 0) + 1);
  const days = coverage(db);
  const doubtful = rows.filter((r) => r.revisar).length;
  const open = days.filter((d) => d.revision === "Sin cierre").length;
  const compared = days.filter(
    (d) => d.revision === "Revisó todo" && d.contadas !== "",
  );
  const sum = (key: string) => compared.reduce((n, d) => n + Number(d[key]), 0);
  return (
    <dl className="totals">
      <div>
        <dt>Consultas</dt>
        <dd>{rows.length}</dd>
      </div>
      {[...states]
        .sort((a, b) => b[1] - a[1])
        .map(([k, n]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{n}</dd>
          </div>
        ))}
      {doubtful > 0 && (
        <div>
          <dt>Con algo para revisar</dt>
          <dd>{doubtful}</dd>
        </div>
      )}
      <div>
        <dt>Días sin cierre</dt>
        <dd>
          {open} de {days.length}
        </dd>
      </div>
      {compared.length > 0 && (
        <div>
          <dt>En días revisados por completo</dt>
          <dd>
            {sum("contadas")} contadas · {sum("cargadas")} cargadas
          </dd>
        </div>
      )}
    </dl>
  );
}

/** Un desacuerdo entre archivos, con lo que dice cada uno. */
function Disputes({
  cases,
  settled,
}: {
  cases: Case[];
  settled: (c: Case) => void;
}) {
  const told = (e: Hit) => when(e, clock()) + " · " + e.by;
  const code = (uid: string) => {
    const c = cases.find((x) => x.uid === uid);
    return c ? c.id + ", " + when(c.events[0], clock()) : "otra consulta";
  };
  const list = cases.flatMap((c) => {
    const { options } = replies(c);
    const facts = (c.issues ?? []).map((issue) => ({
      c,
      text: issue.text + ".",
      answers:
        issue.about === "union"
          ? (issue.mains ?? []).map((m) => ({
              label: m ? "Es la misma que " + code(m) : "Son dos distintas",
              pick: () => settle(c, issue, m),
            }))
          : issue.values
            ? issue.values.map((v) => ({
                label:
                  eventName(v) + " · " + told(v) + (v.void ? " · Anulado" : ""),
                pick: () => settle(c, issue, v),
              }))
            : [
                {
                  label:
                    "Dejar " + [c.op, c.type, c.zone].join(" · ").toLowerCase(),
                  pick: () => settle(c, issue),
                },
              ],
    }));
    return [
      ...facts,
      ...(options.length
        ? [
            {
              c,
              text: "Hay primeras respuestas con horas distintas. ¿Cuál fue la primera?",
              answers: options.map((e) => ({
                label: told(e) + " · " + e.detail.split(" · ")[0],
                pick: () => settleReply(c, e),
              })),
            },
          ]
        : []),
    ];
  });
  if (!list.length) return;
  return (
    <>
      <h3>Para revisar ({list.length})</h3>
      <p className="help">
        Mientras no se resuelva, el dato en disputa sale vacío y con una marca.
      </p>
      {list.map(({ c, text, answers }, i) => (
        <div className="question" role="group" key={c.uid! + i}>
          <p>
            <b>
              {c.id} · {nameOf(c)} · Llegó {when(c.events[0], clock())}
            </b>
            <br />
            {text}
          </p>
          <div>
            {answers.map(({ label, pick }) => (
              <button type="button" key={label} onClick={() => settled(pick())}>
                {label}
              </button>
            ))}
          </div>
        </div>
      ))}
    </>
  );
}

type Props = { db: State; origin: Origin; close: () => void };
export function Team({ db, origin, close }: Props) {
  const [message, say] = useState("");
  const [packs, setPacks] = useState<Package[]>([]);
  /** Desacuerdos resueltos acá: cada ficha revisada es una copia más. */
  const [fixed, setFixed] = useState<Package[]>([]);
  const who = (preferences().role ?? "").replace(/\W+/g, "-");
  const all = merge([...packs, ...fixed]);
  const source = packs.length ? all : merge([pack(db, origin)]);
  const from = packs.length
    ? [...new Set(packs.map((p) => p.origin))].sort().join("-")
    : origin;
  async function join(list: FileList | null) {
    const read = await Promise.all(
      [...(list ?? [])].map(async (f) => unpack(await f.text())),
    );
    const good = read.filter((p) => !!p);
    const next = [...packs, ...good];
    // Los ejemplos solo se unen con ejemplos.
    const rest = next.filter((p) => p.origin !== "ejemplos");
    const mixed = rest.length > 0 && rest.length < next.length;
    setPacks(mixed ? rest : next);
    const out = next.length - rest.length;
    say(
      [
        good.length < read.length
          ? read.length - good.length + " no son archivos de App-Sim."
          : "",
        mixed
          ? "Dejé afuera " +
            (out === 1 ? "un archivo" : out + " archivos") +
            " de ejemplos."
          : "",
      ]
        .filter(Boolean)
        .join(" "),
    );
  }
  const text = (p: Package, ...name: string[]) =>
    // Como texto: es un tipo que los teléfonos aceptan compartir.
    new File(
      [JSON.stringify(p)],
      ["app-sim", ...name, today()].filter(Boolean).join("-") + ".txt",
      { type: "text/plain" },
    );
  const save = (name: string, rows: ReturnType<typeof episodes>) =>
    download(
      new File([csv(rows)], [from, name, today()].join("-") + ".csv", {
        type: "text/csv",
      }),
    );
  return (
    <form className="capture team" onSubmit={(e) => e.preventDefault()}>
      <div className="modalHead">
        <h2 id="heading">Datos del estudio</h2>
        <button type="button" aria-label="Cerrar" onClick={close}>
          <X />
        </button>
      </div>
      <p>
        Lo cargado vive solo en este teléfono hasta que mandás el archivo.
        Conviene hacerlo una vez por semana.
      </p>
      {origin !== "practica" && (
        <p className="note">
          {origin === "ejemplos"
            ? "Son consultas inventadas. El archivo sale marcado como ejemplos y no se mezcla con otros."
            : "Son registros de una versión anterior: no se sabe cuáles eran ejemplos. El archivo sale marcado así."}
        </p>
      )}
      <Totals db={db} />
      <button
        type="button"
        className="primary save"
        onClick={async () =>
          say(await send(text(pack(db, origin), origin, who)))
        }
      >
        <Send />
        Enviar al equipo
      </button>
      <p className="help">
        Van horas, canales, categorías y cierres. No van mensajes, señas ni
        nombres.
      </p>
      {message && (
        <p className="note" role="status">
          {message}
        </p>
      )}
      <details>
        <summary>Para quienes hacen el estudio</summary>
        <p className="help">
          Elegí los archivos recibidos. Se unen en este dispositivo y una
          consulta derivada cuenta una vez.
        </p>
        <label className="pickFile outline">
          <Files size={17} />
          Unir archivos
          <input
            type="file"
            name="packs"
            multiple
            accept=".txt,.json"
            onChange={(e) => {
              void join(e.target.files);
              e.target.value = "";
            }}
          />
        </label>
        {packs.length > 0 && (
          <>
            <h3>
              {packs.length === 1 ? "1 archivo" : packs.length + " archivos"}
            </h3>
            <Totals db={all} />
            <Disputes
              cases={all.cases}
              settled={(c) =>
                setFixed([
                  ...fixed,
                  {
                    app: "app-sim",
                    version: 2,
                    made: Date.now(),
                    origin: c.origin ?? "desconocido",
                    cases: [c],
                    days: {},
                  },
                ])
              }
            />
            <button
              type="button"
              className="outline"
              onClick={() =>
                download(text(pack(all, packs[0].origin), from, "unido"))
              }
            >
              <FileDown />
              Guardar archivo unido
            </button>
            {fixed.length > 0 && (
              <p className="note">
                Lo que resolviste queda en el archivo unido.
                <button
                  type="button"
                  onClick={() => setFixed(fixed.slice(0, -1))}
                >
                  Deshacer lo último
                </button>
              </p>
            )}
          </>
        )}
        <div className="files">
          {(
            [
              ["consultas", episodes],
              ["hechos", hits],
              ["cobertura", coverage],
            ] as const
          ).map(([name, rows]) => (
            <button
              type="button"
              className="outline"
              key={name}
              onClick={() => save(name, rows(source))}
            >
              <FileDown />
              {name}.csv
            </button>
          ))}
        </div>
      </details>
    </form>
  );
}
