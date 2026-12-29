import { test, expect, type Page } from "@playwright/test";
import { pathToFileURL } from "node:url";

type Event = { kind: string; at: number; detail: string; void?: boolean };
type Case = { id: string; same?: string; events: Event[] };
const at = (day: number, time: string) =>
  Date.parse(`2026-12-${day}T${time}:00-03:00`);
const cases = (page: Page): Promise<Case[]> =>
  page.evaluate(
    () => JSON.parse(localStorage.getItem("app-sim.ejemplos.v1")!).cases,
  );
const one = async (page: Page, id = "AS-053") =>
  (await cases(page)).find((c) => c.id === id)!;
const count = (c: Case, kind: string) =>
  c.events.filter((e) => e.kind === kind && !e.void).length;
const choose = (page: Page, name: string, value: string) =>
  page.locator(`label:has([name=${name}][value="${value}"])`).click();
const save = (page: Page) => page.locator(".save").click();
const box = (page: Page) => page.locator(".search input");

async function add(
  page: Page,
  start: string,
  end = "",
  more: { ref?: string; type?: string; channel?: string } = {},
) {
  await page.getByRole("button", { name: /^Nueva/ }).click();
  await choose(page, "channel", more.channel ?? "WhatsApp institucional");
  await page.locator("[name=start]").fill(start);
  await choose(page, "op", "Alquiler");
  if (more.ref) await page.locator("[name=ref]").fill(more.ref);
  if (more.type) {
    await page.getByText("Agregar inmueble").click();
    await page.locator("[name=type]").selectOption(more.type);
  }
  await choose(page, "reply", end ? "si" : "no");
  if (end) {
    await choose(page, "action", "Información pertinente");
    await page.locator("[name=end]").fill(end);
    await page.locator("[name=via]").selectOption("WhatsApp institucional");
  }
  await save(page);
}
async function news(page: Page, step: string, time: string) {
  await page.getByRole("button", { name: "Sumar novedad" }).click();
  await page.locator(".steps").getByText(step).click();
  await page.locator("[name=time0]").fill(time);
  await save(page);
}

test.beforeEach(async ({ page }) => {
  await page.clock.setFixedTime(new Date("2026-12-22T17:00:00-03:00"));
  await page.addInitScript(() =>
    localStorage.setItem("app-sim.modalidad.v1", "tocar"),
  );
  await page.goto(pathToFileURL(process.cwd() + "/dist/index.html").href);
});

test("caso 1: seguimiento, finalización y reapertura sin otro arribo ni otra H2", async ({
  page,
}) => {
  await add(page, "0900", "0915");
  await news(page, "Espero su respuesta", "0930");
  await expect(page.locator(".state")).toContainText("Esperando");
  await news(page, "Me escribió", "1100");
  await expect(page.locator(".state")).toContainText("Te toca");
  await news(page, "Coordinamos una visita", "1120");
  await expect(page.locator(".state")).toContainText("Visita coordinada");
  // Una novedad propia no puede quedar antes de la primera atención.
  await page.getByRole("button", { name: "Sumar novedad" }).click();
  await page.locator(".steps").getByText("Terminó la atención").click();
  await choose(page, "result", "Quedó en una visita");
  await page.locator("[name=time0]").fill("0910");
  await save(page);
  await expect(page.getByRole("alert")).toContainText("antes de la primera");
  await page.locator("[name=time0]").fill("1130");
  await save(page);
  await expect(page.locator(".state")).toContainText(
    "Terminada · Quedó en una visita",
  );
  await page.getByRole("button", { name: "Retomar" }).click();
  await page.locator(".steps").getByText("Me escribió").click();
  await page.getByRole("button", { name: "Fue ahora, guardar" }).click();
  await expect(page.locator(".state")).toContainText("Te toca");
  await expect(page.locator(".status").first()).toContainText("15 min");
  const c = await one(page);
  expect([count(c, "Arribo"), count(c, "H2"), count(c, "Cierre")]).toEqual([
    1, 1, 1,
  ]);
});

test("caso 2: derivaciones antes y después de H2, y quien derivó la reencuentra", async ({
  page,
}) => {
  const profile = (name: string) =>
    page.getByLabel("Perfil de prueba").selectOption(name);
  const pass = async (dest: string, time: string) => {
    await page.getByRole("button", { name: "Derivar" }).click();
    await page.locator("[name=dest]").selectOption(dest);
    await page.locator("[name=end]").fill(time);
    await save(page);
  };
  await add(page, "0900");
  await page.getByRole("button", { name: "Ya respondí", exact: true }).click();
  await choose(page, "action", "Saludo o aviso");
  await page.locator("[name=end]").fill("0905");
  await save(page);
  await pass("Asesor R07", "0910");
  // El interesado vuelve a escribir a la oficina: se avisa sin duplicar.
  await box(page).fill("53");
  await page.locator(".openRecord").click();
  await page.getByRole("button", { name: "Volvió a escribir" }).click();
  await expect(page.locator(".steps button")).toHaveCount(1);
  await page.locator(".steps button").click();
  await page.locator("[name=time0]").fill("0920");
  await save(page);
  await profile("Asesor R07");
  await page.locator(".openRecord", { hasText: "AS-053" }).click();
  await page.getByRole("button", { name: "Ya respondí", exact: true }).click();
  await choose(page, "action", "Aclaración necesaria");
  await page.locator("[name=end]").fill("0935");
  await save(page);
  await news(page, "Le respondí", "1015");
  await pass("Asesor R12", "1100");
  await profile("Asesor R12");
  await page.locator("nav button").nth(1).click();
  await page.locator(".openRecord").click();
  await expect(page.locator(".status").first()).toContainText("35 min");
  const c = await one(page);
  expect([count(c, "Arribo"), count(c, "H2"), count(c, "Pase")]).toEqual([
    1, 1, 2,
  ]);
});

test("casos 3 y 7: al otro día y varios días después siguen disponibles", async ({
  page,
}) => {
  await add(page, "1000", "1020", { ref: "PH con terraza" });
  await add(page, "1100");
  await page.clock.setFixedTime(new Date("2026-12-26T10:00:00-03:00"));
  await page.reload();
  await expect(page.locator(".divider")).toHaveText(["Mar 22/12"]);
  await expect(page.locator(".record", { hasText: "AS-054" })).toBeVisible();
  expect(count(await one(page, "AS-054"), "Cierre")).toBe(0);
  await box(page).fill("terraza");
  await page.locator(".openRecord").click();
  await page.getByRole("button", { name: "Sumar novedad" }).click();
  await page.locator(".steps").getByText("Me escribió").click();
  await page.getByRole("button", { name: "Fue ahora, guardar" }).click();
  const c = await one(page);
  expect(count(c, "Arribo")).toBe(1);
  expect(c.events.at(-1)!.at).toBe(at(26, "10:00"));
  await expect(page.locator(".status").first()).toContainText("20 min");
});

test("caso 4: consultas parecidas se distinguen por hora o por seña", async ({
  page,
}) => {
  await page.getByRole("button", { name: /^Nueva/ }).click();
  for (const [time, ref] of [
    ["1005", ""],
    ["1012", "Con cochera"],
    ["1014", ""],
    ["1020", "Aviso 7781"],
    ["1023", ""],
  ]) {
    await page.locator("[name=start]").fill(time);
    await page.locator("[name=ref]").fill(ref);
    await choose(page, "op", "Alquiler");
    await choose(page, "reply", "no");
    await page.locator(".again").click();
    await expect(page.locator(".saved")).toBeVisible();
  }
  await page.getByLabel("Cerrar").click();
  for (const [query, id] of [
    ["1014", "AS-055"],
    ["10:05", "AS-053"],
    ["cochera", "AS-054"],
    ["7781", "AS-056"],
    ["57", "AS-057"],
  ]) {
    await box(page).fill(query);
    await expect(page.locator(".record")).toHaveCount(1);
    await expect(page.locator(".record")).toContainText(id);
  }
  // La seña frena lo que parece un teléfono.
  await page.getByRole("button", { name: /^Nueva/ }).click();
  await page.locator("[name=start]").fill("1030");
  await choose(page, "reply", "no");
  await page.locator("[name=ref]").fill("221 555-0101 22");
  await save(page);
  await expect(page.getByRole("alert")).toContainText("teléfono");
});

test("caso 5: otro canal continúa la misma ficha, o se une si ya se duplicó", async ({
  page,
}) => {
  await add(page, "1000", "", { channel: "Portal", ref: "Dúplex aviso 4512" });
  await page.getByRole("button", { name: /^Nueva/ }).click();
  await page.locator("[name=start]").fill("1140");
  await page.locator("[name=ref]").fill("aviso 4512");
  await page.locator(".twins summary").click();
  await page.locator(".twins button", { hasText: "AS-053" }).click();
  await expect(page.locator("[name=time0]")).toHaveValue("11:40");
  await save(page);
  expect((await cases(page)).some((c) => c.id === "AS-054")).toBe(false);
  expect((await one(page)).events.at(-1)!.detail).toContain("WhatsApp");
  // Cargada dos veces: se conserva unida y no suma otro arribo.
  await add(page, "1200");
  await page.getByText("Marcar duda").click();
  await page.locator("[name=reason]").selectOption("Posible duplicado");
  await save(page);
  await page.getByText("Revisar duda").click();
  await page.locator("[name=verdict]").selectOption("AS-053");
  await save(page);
  await expect(page.locator("article")).toContainText("Unida a AS-053");
  expect((await one(page, "AS-054")).same).toBe("AS-053");
  await page.getByRole("button", { name: "No era la misma" }).click();
  await expect(page.locator(".status")).toContainText(
    "Sin respuesta registrada",
  );
});

test("casos 6, 10 y 12: corregir recalcula y conserva el valor anterior", async ({
  page,
}) => {
  await add(page, "1000", "1025");
  // Sin seguimiento, no pide nada más.
  await expect(page.locator(".state")).toHaveText("Respondida");
  await page.getByLabel("Corregir Consulta recibida").click();
  await page.locator("[name=at]").fill("1030");
  await save(page);
  await expect(page.getByRole("alert")).toContainText("antes de la llegada");
  await page.locator("[name=at]").fill("0955");
  await save(page);
  await expect(page.locator(".status").first()).toContainText("30 min");
  await expect(page.locator(".fixed")).toContainText(
    "22/12/2026 10:00 → 22/12/2026 09:55",
  );
  await page.getByLabel("Corregir Primera atención").click();
  await choose(page, "value", "Saludo o aviso");
  await save(page);
  await expect(page.locator(".toast")).toContainText("por responder");
  await expect(page.locator(".status")).toContainText(
    "Sin respuesta registrada",
  );
  let c = await one(page);
  expect([count(c, "Arribo"), count(c, "Acuse"), count(c, "H2")]).toEqual([
    1, 1, 0,
  ]);
  await page.getByRole("button", { name: "Ya respondí", exact: true }).click();
  await choose(page, "action", "Gestión concreta");
  await page.locator("[name=end]").fill("1100");
  await save(page);
  await expect(page.locator(".status").first()).toContainText("1 h 5 min");
  // Una atención cargada en otra consulta se anula sin borrarse.
  await page.getByLabel("Corregir Primera atención").click();
  await page.getByText("anular").click();
  c = await one(page);
  expect(c.events.filter((e) => e.kind === "H2")).toHaveLength(1);
  expect(count(c, "H2")).toBe(0);
  await expect(page.locator(".event.void")).toContainText("Anulado");
});

test("caso 8: una frase en la ficha propone hechos sin inventar horas", async ({
  page,
}) => {
  await add(page, "1000", "1025");
  await page.getByRole("button", { name: "Sumar novedad" }).click();
  await choose(page, "mode", "escribir");
  await page
    .locator("[name=text]")
    .fill(
      "Me respondió a las 15:30 y coordinamos una visita para mañana a las 11",
    );
  await save(page);
  await expect(page.locator("[name=time0]")).toHaveValue("15:30");
  await expect(page.locator("[name=time1]")).toHaveValue("");
  await expect(page.locator(".reading")).toContainText("fecha futura");
  await save(page);
  await expect(page.getByRole("alert")).toContainText("Falta la hora");
  await page.locator("[name=time1]").fill("1540");
  await save(page);
  await expect(page.locator(".status").first()).toContainText("25 min");
  const c = await one(page);
  expect(c.events.map((e) => e.kind)).toEqual([
    "Arribo",
    "H2",
    "Novedad",
    "Novedad",
  ]);
});

test("caso 9: una novedad ambigua pide elegir y no cambia nada antes", async ({
  page,
}) => {
  await add(page, "1000", "1010", { type: "Departamento" });
  await add(page, "1100", "1110", { type: "Departamento", ref: "calle 50" });
  const before = JSON.stringify(await cases(page));
  if (page.viewportSize()!.width < 980) await page.locator(".back").click();
  await box(page).fill("El del departamento de calle 50 respondió 1530");
  await expect(page.locator(".asking")).toContainText("¿De qué consulta?");
  await expect(page.locator(".record").first()).toContainText("AS-054");
  await box(page).fill("El del departamento respondió");
  expect(await page.locator(".record").count()).toBeGreaterThanOrEqual(3);
  await expect(page.locator(".quick")).toHaveCount(0);
  expect(JSON.stringify(await cases(page))).toBe(before);
  await page.locator(".openRecord", { hasText: "AS-053" }).click();
  await save(page);
  await expect(page.getByRole("alert")).toContainText("Falta la hora");
  expect(JSON.stringify(await cases(page))).toBe(before);
  await page.locator("[name=time0]").fill("1530");
  await save(page);
  expect(count(await one(page), "Novedad")).toBe(1);
  // En una pendiente, la misma frase propone la primera atención.
  await box(page).fill("Ya respondí a la consulta 52 a las 16:55");
  await page.locator(".openRecord").click();
  await expect(page.locator("#heading")).toHaveText("Primera respuesta");
  await expect(page.locator("[name=end]")).toHaveValue("16:55");
});

test("los datos de la versión anterior se abren sin cambios", async ({
  page,
}) => {
  await page.evaluate(
    (arrival) => {
      const by = "Oficina";
      const old = {
        days: {},
        cases: [
          {
            id: "AS-060",
            owner: by,
            type: "Casa",
            zone: "Gonnet",
            op: "Venta",
            doubt: "Hora por verificar",
            events: [
              {
                kind: "Arribo",
                at: arrival,
                by,
                detail: "Portal",
                saved: arrival,
              },
            ],
          },
        ],
      };
      localStorage.setItem("app-sim.prototipo.v1", JSON.stringify(old));
      localStorage.removeItem("app-sim.preferencias.v1");
      localStorage.setItem(
        "app-sim.borradores.v1",
        JSON.stringify({ "Oficina/nueva": { channel: "Portal", op: "Venta" } }),
      );
    },
    at(22, "10:00"),
  );
  await page.reload();
  await expect(page.locator(".record")).toContainText("Hora por verificar");
  await page.getByRole("button", { name: /^Nueva/ }).click();
  await expect(page.locator("[name=channel][value=Portal]")).toBeChecked();
  await expect(page.locator("[name=ref]")).toHaveValue("");
  // Pasar a otra lista no los borra ni los mezcla.
  await page.getByLabel("Cerrar").click();
  await page.locator(".space").click();
  await page.getByRole("button", { name: /^Práctica/ }).click();
  await expect(page.locator(".record")).toHaveCount(0);
  await page.locator(".space").click();
  await page.getByRole("button", { name: /^Registros anteriores/ }).click();
  await expect(page.locator(".record")).toHaveCount(1);
});
