import { readFile, writeFile } from "node:fs/promises";
const notices = [];
for (const name of [
  "react",
  "react-dom",
  "scheduler",
  "lucide-react",
  "@fontsource-variable/manrope",
  "tesseract.js-core",
]) {
  const terms = await readFile("node_modules/" + name + "/LICENSE", "utf8");
  notices.push(name + "\n" + terms);
}
const path = "dist/index.html";
const html = await readFile(path, "utf8");
await writeFile(
  path,
  html.replace(
    "</body>",
    '<template id="licenses">' +
      notices.join("\n").replaceAll("&", "&amp;").replaceAll("<", "&lt;") +
      "</template></body>",
  ),
);
