import { useEffect, useRef, useState, type ReactNode } from "react";
import { ClipboardPaste, ImageUp } from "lucide-react";
import type { Chat } from "./chat";
import { readChat } from "./chat";
import { readTable } from "./batch";
import { canRead, readImages } from "./ocr";

type Props = {
  label: string;
  value: string;
  placeholder: string;
  help: ReactNode;
  /** Imágenes que llegaron compartidas desde otra aplicación. */
  files?: File[];
  change: (text: string) => void;
  enter: () => void;
  /** Texto pegado de una vez. Devuelve si ya se pudo leer. */
  pasted: (text: string) => boolean;
  /** Mensajes leídos de una captura, con la imagen todavía en memoria. */
  found: (chat: Chat) => void;
};

/** Entrada única: escribir, dictar, pegar, arrastrar o elegir un archivo. */
export function Intake({
  label,
  value,
  placeholder,
  help,
  files,
  change,
  enter,
  pasted,
  found,
}: Props) {
  const [progress, setProgress] = useState<number>();
  const [error, warn] = useState("");
  const [over, setOver] = useState(false);
  const reading = useRef<AbortController>(undefined);
  const started = useRef(false);
  useEffect(() => {
    if (files?.length && !started.current) {
      started.current = true;
      void take(files);
    }
    return () => reading.current?.abort();
  }, []);

  async function take(list: File[]) {
    warn("");
    const images = list.filter((f) => f.type.startsWith("image/"));
    if (!images.length) {
      const [file] = list;
      if (!file) return;
      if (/\.(?:txt|csv|tsv)$/i.test(file.name) && file.size < 5e6)
        return change(await file.text());
      return warn(
        /\.zip$/i.test(file.name)
          ? "Abrí el ZIP y elegí el archivo de texto del chat."
          : /\.xlsx?$/i.test(file.name)
            ? "No leo archivos de Excel. Copiá las celdas con sus títulos y pegalas acá."
            : "Elegí una captura, un .txt o un .csv.",
      );
    }
    if (!canRead())
      return warn(
        "Este archivo suelto no puede leer capturas. Abrí la app con «npm run dev».",
      );
    reading.current?.abort();
    const { signal } = (reading.current = new AbortController());
    setProgress(0);
    try {
      const { messages, failed } = await readImages(
        images,
        (n) => !signal.aborted && setProgress(n),
        signal,
      );
      if (signal.aborted) return;
      if (messages.length)
        return found({ messages, how: "captura", images, failed });
      warn(
        "No encontré mensajes. Probá con una captura completa del chat o contalo con tus palabras.",
      );
    } catch (e) {
      if (signal.aborted) return;
      warn(
        (e as Error).message === "imagen"
          ? "No pude abrir esa imagen. Probá con otra captura o contalo acá."
          : "No se pudo abrir el lector de capturas. Podés escribirlo acá.",
      );
    }
    setProgress(undefined);
  }
  /** Solo al tocar el botón, y el teléfono puede volver a pedir permiso. */
  async function paste() {
    warn("");
    try {
      const text = await navigator.clipboard.readText();
      if (!text.trim())
        return warn("No hay texto copiado. Copiá los mensajes y volvé.");
      if (!pasted(text)) change(text);
    } catch {
      warn("Mantené apretado el cuadro de texto y elegí Pegar.");
    }
  }
  const messages = readChat(value).length;
  const rows = messages ? 0 : (readTable(value)?.drafts.length ?? 0);
  return (
    <div
      className={"intake" + (over ? " over" : "")}
      onDragOver={(e) => {
        if (!e.dataTransfer.types.includes("Files")) return;
        e.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        setOver(false);
        if (!e.dataTransfer.files.length) return;
        e.preventDefault();
        void take([...e.dataTransfer.files]);
      }}
    >
      <label>
        {label}
        <textarea
          name="text"
          rows={4}
          value={value}
          placeholder={placeholder}
          onChange={(e) => {
            warn("");
            change(e.target.value);
          }}
          onPaste={(e) => {
            // Excel copia celdas también como imagen: ahí manda el texto.
            const text = e.clipboardData.getData("text/plain");
            if (text && !value.trim() && pasted(text))
              return e.preventDefault();
            if (!e.clipboardData.files.length || text) return;
            e.preventDefault();
            void take([...e.clipboardData.files]);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              enter();
            }
          }}
        />
      </label>
      {progress === undefined ? (
        <div className="sources">
          {!!navigator.clipboard?.readText && (
            <button type="button" className="outline" onClick={paste}>
              <ClipboardPaste size={17} />
              Pegar chat
            </button>
          )}
          <label className="pickFile outline">
            <ImageUp size={17} />
            Captura o archivo
            <input
              type="file"
              name="file"
              multiple
              accept="image/*,.txt,.csv,.tsv"
              onChange={(e) => {
                void take([...(e.target.files ?? [])]);
                e.target.value = "";
              }}
            />
          </label>
        </div>
      ) : (
        <p className="note" role="status">
          Leyendo en este dispositivo… {Math.round(progress * 100)} %
          <button
            type="button"
            onClick={() => {
              reading.current?.abort();
              setProgress(undefined);
            }}
          >
            Cancelar
          </button>
        </p>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      <span className="help">
        {messages
          ? "Es un chat de " +
            messages +
            (messages === 1 ? " mensaje" : " mensajes") +
            ". Se usa ahora y no se guarda."
          : rows
            ? "Es una planilla con " +
              rows +
              (rows === 1 ? " fila." : " filas.")
            : help}
      </span>
    </div>
  );
}
