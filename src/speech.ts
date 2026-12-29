// Qué hace cada mensaje: saluda, promete, deriva, informa, pregunta…
// Cada parte se lee por separado: una disculpa no anula la respuesta que sigue.
// Solo cuenta lo que tiene evidencia a favor. Lo que no se entiende es «dudoso»
// y lo decide una persona; nunca se toma como atención por descarte.
import { actions } from "./model";
import { plain } from "./spoken";

export type Act =
  | "saludo"
  | "disculpa"
  | "presentación"
  | "automático"
  | "derivación"
  | "promesa"
  | "tercero"
  | "llamada"
  | "adjunto"
  | "sí o no"
  | "informa"
  | "pregunta"
  | "no sabe"
  | "supone"
  | "gestión"
  | "pide"
  | "sin clasificar";

const short: [RegExp, string][] = [
  [/\bq\b/g, "que"],
  [/\bx\b(?! ?\d)/g, "por"],
  [/\bxq\b|\bpq\b/g, "porque"],
  [/\btmb\b|\btb\b/g, "tambien"],
  [/\b(?:dto|dpto|depto|depa|dep)s?\b/g, "departamento"],
  [/\bdisp\b/g, "disponible"],
  [/\bxfa\b|\bporfa\b/g, "por favor"],
  [/\binfo\b/g, "informacion"],
];
/** Forma común de lo escrito a las apuradas: «holaaa», «siii», «x el dto». */
export function clean(text: string) {
  let t = plain(text)
    .replace(/([a-z])\1{2,}/g, "$1")
    .replace(/([aeiosu])\1+(?![a-z0-9])/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
  for (const [re, full] of short) t = t.replace(re, full);
  return t;
}

const any = (...parts: string[]) => new RegExp(parts.join("|"));
const phatic = new RegExp(
  "\\b(?:" +
    [
      "hola|holis|buen(?:as|os|a)?|dias?|tardes?|noches?|bienvenid[oa]s?(?: a \\w+(?: propiedades)?)?",
      "(?:como|que tal) (?:estas?|va|andas?|estan|te va|le va|andamos)|que tal|tod[oa] bien|bien|muy bien|por suerte|y vos|vos|y usted",
      "muchas|mil|gracias|de nada|por favor|no hay (?:problema|drama)|un (?:gusto|placer)|encantad[oa]|saludos|abrazo|jaja\\w*",
      "ok|oka|okey|dale|listo|perfecto|genial|barbaro|joya|buenisimo|excelente|entendido|entiendo|recibido|claro|por supuesto|obvio|bueno|ah|uh|che|que raro|que bueno|buena pregunta|igualmente",
    ].join("|") +
    ")\\b",
  "g",
);
const sorry = any(
  "\\b(?:perdon|perdona|disculp\\w*|mil disculpas|lamento|la tardanza|la demora|por esperar|por (?:tu|su|la) paciencia|que (?:te |los |le )?(?:moleste|escriba)|el horario|a esta hora)\\b",
  "\\brecien (?:veo|leo|salgo|llego|puedo)\\b",
  "\\best(?:oy|aba|amos|abamos|uve|uvimos) (?:en (?:una|un|la)|con (?:much|mil)|a tope|trabajando|complicad|manejando|ocupad|tapad|a full)",
);
const intro = any(
  "^(?:y |aca |te habla )?(?:soy|somos|me llamo|mi nombre es|te (?:escribo|hablo|saludo) (?:de|desde)|le escribo de|aca \\w+ de)\\b",
  "^el asesor (?:encargado|a cargo|de)\\b",
  "\\bvoy a (?:acompanarte|ayudarte|asesorarte|estar a cargo)\\b",
  "\\bme paso (?:tu|su|el) (?:numero|contacto)\\b",
);
const canned = any(
  "gracias por (?:comunicar|contactar|escribir|elegir|tu (?:mensaje|consulta|contacto)|su (?:mensaje|consulta))",
  "\\b(?:recibimos|hemos recibido) (?:tu|su) (?:mensaje|consulta)",
  "\\ben breve\\b|a la (?:mayor )?brevedad",
  "(?:nuestro )?horarios? de atencion|fuera de(?:l)? (?:nuestro )?horario|\\batendemos de (?:lun|mar|mie|jue|vie|sab|dom)",
  "mensaje (?:automatico|es muy importante)|asistente virtual|dejanos tu (?:consulta|mensaje)|visita nuestra (?:web|pagina)",
  "\\b(?:te|le|nos) (?:responderemos|contactaremos|comunicaremos|atenderemos|pondremos en contacto)\\b|\\bresponderemos (?:tu|su)\\b",
  "darte la mejor atencion",
  "\\bno (?:estamos|nos encontramos) disponibles?\\b",
);
const handoff = any(
  "\\b(?:te|lo|la|le|los|se lo|se la) (?:paso|derivo|comunico|contacto|conecto|transfiero) (?:con|a|al)\\b",
  "\\bderiv(?:ar|o|e|amos|arte|arlo|arla)\\b",
  "\\bte presento a\\b",
  "\\b(?:lo|la|los|las) (?:tiene|lleva|maneja|atiende) (?:un[oa]? |el |la |mi |otr[oa] )?(?:colega|compan\\w+|asesor\\w*|vendedor\\w*)",
  "\\b(?:te|lo|la|le) (?:va|van) a (?:\\w+ )?(?:contactar|escribir|llamar|atender|responder|hablar|ayudar|comunicar)",
  "\\bse (?:va a (?:comunicar|contactar)|comunicara|contactara|pondra en contacto|encarga)\\b",
  "\\b(?:paso|pase|dejo|mando|comparto) (?:tu|su|el|la|los) (?:contacto|consulta|numero|datos?|mensaje|telefono|celular|whatsapp)\\b(?! (?:del? (?:aviso|propiedad)))",
  "\\bse (?:lo|la) (?:comunico|paso|derivo|reenvio)\\b|\\bya (?:le|les) aviso\\b",
);
const later =
  "(?:en (?:un|unos|cuanto|un rato|breve|el dia|la semana)|ahora(?! esta| sale| vale| cuesta| lo| la)|despues|luego|mas tarde|manana|hoy mismo|enseguida|ya (?:te|le|lo|me)|cuando|apenas|ni bien|a primera hora|en la semana|el lunes|a la tarde|un ratito|un rato)";
const wait = any(
  "\\b(?:aguard|esper|banc)(?:ame|a|anos|en)?(?: un| por)?\\b(?! (?:en|a las|el|la|manana))",
  "\\b(?:dame|deja(?:me|nos)?|dejame que|permitime)\\b",
  "\\bun (?:momento|momentito|minuto|minutito|segundo|segundito|toque)\\b",
);
const verbs =
  "(?:averigu|consult|confirm|avis|respond|contest|escrib|dig|cuent|cheque|fij|contact|pregunt|habl|ve(?:o|r|mos)\\b|verific|revis|busc|ayud|comunic)";
const promise = any(
  "\\b(?:voy|vamos|van) a (?:\\w+ ){0,2}?" + verbs,
  "\\b(?:te|le|les|lo|la|los|las|se lo|me|ya|nos) (?:lo |la |los |las )?" +
    verbs +
    "(?:o|as|amos|emos|imos|a|es)?\\b(?! (?:que|por)\\b)",
  "^(?:ahora |ya |hoy |despues )?(?:lo |la )?(?:averiguo|consulto|chequeo|verifico|pregunto|reviso|hablo)\\b",
);
const sends =
  /\b(?:te|le|les|se) (?:lo |la |los |las )?(?:mando|envio|paso|adjunto|comparto|dejo|muestro)\b|\badjunto\b|^(?:ahi|aca|aqui) (?:va|van|tenes|esta|estan)\b|\bfijate\b|\bmira(?:lo|la)? (?:aca|en)\b/;
const third =
  /\b(?:propietari[oa]|duen[oa]|inquilin[oa]|escribani[ao]|banco|administracion|el dueno|la duena|hablo con el|hablo con la)\b/;
const reported =
  /\b(?:me|nos) (?:dijo|dijeron|confirmo|confirmaron|autorizo)\b|\b(?:hable|consulte|pregunte|cheque[e]?|averigue|confirme|verifique) (?:con|a|al|le|y)\b|\bya (?:lo|la|le|les) (?:\w+ )?(?:consulte|pregunte|averigue|cheque[e]?|vi|hable|confirme)\b/;
const deal =
  /\bya (?:se |le )?(?:la |lo )?(?:envie|mande|pase|presente|transmiti)\b.*\b(?:oferta|propuesta|contraoferta)\b|\b(?:te|los|las|la|lo|les) (?:agende|agendo|anote|anoto|reserve|reservo|coordine|espero|esperamos)\b|\b(?:coordine|coordinamos|agende|agendamos|agendad[oa]|coordinad[oa])\b|\b(?:quedo|quedamos|queda) (?:\w+ ){0,2}?(?:reservad|agendad|coordinad|confirmad|para el|para las|a las)|\bnos vemos\b|\bvisita (?:confirmada|agendada|coordinada)\b|\b(?:podemos|puedo|podria(?:mos)?) (?:mostr\w+|coordinar\w*|visitar\w*|encontrarnos) .*(?:\d|manana|lunes|martes|miercoles|jueves|viernes|sabado|domingo)/;
const known =
  "disponible|alquilad[oa]|vendid[oa]|reservad[oa]|senad[oa]|ocupad[oa]|libre|requisitos?|expensas?|garantia|caucion|recibos?|escritura|escriturar|aptos?|apta|metros|m2|mts|ambientes?|dormitorios?|habitaciones|banos?|cocheras?|patio|parrilla|balcon|ascensor|pileta|luminos[oa]|amoblad[oa]|gas|contrato|deposito|comision|honorarios|sellado|anticipo|financiacion|permuta|credito|mascotas?|precio|valor|efectivo|cuotas|dolares|pesos|usd|planta|piso|frente|contrafrente|lote|requisito|direccion|ubicacion|publicacion|opciones|ficha|fotos?|videos?|planos?|pdf|link|detalles?";
/**
 * Dice que todavía no tiene el dato. Alcanza a toda la cláusula: en «no sé si
 * está disponible», «disponible» no informa nada. Negar un hecho sí informa.
 */
const unknown = any(
  "\\bno (?:se|sabemos|sabria\\w*|sabriamos) (?!(?:si|que) (?:te|lo|la|le|ya|viste|vieron)\\b)(?:si|que|cual|cuales|cuanto|cuantos|cuando|donde|como|bien|exacto|exactamente|todavia|aun|nada|decir\\w*|(?:el|la|los|las) (?:" +
    known +
    "))\\b",
  "^(?:(?:la verdad|todavia|aun|por ahora|hoy|yo|che) )*no (?:lo |la |los |las )?(?:se|sabemos|sabria)(?: (?:todavia|aun|bien|la verdad))?$",
  "\\bno (?:(?:te|le|les|lo|la|se|me) )*(?:puedo|podemos|podria|podriamos|sabria) (?:\\w+ )?(?:confirm|asegur|decir|garantiz|precis|afirm|respond)",
  "\\bno (?:me|nos) (?:lo |la )?(?:han )?(?:confirm|respond|contest|dijeron|dijo|pas(?:o|aron)|inform|avis|consta)",
  "\\bno (?:lo |la |los |las )?(?:tengo|tenemos|cuento con|contamos con)(?: \\w+)? (?:(?:el|la|los|las|ese|esa|esos|esas|su) (?:" +
    known +
    "|dato|datos|informacion|respuesta|confirmacion)|informacion|novedades|noticias|respuesta|confirmacion|certeza|idea|confirmad\\w+|claro|seguro)\\b",
  // Negar que uno averiguó, recuerda o tiene a mano el dato no lo informa.
  "\\bno (?:(?:te|le|les|lo|la|los|las|me|se) )*(?:se decir|hable|hablamos|pude|pudimos|llegue|llegamos|consulte|averigue|pregunte|me acuerdo|acuerdo|recuerdo|encuentro|encontre|(?:voy|vamos) a (?:saber|tener)|sabe|saben)\\b",
  "\\bno (?:me |nos )?(?:contesto|contestaron|respondio|respondieron|atendio|atendieron)\\b",
  "\\bno (?:las|los) se\\b|\\bno (?:es|esta|esta del todo) (?:segur|confirmad|definid)|\\b(?:lo|la|los|las) (?:tengo|tenemos) que (?:ver|buscar|preguntar)|\\bno (?:lo|la|los|las) (?:tengo|tenemos)\\b",
  // Depende de algo que todavía no pasó.
  "^(?:y |igual )?(?:ni(?: bien)?|apenas|en cuanto|cuando|una vez que|hasta que)\\b.*\\b(?:sep\\w+|teng\\w+|confirm\\w+|consig\\w+|averigu\\w+|respond\\w+|contest\\w+|pas(?:e|en)|dig\\w+)\\b",
  "\\bno (?:estoy|estamos) (?:\\w+ )?segur|\\bdesconozco\\b|\\bni idea\\b|\\bsin (?:novedades|confirmar|confirmacion)\\b",
  "\\b(?:tengo|tenemos|tendria|tendriamos|hay|habria|falta|faltaria|deberia|deberiamos|queda|necesito|necesitamos|tienen) (?:que )?(?:\\w+ )?(?:confirm|averigu|consult|chequ|verific|pregunt|revis|fijar|ver (?:si|cual|cuanto|con))\\w*",
  "\\b(?:estoy|estamos|ando|sigo|seguimos|quedo|quedamos|vengo) (?:\\w+ )?(?:averigu|consult|chequ|verific|confirm|pregunt|esper|a la espera)",
);
/** «Creo que sigue disponible»: afirma algo sin certeza. */
const guess =
  /\b(?:creo|calculo|supongo|imagino|entiendo) que\b|\b(?:me parece|capaz|dudo que|quizas?|tal vez|(?:estaria|andaria|rondaria|saldria|costaria|quedaria|deberia (?:estar|salir|seguir))n?|supuestamente|probablemente|seguramente|en principio|si no me equivoco|puede ser)\b/;
/** De qué habla: para ver si contesta lo preguntado o cambia de tema. */
const topics: [string, RegExp][] = [
  [
    "disponible",
    /\b(?:disponib\w+|sigue|libre|alquilad[oa]|vendid[oa]|reserv\w+|senad[oa]|publicad[oa])\b/,
  ],
  [
    "precio",
    /\b(?:precio|valor|cuanto (?:sale|vale|cuesta|esta|piden|es)|sale|cuesta|expensas?|usd|dolares|pesos)\b|\$|\d{5}/,
  ],
  [
    "requisitos",
    /\b(?:requisitos?|garantia|caucion|recibos?|deposito|comision|honorarios)\b/,
  ],
  ["pago", /\b(?:financia\w*|credito|aptos?|permuta|cuotas|anticipo)\b/],
  ["mascotas", /\b(?:mascotas?|perr[oa]s?|gat[oa]s?)\b/],
  ["visita", /\b(?:visit\w*|ver(?:lo|la)|mostr\w*|conocer)\b/],
];
const about = (text: string) =>
  topics.filter(([, re]) => re.test(text)).map(([name]) => name);
const facts = any(
  "\\$ ?\\d|\\bu\\$s|\\b\\d[\\d.,]* ?(?:mil|k|lucas|palos|millones|dolares|pesos|usd|m2|mts|metros|ambientes?|dormitorios?|anos?|meses)\\b",
  "\\b(?:son|sale|salen|vale|valen|cuesta|cuestan|piden|pide|esta en|estan en|quedo en|a) (?:unos |solo |en )?\\$?\\d{2,}",
  "https?:|www\\.",
  // «505 entre 21 y 22», «12 esquina 56», «20 x 50»
  "\\b\\d+ (?:entre|e/|esquina|esq|y) \\d+|\\b\\d+ ?(?:x|por) ?\\d+\\b",
  "\\bqueda (?:en|sobre|cerca|a)\\b|\\besta (?:en|sobre|cerca|a) (?:calle|la|el|\\d)",
  "\\b(?:sigue|esta|estan|siguen|continua|todavia)(?: \\w+)? (?:en (?:venta|alquiler)|publicad)",
  "\\bse (?:alquil|vend|reserv|sen|retir|pued|acept|pag|entreg|permit)(?:o|io|a|e|en|an|aron|ieron)\\b",
  "\\bacept(?:a|an|amos)\\b|\\btoma(?:n|mos)? (?:\\w+ )?(?:auto|permuta|credito)",
  "\\b(?:incluye|incluyen|cuenta con|viene con|tiene|tienen|trabajamos con|pedimos|necesitamos|necesitas|hay que|tenes que|se necesita)\\b",
  "\\b(?:tengo|tenemos) (?:\\w+ )?(?:opciones|una|dos|tres|varias|algo|otr[oa]|un|esa|ese)\\b|\\bte puedo ofrecer\\b",
  "\\b(?:no )?(?:hay|es|son) (?:solo |de |para |un |una |el |la |ampli|chic|grand|nuev|antigu|a estrenar|cubiert|descubiert)",
  "\\b(?:" + known + ")\\b",
);
const wh =
  /^(?:y |pero |a |para |de |en |con |por )?(?:que|cual|cuales|cuando|cuanto|cuantos|cuantas|donde|quien|quienes|como)\b/;
const mine =
  /^(?:vos |ya |y )?(?:tenes|tendrias|buscas|necesitas|preferis|podrias|podes|querias|queres|te (?:sirve|interesa|parece|queda|gustaria)|me (?:pasas|mandas|decis|confirmas|podes|podrias)|contas con|es para|seria para|viven|viviria|sos|alguna|algun)\b/;
const toYou =
  /\b(?:tenes|tendrias|buscas|necesitas|preferis|podrias|podes|querias|queres|pensabas?|pensaban|pensas|sos|son|seria|te (?:sirve|interesa|parece|queda|gustaria)|tu|vos)\b/;
const smallTalk =
  /\b(?:en que (?:te|le|puedo)|como (?:puedo ayudar|estas|andas|va|estan)|todo bien|que tal|me (?:lees|escuchas)|seguis ahi|estas ahi|contame|decime)\b/;

/** Un «¿cómo andás?» dirigido a alguien por su nombre. */
const hello = (text: string) =>
  /\b(?:como (?:estas?|va|andas?|estan|te va|le va)|que tal|tod[oa] bien)\b/.test(
    text,
  ) &&
  rest(text).length <= 2 &&
  !place.test(text) &&
  !facts.test(text);

type Part = { text: string; asks: boolean };
function parts(t: string): Part[] {
  const out: Part[] = [];
  // «Para poder consultarle, ¿qué anticipo tenés?»: la pregunta va aparte.
  for (const m of t.matchAll(/[^?.!;\n¿]+(?:[.,]\d+[^?.!;\n¿]*)*[?.!;\n]*/g)) {
    const asks = m[0].includes("?");
    const text = m[0].replace(/[^\p{L}\p{N}$/%.,: ]/gu, " ").trim();
    if (!/[a-z0-9]/.test(text)) continue;
    if (asks) out.push({ text, asks });
    else
      for (const piece of text.split(
        /, |,(?=\D)| pero | aunque | porque | ya que /,
      ))
        if (/[a-z0-9]/.test(piece))
          out.push({ text: piece.replace(/^[ .,:]+|[ .,:]+$/g, ""), asks });
  }
  return out;
}
const bare = (t: string) =>
  t
    .replace(phatic, " ")
    .replace(/[.,:!¡]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
/** Lo que queda sin nombres propios ni palabras sueltas de relleno. */
const rest = (t: string) =>
  bare(t)
    .split(" ")
    .filter(
      (w) =>
        w.length > 1 &&
        !/^(?:a|al|de|del|en|la|el|los|las|lo|le|te|me|se|un|una|y|o|que|con|por|para|muy|mas|ya|es|su|tu|mi|todo|esto|eso)$/.test(
          w,
        ),
    );

const attached =
  /^<?(?:multimedia|media|audio|imagen|image|video|sticker|gif|documento|document|foto|archivo|ptt)[^a-z]*(?:omitid[oa]|omitted)>?|^<.*omit|se elimino este mensaje|eliminaste este mensaje|\.(?:jpg|jpeg|png|opus|mp4|pdf|webp)\b.*(?:adjunto|attached)|^(?:nota de voz|mensaje de voz)/;
const called =
  /^llamada (?:de (?:voz|video) )?perdida|^missed (?:voice|video) call/;

function actOf({ text, asks }: Part): Act {
  const own = bare(text);
  if (asks) {
    if (!own || smallTalk.test(own)) return "saludo";
    // «Hola Mica, ¿cómo andás?»: lo que sobra es el nombre.
    if (hello(text)) return "saludo";
    if (/\bcon quien\b|\btu nombre\b|\bquien (?:sos|habla)\b/.test(text))
      return "sin clasificar";
    if (promise.test(own) && /\bte (?:llam|escrib|contact|avis)/.test(own))
      return "sin clasificar";
    return "pregunta";
  }
  if (
    /^(?:si|sip|sisi|si si|no|nop|no no|exacto|correcto|asi es|tal cual|sin problemas?|afirmativo)$/.test(
      own,
    )
  )
    return "sí o no";
  if (!own) return "saludo";
  // «Ya consulté al propietario y espero su respuesta» hizo algo: se pregunta.
  const done =
    /\bya (?:lo |la |le |les )?(?:\w+ )?(?:consulte|pregunte|averigue|hable|pedi|envie|mande|pase)\b/.test(
      own,
    );
  if (canned.test(text)) return "automático";
  if (handoff.test(text)) return "derivación";
  if (deal.test(own)) return "gestión";
  if (/\bte (?:llamo|llamamos|hago un llamado)\b|\blo llamo\b/.test(own))
    return "llamada";
  if (unknown.test(own) && !done) return "no sabe";
  const delayed = new RegExp("\\b" + later + "\\b").test(own);
  if (reported.test(own)) return facts.test(own) ? "informa" : "tercero";
  if (sends.test(own))
    return delayed && !/^(?:ahi|aca)/.test(own) ? "promesa" : "informa";
  if (wait.test(own) || promise.test(own))
    // «Lo hablo con el dueño» puede ser una gestión: decide la persona.
    return third.test(own) ? "tercero" : "promesa";
  if (sorry.test(text))
    return facts.test(own.replace(sorry, " ")) &&
      /\d|disponible|acept/.test(own)
      ? "informa"
      : "disculpa";
  if (intro.test(own)) return "presentación";
  if (delayed && /\bte \w+/.test(own)) return "promesa";
  // Sin signo, «qué lindo» no pregunta nada: tiene que dirigirse a la persona.
  if (mine.test(own) || (wh.test(own) && toYou.test(own))) return "pregunta";
  if (facts.test(own)) return guess.test(own) ? "supone" : "informa";
  // «No tenemos departamentos ahí», «no hay lugar mañana»: negar informa.
  if (
    /\bno (?:tengo|tenemos|hay|contamos con|trabajamos|manejamos|hacemos)\b/.test(
      own,
    ) &&
    (place.test(own) || /\b(?:disponib|lugar|turno|horario|nada)/.test(own))
  )
    return "informa";
  if (
    /^(?:si|no|sip) /.test(own) &&
    !/^(?:si|no) (?:contame|decime|te|me)\b/.test(own)
  )
    return "sin clasificar";
  if (
    /\b(?:contame|decime|a (?:tu|su) disposicion|cualquier (?:cosa|duda|consulta)|quedo atent)/.test(
      own,
    )
  )
    return "saludo";
  // «Buen día Carla»: un saludo con nombre no dice nada más.
  if (own !== text && rest(text).length <= 2 && !/\d/.test(own))
    return "saludo";
  if (/^para poder\b/.test(own)) return "saludo";
  return "sin clasificar";
}
export function acts(text: string): { act: Act; text: string }[] {
  const t = clean(text);
  if (called.test(t)) return [{ act: "sin clasificar", text: t }];
  // Sin nada legible: un audio, una foto o algo que la captura no mostró.
  if (!text.trim()) return [{ act: "adjunto", text: t }];
  if (!/[a-z0-9]/.test(t)) return [{ act: "saludo", text: t }];
  if (attached.test(t)) return [{ act: "adjunto", text: t }];
  return parts(t).map((p) => ({ act: actOf(p), text: p.text }));
}

/** Señales de que alguien pide algo sobre un inmueble. */
const wants =
  /\b(?:consult(?:o|a|ar|arte|arles|aba)|quer(?:ia|iamos|emos)|quiero|quisiera|busco|buscando|buscamos|necesito|necesitamos|me (?:interesa|interesaria|gustaria|pasas|pasarias|mandas|mandarias|podes|podrias|podras)|interesad[oa]|pasame|mandame|averigu|tasar|tasacion|informacion|precio|cuanto|cuantos|vi (?:el|la|un|una|en|que|su|tu)|sigue|disponible|datos|requisitos)\b/;
const place =
  /\b(?:alquil\w*|vent[ae]|vend\w+|compr(?:ar\w*|o|a|as|amos|ando|ador\w*)|casas?|departamentos?|ph|duplex|terrenos?|lotes?|local(?:es)?|oficinas?|quintas?|cocheras?|monoambientes?|galpon|propiedad(?:es)?|inmueble|aviso|publicacion|codigo|ambientes?|dormitorios?|habitaciones|calle|diagonal|diag|zona|mascotas|expensas|garantia|credito|financiacion|permuta|contrato|visita\w*|propietari[oa]|duen[oa])\b/;
/** Charla personal: no es un pedido ni hace falta preguntarlo. */
const social =
  /\b(?:feliz (?:cumple\w*|dia|ano|navidad|pascua\w*)|felicidades|felicitaciones|nos vemos|abrazo\w*|besos?|asado|la familia|te quiero|jugamos|el partido)\b/;
/** Anuncia una consulta distinta de la anterior. El pedido es lo que sigue. */
const anotherOne =
  /\b(?:otra (?:consulta|pregunta|cosa)|otro (?:tema|pedido|asunto)|(?:consulta|pregunta|tema) (?:\w+ ){0,2}?(?:aparte|diferente|distint[oa]|nuev[oa]))\b/;
export const announces = (text: string) => anotherOne.test(clean(text));
/**
 * Reclamos de quien ya alquila y trabajos de proveedores. Nombran inmuebles,
 * pero si cuentan como consulta lo decide una persona.
 */
const service =
  /\b(?:(?:que|donde) (?:alquilo|alquilamos)|soy (?:el |la )?inquilin[oa]|se (?:me |nos )?(?:rompio|tapo|corto|inundo)|no (?:anda|funciona)|gotera\w*|humedad|perdida de (?:gas|agua)|pierde agua|termine de|terminamos de|pagu?e el alquiler|pagar el alquiler|recibo del? (?:pago|alquiler)|(?:mi|el) presupuesto (?:para|por|del?) (?:arregl\w+|pint\w+|trabajo))\b/;
/** «fuerte» si contiene un pedido; «dudoso» si no se entiende. */
export function request(text: string): "fuerte" | "dudoso" | "" {
  const t = clean(text);
  if (!text.trim() || attached.test(t)) return "dudoso";
  let doubt = false;
  for (const p of parts(t)) {
    const own = bare(p.text);
    if (!own || smallTalk.test(own) || hello(p.text)) continue;
    if (sorry.test(p.text) && !place.test(own)) continue;
    const topic = place.test(own);
    if (service.test(p.text) && !p.asks && !wants.test(own)) {
      doubt = true;
      continue;
    }
    if (!topic && !p.asks && social.test(p.text)) continue;
    if (!topic && !p.asks && anotherOne.test(own) && rest(own).length <= 5)
      continue;
    // «Quería preguntar» anuncia; el pedido es lo que sigue.
    if (
      /^(?:te |les )?(?:queria|quiero|quisiera|tengo|hago)(?: hacer(?:te|les)?)?(?: una?)? ?(?:preguntar(?:te|les)?|consultar(?:te|les)?|consulta|pregunta)$/.test(
        own,
      )
    )
      continue;
    if (wants.test(own) || (topic && !intro.test(own))) return "fuerte";
    // Una pregunta cualquiera no alcanza: «¿venís a cenar?».
    if ((p.asks || wh.test(own)) && facts.test(own)) return "fuerte";
    if (!intro.test(own) && (p.asks || rest(own).length > 1)) doubt = true;
  }
  return doubt ? "dudoso" : "";
}

/** ¿El pedido abierto se contesta con un sí o un no? */
function closed(open: string) {
  const asks = parts(clean(open)).filter(
    (p) => p.asks || mine.test(bare(p.text)) || wants.test(p.text),
  );
  const last = asks.at(-1);
  if (!last) return false;
  const q = bare(last.text);
  return (
    !/\b(?:que|cual|cuales|cuanto|cuantos|cuantas|cuando|donde|como)\b(?! sigue)/.test(
      q,
    ) &&
    !/\b(?:me (?:pas|mand|dec|pod|dar)|pasame|mandame|quisiera|quiero|necesito|busco|informacion|datos)/.test(
      q,
    )
  );
}

const actionOf = (act: Act) =>
  act === "informa" ? actions[0] : act === "pregunta" ? actions[1] : actions[2];
export type Verdict = { value: "sí" | "duda" | ""; act: Act; action: string };
/** ¿Este mensaje nuestro empieza a resolver lo que se pidió en `open`? */
export function resolves(text: string, open: string): Verdict {
  const list = acts(text);
  const has = (a: Act) => list.some((x) => x.act === a);
  const yes = (act: Act, action: string): Verdict => ({
    value: "sí",
    act,
    action,
  });
  const doubt = (act: Act, action = ""): Verdict => ({
    value: "duda",
    act,
    action,
  });
  // Manda lo primero que hizo: «sí, sin cargo. Coordinamos cuando quieras».
  const strong = list.find((x) =>
    ["informa", "pregunta", "gestión"].includes(x.act),
  );
  if (strong) {
    // «Horario de atención, web…» en un mensaje automático no contesta nada.
    if (has("automático") && !/\d{4,}|disponible/.test(strong.text))
      return { value: "", act: "automático", action: "" };
    // No sabe lo que le preguntaron y ofrece otra cosa: decide la persona.
    if (has("no sabe")) {
      const asked = about(clean(open));
      const told = list
        .filter((x) => ["informa", "pregunta", "gestión"].includes(x.act))
        .flatMap((x) => about(x.text));
      if (asked.length && !told.some((t) => asked.includes(t)))
        return doubt(strong.act, actionOf(strong.act));
    }
    return yes(strong.act, actionOf(strong.act));
  }
  if (has("supone")) return doubt("supone", actions[0]);
  // «Las expensas no las sé, pero el alquiler es 400 mil»: algo dio.
  if (list.some((x) => x.act === "sin clasificar" && /\d/.test(x.text)))
    if (has("no sabe")) return doubt("sin clasificar");
  if (has("no sabe") && !has("tercero"))
    return { value: "", act: "no sabe", action: "" };
  if (has("sí o no")) {
    if (closed(open))
      return has("promesa") || has("tercero")
        ? doubt("sí o no", actions[0])
        : yes("sí o no", actions[0]);
    if (list.every((x) => ["sí o no", "saludo"].includes(x.act)))
      return { value: "", act: "saludo", action: "" };
  }
  if (has("tercero")) return doubt("tercero", actions[2]);
  if (has("llamada")) return doubt("llamada");
  if (has("adjunto")) return doubt("adjunto");
  if (has("sin clasificar") && !has("automático") && !has("derivación"))
    return doubt("sin clasificar");
  const order: Act[] = [
    "automático",
    "derivación",
    "promesa",
    "presentación",
    "disculpa",
    "saludo",
  ];
  return { value: "", act: order.find(has) ?? "saludo", action: "" };
}

/** Quién parece haberlo escrito, solo por el contenido. */
export function author(text: string): "interesado" | "inmobiliaria" | "" {
  const t = clean(text);
  const list = acts(text);
  const has = (a: Act) => list.some((x) => x.act === a);
  if (
    has("automático") ||
    has("derivación") ||
    /\bkeymex\b|\binmobiliaria\b/.test(t)
  )
    return "inmobiliaria";
  if (
    /\b(?:me interesa|consult[oa] (?:por|sobre)|necesito (?:alquilar|comprar|vender|tasar)|(?:te|les|queria|quiero) consult|(?:quer(?:ia|iamos|emos)|quiero|quisiera) (?:saber|ver|alquilar|comprar|visitar|coordinar|ofrecer|preguntar|vender|tasar|reservar)|(?:me|nos) (?:queda|viene) (?:bien|mejor|comodo|perfecto|genial|joya)|puedo (?:hoy|manana|pasado|el|los|a la|por la|despues|de \d|a partir)|busco|estoy buscando|sigo interesad|pudieron|vi (?:el|la|un|una) (?:aviso|publicacion|casa|departamento|ph))/.test(
      t,
    )
  )
    return "interesado";
  if (
    list.some(
      (x) =>
        x.act === "pregunta" &&
        (mine.test(bare(x.text)) ||
          /\b(?:presupuesto|podrias entregar|para cuando|que zona|cuantos son)\b/.test(
            x.text,
          )),
    )
  )
    return "inmobiliaria";
  if (has("pregunta") && place.test(t)) return "interesado";
  if (
    has("informa") &&
    !has("pregunta") &&
    /\d|disponible|garantia|acepta/.test(t)
  )
    return "inmobiliaria";
  if (/\b(?:podemos|puedo|te) (?:mostr|ofrec|coordin)/.test(t))
    return "inmobiliaria";
  if (social.test(t)) return "";
  if (has("promesa") || has("tercero") || has("gestión")) return "inmobiliaria";
  return "";
}
