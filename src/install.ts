// Instalación y «Compartir con App-Sim». Solo en una dirección web:
// el archivo abierto con doble clic sigue funcionando sin nada de esto.
type Incoming = { incoming?: { text: string; files: File[] } };

export function install() {
  if (!location.protocol.startsWith("http")) return;
  const link = document.createElement("link");
  link.rel = "manifest";
  link.href = "manifest.webmanifest";
  document.head.append(link);
  if (import.meta.env.PROD)
    void navigator.serviceWorker?.register("sw.js").catch(() => {});
}

/** Lo que trajo un acceso directo o la hoja de compartir del teléfono. */
export async function arrive(): Promise<Incoming | undefined> {
  const asked = new URLSearchParams(location.search);
  if (!asked.has("nueva") && !asked.has("compartido")) return;
  // Al recargar no se vuelve a abrir.
  history.replaceState(null, "", location.pathname);
  if (asked.has("nueva")) return {};
  const worker = (await navigator.serviceWorker?.ready)?.active;
  if (!worker) return;
  const incoming = await new Promise<Incoming["incoming"]>((done) => {
    const { port1, port2 } = new MessageChannel();
    port1.onmessage = (e) => done(e.data ?? undefined);
    setTimeout(() => done(undefined), 3000);
    worker.postMessage("recibir", [port2]);
  });
  return { incoming };
}
