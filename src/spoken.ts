// Lleva la forma de hablar a números, sin decidir qué significa cada hora.
export const plain = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

const hours: Record<string, number> = {
  una: 1,
  dos: 2,
  tres: 3,
  cuatro: 4,
  cinco: 5,
  seis: 6,
  siete: 7,
  ocho: 8,
  nueve: 9,
  diez: 10,
  once: 11,
  doce: 12,
};
const minutes: Record<string, number> = {
  cinco: 5,
  diez: 10,
  quince: 15,
  veinte: 20,
  veinticinco: 25,
  "treinta y cinco": 35,
  treinta: 30,
  "cuarenta y cinco": 45,
  cuarenta: 40,
  "cincuenta y cinco": 55,
  cincuenta: 50,
};
const H = Object.keys(hours).join("|");
const M = Object.keys(minutes).join("|");
const things =
  "consultas?|casas?|departamentos?|deptos?|dptos?|opciones|personas?|propiedades|propiedad|veces|pendientes?|ambientes?|dormitorios?|fotos?|visitas?|publicaciones|avisos?|primeras?|ultimas?|que";

/** «once menos veinte» → «las 11 menos 20»; «media hora» → «30 minutos». */
export function spoken(text: string) {
  return (
    plain(text)
      .replace(/\s+/g, " ")
      .replace(
        new RegExp(
          "\\bhace (" + H + "|\\d{1,2}) horas? y (media|cuarto)\\b",
          "g",
        ),
        (_, n, part) =>
          "hace " +
          ((hours[n] ?? Number(n)) * 60 + (part === "media" ? 30 : 15)) +
          " minutos",
      )
      .replace(/\bmedia hora\b/g, "30 minutos")
      .replace(/\b(?:un )?cuarto de hora\b/g, "15 minutos")
      .replace(
        new RegExp("\\b(" + H + "|\\d{1,2}) horas?(?= |[,.;]|$)", "g"),
        (all, n, at, whole) =>
          /\bhace (?:\w+ ){0,3}$/.test(whole.slice(0, at))
            ? (hours[n] ?? Number(n)) * 60 + " minutos"
            : all,
      )
      .replace(
        new RegExp("\\b(" + M + "|" + H + ") (minutos?|min)\\b", "g"),
        (_, n, unit) => (minutes[n] ?? hours[n]) + " " + unit,
      )
      // Con minutos dichos en palabras ya se sabe que es una hora.
      .replace(
        new RegExp(
          "\\b(las? )?(" +
            H +
            "|\\d{1,2}) (y|menos) (media|cuarto|pico|" +
            M +
            "|\\d{1,2})\\b(?! ?(?:mil|pesos|dolares|usd|ambientes?|m2|metros))",
          "g",
        ),
        (all, las, h, sign, m) => {
          if (!las && /\d/.test(h) && !/media|cuarto|pico/.test(m)) return all;
          const n = minutes[m];
          return (
            "las " +
            (hours[h] ?? h) +
            " " +
            sign +
            " " +
            (n ? String(n).padStart(2, "0") : m.replace(/^\d$/, "0$&"))
          );
        },
      )
      .replace(
        new RegExp(
          "\\b(a|de|desde|hacia|tipo)( las?)? (" +
            H +
            ")\\b(?! (?:" +
            things +
            ")\\b)",
          "g",
        ),
        (all, before, las, h) =>
          las || before === "tipo" ? before + " las " + hours[h] : all,
      )
      .replace(/\b(las \d+)( en punto)\b/g, "$1:00")
      // «anoche a las 11» fija el día y la mitad del día.
      .replace(
        /\b(anoche|esta manana|esta tarde|esta noche)\b((?: (?:a|tipo|como|eso|de))* las? \d{1,2}(?::\d{2}| (?:y|menos) \w+)?)/g,
        (_, when, time) =>
          (when === "anoche" ? "ayer" : "hoy") +
          time +
          " de la " +
          (when === "anoche" ? "noche" : when.slice(5)),
      )
      .replace(/\banoche\b/g, "ayer")
      .replace(/\besta (?:manana|tarde|noche)\b/g, "hoy")
  );
}
