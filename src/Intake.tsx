import { useEffect, useRef, useState, type ReactNode } from "react";
import { ImageUp } from "lucide-react";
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
  /** Mensajes leídos de una captura. La imagen ya se descartó. */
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
  found,
}: Props) {
  const [progress, setProgress] = useState<number>();
  const [error, warn] = useState("");
  const [over, setOver] = useState(false);
  const alive = useRef(true);
  const started = useRef(false);
  useEffect(() => {
    alive.current = true;
    if (files?.length && !started.current) {
      started.current = true;
      void take(files);
    }
    return () => {
      alive.current = false;
    };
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
    setProgress(0);
    try {
      const messages = await readImages(
        images,
        (n) => alive.current && setProgress(n),
      );
      if (!alive.current) return;
      if (messages.length) found({ messages, how: "captura" });
      else
        warn(
          "No encontré mensajes. Probá con una captura completa del chat o contalo con tus palabras.",
        );
    } catch {
      if (alive.current)
        warn("No se pudo abrir el lector de capturas. Podés escribirlo acá.");
    }
    if (alive.current) setProgress(undefined);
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
            if (
              !e.clipboardData.files.length ||
              e.clipboardData.getData("text/plain")
            )
              return;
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
        <label className="pickFile outline">
          <ImageUp size={17} />
          Elegir captura o archivo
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
      ) : (
        <p className="note" role="status">
          Leyendo en este dispositivo… {Math.round(progress * 100)} %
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
