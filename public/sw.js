// Funciona sin conexión y recibe lo compartido desde otra aplicación.
// Lo compartido queda en memoria hasta que la página lo pide. No se guarda.
const cache = "app-sim-v2";
let shared = null;

self.addEventListener("install", (e) => {
  self.skipWaiting();
  e.waitUntil(
    caches.open(cache).then((c) => c.addAll(["./", "./manifest.webmanifest"])),
  );
});
self.addEventListener("activate", (e) =>
  e.waitUntil(
    (async () => {
      // El lector anterior ocupaba varios MB: no hace falta conservarlo.
      for (const name of await caches.keys())
        if (name.startsWith("app-sim-") && name !== cache)
          await caches.delete(name);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("message", (e) => {
  if (e.data !== "recibir") return;
  e.ports[0].postMessage(shared);
  shared = null;
});

async function receive(request) {
  const form = await request.formData();
  const files = form.getAll("files").filter((f) => typeof f !== "string");
  const images = files.filter((f) => f.type.startsWith("image/"));
  const texts = await Promise.all(
    files.filter((f) => !images.includes(f)).map((f) => f.text()),
  );
  shared = {
    text: texts.length ? texts.join("\n") : (form.get("text") ?? ""),
    files: images,
  };
  return Response.redirect("./?compartido", 303);
}

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  if (e.request.method === "POST" && url.pathname.endsWith("/compartir"))
    return e.respondWith(receive(e.request));
  if (e.request.method !== "GET") return;
  // El lector pesa varios MB y no cambia entre versiones de la app.
  const fixed = url.pathname.includes("/ocr/");
  const key = e.request.mode === "navigate" ? "./" : e.request;
  e.respondWith(
    (async () => {
      const store = await caches.open(cache);
      const saved = await store.match(key);
      if (fixed && saved) return saved;
      try {
        const fresh = await fetch(e.request);
        if (fresh.ok) e.waitUntil(store.put(key, fresh.clone()));
        return fresh;
      } catch (error) {
        if (saved) return saved;
        throw error;
      }
    })(),
  );
});
