import { test, expect, type Page } from "@playwright/test";
import { createReadStream, existsSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { pathToFileURL } from "node:url";

// Conversaciones y capturas inventadas para la prueba.
const chat = `[22/12/2026, 10:12:05] Persona Ficticia: Hola!
[22/12/2026, 10:13:11] Persona Ficticia: Consulto por el departamento en alquiler de Gonnet
[22/12/2026, 10:13:12] Inmobiliaria: Gracias por comunicarte. En breve te respondemos
[22/12/2026, 10:31:00] Inmobiliaria: Sigue disponible. Te paso los requisitos`;

const choose = (page: Page, name: string, value: string) =>
  page.locator(`label:has([name=${name}][value="${value}"])`).click();
const stored = (page: Page) =>
  page.evaluate(() => JSON.stringify({ ...localStorage }));
const cases = (page: Page) =>
  page.evaluate(
    () => JSON.parse(localStorage.getItem("app-sim.prototipo.v1")!).cases,
  );
async function write(page: Page, text: string) {
  await page.getByRole("button", { name: /Nueva/ }).first().click();
  await choose(page, "mode", "escribir");
  await page.locator("[name=text]").fill(text);
}
const wide = (page: Page) =>
  page.evaluate(() => {
    const d = document.querySelector("dialog")!;
    return d.scrollWidth <= d.clientWidth;
  });

test.describe("archivo autónomo", () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-12-22T11:00:00-03:00"));
    await page.goto(pathToFileURL(process.cwd() + "/dist/index.html").href);
  });

  test("un chat pegado propone los dos hechos y no se conserva", async ({
    page,
  }) => {
    await write(page, chat);
    await expect(page.locator(".intake")).toContainText("chat de 4 mensajes");
    expect(await stored(page)).not.toContain("Consulto por");
    await page.locator(".save").click();
    const on = page.locator('.bubbles [aria-pressed="true"]');
    await expect(on).toHaveCount(2);
    await expect(on.first()).toContainText("Llegada");
    await expect(on.first()).toContainText("10:13");
    await expect(on.last()).toContainText("requisitos");
    expect(await wide(page)).toBeTruthy();
    await page.locator(".save").click();
    await expect(page.locator(".estimate")).toContainText("18 min");
    await page.locator(".save").click();
    await expect(page.locator(".status")).toContainText("Atención en 18 min");
    await expect(page.locator("article")).toContainText("leído de un chat");
    const all = await stored(page);
    for (const secret of ["Persona", "Consulto", "requisitos"])
      expect(all).not.toContain(secret);
  });

  test("tocar otro mensaje cambia la propuesta", async ({ page }) => {
    await write(page, chat);
    await page.locator(".save").click();
    await page.locator(".bubbles button").first().click();
    // Quitar la respuesta deja la consulta pendiente.
    await page.locator(".bubbles .ours button").last().click();
    await page.locator(".save").click();
    await expect(page.locator("[name=start]")).toHaveValue("10:12");
    await expect(page.locator("[name=reply][value=no]")).toBeChecked();
  });

  test("un chat continúa una consulta que ya estaba", async ({ page }) => {
    await write(page, chat);
    await page.locator(".save").click();
    await page.locator(".bubbles .ours button").last().click();
    await page.locator(".save").click();
    await page.locator(".save").click();
    await expect(page.locator(".status")).toContainText("En espera");
    const before = (await cases(page)).length;
    // Más tarde se pega la misma conversación: se reconoce la ficha.
    await write(page, chat);
    await page.locator(".save").click();
    await page.locator(".save").click();
    await page.locator(".twins button", { hasText: "AS-053" }).click();
    await expect(page.locator(".bubbles")).toContainText("Primera respuesta");
    await page.locator(".save").click();
    await expect(page.locator("[name=end]")).toHaveValue("10:31");
    await page.locator(".save").click();
    await expect(page.locator(".status")).toContainText("Atención en 18 min");
    expect((await cases(page)).length).toBe(before);
  });

  test("una hora aproximada se confirma y no produce duración", async ({
    page,
  }) => {
    await write(
      page,
      "Me escribió ayer por WhatsApp a eso de las nueve y le contesté hoy a las diez, le pasé info",
    );
    await page.locator(".save").click();
    await expect(page.locator("[name=start]")).toHaveValue("");
    await page.getByRole("button", { name: "Cerca de las 21:00" }).click();
    await page.getByRole("button", { name: "10:00 exacta" }).click();
    await expect(page.locator(".estimate")).toContainText("sin calcular");
    await page.locator(".save").click();
    await expect(page.locator("article")).toContainText(
      "Aproximada: cerca de las 21:00",
    );
    await expect(page.locator(".status")).toContainText("Demora sin calcular");
  });

  test("varias consultas se revisan y solo se guardan las marcadas", async ({
    page,
  }) => {
    const before = (await cases(page)).length;
    await write(
      page,
      "09:15 alquiler, respondí 09:30. 10:27 venta, pendiente. 10:45 alquiler, respondí 10:50.",
    );
    await page.locator(".save").click();
    await expect(page.locator(".candidate")).toHaveCount(3);
    expect((await cases(page)).length).toBe(before);
    await expect(page.locator(".save")).toBeDisabled();
    await choose(page, "allChannel", "Teléfono");
    await expect(page.locator(".save")).toHaveText("Guardar 1 de 3");
    await choose(page, "action0", "Información pertinente");
    await expect(page.locator(".save")).toHaveText("Guardar 2 de 3");
    expect(await wide(page)).toBeTruthy();
    await page.locator(".candidate").last().getByText("Revisar datos").click();
    await expect(page.locator("[name=start]")).toHaveValue("10:45");
    await page.getByRole("button", { name: "Cerrar" }).click();
    await page.locator(".save").click();
    await expect(page.locator(".toast")).toContainText("Guardé 2 consultas");
    const saved = (await cases(page)).slice(0, 2);
    expect(saved.map((c: { op: string }) => c.op)).toEqual([
      "Venta",
      "Alquiler",
    ]);
    expect(new Set(saved.map((c: { id: string }) => c.id)).size).toBe(2);
    await page.getByRole("button", { name: "Corregir", exact: true }).click();
    await expect(page.locator(".candidate")).toHaveCount(3);
    expect((await cases(page)).length).toBe(before);
  });

  test("las filas de una planilla son señales sin marcar", async ({ page }) => {
    await write(
      page,
      "Fecha\tNombre\tOrigen\tOperación\n22/12/2026 09:15\tPersona Ficticia\tZonaProp\tAlquiler\n21/12/2026\tOtra Persona\tWEB\tVenta",
    );
    expect(await stored(page)).not.toContain("Persona");
    await page.locator(".save").click();
    await expect(page.locator(".several")).toContainText("solo un clic");
    await expect(page.locator(".several")).toContainText("No leí: Nombre");
    await choose(page, "reply0", "no");
    await expect(page.locator("[name=pick0]")).not.toBeChecked();
    await page.locator("[name=pick0]").check();
    await page.locator(".save").click();
    const [saved] = await cases(page);
    expect(saved.doubt).toBe("Inicio dudoso");
    expect(await stored(page)).not.toContain("Persona");
  });

  test("sin servidor, la captura avisa qué hace falta", async ({ page }) => {
    await write(page, "");
    await page.locator("[name=file]").setInputFiles({
      name: "captura.png",
      mimeType: "image/png",
      buffer: Buffer.from("x"),
    });
    await expect(page.getByRole("alert")).toContainText("npm run dev");
  });
});

test.describe("dirección web", () => {
  let server: Server;
  let url: string;
  const types: Record<string, string> = {
    html: "text/html",
    js: "text/javascript",
    webmanifest: "application/manifest+json",
    png: "image/png",
  };
  test.beforeAll(async () => {
    server = createServer((req, res) => {
      const path = new URL(req.url!, "http://x").pathname;
      const file = "dist" + (path === "/" ? "/index.html" : path);
      if (path.includes("..") || !existsSync(file))
        return res.writeHead(404).end();
      res.setHeader("Content-Type", types[file.split(".").pop()!] ?? "");
      createReadStream(file).pipe(res);
    });
    await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok));
    url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
  });
  test.afterAll(() => {
    server.closeAllConnections();
    server.close();
  });

  /** Captura inventada: no copia una pantalla real. */
  async function shot(page: Page) {
    const bubble = (side: string, color: string, text: string, time: string) =>
      `<div style="display:flex;justify-content:${side};margin:6px 0"><div style="max-width:78%;background:${color};border-radius:8px;padding:6px 8px">${text} <span style="float:right;color:#667781;font-size:11px;margin:6px 0 0 10px">${time}</span></div></div>`;
    const p = await page
      .context()
      .browser()!
      .newPage({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 3 });
    await p.setContent(
      `<body style="margin:0;font:15px/20px Arial;background:#efeae2;color:#111b21"><div style="height:76px;background:white;padding:30px 60px;box-sizing:border-box">Persona Ficticia</div><div style="padding:8px 12px"><p style="text-align:center;margin:8px;font-size:12px"><span style="background:white;padding:5px 10px">Ayer</span></p>${bubble("start", "white", "Consulto por la casa en venta de Tolosa", "18:24")}${bubble("end", "#d9fdd3", "Hola! Sigue disponible, te paso los requisitos", "18:58")}</div>`,
    );
    const buffer = await p.screenshot();
    await p.close();
    return buffer;
  }

  test("lee una captura sin salir del dispositivo", async ({ page }) => {
    test.setTimeout(60000);
    const outside: string[] = [];
    page.on("request", (r) => {
      if (!r.url().startsWith(url) && !/^(?:blob|data):/.test(r.url()))
        outside.push(r.url());
    });
    await page.goto(url);
    await write(page, "");
    await page.locator("[name=file]").setInputFiles({
      name: "captura.png",
      mimeType: "image/png",
      buffer: await shot(page),
    });
    await expect(page.locator(".bubbles button")).toHaveCount(2, {
      timeout: 40000,
    });
    await expect(page.locator(".bubbles")).not.toContainText("Persona");
    // «Ayer» depende de cuándo se sacó: se pregunta.
    await choose(page, "shotDay", "hoy");
    await page.locator(".save").click();
    await expect(page.locator("[name=start]")).toHaveValue("18:24");
    await expect(page.locator("[name=end]")).toHaveValue("18:58");
    await expect(page.locator("[name=op][value=Venta]")).toBeChecked();
    await expect(page.locator(".estimate")).toContainText("34 min");
    expect(outside).toEqual([]);
    expect(await stored(page)).not.toContain("Consulto");
  });

  test("recibe lo compartido y abre sin conexión", async ({
    page,
    context,
  }) => {
    test.setTimeout(40000);
    await page.goto(url);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    // Lo mismo que envía la hoja de compartir de Android.
    await page.evaluate((text) => {
      const form = document.createElement("form");
      form.method = "post";
      form.action = "./compartir";
      form.enctype = "multipart/form-data";
      const input = document.createElement("textarea");
      input.name = "text";
      input.value = text;
      form.append(input);
      document.body.append(form);
      form.submit();
    }, chat);
    await expect(page.locator(".intake")).toContainText("chat de 4 mensajes");
    expect(new URL(page.url()).search).toBe("");
    const kept = await page.evaluate(async () => {
      const cache = await caches.open("app-sim-v1");
      return (await cache.keys()).map((r) => r.url).join();
    });
    expect(kept).not.toContain("compart");
    await context.setOffline(true);
    server.closeAllConnections();
    await page.goto(url + "?nueva");
    await expect(page.locator("dialog")).toBeVisible();
    await context.setOffline(false);
  });
});
