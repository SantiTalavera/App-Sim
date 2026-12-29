import { test, expect, type Page } from "@playwright/test";
import { pathToFileURL } from "node:url";
import { readFileSync } from "node:fs";
import { hit, type Case } from "../src/model";
import { join, split } from "../src/followup";
import { merge, pack, replies, settleReply, unpack } from "../src/merge";
import { coverage, csv, episodes, readTicket, ticket } from "../src/study";

const at = (time: string) => Date.parse(`2026-12-22T${time}:00-03:00`);
const one = (more: Partial<Case> = {}): Case => ({
  id: "AS-001",
  uid: "u1",
  owner: "Oficina",
  op: "Alquiler",
  type: "Casa",
  zone: "Gonnet",
  ref: "Calle 5",
  events: [hit("Arribo", at("10:00"), "Oficina", "WhatsApp institucional")],
  ...more,
});
const add = (c: Case, ...events: Case["events"]): Case => ({
  ...c,
  events: [...c.events, ...events],
});

test("una consulta derivada entre teléfonos cuenta una vez y conserva su llegada", () => {
  const sent = add(one(), hit("Pase", at("10:02"), "Oficina", "A Asesor R07"));
  sent.owner = "Asesor R07";
  const got = readTicket(
    "Hola!\n" + ticket(sent, "Consulta derivada", "practica"),
  )!;
  expect(got.events).toEqual(sent.events);
  const done = add(
    got,
    hit("H2", at("10:25"), "Asesor R07", "Información pertinente · Teléfono"),
  );
  const all = merge([
    pack({ cases: [sent], days: {} }, "practica"),
    pack({ cases: [done], days: {} }, "practica"),
  ]);
  const [row, ...more] = episodes(all);
  expect(more).toEqual([]);
  expect(row).toMatchObject({
    estado: "Respuesta con hora",
    demora_min: 25,
    recibio: "Oficina",
    responsable: "Asesor R07",
    desde_ultima_derivacion_min: 23,
  });
  // Un aviso cortado o armado a mano no entra.
  expect(readTicket("APPSIM1.abc")).toBeUndefined();
});

test("el archivo distingue lo comprobado de lo que solo falta", () => {
  const pending = one();
  const checked = add(
    one({ uid: "u2" }),
    hit("Control", at("18:00"), "Oficina", "Revisado al cerrar el día"),
  );
  const lost = one({ uid: "u3", doubt: "Seguimiento incompleto" });
  const twin = one({ uid: "u4", same: "AS-001" });
  const db = {
    cases: [pending, checked, lost, twin],
    days: { "Oficina2026-12-22": { review: "todo", count: 5, saved: 1 } },
  } as const;
  const rows = episodes(db as never);
  expect(rows.map((r) => [r.estado, r.demora_min, r.cota_min])).toEqual([
    ["Sin respuesta registrada", "", ""],
    ["Sin respuesta comprobada", "", 480],
    ["Seguimiento perdido", "", ""],
  ]);
  expect(coverage(db as never)).toMatchObject([
    {
      cargadas: 3,
      contadas: 5,
      diferencia: -2,
      situacion: "Menos cargadas que contadas",
      revision: "Revisó todo",
    },
  ]);
  expect(coverage({ cases: [pending], days: {} })[0].revision).toBe(
    "Sin cierre",
  );
  expect(JSON.stringify(pack(db as never, "practica"))).not.toContain(
    "Calle 5",
  );
  expect(csv([{ a: "=1+1", b: 'x;"y"' }])).toContain(`'=1+1;"x;""y"""`);
});

test("fichas anteriores y respuestas en conflicto no duplican ni se pisan", () => {
  const old = one({ uid: undefined });
  const late = add(old, hit("H2", at("10:40"), "Oficina", "Gestión concreta"));
  const early = add(
    old,
    hit("H2", at("10:20"), "Asesor R07", "Aclaración necesaria"),
  );
  late.events[1].saved = 1;
  early.events[1].saved = 2;
  const packs = [late, early].map((c) =>
    pack({ cases: [c], days: {} }, "practica"),
  );
  for (const order of [packs, [...packs].reverse(), [...packs, ...packs]]) {
    const rows = episodes(merge(order));
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      estado: "Respuestas en conflicto",
      respuesta: "",
      demora_min: "",
      respuestas_en_conflicto: "sí",
      demoras_posibles: "20 | 40",
    });
    expect(rows[0].revisar).toContain("horas distintas");
  }
  // Una persona decide; la otra respuesta queda anulada y a la vista.
  const [open] = merge(packs).cases;
  const done = settleReply(open, replies(open).options[1]);
  const all = merge([pack({ cases: [done], days: {} }, "practica"), ...packs]);
  expect(episodes(all)[0]).toMatchObject({ demora_min: 40, revisar: "" });
  expect(all.cases[0].events.filter((e) => e.kind === "H2")).toHaveLength(2);
});

test("separar después de unir vale en cualquier orden de archivos", () => {
  const main = one();
  const twin = one({ id: "AS-002", uid: "u2" });
  const joined = join(twin, main, "Oficina");
  const file = (c: Case) => pack({ cases: [main, c], days: {} }, "practica");
  const [a, b] = [file(joined), file(split(joined, "Oficina"))];
  expect(merge([a]).cases.filter((c) => !c.same)).toHaveLength(1);
  for (const order of [
    [a, b],
    [b, a],
    [a, b, a],
  ]) {
    const all = merge(order);
    expect(episodes(all).map((r) => r.revisar)).toEqual(["", ""]);
  }
  // Los archivos de la versión anterior no decían la lista ni la principal.
  const { origin: _, ...old } = JSON.parse(JSON.stringify(a));
  for (const c of old.cases) {
    delete c.origin;
    for (const e of c.events) delete e.main;
  }
  const before = unpack(JSON.stringify({ ...old, version: 1 }))!;
  expect(before.origin).toBe("desconocido");
  expect(episodes(merge([b, before]))).toHaveLength(2);
});

const choose = (page: Page, name: string, value: string) =>
  page.locator(`label:has([name=${name}][value="${value}"])`).click();

test.describe("en la aplicación", () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(new Date("2026-12-22T18:00:00-03:00"));
    await page.goto(pathToFileURL(process.cwd() + "/dist/index.html").href);
  });

  test("el cierre cuenta aparte, admite días anteriores y comprueba pendientes", async ({
    page,
  }) => {
    await page.getByRole("button", { name: /Sin cierre/ }).click();
    await choose(page, "review", "libre");
    await page.locator(".save").click();
    await expect(page.getByRole("button", { name: /Sin cierre/ })).toHaveCount(
      0,
    );
    await page.getByRole("button", { name: /jornada/i }).click();
    await choose(page, "review", "todo");
    await page.locator("[name=count]").fill("9");
    await page.locator("[name=checked]").check();
    await page.locator(".save").click();
    await expect(page.locator(".question")).toContainText(
      "Contaste 9 y hay 6 cargadas",
    );
    await page.locator(".save").click();
    await expect(page.locator(".toast")).toContainText("Cierre guardado");
    await page.locator(".openRecord").first().click();
    await expect(page.locator("article")).toContainText("Seguía sin respuesta");
    const day = await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem("app-sim.ejemplos.v1")!).days[
          "Oficina2026-12-22"
        ],
    );
    expect(day).toMatchObject({ review: "todo", count: 9, loaded: 6 });
  });

  test("el archivo para el equipo se descarga sin señas y se puede unir", async ({
    page,
  }) => {
    await page.getByRole("button", { name: /jornada/i }).click();
    await page.getByRole("button", { name: "Enviar los datos" }).click();
    const [file] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("button", { name: "Enviar al equipo" }).click(),
    ]);
    const path = await file.path();
    const text = readFileSync(path, "utf8");
    expect(JSON.parse(text)).toMatchObject({ origin: "ejemplos" });
    expect(JSON.parse(text).cases).toHaveLength(8);
    expect(text).not.toContain("Con patio");
    await page.locator("summary").click();
    const buffer = Buffer.from(text);
    const same = { name: "a.txt", mimeType: "text/plain", buffer };
    // El mismo archivo dos veces no duplica consultas.
    await page.locator("[name=packs]").setInputFiles([same, same]);
    await expect(page.locator("details .totals")).toContainText("Consultas8");
    // Los ejemplos no entran en una unión con otros registros.
    const other = JSON.stringify(
      pack({ cases: [one({ uid: "u9" })], days: {} }, "practica"),
    );
    await page.locator("[name=packs]").setInputFiles({
      ...same,
      buffer: Buffer.from(other),
    });
    await expect(page.locator("details .totals")).toContainText("Consultas1");
    await expect(page.locator("[role=status]").last()).toContainText(
      "de ejemplos",
    );
  });

  test("recuerda el perfil y no pisa un registro que no puede leer", async ({
    page,
  }) => {
    await page.getByLabel("Perfil de prueba").selectOption("Asesor R07");
    await page.reload();
    await expect(page.getByLabel("Perfil de prueba")).toHaveValue("Asesor R07");
    await page.evaluate(() =>
      localStorage.setItem("app-sim.ejemplos.v1", '{"cases":[{"id"'),
    );
    await page.reload();
    await expect(page.locator(".record").first()).toBeVisible();
    expect(
      await page.evaluate(() =>
        localStorage.getItem("app-sim.ejemplos.ilegible"),
      ),
    ).toBe('{"cases":[{"id"');
  });
});
