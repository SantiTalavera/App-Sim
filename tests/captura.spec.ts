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
    () => JSON.parse(localStorage.getItem("app-sim.ejemplos.v1")!).cases,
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
    const summary = page.locator(".summary");
    await expect(summary).toContainText("10:13");
    await expect(summary).toContainText("Consulto por el departamento");
    await expect(summary).toContainText("requisitos");
    await expect(summary).toContainText("18 min después");
    expect(await wide(page)).toBeTruthy();
    // Una sola confirmación: no hace falta pasar por el formulario.
    await page.locator(".save").click();
    await expect(page.locator(".status")).toContainText("Atención en 18 min");
    await expect(page.locator("article")).toContainText("leído de un chat");
    const all = await stored(page);
    for (const secret of ["Persona", "Consulto", "requisitos"])
      expect(all).not.toContain(secret);
  });

  test("un mensaje que no se entiende se pregunta", async ({ page }) => {
    await write(
      page,
      `[22/12/2026, 10:00] Ana: El dueño acepta financiación?
[22/12/2026, 10:10] Keymex: Lo hablo con el propietario y te aviso
[22/12/2026, 10:40] Keymex: Acepta hasta un 50% financiado`,
    );
    await page.locator(".save").click();
    const ask = page.locator(".question");
    await expect(ask).toContainText("Lo hablo con el propietario");
    await page.locator(".save").click();
    await expect(page.getByRole("alert")).toContainText("pregunta");
    await ask.getByRole("button", { name: "No, todavía no" }).click();
    await expect(ask).toHaveCount(0);
    await expect(page.locator(".summary")).toContainText("10:40");
  });

  test("si hay pedidos anteriores no inventa la llegada", async ({ page }) => {
    await write(
      page,
      `[22/12/2026, 10:00] Keymex: Hola Ana, todo bien?
[22/12/2026, 10:05] Ana: Sigue disponible la casa?
[22/12/2026, 10:10] Keymex: Sí, sigue disponible`,
    );
    await page.locator(".save").click();
    await page.getByRole("button", { name: "No, hay anteriores" }).click();
    await page.locator(".save").click();
    await expect(page.locator("[name=start]")).toHaveValue("");
    await expect(page.locator("[name=doubt]")).toHaveValue("Inicio dudoso");
    await expect(page.locator("[name=end]")).toHaveValue("10:10");
  });

  test("se corrige quién escribió un mensaje", async ({ page }) => {
    await write(page, chat);
    await page.locator(".save").click();
    await page.getByRole("button", { name: /Ver mensajes/ }).click();
    await page.locator(".bubbles .ours button").last().click();
    await page
      .getByRole("button", { name: "Lo escribió el interesado" })
      .click();
    await expect(page.locator(".bubbles .ours")).toHaveCount(1);
    await expect(page.locator(".bubbles .theirs")).toHaveCount(3);
  });

  test("un chat de otra consulta no se carga en la ficha abierta", async ({
    page,
  }) => {
    await page.getByRole("button", { name: "Ya respondí AS-052" }).click();
    await choose(page, "mode", "escribir");
    await page.locator("[name=text]").fill(chat);
    await page.locator(".save").click();
    await expect(page.locator(".question")).toContainText(
      "no parece de AS-052",
    );
    await page.locator(".save").click();
    await expect(page.getByRole("alert")).toContainText("opciones");
    await page
      .getByRole("button", { name: "Cargarlo como consulta nueva" })
      .click();
    await expect(page.locator("#heading")).toHaveText("Nueva consulta");
    await page.locator(".save").click();
    await expect(page.locator(".toast")).toContainText("AS-053 guardada");
    const old = (await cases(page)).find(
      (c: { id: string }) => c.id === "AS-052",
    );
    expect(old.events).toHaveLength(1);
  });

  test("un chat donde escribió una sola persona no se traba", async ({
    page,
  }) => {
    // Lo más común: el pedido recién llegado, todavía sin responder.
    await write(
      page,
      "[22/12/2026, 10:00] Eva: Hola, consulto por el alquiler de un departamento",
    );
    await page.locator(".save").click();
    await expect(page.locator(".summary")).toContainText("Todavía no");
    await page.locator(".save").click();
    await expect(page.locator(".toast")).toContainText("Queda pendiente");
    // Y la respuesta suelta de alguien sin un nombre conocido.
    await page
      .getByRole("button", { name: "Ya respondí", exact: true })
      .click();
    await choose(page, "mode", "escribir");
    await page
      .locator("[name=text]")
      .fill("[22/12/2026, 10:25] Luis: Hola Eva, sale $520.000 más expensas");
    await page.locator(".save").click();
    // Sin señales claras se pregunta, con las opciones a la vista.
    await expect(page.locator(".messages")).toContainText("¿Quién es Luis?");
    await page.getByText("La inmobiliaria", { exact: true }).click();
    await expect(page.locator(".summary")).toContainText("25 min después");
  });

  test("una charla personal no obliga a cargar nada", async ({ page }) => {
    const before = (await cases(page)).length;
    await write(
      page,
      `[22/12/2026, 09:00] Pablo: Hola Juan!
[22/12/2026, 09:07] Pablo: Todo bien, feliz cumpleaños!
[22/12/2026, 09:08] Keymex: Muchas gracias querido!
[22/12/2026, 09:10] Pablo: Nos vemos el sábado.`,
    );
    await page.locator(".save").click();
    await expect(page.locator(".question")).toContainText("No encontré");
    await page.getByRole("button", { name: "No cargar nada" }).click();
    await expect(page.locator("dialog")).toBeHidden();
    expect((await cases(page)).length).toBe(before);
  });

  test("dos pedidos en un chat son dos consultas si la persona lo confirma", async ({
    page,
  }) => {
    await write(
      page,
      `[20/12/2026, 10:00] Agustina: Hola, consulto por el alquiler de calle 15.
[20/12/2026, 10:15] Keymex: Sigue disponible, son $480.000.
[22/12/2026, 09:10] Agustina: Tengo otra consulta diferente.
[22/12/2026, 09:12] Agustina: Mis padres venden una casa en Gonnet. Hacen tasaciones?
[22/12/2026, 09:35] Keymex: Sí, hacemos tasaciones. En qué calle está?`,
    );
    await page.locator(".save").click();
    await page.getByRole("button", { name: "Es otra consulta" }).click();
    await page.locator(".save").click();
    await expect(page.locator(".candidate").first()).toContainText("15 min");
    await expect(page.locator(".candidate").last()).toContainText("23 min");
    await page.locator(".save").click();
    await expect(page.locator(".toast")).toContainText("Guardé 2 consultas");
    expect(await stored(page)).not.toContain("Mis padres");
  });

  test("varios chats pegados en la bandeja se revisan juntos", async ({
    page,
  }) => {
    const text = `[22/12/2026, 10:00] Ana: Hola, sigue disponible la casa de Gonnet?
[22/12/2026, 10:12] Keymex: Sí, está disponible
[22/12/2026, 09:30] Luis: Precio del ph de calle 5?
[22/12/2026, 09:41] Keymex: USD 95.000
[22/12/2026, 08:00] Pablo: Feliz cumple!`;
    await page.evaluate((text) => {
      const clipboardData = new DataTransfer();
      clipboardData.setData("text/plain", text);
      document.body.dispatchEvent(
        new ClipboardEvent("paste", { clipboardData, bubbles: true }),
      );
    }, text);
    await expect(page.locator(".candidate")).toHaveCount(2);
    await expect(page.locator(".several")).toContainText("En 1 chat");
    await expect(page.locator(".save")).toHaveText("Guardar 2 de 2");
  });

  test("tocar otro mensaje cambia la propuesta", async ({ page }) => {
    await write(page, chat);
    await page.locator(".save").click();
    await page.getByRole("button", { name: /Ver mensajes/ }).click();
    await page.locator(".bubbles button").first().click();
    // Quitar la respuesta deja la consulta pendiente.
    await page.locator(".bubbles .ours button").last().click();
    await page.getByRole("button", { name: "Editar todo" }).click();
    await expect(page.locator("[name=start]")).toHaveValue("10:12");
    await expect(page.locator("[name=reply][value=no]")).toBeChecked();
  });

  test("un chat continúa una consulta que ya estaba", async ({ page }) => {
    await write(page, chat);
    await page.locator(".save").click();
    await page.getByRole("button", { name: /Ver mensajes/ }).click();
    await page.locator(".bubbles .ours button").last().click();
    await page.locator(".save").click();
    await expect(page.locator(".status")).toContainText("Sin respuesta");
    const before = (await cases(page)).length;
    // Más tarde se pega la misma conversación: se reconoce la ficha.
    await write(page, chat);
    await page.locator(".save").click();
    await expect(page.locator(".question")).toContainText(
      "mismo pedido que AS-053",
    );
    await page.getByRole("button", { name: "Es la misma" }).click();
    await expect(page.locator("#heading")).toHaveText("Primera respuesta");
    await expect(page.locator(".summary")).toContainText("10:31");
    await page.locator(".save").click();
    await expect(page.locator(".status")).toContainText("Atención en 18 min");
    expect((await cases(page)).length).toBe(before);
  });

  test("dos personas a la misma hora son dos consultas, y repetir no duplica", async ({
    page,
  }) => {
    const one = `[22/12/2026, 09:16] Federico: Hola, consulto por el departamento de calle 7 y 54 para alquilar
[22/12/2026, 09:31] Keymex: Sí, sigue disponible`;
    await write(page, one);
    await page.locator(".save").click();
    await page.locator(".save").click();
    await write(
      page,
      `[22/12/2026, 09:16] Ana: Busco una cochera para alquilar en el centro de La Plata
[22/12/2026, 09:40] Keymex: Tenemos una a $90.000`,
    );
    await page.locator(".save").click();
    await expect(page.locator(".question, .twins")).toHaveCount(0);
    await page.locator(".save").click();
    await expect(page.locator(".toast")).toContainText("AS-054 guardada");
    await write(page, one);
    await page.locator(".save").click();
    const ask = page.locator(".question");
    await expect(ask).toContainText("mismo pedido que AS-053");
    // «Es otra» vale para todo el recorrido, también al editar.
    await ask.getByRole("button", { name: "Es otra consulta" }).click();
    await expect(page.locator(".question, .twins")).toHaveCount(0);
    await page.getByRole("button", { name: "Editar todo" }).click();
    await expect(page.locator("[name=start]")).toHaveValue("09:16");
    await expect(page.locator(".question, .twins")).toHaveCount(0);
    await page.getByLabel("Cerrar").click();
    await page.getByRole("button", { name: /Nueva/ }).first().click();
    await page.getByRole("button", { name: "Descartarla" }).click();
    await page.getByLabel("Cerrar").click();
    await write(page, one);
    await page.locator(".save").click();
    await ask.getByRole("button", { name: "Es la misma" }).click();
    await expect(page.locator(".toast")).toContainText("No agregué nada");
    expect(await cases(page)).toHaveLength(10);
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
    mjs: "text/javascript",
    wasm: "application/wasm",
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

  type Line = [who: "c" | "k", text: string, time: string];
  /** Capturas inventadas: no copian una pantalla real. */
  async function shot(page: Page, lines: Line[], day = "", look = "claro") {
    const [back, them, us, ink, soft] = {
      claro: ["#efeae2", "white", "#d9fdd3", "#111b21", "#667781"],
      // Un color de burbuja elegido por la persona, en modo oscuro.
      azul: ["#101018", "#262629", "#1f4b8f", "#f2f2f7", "#a6b4cc"],
      lista: ["white", "", "", "#111", "#777"],
    }[look]!;
    const bubble = ([who, text, time]: Line) =>
      look === "lista"
        ? `<p style="margin:14px 0">${who === "k" ? '<i style="display:inline-block;width:13px;height:13px;background:#25d366"></i> ' : ""}${text} <small style="color:${soft}">${time}${who === "k" ? " ✓✓" : ""}</small></p>`
        : `<div style="display:flex;justify-content:${who === "k" ? "end" : "start"};margin:5px 0"><div style="max-width:78%;background:${who === "k" ? us : them};border-radius:9px;padding:6px 9px">${text}<span style="float:right;color:${soft};font-size:11px;margin:6px 0 0 12px">${time}</span></div></div>`;
    const p = await page
      .context()
      .browser()!
      .newPage({ viewport: { width: 380, height: 500 }, deviceScaleFactor: 3 });
    await p.setContent(
      `<body style="margin:0;font:15px/20px Arial;background:${back};color:${ink}">${look === "lista" ? "" : `<div style="height:76px;background:${them};padding:30px 60px;box-sizing:border-box">Persona Ficticia</div>`}<div style="padding:8px 12px">${day && `<p style="text-align:center;margin:8px;font-size:12px"><span style="background:${them};padding:5px 10px">${day}</span></p>`}${lines.map(bubble).join("")}</div>`,
    );
    const buffer = await p.screenshot({ fullPage: true });
    await p.close();
    return buffer;
  }
  async function open(page: Page, buffer: Buffer, count: number) {
    await page.goto(url);
    await write(page, "");
    await page
      .locator("[name=file]")
      .setInputFiles({ name: "captura.png", mimeType: "image/png", buffer });
    await expect(page.locator(".messages")).toBeVisible({ timeout: 40000 });
    const see = page.getByRole("button", { name: /Ver mensajes/ });
    if (await see.count()) await see.click();
    await expect(page.locator(".bubbles button")).toHaveCount(count);
  }
  const rental: Line[] = [
    ["c", "Hola, buen día. ¿Cómo estás?", "09:12"],
    ["c", "Te consulto por el departamento publicado en calle 44", "09:13"],
    ["k", "¡Gracias por comunicarte! En breve te responderemos", "09:13"],
    ["k", "Hola Martín, buen día. ¿Cómo andás?", "09:18"],
    ["c", "Quería saber si sigue disponible para alquilar", "09:20"],
    ["k", "Sí, sigue disponible. Está en $550.000 mensuales", "09:27"],
  ];

  test("lee una captura sin salir del dispositivo", async ({ page }) => {
    test.setTimeout(60000);
    const outside: string[] = [];
    page.on("request", (r) => {
      if (!r.url().startsWith(url) && !/^(?:blob|data):/.test(r.url()))
        outside.push(r.url());
    });
    const lines: Line[] = [
      ["c", "Consulto por la casa en venta de Tolosa", "18:24"],
      ["k", "Hola! Sigue disponible, te paso los requisitos", "18:58"],
    ];
    await open(page, await shot(page, lines, "Ayer"), 2);
    await expect(page.locator(".bubbles")).not.toContainText("Persona");
    // «Ayer» depende de cuándo se sacó: se pregunta.
    await choose(page, "shotDay", "hoy");
    await page.getByRole("button", { name: "Editar todo" }).click();
    await expect(page.locator("[name=start]")).toHaveValue("18:24");
    await expect(page.locator("[name=end]")).toHaveValue("18:58");
    await expect(page.locator("[name=op][value=Venta]")).toBeChecked();
    await expect(page.locator(".estimate")).toContainText("34 min");
    expect(outside).toEqual([]);
    expect(await stored(page)).not.toContain("Consulto");
  });

  test("una hora ilegible se completa mirando el recorte, que no se guarda", async ({
    page,
  }) => {
    test.setTimeout(60000);
    const lines: Line[] = [
      ["c", "Consulto por la casa en venta de Tolosa", "18:24"],
      [
        "k",
        "Hola! Sigue disponible, te paso los requisitos",
        '<b style="background:#667781">18:58</b>',
      ],
    ];
    await page.goto(url);
    await write(page, "");
    const file = (name: string, buffer: Buffer) => ({
      name,
      mimeType: "image/png",
      buffer,
    });
    // Si una imagen no abre, se conserva lo leído en la otra.
    await page
      .locator("[name=file]")
      .setInputFiles([
        file("a.png", await shot(page, lines, "Hoy")),
        file("b.png", Buffer.from("x")),
      ]);
    const ask = page.getByRole("group", { name: "Hora dudosa" });
    await expect(ask.locator(".crop")).toBeVisible({ timeout: 40000 });
    await expect(page.locator(".note")).toContainText("una de las capturas");
    await choose(page, "shotDay", "ayer");
    await ask.locator("[name=seenAt]").fill("1858");
    await expect(page.locator(".summary")).toContainText("34 min después");
    await page.locator(".save").click();
    await expect(page.locator(".status")).toContainText("34 min");
    await expect(page.locator("svg image")).toHaveCount(0);
    expect(await stored(page)).not.toContain("data:image");
  });

  test("reconoce los lados con cualquier color de burbuja", async ({
    page,
  }) => {
    test.setTimeout(60000);
    await open(page, await shot(page, rental, "Hoy", "azul"), 6);
    await expect(page.locator(".question")).toHaveCount(0);
    await choose(page, "shotDay", "hoy");
    await page.getByRole("button", { name: "Editar todo" }).click();
    await expect(page.locator("[name=start]")).toHaveValue("09:13");
    await expect(page.locator("[name=end]")).toHaveValue("09:27");
  });

  test("sin dos columnas, pide confirmar quién escribió", async ({ page }) => {
    test.setTimeout(60000);
    await open(page, await shot(page, rental, "", "lista"), 6);
    await expect(page.locator(".question")).toContainText("quién escribió");
    await choose(page, "shotDay", "hoy");
    await page.locator(".save").click();
    await expect(page.getByRole("alert")).toContainText("confirmá");
    await page.getByRole("button", { name: "Ya está bien" }).click();
    const doubt = page.locator("[name=seenAt]");
    if (await doubt.count()) await doubt.fill("0927");
    await page.getByRole("button", { name: "Editar todo" }).click();
    await expect(page.locator("[name=start]")).toHaveValue("09:13");
    await expect(page.locator("[name=end]")).toHaveValue("09:27");
  });

  test("que no se vea respuesta no la da por pendiente", async ({ page }) => {
    test.setTimeout(60000);
    const lines: Line[] = [
      ["c", "Quería consultar por el alquiler de calle 13", "10:06"],
      ["k", "Dale, en un ratito te averiguo", "10:40"],
      ["k", "Disculpá la demora, estamos con muchas consultas", "16:10"],
    ];
    await open(page, await shot(page, lines, "Hoy"), 3);
    await choose(page, "shotDay", "hoy");
    await page.locator(".save").click();
    await expect(page.locator("[name=start]")).toHaveValue("10:06");
    await expect(page.locator("[name=reply]:checked")).toHaveCount(0);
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
    await expect(page.locator(".summary")).toContainText("18 min después");
    expect(new URL(page.url()).search).toBe("");
    const kept = await page.evaluate(async () => {
      const cache = await caches.open("app-sim-v2");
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
