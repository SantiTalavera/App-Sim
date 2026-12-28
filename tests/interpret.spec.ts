import { test, expect } from "@playwright/test";
import { interpret } from "../src/interpret";

const real = Date.now;
test.beforeAll(() => {
  Date.now = () => Date.parse("2026-12-22T11:00:00-03:00");
});
test.afterAll(() => {
  Date.now = real;
});

// llegada | respuesta | estado | acción | canal
const read = (text: string, role = "Asesor R07") => {
  const d = interpret(text, role);
  const time = (t: typeof d.start) => (t.day.slice(8) + " " + t.time).trim();
  return [time(d.start), time(d.end), d.reply, d.action, d.channel].join(" | ");
};
const own = "WhatsApp del asesor";
const info = "Información pertinente";
const ask = "Aclaración necesaria";

for (const [text, expected] of [
  [
    "WhatsApp alquiler 1015 1028 envié requisitos",
    `22 10:15 | 10:28 | si | ${info} | ${own}`,
  ],
  [
    "Venta ayer 2340 respondí hoy 0915 pregunté presupuesto",
    `21 23:40 | 22 09:15 | si | ${ask} | `,
  ],
  [
    "Me consultaron por WhatsApp a las 14:30 y todavía no respondí",
    `22 14:30 |  | no |  | ${own}`,
  ],
  [
    "llamada 9.05 por casa en gonnet, coordiné visita 9.20",
    "22 09:05 | 09:20 | si | Gestión concreta | Teléfono",
  ],
  [
    "zonaprop 2340 ayer, 0915 hoy le mandé las fotos",
    `21 23:40 | 22 09:15 | si | ${info} | Portal`,
  ],
  [
    "respondí 1028 la de las 1015 por instagram, pasé info",
    `22 10:15 | 10:28 | si | ${info} | Mensaje privado en redes`,
  ],
  [
    "me escribieron a las 3:15 de la tarde de ayer, pendiente",
    "21 15:15 |  | no |  | ",
  ],
  [
    "wsp oficina 1000 saludé 1002",
    "22 10:00 | 10:02 | si | Saludo o aviso | WhatsApp institucional",
  ],
  // Importes y superficies no son horarios.
  [
    "portal alquiler hasta 1500 dólares 80 m2 a las 1015, sin responder",
    "22 10:15 |  | no |  | Portal",
  ],
  [
    "hoy 0915 respondí lo de ayer 2340 portal",
    "21 23:40 | 22 09:15 | si |  | Portal",
  ],
  // Lo ambiguo queda vacío.
  ["31/02 1015 portal pendiente", "10:15 |  | no |  | Portal"],
  ["portal 1015 1020 1030", "22 |  |  |  | Portal"],
  ["portal hace 10 minutos", "22 |  |  |  | Portal"],
  ["portal a las 9 pendiente", "22 |  | no |  | Portal"],
  ["ayer 2340 portal respondí 0915", "21 23:40 | 09:15 | si |  | Portal"],
  ["portal el lunes 1015 pendiente", "10:15 |  | no |  | Portal"],
])
  test("lee: " + text, () => {
    expect(read(text)).toBe(expected);
  });
