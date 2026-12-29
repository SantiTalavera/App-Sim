// Lee una nota breve y propone un borrador. No guarda ni completa lo que falta:
// lo dudoso queda vacío y se explica en `notes`.
import {
  blank,
  greeting,
  ownWhatsApp,
  type Draft,
  type Hint,
  type TimeDraft,
} from "./draft";
import { closing, newItem, type FollowDraft } from "./followup";
import {
  actions,
  channels,
  clock,
  doubts,
  fromInput,
  local,
  minute,
  results,
  steps,
} from "./model";
import { plain, spoken } from "./spoken";

type Found = { at: number; end: number; value: string };

const channelWords: [RegExp, string][] = [
  [
    /\b(?:zona ?prop|argen ?prop|mercado ?libre|meli|portal(?:es)?)\b/g,
    "Portal",
  ],
  [/\b(?:telefono|telefonica|tel|llamada|llamo|llamaron)\b/g, "Teléfono"],
  [
    /\b(?:instagram|insta|ig|facebook|fb|messenger|redes|mensaje privado|dm)\b/g,
    "Mensaje privado en redes",
  ],
];
const typeWords: [RegExp, string][] = [
  [/\b(?:departamentos?|deptos?|dptos?|depa)\b/, "Departamento"],
  [/\bcasas?\b/, "Casa"],
  [/\bph\b/, "PH"],
  [/\b(?:terrenos?|lotes?)\b/, "Terreno"],
  [/\b(?:local|locales)\b/, "Local"],
  [/\boficinas?\b/, "Oficina"],
  [/\bquintas?\b/, "Quinta"],
  [/\b(?:cocheras?|garage)\b/, "Cochera"],
  [/\bfondo de comercio\b/, "Fondo de comercio"],
];
const zoneWords: [RegExp, string][] = [
  [/\bla plata\b/, "La Plata"],
  [/\bcity bell\b/, "City Bell"],
  [/\bgonnet\b/, "Gonnet"],
  [/\bvilla elisa\b/, "Villa Elisa"],
  [/\btolosa\b/, "Tolosa"],
  [/\bquilmes\b/, "Quilmes"],
  [/\blanus\b/, "Lanús"],
  [/\b(?:caba|capital)\b/, "CABA"],
];
const pending =
  /\b(?:(?:todavia |aun )?(?:no|sin) (?:(?:le|les|lo|la|se|me|he|hemos|pude|pudimos) )*(?:respondi|respondimos|respondieron|respondido|responder|conteste|contestamos|contestaron|contestado|contestar|atendi|atendimos|atendieron|atender|respuesta|atencion)|nadie (?:le |les |la |lo )?(?:respondio|contesto|atendio)|(?:sigue |quedo |queda )?pendiente|falta (?:responder|contestar))\b/g;
const replyWords =
  /\b(?:(?:termine|terminamos|acabo|acabamos) de (?:responder|contestar|atender)(?:le|les)?|respondi|respondimos|respuesta|conteste|contestamos|atendi|atendimos|envie|enviamos|mande|mandamos|pase|pasamos|informe|informamos|explique|pregunte|preguntamos|pedi|pedimos|coordine|coordinamos|agende|agendamos|reserve|reservamos|llame|llamamos|salude|saludamos|avise|avisamos|derive|derivamos)\b/g;
const arrivalWords =
  /\b(?:consulta|consultas|consulto|consultaron|llego|llegaron|escribio|escribieron|pregunto|preguntaron|recibi|recibimos|entro|llamo|llamaron|pidio|pidieron|pedido|la de|el de|lo de)\b/g;
const actionWords: [RegExp, string][] = [
  [
    /\b(?:(?:envie|enviamos|mande|mandamos|pase|pasamos|di|dimos) (?:\w+ ){0,3}?(?:requisitos|info|informacion|fichas?|fotos?|videos?|precios?|valor|valores|expensas|links?|datos|detalles?|planos?|opciones)|informe|informamos|explique)\b/,
    actions[0],
  ],
  [/\b(?:pregunte|preguntamos|pedi|pedimos)\b/, actions[1]],
  [
    /\b(?:coordine|coordinamos|agende|agendamos|reserve|reservamos)\b/,
    actions[2],
  ],
];
const greetingWords =
  /\b(?:salude|saludamos|avise|avisamos|derive|derivamos)\b/;

const futureTime =
  "(?:las? )?\\d{1,2}(?:[:.]?\\d{2}| (?:y|menos) (?:media|cuarto|\\d{2}))?(?: ?hs?)?";
const future =
  "(?:el |este |la |proximo |proxima )*(?:pasado manana|manana|lunes|martes|miercoles|jueves|viernes|sabado|domingo|hoy|semana que viene|proxima semana|semana|\\d{1,2}[/-]\\d{1,2})(?: que viene)?(?: (?:a )?" +
  futureTime +
  ")?(?: (?:a|de|por) la (?:manana|tarde|noche))?";
const day = (offset: number) =>
  local(clock() - offset * 1440 * minute).slice(0, 10);

const unset = "Sin determinar";
const only = (list: string[]) => {
  const unique = [...new Set(list)];
  return unique.length === 1 ? unique[0] : "";
};
const inOrder = (list: Found[]) => list.sort((a, b) => a.at - b.at);

/** Texto normalizado del que se van tomando datos sin mover las posiciones. */
function reader(text: string, notes: string[]) {
  let rest = " " + spoken(text) + " ";
  const cover = (from: number, to: number) => {
    rest = rest.slice(0, from) + "#".repeat(to - from) + rest.slice(to);
  };
  // Cada dato reconocido se borra sin mover las posiciones del resto.
  const take = (re: RegExp, value: (m: RegExpMatchArray) => string) => {
    const found: Found[] = [];
    for (const m of [...rest.matchAll(re)]) {
      const v = value(m);
      if (!v) continue;
      found.push({ at: m.index!, end: m.index! + m[0].length, value: v });
      cover(m.index!, m.index! + m[0].length);
    }
    return found;
  };

  // «calle 505» o «aviso 1420» identifican un inmueble: no son horarios.
  const labels = take(
    /\b(?:calle|aviso|codigo|cod|ref|referencia|publicacion|nro|numero) \d+\b/g,
    (m) => m[0],
  ).map((f) => f.value);
  return { take, cover, labels, left: () => rest };
}
type Reader = ReturnType<typeof reader>;

/** Una cita futura es contenido: no dice cuándo ocurrió el hecho. */
function skipFuture({ left, cover }: Reader) {
  let found = false;
  for (const re of [
    new RegExp("\\bvisita ()(" + future + ")\\b", "g"),
    new RegExp("\\b(para )(" + future + ")\\b", "g"),
    new RegExp(
      "()(\\b(?:pasado )?manana\\b(?: (?:a )?" + futureTime + ")?)",
      "g",
    ),
  ])
    for (const m of [...left().matchAll(re)]) {
      const at = m.index! + m[0].length - m[2].length;
      if (/\b(?:de|a|esta|por) la $|\besta $/.test(left().slice(0, at)))
        continue;
      cover(at, m.index! + m[0].length);
      found = true;
    }
  return found;
}
/** Una hora con sus lecturas posibles cuando no es segura. */
type Time = Found & {
  options?: string[];
  about?: boolean;
  bare?: boolean;
  day?: string;
  said?: string;
};
const approx =
  "(?:a eso de|como a|como|cerca de|alrededor de|mas o menos a|aproximadamente a|aprox a|aprox|hacia|por ahi de|creo que a|creo que|calculo que a|tipo)";
const halfDay =
  "(?: ?(am|pm|de la manana|de la madrugada|de la tarde|de la noche|del mediodia))?";
/** Horas posibles: «las 5» puede ser de la mañana o de la tarde. */
function spread(h: string, m: string, half = ""): string[] {
  let n = Number(h);
  let extra = 0;
  const less = m.startsWith("menos");
  const value =
    { media: 30, cuarto: 15, pico: 0 }[m.replace(/^(?:y|menos) /, "")] ??
    Number(m.replace(/\D/g, ""));
  if (n > 23 || value > 59) return [];
  if (/pm|tarde|noche|mediodia/.test(half) && n < 12) extra = 12;
  if (/am|manana|madrugada/.test(half) && n === 12) n = 0;
  if (/noche/.test(half) && n === 12) n = 0;
  const all =
    half || n > 12 || !n ? [n + extra] : n === 12 ? [12, 0] : [n, n + 12];
  return all.map((x) => {
    const total = (x * 60 + (less ? -value : value) + 1440) % 1440;
    return (
      String(Math.floor(total / 60)).padStart(2, "0") +
      ":" +
      String(total % 60).padStart(2, "0")
    );
  });
}
/** Completa solo lo inequívoco. Lo demás queda para confirmar con un toque. */
function settle(
  t: Time,
  day: string,
  after?: TimeDraft,
): { time: string; hint?: Hint } {
  if (!t.options) return { time: t.value };
  const now = local(clock());
  const options = t.options.filter(
    (o) =>
      (!day || day + "T" + o <= now) &&
      !(after?.time && after.day === day && o < after.time),
  );
  if (!t.about && !t.bare && options.length === 1) return { time: options[0] };
  return {
    time: "",
    hint: { said: t.said!, options, about: !!t.about },
  };
}

/** Días y horas mencionados, con sus advertencias. */
function readTimes({ take, left }: Reader, notes: string[]) {
  // Días
  let unclear = false;
  const days = inOrder([
    ...take(/\b(?:anteayer|antes de ayer)\b/g, () => day(2)),
    ...take(/\bayer\b/g, () => day(1)),
    ...take(/\bhoy\b/g, () => day(0)),
    ...take(/\b(\d{1,2})[/-](\d{1,2})(?:[/-](\d{4}|\d{2}))?\b/g, (m) => {
      const dd = m[2].padStart(2, "0") + "-" + m[1].padStart(2, "0");
      const year = Number(day(0).slice(0, 4));
      let iso = (m[3] ? m[3].padStart(4, "20") : year) + "-" + dd;
      if (!m[3] && iso > day(0)) {
        iso = year - 1 + "-" + dd;
        notes.push("Tomé «" + m[0] + "» como " + (year - 1) + ".");
      }
      const date = new Date(iso + "T00:00:00Z");
      if (!isNaN(+date) && date.toISOString().slice(0, 10) === iso) return iso;
      notes.push("No reconocí la fecha «" + m[0] + "».");
      unclear = true;
      return "";
    }),
  ]);
  const weekday = left().match(
    /\b(?:lunes|martes|miercoles|jueves|viernes|sabado|domingo)\b/,
  );

  // Montos, superficies y plazos no son horarios
  take(
    /(?:\$|\b(?:usd|u\$s|presupuesto(?: de)?|precio de|valor de|hasta)) ?[\d.,]+/g,
    () => "x",
  );
  take(
    /\b[\d.,]+ ?(?:usd|dolares|pesos|mil|lucas|palos|millones|k|m2|mts|metros|ambientes?|amb|dormitorios?|dorm|%)(?=\W)/g,
    () => "x",
  );

  const found: Time[] = [];
  const add = (
    re: RegExp,
    make: (m: RegExpMatchArray) => Omit<Time, keyof Found> | undefined,
  ) => {
    const made: Omit<Time, keyof Found>[] = [];
    const hits = take(re, (m) => {
      const t = make(m);
      if (!t?.options?.length) return "";
      made.push({ ...t, said: m[0].trim() });
      return t.options[0];
    });
    hits.forEach((f, i) => found.push({ ...f, ...made[i] }));
  };
  // «hace 30 minutos» y «recién» se calculan desde ahora y siempre se confirman.
  const ago = (n: number) => {
    const t = local(clock() - n * minute);
    return { options: [t.slice(11)], about: true, day: t.slice(0, 10) };
  };
  add(
    /\bhace (?:como |unos |unas |mas o menos |aproximadamente )*(\d{1,3}) ?(?:minutos?|min)\b/g,
    (m) => ago(Number(m[1])),
  );
  for (const m of left().matchAll(
    /\bhace (?:\w+ ){0,4}?(?:minutos?|min|horas?|hs|rato|ratito)\b/g,
  ))
    notes.push(
      "«" +
        m[0] +
        "» no alcanza para saber la hora. Escribí la que figura en el mensaje.",
    );
  take(
    /\bhace (?:\w+ ){0,4}?(?:minutos?|min|horas?|hs|rato|ratito)\b/g,
    () => "x",
  );
  add(/\brecien\b/g, () => ago(0));

  // Horas
  const nowWords = take(/\b(?:ahora mismo|ahora|en este momento)\b/g, () =>
    local(clock()).slice(11),
  );
  if (nowWords.length)
    notes.push("Tomé «ahora» como las " + nowWords[0].value + ".");
  found.push(...nowWords.map((t) => ({ ...t, day: day(0) })));
  const tail = "((?:y|menos) (?:media|cuarto|pico|\\d{2}))?";
  // Aproximadas: «a eso de las 9», «tipo 10 y media».
  add(
    new RegExp(
      "\\b" +
        approx +
        " (?:las? )?(\\d{1,2})(?:(?: ?[:.h] ?)?(\\d{2}))?(?: ?hs?)?(?: " +
        tail +
        ")?" +
        halfDay +
        "\\b(?! ?(?:dias?|semanas?|meses|anos?))",
      "g",
    ),
    (m) => ({ options: spread(m[1], m[2] ?? m[3] ?? "00", m[4]), about: true }),
  );
  add(
    new RegExp(
      "\\b(?:las? )?(\\d{1,2})(?: ?[:.h] ?)?(\\d{2})(?: ?(?:hs?|horas))?" +
        halfDay +
        ",? (?:mas o menos|aprox(?:imadamente)?)\\b",
      "g",
    ),
    (m) => ({ options: spread(m[1], m[2], m[3]), about: true }),
  );
  // Escritas con sus minutos: son la hora del mensaje, en 24 horas.
  const written = new RegExp(
    "\\b(\\d{1,2}) ?[:.h] ?(\\d{2})(?: ?(?:hs?|horas))?" + halfDay + "\\b",
    "g",
  );
  const packed = new RegExp(
    "\\b(\\d{1,2})(\\d{2})(?: ?hs?)?" + halfDay + "\\b",
    "g",
  );
  const exact = (m: RegExpMatchArray) => spread(m[1], m[2], m[3])[0] ?? "";
  found.push(...take(written, exact));
  // Dichas: «las 10 y cuarto», «las 11 menos 20».
  add(
    new RegExp(
      "\\blas? (\\d{1,2}) ((?:y|menos) (?:media|cuarto|pico|\\d{2}))" +
        halfDay +
        "\\b",
      "g",
    ),
    (m) => ({
      options: spread(m[1], m[2], m[3]),
      about: m[2] === "y pico",
    }),
  );
  found.push(...take(packed, exact));
  // Sin minutos: puede ser exacta o redondeada.
  add(
    new RegExp(
      "\\b(?:(?:a )?las? (\\d{1,2})|(\\d{1,2}) ?hs?)" +
        halfDay +
        "\\b(?! ?(?:consultas?|casas?|deptos?|departamentos?|personas?))",
      "g",
    ),
    (m) => ({ options: spread(m[1] ?? m[2], "00", m[3]), bare: true }),
  );
  const times = inOrder(found) as Time[];

  // Cada día acompaña a la hora más cercana. Si empata, manda el orden inicial:
  // «ayer 2340 hoy 0915» o «2340 ayer 0915 hoy».
  const suffix =
    times.length > 0 && days.length > 0 && times[0].at < days[0].at;
  const named = times.map((t) => (t.day ? [t.day] : []));
  for (const d of days) {
    const gaps = times.map((t) => (t.at > d.at ? t.at - d.end : d.at - t.end));
    const least = Math.min(...gaps);
    const near = suffix ? gaps.indexOf(least) : gaps.lastIndexOf(least);
    named[near]?.push(d.value);
  }
  const dayFor = (i: number): string =>
    named[i].length ? only(named[i]) : i ? dayFor(i - 1) : "";
  return { days, weekday, unclear, times, named, dayFor };
}

function readChannels({ take }: Reader, role: string, notes: string[]) {
  const whatsapp = "(?:whats?app|wh?ats?ap|guasap|wasap|wsp|wpp|wapp|wp|wa)";
  const wa = [
    ...take(
      new RegExp(
        "\\b" +
          whatsapp +
          " (?:de la |de )?(?:oficina|institucional|inmobiliaria)\\b",
        "g",
      ),
      () => channels[0],
    ),
    ...take(
      new RegExp(
        "\\b(?:mi " +
          whatsapp +
          "|" +
          whatsapp +
          " (?:del asesor|asesor|personal|mio))\\b",
        "g",
      ),
      () => channels[1],
    ),
  ];
  const generic = take(new RegExp("\\b" + whatsapp + "\\b", "g"), () =>
    ownWhatsApp(role),
  );
  if (generic.length)
    notes.push(
      "Hay dos WhatsApp. Tomé el " +
        (ownWhatsApp(role) === channels[0] ? "de la oficina" : "del asesor") +
        ".",
    );
  return inOrder([
    ...wa,
    ...generic,
    ...channelWords.flatMap(([re, name]) => take(re, () => name)),
  ]);
}

/** Operación, inmueble y zona que se nombran sin ambigüedad. */
export function readSearch(said: string) {
  // «Tiene cochera» describe otro inmueble.
  const rest = said.replace(
    /\b(?:con|sin|tiene|tienen|incluye|trae|y|la) (?:\w+ )?(?:cocheras?|garage)\b/g,
    " ",
  );
  const valuation = /\b(?:tasar|tasacion(?:es)?|tasador\w*|tasan)\b/.test(rest);
  const temporary = /\b(?:temporario|temporaria|temporal)\b/.test(rest);
  const rent = /\b(?:alquiler|alquileres|alquilar|alquila)\b/.test(rest);
  const sale = /\b(?:venta|ventas|vender|compra|comprar)\b/.test(rest);
  const pick = (words: [RegExp, string][]) =>
    only(words.filter(([re]) => re.test(rest)).map(([, value]) => value)) ||
    unset;
  return {
    op: valuation
      ? "Tasación"
      : sale && (rent || temporary)
        ? "Varias"
        : temporary
          ? "Alquiler temporario"
          : rent
            ? "Alquiler"
            : sale
              ? "Venta"
              : unset,
    type: pick(typeWords),
    zone: pick(zoneWords),
  };
}

export function interpret(text: string, role: string): Draft {
  const notes: string[] = [];
  const draft = blank();
  const source = reader(text, notes);
  const { take } = source;
  const isPending = take(pending, () => "x").length > 0;
  if (skipFuture(source))
    notes.push("La fecha futura no se guarda: no es cuándo llegó.");

  const {
    days,
    weekday,
    times,
    named,
    dayFor,
    unclear: vague,
  } = readTimes(source, notes);

  // Canales: lo que sigue a «respondí» describe la respuesta
  const verbs = [...source.left().matchAll(replyWords)].map((m) => m.index!);
  const arrivals = [...source.left().matchAll(arrivalWords)].map(
    (m) => m.index!,
  );
  const mentions = readChannels(source, role, notes);
  const rest = source.left();
  // El contexto es la última marca anterior: «respondí …» o «consultó …».
  const about = (position: number) => {
    const v = Math.max(-1, ...verbs.filter((x) => x < position));
    const a = Math.max(-1, ...arrivals.filter((x) => x < position));
    return v > a ? "end" : a > v ? "start" : "";
  };
  const received = mentions.filter((m) => about(m.at) !== "end");
  draft.channel = only(received.map((m) => m.value));
  if (received.length && !draft.channel)
    notes.push("Nombraste más de un canal. Elegí por dónde llegó primero.");
  draft.via = only(
    mentions.filter((m) => about(m.at) === "end").map((m) => m.value),
  );

  // Qué hora corresponde a cada hecho
  const context = times.map((t, i) => {
    const from = i ? times[i - 1].end : 0;
    const v = verbs.some((x) => x >= from && x < t.at);
    const a = arrivals.some((x) => x >= from && x < t.at);
    return v && a ? about(t.at) : v ? "end" : a ? "start" : "";
  });
  let first: number | undefined;
  let second: number | undefined;
  if (times.length === 1) {
    // «10:30 mandé requisitos» empieza por la hora de la respuesta.
    const leads =
      !context[0] &&
      !arrivals.length &&
      verbs.length > 0 &&
      !mentions.some((m) => m.at < times[0].at) &&
      !/[a-z]/.test(rest.slice(0, times[0].at));
    if (context[0] === "end" || leads) second = 0;
    else first = 0;
  } else if (times.length === 2) {
    if (context[0] === context[1] && context[0])
      notes.push(
        "No pude distinguir qué hora es la de llegada. Completalas abajo.",
      );
    else if (context[0] === "end" || context[1] === "start")
      [first, second] = [1, 0];
    else [first, second] = [0, 1];
  } else if (times.length > 2)
    notes.push(
      "Hay más de dos horarios. Completá abajo el de llegada y el de respuesta.",
    );
  if (isPending && second !== undefined) {
    notes.push(
      "Dijiste que sigue pendiente, así que no usé las " +
        (times[second].said ?? times[second].value) +
        ".",
    );
    second = undefined;
  }

  const dated = days.length > 0;
  let unclear = vague;
  if (weekday && !dated) {
    notes.push("Elegí la fecha del «" + weekday[0] + "».");
    unclear = true;
  }
  if (first !== undefined) {
    draft.start.day = dayFor(first) || (dated || unclear ? "" : day(0));
    Object.assign(draft.start, settle(times[first], draft.start.day));
    if (!dated && !unclear && !times[first].day)
      notes.push("No dijiste el día. Tomé hoy.");
  } else if (dated)
    draft.start.day =
      second === undefined && days.length === 1 ? days[0].value : "";
  else if (unclear) draft.start.day = "";
  if (second !== undefined) {
    const known = dayFor(second);
    const own = named[second].length > 0;
    // Un día heredado que daría una respuesta anterior al pedido no sirve.
    const clash =
      !own &&
      first !== undefined &&
      known === draft.start.day &&
      (times[second].options?.at(-1) ?? times[second].value) <
        times[first].value;
    draft.end.day = clash ? "" : known;
    Object.assign(
      draft.end,
      settle(
        times[second],
        draft.end.day || (draft.start.day === day(0) ? day(0) : ""),
        draft.start,
      ),
    );
    if (!clash && known && !own && known !== day(0))
      notes.push("Tomé el mismo día para la respuesta.");
  }

  // «A los 20 minutos» se suma a la llegada y también se confirma.
  const lapse = rest.match(
    /\b(?:a los (\d{1,3}) (?:minutos?|min)|(\d{1,3}) (?:minutos?|min) (?:despues|mas tarde))\b/,
  );
  if (lapse && second === undefined && draft.start.time && draft.start.day) {
    const t = local(
      fromInput(draft.start.day + "T" + draft.start.time) +
        Number(lapse[1] ?? lapse[2]) * minute,
    );
    draft.end.day = t.slice(0, 10);
    draft.end.hint = { said: lapse[0], options: [t.slice(11)], about: true };
  }

  // Hora desconocida
  const unknown = rest.match(
    /\bno (?:se|recuerdo|me acuerdo)(?: de)?(?: bien| exactamente)? (?:la hora|a que hora|el horario)\b/,
  );
  if (unknown && first === undefined) {
    draft.start.dateOnly = true;
    if (/recuerdo|acuerdo/.test(unknown[0]))
      draft.start.reason = "No recuerdo la hora";
  }

  // Respuesta y primera acción
  const found = actionWords
    .map(([re, value]) => ({ at: rest.search(re), value }))
    .filter((x) => x.at >= 0)
    .sort((a, b) => a.at - b.at);
  if (isPending) {
    draft.reply = "no";
    if (found.length) {
      draft.reply = "";
      notes.push(
        "Dijiste que está pendiente y también que hubo una acción. Elegí cuál vale.",
      );
    }
  } else if (second !== undefined || found.length || verbs.length) {
    draft.reply = "si";
    if (found.length) draft.action = found[0].value;
    else if (greetingWords.test(rest)) draft.action = greeting;
    if (found.length > 1)
      notes.push("Nombraste más de una acción. Tomé la primera.");
    if (second !== undefined && !verbs.length)
      notes.push(
        times[second].said
          ? "Tomé «" + times[second].said + "» como la respuesta."
          : "Tomé las " + times[second].value + " como la respuesta.",
      );
  }

  Object.assign(draft, readSearch(rest));
  draft.ref = source.labels.join(" ");
  if (/\b(?:duplicad[ao]|repetid[ao])\b/.test(rest)) draft.doubt = doubts[0];

  return { ...draft, text, notes, how: "texto" };
}

// Novedades sobre una ficha existente
const gap = "(?:[\\w#]+ ){0,3}?";
const stepWords: [RegExp, string][] = [
  [
    /\b(?:desistio|desistieron|ya no (?:le |les )?interesa|no quiere seguir|no va a seguir)\b/g,
    results[3],
  ],
  [
    /\b(?:siguio|sigue|seguimos|continua|paso|pasamos) (?:en|a|por|con) (?:el )?(?:tokko|proceso comercial|reserva)\b|\b(?:reservo|reservaron)\b/g,
    results[2],
  ],
  [
    /\b(?:termine|terminamos|termino|finalizo|finalice|cerre|cerrada|terminada|finalizada)\b/g,
    closing,
  ],
  [
    new RegExp(
      "\\b(?:coordin|agend|confirm|acord|pact|arregl|combin)(?:e|o|amos|aron|ada|ado) " +
        gap +
        "visita\\b|\\bvisita " +
        gap +
        "(?:coordinada|agendada|confirmada)\\b",
      "g",
    ),
    steps.visit,
  ],
  [
    /\b(?:tengo|tenemos|hay|queda|falta|debo|quede en|quedamos en) (?:que )?(?:volver a )?(?:llamar|contactar|escribir|responder|contestar|mandar|enviar|pasar)(?:lo|la|le|los|les)?\b/g,
    steps.todo,
  ],
  [
    /\b(?:(?:me |se )?(?:quede|quedo|quedamos|sigo|sigue|seguimos|estoy|estamos) )?(?:esperando|a la espera)\b|\besper(?:o|amos) (?:su |la |una )?respuesta\b|\b(?:todavia |aun )?no (?:me |nos )?(?:respondio|contesto|escribio)\b/g,
    steps.waiting,
  ],
  [
    /\b(?:me |nos )?(?:respondio|respondieron|contesto|contestaron|escribio|escribieron|volvio a (?:escribir|llamar|consultar|hablar|preguntar)|llamo|llamaron|pregunto|preguntaron|aviso que|confirmo|pidio)\b/g,
    steps.wrote,
  ],
  [
    /\b(?:respondi|respondimos|conteste|contestamos|atendi|atendimos|envie|enviamos|mande|mandamos|pase|pasamos|informe|informamos|explique|pregunte|preguntamos|pedi|pedimos|coordine|coordinamos|agende|agendamos|reserve|reservamos|llame|llamamos|hable|hablamos)\b/g,
    steps.did,
  ],
];
const filler = new Set(
  "ante cliente con cual consulta consultas cuando del desde ella ellos esa ese eso esta este fue hace hasta hoy interesado interesada las los mas muy nos otra otro para pero por que quien respuesta sin sobre sus todavia una uno visita vez ayer manana hora horas requisitos informacion fotos".split(
    " ",
  ),
);

export type Update = {
  draft: FollowDraft;
  /** Si la ficha no tenía primera atención, esto la propone. */
  reply?: Draft;
  cues: { id: string; op: string; type: string; zone: string; words: string[] };
};
/** Lee una novedad. No elige la ficha ni guarda. */
export function interpretUpdate(text: string, role: string): Update {
  const notes: string[] = [];
  const source = reader(text, notes);
  const { take, labels } = source;
  const ids = [
    ...take(/\bas ?-? ?0*(\d{1,4})\b/g, (m) => m[1]),
    ...take(/\b(?:consulta|ficha) 0*(\d{1,3})\b(?! ?[:.h]\d)/g, (m) => m[1]),
  ];
  if (skipFuture(source))
    notes.push(
      "La fecha futura no se guarda. Va la hora en que lo coordinaron.",
    );
  const { times, days, named, dayFor, weekday, unclear } = readTimes(
    source,
    notes,
  );
  const search = readSearch(source.left());
  const words = [...labels, ...source.left().split(/[^a-z0-9]+/)].filter(
    (w) => (w.length > 2 || /^\d+$/.test(w)) && !filler.has(w),
  );

  const verbs = inOrder(
    stepWords.flatMap(([re, step]) => take(re, () => step)),
  );
  const found: (Found & { time?: number })[] = [];
  let result = "";
  for (const v of verbs) {
    const end = v.value === closing || results.includes(v.value);
    if (end && v.value !== closing) result ||= v.value;
    const step = end ? closing : v.value;
    if (!found.some((f) => f.value === step)) found.push({ ...v, value: step });
  }
  // Cada hora va con la acción que la precede o, si no hay, con la siguiente.
  let loose = 0;
  times.forEach((t, i) => {
    const before = found.filter((f) => f.at < t.at).at(-1);
    const target =
      before && before.time === undefined
        ? before
        : found.find((f) => f.at > t.at && f.time === undefined);
    if (target) target.time = i;
    else loose++;
  });
  if (found.length && loose)
    notes.push("Hay más horarios que hechos. Verificá las horas.");
  const items = found.map((f) => {
    const item = newItem(f.value);
    if (f.time !== undefined) {
      const known = dayFor(f.time);
      item.time.day =
        known || (days.length || weekday || unclear ? "" : day(0));
      Object.assign(item.time, settle(times[f.time], item.time.day));
      if (known && !named[f.time].length && known !== day(0))
        notes.push("Tomé el mismo día para las " + times[f.time].value + ".");
    } else if (days.length || weekday || unclear)
      item.time.day =
        days.length === 1 && found.length === 1 ? days[0].value : "";
    return item;
  });
  if (found.length && weekday && !days.length)
    notes.push("Elegí la fecha del «" + weekday[0] + "».");

  const via = only(readChannels(source, role, []).map((m) => m.value));
  const ours = found.findIndex((f) =>
    [steps.did, steps.visit].includes(f.value),
  );
  let reply: Draft | undefined;
  if (ours >= 0) {
    const whole = plain(text);
    reply = {
      ...blank(),
      reply: "si",
      action:
        found[ours].value === steps.visit
          ? actions[2]
          : (actionWords.find(([re]) => re.test(whole))?.[1] ?? ""),
      via,
      end: items[ours].time,
      how: "texto",
      text,
    };
  }
  return {
    draft: { items, result, via, text, notes, how: "texto" },
    reply,
    cues: {
      id: only(ids.map((i) => i.value.padStart(3, "0"))),
      ...search,
      words,
    },
  };
}
