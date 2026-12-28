import { test, expect } from "@playwright/test";
import { readTable, splitBatch } from "../src/batch";
import { propose, readChat, toDraft } from "../src/chat";
import { interpret, interpretUpdate } from "../src/interpret";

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

// Hora dicha: exacta solo si hay una lectura posible. Si no, se ofrece confirmar.
const said = (t: ReturnType<typeof interpret>["start"]) =>
  [t.day.slice(8), t.time, t.hint && t.hint.options.join("/")]
    .concat(t.hint?.about ? "aprox" : [])
    .filter(Boolean)
    .join(" ");
for (const [text, start, end] of [
  [
    "Me escribió ayer a eso de las nueve y le contesté hoy a las diez.",
    "21 09:00/21:00 aprox",
    "22 10:00",
  ],
  [
    "Recién terminé de responder al que me escribió hace media hora.",
    "22 10:30 aprox",
    "22 11:00 aprox",
  ],
  [
    "Me consultó por un alquiler diez y media y todavía no respondí.",
    "22 10:30",
    "",
  ],
  ["portal hace una hora y cuarto, pendiente", "22 09:45 aprox", ""],
  ["me escribieron anoche a las once y cuarto, pendiente", "21 23:15", ""],
  ["portal ayer a las tres y media, pendiente", "21 03:30/15:30", ""],
  [
    "portal ayer 2340, le mandé info 25 minutos después",
    "21 23:40",
    "22 00:05 aprox",
  ],
  [
    "wsp 1015 casa, quiere verla mañana a las cinco, respondí 1030",
    "22 10:15",
    "10:30",
  ],
])
  test("escucha: " + text, () => {
    const d = interpret(text, "Asesor R07");
    expect([said(d.start), said(d.end)]).toEqual([start, end]);
  });

test("novedades con hora en palabras y visita futura", () => {
  const read = (text: string) =>
    interpretUpdate(text, "Asesor R07").draft.items.map((i) =>
      [i.step, said(i.time)].join(" "),
    );
  expect(
    read(
      "El del departamento del centro me volvió a hablar y le mandé los requisitos a las cuatro.",
    ),
  ).toEqual(["El interesado escribió 22", "Se le respondió 22 04:00"]);
  expect(
    read("El de la casa confirmó que quiere verla mañana a las cinco."),
  ).toEqual(["El interesado escribió 22"]);
});

for (const [text, expected] of [
  [
    "10:15 alquiler, respondí 10:30. 11:20 venta, pendiente. 10:45 alquiler, respondí 10:50.",
    ["10:15 Alquiler si 10:30", "11:20 Venta no ", "10:45 Alquiler si 10:50"],
  ],
  [
    "Entraron dos consultas de alquiler, una a las diez y cuarto y otra a las once menos veinte.",
    ["10:15 Alquiler  ", "10:40 Alquiler  "],
  ],
  // Una sola consulta contada en varias oraciones no se divide.
  ["A las 10:15 me escribieron por un alquiler. 10:30 mandé requisitos.", []],
  ["WhatsApp alquiler 1015, quería una casa y otra opción, respondí 1028", []],
] as [string, string[]][])
  test("separa: " + text, () => {
    expect(
      splitBatch(text, "Asesor R07").map((d) =>
        [d.start.time, d.op, d.reply, d.end.time].join(" "),
      ),
    ).toEqual(expected);
  });

test("planilla: no lee datos personales ni inventa la hora", () => {
  const table = readTable(
    "Fecha;Nombre;Teléfono;Origen;Operación\n22/12/2026 10:15;Persona Ficticia;000;ZonaProp;Alquiler\n21/12/2026;Otra Persona;000;WEB;Venta\nsin fecha;;;;",
  )!;
  expect(table.ignored).toEqual(["Nombre", "Teléfono"]);
  expect(table.skipped).toBe(1);
  expect(JSON.stringify(table.drafts)).not.toContain("Persona");
  expect(table.drafts.map((d) => [d.start.time, d.start.dateOnly])).toEqual([
    ["10:15", false],
    ["", true],
  ]);
  expect(table.drafts.every((d) => d.doubt === "Inicio dudoso")).toBe(true);
});

// Formatos de iPhone, Android y varios mensajes copiados.
for (const [name, chat, expected] of [
  [
    "iPhone",
    "[21/12/2026, 23:47:05] Ana: Hola!\n[21/12/2026, 23:48:10] Ana: Consulto por la casa en venta de City Bell\n[22/12/2026, 09:01:00] Keymex: Gracias por comunicarte. En breve te respondemos\n[22/12/2026, 09:06:00] Keymex: Buen día Ana! Te paso con el asesor\n[22/12/2026, 09:20:00] Keymex: Sigue disponible, son USD 120.000",
    "21 23:48 | 22 09:20 | Información pertinente",
  ],
  [
    "Android",
    "21/12/26, 11:47 p. m. - Los mensajes están cifrados\n21/12/26, 11:47 p. m. - Ana: Busco casa en venta\ncon patio\n22/12/26, 9:06 a. m. - Asesor: ¿Qué presupuesto tenés?",
    "21 23:47 | 22 09:06 | Aclaración necesaria",
  ],
  [
    "copiado",
    "[10:15, 22/12/2026] Ana: precio del terreno?\n[10:16, 22/12/2026] Asesor: Hola, cómo estás?",
    "22 10:15 |   | ",
  ],
])
  test("chat de " + name, () => {
    const messages = readChat(chat);
    const pick = propose(messages, "Ana");
    const d = toDraft({ messages, how: "chat" }, pick, "Asesor R07");
    expect(
      [
        d.start.day.slice(8) + " " + d.start.time,
        d.end.day.slice(8) + " " + d.end.time,
        d.action,
      ].join(" | "),
    ).toBe(expected);
    expect(JSON.stringify(d)).not.toContain("Ana");
  });
