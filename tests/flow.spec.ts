import { test, expect, type Page } from "@playwright/test";
import { pathToFileURL } from "node:url";

const choose = (page: Page, name: string, value: string) =>
  page.locator(`label:has([name=${name}][value="${value}"])`).click();

test.beforeEach(async ({ page }, info) => {
  await page.clock.setFixedTime(new Date("2026-12-22T11:00:00-03:00"));
  await page.addInitScript(() =>
    localStorage.setItem("app-sim.modalidad.v1", "tocar"),
  );
  await page.goto(pathToFileURL(process.cwd() + "/dist/index.html").href);
  await expect(page.locator(".record")).toHaveCount(5);
  await page.evaluate(() => document.fonts.ready);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBeTruthy();
  if (process.env.SCREENSHOTS)
    await page.screenshot({
      path: info.outputPath("home.png"),
      fullPage: true,
    });
});

test("pase, acuse y H2 con carga posterior", async ({ page }) => {
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await button(
    page.viewportSize()!.width < 980 ? "Nueva" : "Nueva consulta",
  ).click();
  await page.locator("[name=start]").fill("1000");
  await choose(page, "op", "Alquiler");
  await choose(page, "reply", "no");
  await button("Guardar consulta").click();
  await button("Derivar").click();
  await page.locator("[name=dest]").selectOption("Asesor R07");
  await page.locator("[name=end]").fill("1002");
  await page.locator("[name=ack]").check();
  await page.locator(".save").click();
  await expect(page.locator(".record")).toHaveCount(5);
  await page.getByLabel("Perfil de prueba").selectOption("Asesor R12");
  await expect(page.locator(".record")).toHaveCount(0);
  await page.getByLabel("Perfil de prueba").selectOption("Asesor R07");
  await page.locator(".record").filter({ hasText: "AS-053" }).click();
  await expect(page.locator("article")).toContainText(
    "Sin respuesta registrada",
  );
  await button("Ya respondí").click();
  await choose(page, "action", "Información pertinente");
  await page.locator("[name=end]").fill("0959");
  await button("Guardar respuesta").click();
  await expect(page.getByRole("alert")).toContainText("anterior");
  await page.locator("[name=end]").fill("1001");
  await button("Guardar respuesta").click();
  await expect(page.getByRole("alert")).toContainText("último pase");
  await page.locator("[name=end]").fill("1025");
  await button("Guardar respuesta").click();
  await expect(page.locator("article")).toContainText("25 min");
  await expect(page.locator("article")).toContainText("Carga 11:00");
  await expect(page.locator(".event")).toHaveCount(4);
  await page.reload();
  await page.getByLabel("Perfil de prueba").selectOption("Asesor R07");
  await page.locator("nav button").nth(1).click();
  await expect(page.locator(".record")).toHaveCount(1);
});
test("duda, aclaración y cierre", async ({ page }, info) => {
  await page.locator(".record").first().click();
  if (process.env.SCREENSHOTS)
    await page.screenshot({
      path: info.outputPath("detail.png"),
      fullPage: true,
    });
  await page.getByText("Marcar duda").click();
  await page.locator("[name=reason]").selectOption("Posible duplicado");
  await page.locator(".save").click();
  await expect(page.locator(".issue")).toContainText("Posible duplicado");
  // La duda es otra dimensión: sigue por responder.
  await expect(page.locator(".status")).toContainText(
    "Sin respuesta registrada",
  );
  await page.getByText("Revisar duda").click();
  await page.locator(".save").click();
  await expect(page.locator(".issue")).toHaveCount(0);
  await page.getByRole("button", { name: /jornada/i }).click();
  await choose(page, "review", "parte");
  await page.locator("[name=count]").fill("8");
  await page.locator(".save").click();
  await page.locator(".save").click();
  await page.getByRole("button", { name: /jornada/i }).click();
  await expect(page.locator("[name=review][value=parte]")).toBeChecked();
  await expect(page.locator("[name=count]")).toHaveValue("8");
});
test("alta y atención en un paso", async ({ page }) => {
  await page.getByRole("button", { name: /Nueva/ }).click();
  // Sin una hora explícita no se guarda: nunca se supone que fue «ahora».
  await page.locator(".save").click();
  await expect(page.getByRole("alert")).toContainText("Falta la hora");
  await page.getByRole("button", { name: "Ahora" }).click();
  await choose(page, "reply", "si");
  await choose(page, "action", "Gestión concreta");
  await page.getByRole("button", { name: "Ahora" }).last().click();
  await expect(page.locator(".estimate")).toContainText("0 min");
  await page.locator(".save").click();
  await expect(page.locator("dialog")).toBeVisible();
  await page.locator("[name=sameMinute]").check();
  await page.locator(".save").click();
  await expect(page.locator("article")).toContainText("0 min");
  await expect(page.locator(".event")).toHaveCount(2);
});
test("el cierre guarda lo contado aunque haya más cargadas", async ({
  page,
}) => {
  await page.getByRole("button", { name: /jornada/i }).click();
  await choose(page, "review", "todo");
  await page.locator(".save").click();
  await expect(page.getByRole("alert")).toContainText("Falta el número");
  await page.locator("[name=count]").fill("0");
  await page.locator(".save").click();
  await expect(page.locator(".question")).toContainText(
    "Contaste 0 y hay 6 cargadas",
  );
  await page.getByRole("button", { name: "Guardar igual" }).click();
  // Lo que se carga después no cambia lo que se declaró.
  await page.getByRole("button", { name: /Nueva/ }).click();
  await page.locator("[name=start]").fill("0900");
  await choose(page, "reply", "no");
  await page.locator(".save").click();
  await page.getByRole("button", { name: /jornada/i }).click();
  await expect(page.locator(".note")).toContainText(
    "contaste 0 y había 6 en la lista. Ahora hay 7",
  );
  await page.locator("[name=count]").fill("7");
  await page.locator(".save").click();
  const day = await page.evaluate(
    () =>
      JSON.parse(localStorage.getItem("app-sim.ejemplos.v1")!).days[
        "Oficina2026-12-22"
      ],
  );
  expect(day).toMatchObject({
    count: 7,
    loaded: 7,
    before: [{ count: 0, loaded: 6 }],
  });
});

test("H2 sin hora conserva la acción y evita una duración ficticia", async ({
  page,
}) => {
  await page.locator(".record").first().click();
  await page.locator("article").getByText("Ya respondí").click();
  await choose(page, "action", "Información pertinente");
  await page.locator("[name=endDateOnly]").check();
  await page.locator(".save").click();
  await expect(page.locator("dialog")).toBeVisible();
  await expect(page.getByRole("alert")).toContainText("por qué");
  await choose(page, "endReason", "Hora no visible");
  await expect(page.locator(".estimate")).toContainText("sin calcular");
  await page.locator(".save").click();
  await expect(page.locator(".status")).toContainText(
    "Atendida · Demora sin calcular",
  );
  await page.reload();
  await page.locator("nav button").nth(1).click();
  await page.locator(".record").filter({ hasText: "AS-052" }).click();
  const event = page.locator(".event").last();
  await expect(event).toContainText("Hora no visible");
  await expect(event.locator("time")).toHaveText("22/12/2026 · sin hora");
  await expect(event).toContainText("Carga 11:00");
  await expect(page.locator("article")).not.toContainText("Ya respondí");
  await expect(page.locator("article")).not.toContainText("00:00");
});

test("arribo con fecha sola conserva el día a través de una derivación", async ({
  page,
}) => {
  await page.getByRole("button", { name: /Nueva/ }).click();
  await page.locator("[name=startDateOnly]").check();
  await choose(page, "startReason", "No recuerdo la hora");
  await choose(page, "reply", "no");
  await choose(page, "startDay", "otra");
  await page.locator("[name=startDate]").fill("2026-12-23");
  await page.locator(".save").click();
  await expect(page.getByRole("alert")).toContainText("todavía no ocurrió");
  await choose(page, "startDay", "ayer");
  await page.locator(".save").click();
  await expect(page.locator(".status")).toContainText("Sin hora de arribo");
  await page.getByText("Derivar", { exact: true }).click();
  await page.locator("[name=dest]").selectOption("Asesor R07");
  await choose(page, "endDay", "ayer");
  await page.locator("[name=end]").fill("2356");
  await page.locator(".save").click();
  await page.getByLabel("Perfil de prueba").selectOption("Asesor R07");
  await page.locator(".record").filter({ hasText: "AS-053" }).click();
  await page.locator("article").getByText("Ya respondí").click();
  await choose(page, "action", "Gestión concreta");
  await choose(page, "endDay", "hoy");
  await page.locator("[name=end]").fill("0010");
  await page.locator(".save").click();
  await expect(page.locator(".status")).toContainText("Demora sin calcular");
  await expect(page.locator(".event").first()).toContainText(
    "21/12/2026 · sin hora",
  );
  await expect(page.locator(".event")).toHaveCount(3);
});

test("una carga tardía que cruza la medianoche mide minutos calendario", async ({
  page,
}) => {
  await page.getByRole("button", { name: /Nueva/ }).click();
  await page.locator("[name=start]").fill("2355");
  await page.getByRole("button", { name: "Fue ayer" }).click();
  await choose(page, "reply", "si");
  await choose(page, "action", "Aclaración necesaria");
  await page.locator("[name=end]").fill("0010");
  // Con un pedido de otro día, el día de respuesta no se da por supuesto.
  await page.locator(".save").click();
  await expect(page.getByRole("alert")).toContainText("Falta el día");
  await choose(page, "endDay", "hoy");
  await expect(page.locator(".estimate")).toContainText("15 min");
  await page.locator(".save").click();
  await expect(page.locator(".status")).toContainText("Atención en 15 min");
});

test("un saludo conserva la espera y la respuesta se completa desde la lista", async ({
  page,
}) => {
  await page.getByRole("button", { name: /Nueva/ }).click();
  await page.locator("[name=start]").fill("1000");
  await choose(page, "reply", "si");
  await choose(page, "action", "Saludo o aviso");
  await page.locator("[name=end]").fill("1003");
  await page.locator(".save").click();
  await expect(page.locator(".status")).toContainText(
    "Sin respuesta registrada",
  );
  await expect(page.locator(".event")).toHaveCount(2);
  await page.reload();
  await expect(page.locator(".record")).toHaveCount(6);
  await page.getByRole("button", { name: "Ya respondí AS-053" }).click();
  await choose(page, "action", "Información pertinente");
  await page.locator("[name=end]").fill("1025");
  await page.locator(".save").click();
  await expect(page.locator(".toast")).toContainText(
    "AS-053 guardada · 25 min",
  );
  await expect(page.locator(".record")).toHaveCount(5);
});

test("carga seguida, corrección y borrador recuperado", async ({ page }) => {
  const records = () =>
    page.evaluate(() => {
      const db = JSON.parse(localStorage.getItem("app-sim.ejemplos.v1")!);
      return db.cases.map((c: { id: string }) => c.id).sort();
    });
  await page.getByRole("button", { name: /Nueva/ }).click();
  await choose(page, "channel", "Portal");
  await page.locator("[name=start]").fill("1015");
  await choose(page, "reply", "no");
  await page.locator(".again").click();
  await expect(page.locator(".saved")).toContainText("AS-053 guardada");
  await expect(page.locator("[name=channel][value=Portal]")).toBeChecked();
  await expect(page.locator("[name=start]")).toHaveValue("");
  await page.getByRole("button", { name: "Corregir", exact: true }).click();
  await expect(page.locator("[name=start]")).toHaveValue("10:15");
  expect(await records()).not.toContain("AS-053");
  await page.locator("[name=start]").fill("1016");
  await page.locator(".again").click();
  // Mismo canal y hora casi igual: se avisa sin bloquear.
  await page.locator("[name=start]").fill("1017");
  await expect(page.locator(".twins")).toContainText("AS-053");
  await page.getByRole("button", { name: "No estoy seguro" }).click();
  await page.reload();
  expect((await records()).filter((id: string) => id > "AS-052")).toEqual([
    "AS-053",
  ]);
  await page.getByRole("button", { name: /Nueva/ }).click();
  await expect(page.locator("[name=start]")).toHaveValue("10:17");
  await choose(page, "reply", "no");
  await page.locator(".save").click();
  await expect(page.locator(".issue")).toContainText("Posible duplicado");
  await page.getByRole("button", { name: /Nueva/ }).last().click();
  await expect(page.locator("[name=start]")).toHaveValue("");
});

test("el texto propone una ficha editable y no guarda por su cuenta", async ({
  page,
}) => {
  await page.getByRole("button", { name: /Nueva/ }).click();
  await choose(page, "mode", "escribir");
  await page
    .locator("[name=text]")
    .fill("Venta ayer 2340 respondí hoy 0915 pregunté presupuesto");
  await page.locator(".save").click();
  await expect(page.locator(".reading")).toContainText(
    "Falta elegir por dónde",
  );
  await expect(page.locator(".estimate")).toContainText("9 h 35 min");
  await page.locator(".save").click();
  await expect(page.getByRole("alert")).toContainText("por dónde llegó");
  await choose(page, "channel", "Teléfono");
  await page.locator(".save").click();
  await expect(page.locator(".status")).toContainText("Atención en 9 h 35 min");
  const minutes = await page.evaluate(() => {
    const db = JSON.parse(localStorage.getItem("app-sim.ejemplos.v1")!);
    const [a, b] = db.cases[0].events;
    return (b.at - a.at) / 60000;
  });
  expect(minutes).toBe(575);
});
