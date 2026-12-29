// Nombres cortos para mostrar. Lo que se guarda son los valores de model.ts.
import { greeting } from "./draft";
import { actions, channels } from "./model";

export const channelOptions: [string, string][] = [
  [channels[0], "WhatsApp oficina"],
  [channels[1], "WhatsApp asesor"],
  [channels[2], "Portal"],
  [channels[3], "Teléfono"],
  [channels[4], "Redes"],
];
/** Primero lo que menos trabajo da. */
export const modeOptions: [string, string][] = [
  ["escribir", "Chat, captura o texto"],
  ["tocar", "A mano"],
];
export const channelName = (c: string) =>
  channelOptions.find(([v]) => v === c)?.[1] ?? c;
export const actionOptions: [string, string][] = [
  [actions[0], "Dar información"],
  [actions[1], "Pedir un dato necesario"],
  [actions[2], "Hacer una gestión"],
  [greeting, "Solo saludar o avisar"],
];
export const did: Record<string, string> = {
  [actions[0]]: "Se le dio información",
  [actions[1]]: "Se le pidió un dato necesario",
  [actions[2]]: "Se hizo una gestión",
  [greeting]: "Solo un saludo o aviso",
};
