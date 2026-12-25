import { test, expect } from "@playwright/test";
import { pathToFileURL } from "node:url";

test.beforeEach(async ({ page }, info) => {
  await page.clock.setFixedTime(new Date("2026-12-22T11:00:00-03:00"));
  await page.goto(pathToFileURL(process.cwd() + "/dist/index.html").href);
  await expect(page.locator(".record")).toHaveCount(4);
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
  await page.locator("[name=start]").fill("2026-12-22T10:00");
  await page.locator("[name=op]").selectOption("Alquiler");
  await button("Guardar consulta").click();
  await button("Derivar").click();
  await page.locator("[name=dest]").selectOption("Asesor R07");
  await page.locator("[name=end]").fill("2026-12-22T10:02");
  await page.locator("[name=ack]").check();
  await button("Confirmar pase").click();
  await expect(page.locator(".record")).toHaveCount(4);
  await page.getByLabel("Perfil de prueba").selectOption("Asesor R12");
  await expect(page.locator(".record")).toHaveCount(0);
  await page.getByLabel("Perfil de prueba").selectOption("Asesor R07");
  await page.locator(".record").filter({ hasText: "AS-053" }).click();
  await expect(page.locator("article")).toContainText("En espera");
  await button("Registrar atención").click();
  await page.locator("[name=action]").selectOption("Información pertinente");
  await page.locator("[name=end]").fill("2026-12-22T09:59");
  await button("Guardar atención").click();
  await expect(page.getByRole("alert")).toContainText("anterior");
  await page.locator("[name=end]").fill("2026-12-22T10:01");
  await button("Guardar atención").click();
  await expect(page.getByRole("alert")).toContainText("último pase");
  await page.locator("[name=end]").fill("2026-12-22T10:25");
  await button("Guardar atención").click();
  await expect(page.locator("article")).toContainText("25 min");
  await expect(page.locator("article")).toContainText("Carga 11:00");
  await expect(page.locator(".event")).toHaveCount(4);
  await page.reload();
  await page.getByLabel("Perfil de prueba").selectOption("Asesor R07");
  await page.locator("nav button").last().click();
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
  await page.getByText("Revisar duda").click();
  await page.locator(".save").click();
  await expect(page.locator(".issue")).toHaveCount(0);
  await page.getByRole("button", { name: /jornada/i }).click();
  await page.locator("[name=coverage]").selectOption("Cobertura parcial");
  await page.locator(".save").click();
  await page.getByRole("button", { name: /jornada/i }).click();
  await expect(page.locator("[name=coverage]")).toHaveValue(
    "Cobertura parcial",
  );
});
test("alta y atención en un paso", async ({ page }) => {
  await page.getByRole("button", { name: /Nueva/ }).click();
  await page.getByText("Ya hubo atención efectiva").click();
  await page.locator("[name=action]").selectOption("Gestión concreta");
  await expect(page.locator(".estimate")).toContainText("0 min");
  await page.locator(".save").click();
  await expect(page.locator("dialog")).toBeVisible();
  await page.locator("[name=sameMinute]").check();
  await page.locator(".save").click();
  await expect(page.locator("article")).toContainText("0 min");
  await expect(page.locator(".event")).toHaveCount(2);
});
test("rechaza un cierre sin pedidos cuando ya hay altas", async ({ page }) => {
  await page.getByRole("button", { name: /jornada/i }).click();
  await page
    .locator("[name=coverage]")
    .selectOption("Revisé todo y hubo cero pedidos");
  await page.locator(".save").click();
  await expect(page.getByRole("alert")).toContainText("Ya hay pedidos");
});

test("H2 sin hora conserva la acción y evita una duración ficticia", async ({
  page,
}) => {
  await page.locator(".record").first().click();
  await page.getByText("Registrar atención").click();
  await page.locator("[name=action]").selectOption("Información pertinente");
  await page.locator("[name=endDateOnly]").check();
  await page.locator(".save").click();
  await expect(page.locator("dialog")).toBeVisible();
  await page.locator("[name=endReason]").selectOption("Hora no visible");
  await expect(page.locator(".estimate")).toContainText("Sin calcular");
  await page.locator(".save").click();
  await expect(page.locator(".status")).toContainText(
    "Atendida · Demora sin calcular",
  );
  await page.reload();
  await page.locator("nav button").last().click();
  await page.locator(".record").filter({ hasText: "AS-052" }).click();
  const event = page.locator(".event").last();
  await expect(event).toContainText("Hora no visible");
  await expect(event.locator("time")).toHaveText("22/12/2026 · sin hora");
  await expect(event).toContainText("Carga 11:00");
  await expect(page.locator("article")).not.toContainText("Registrar atención");
  await expect(page.locator("article")).not.toContainText("00:00");
});

test("arribo con fecha sola conserva el día a través de una derivación", async ({
  page,
}) => {
  await page.getByRole("button", { name: /Nueva/ }).click();
  await page.locator("[name=startDateOnly]").check();
  await page.locator("[name=startReason]").selectOption("No recuerdo la hora");
  await page.locator("[name=start]").fill("2026-12-23");
  await page.locator(".save").click();
  await expect(page.getByRole("alert")).toContainText("todavía no ocurrió");
  await page.locator("[name=start]").fill("2026-12-21");
  await page.locator(".save").click();
  await expect(page.locator(".status")).toContainText("Sin hora de arribo");
  await page.getByText("Derivar", { exact: true }).click();
  await page.locator("[name=dest]").selectOption("Asesor R07");
  await page.locator("[name=end]").fill("2026-12-21T23:56");
  await page.locator(".save").click();
  await page.getByLabel("Perfil de prueba").selectOption("Asesor R07");
  await page.locator(".record").filter({ hasText: "AS-053" }).click();
  await page.getByText("Registrar atención").click();
  await page.locator("[name=action]").selectOption("Gestión concreta");
  await page.locator("[name=end]").fill("2026-12-22T00:10");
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
  await page.locator("[name=start]").fill("2026-12-21T23:55");
  await page.getByText("Ya hubo atención efectiva").click();
  await page.locator("[name=action]").selectOption("Aclaración necesaria");
  await page.locator("[name=end]").fill("2026-12-22T00:10");
  await expect(page.locator(".estimate")).toContainText("15 min");
  await page.locator(".save").click();
  await expect(page.locator(".status")).toContainText("Atención en 15 min");
});
