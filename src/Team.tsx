import { useState } from "react";
import { FileDown, Files, Send, X } from "lucide-react";
import { preferences, today } from "./draft";
import type { State } from "./model";
import {
  coverage,
  csv,
  episodes,
  hits,
  merge,
  pack,
  unpack,
  type Package,
} from "./study";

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
      <div>
        <dt>Días sin cierre</dt>
        <dd>
          {open} de {days.length}
        </dd>
      </div>
      {compared.length > 0 && (
        <div>
          <dt>Cargadas, en días revisados por completo</dt>
          <dd>
            {sum("contadas") - sum("faltan")} de {sum("contadas")} contadas
          </dd>
        </div>
      )}
    </dl>
  );
}

export function Team({ db, close }: { db: State; close: () => void }) {
  const [message, say] = useState("");
  const [packs, setPacks] = useState<Package[]>([]);
  const who = (preferences().role ?? "").replace(/\W+/g, "-");
  const all = merge(packs);
  async function join(list: FileList | null) {
    const read = await Promise.all(
      [...(list ?? [])].map(async (f) => unpack(await f.text())),
    );
    const good = read.filter((p) => !!p);
    setPacks((old) => [...old, ...good]);
    say(
      good.length < read.length
        ? read.length - good.length + " no son archivos de App-Sim."
        : "",
    );
  }
  const save = (name: string, rows: ReturnType<typeof episodes>) =>
    download(
      new File([csv(rows)], name + "-" + today() + ".csv", {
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
      <Totals db={db} />
      <button
        type="button"
        className="primary save"
        onClick={async () =>
          // Como texto: es un tipo que los teléfonos aceptan compartir.
          say(
            await send(
              new File(
                [JSON.stringify(pack(db))],
                ["app-sim", who, today()].filter(Boolean).join("-") + ".txt",
                { type: "text/plain" },
              ),
            ),
          )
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
          Elegí los archivos recibidos. Se unen acá, sin subirse a ningún lado.
          Una consulta derivada cuenta una vez.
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
              onClick={() => save(name, rows(packs.length ? all : db))}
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
