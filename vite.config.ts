import { createReadStream } from "node:fs";
import { copyFile, mkdir } from "node:fs/promises";
import { basename } from "node:path";
import { defineConfig, type Plugin } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

// El lector de capturas se sirve desde la propia aplicación, sin CDN. Queda
// fuera del HTML autónomo y solo se descarga cuando alguien elige una captura.
const core = "node_modules/tesseract.js-core/tesseract-core-";
const files = [
  "node_modules/tesseract.js/dist/tesseract.esm.min.js",
  "node_modules/tesseract.js/dist/worker.min.js",
  "node_modules/tesseract.js/LICENSE.md",
  core + "lstm.wasm.js",
  core + "simd-lstm.wasm.js",
  core + "relaxedsimd-lstm.wasm.js",
  "node_modules/@tesseract.js-data/spa/4.0.0_best_int/spa.traineddata.gz",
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
        name.endsWith(".js") ? "text/javascript" : "application/octet-stream",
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
