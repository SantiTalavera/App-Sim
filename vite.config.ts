import { createReadStream } from "node:fs";
import { copyFile, mkdir } from "node:fs/promises";
import { basename } from "node:path";
import { defineConfig, type Plugin } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

// El lector de capturas se sirve desde la propia aplicación, sin CDN. Queda
// fuera del HTML autónomo y solo se descarga cuando alguien elige una captura.
const files = [
  "node_modules/onnxruntime-web/dist/ort.wasm.min.mjs",
  "node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.mjs",
  "node_modules/onnxruntime-web/dist/ort-wasm-simd-threaded.wasm",
  "reader/letras.ort",
  "reader/signos.txt",
  "reader/LICENCIAS.md",
];
const reader: Plugin = {
  name: "lector-de-capturas",
  configureServer(server) {
    server.middlewares.use("/ocr", (req, res, next) => {
      const name = basename((req.url ?? "").split("?")[0]);
      const file = files.find((f) => basename(f) === name);
      if (!file) return next();
      res.setHeader(
        "Content-Type",
        /js$/.test(name)
          ? "text/javascript"
          : name.endsWith(".wasm")
            ? "application/wasm"
            : "application/octet-stream",
      );
      createReadStream(file).pipe(res);
    });
  },
  async writeBundle() {
    await mkdir("dist/ocr", { recursive: true });
    for (const f of files) await copyFile(f, "dist/ocr/" + basename(f));
  },
};

export default defineConfig({
  plugins: [viteSingleFile(), reader],
  build: { target: "es2022" },
});
