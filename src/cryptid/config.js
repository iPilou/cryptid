// @ts-nocheck
export const rivalesDisponibles = Object.freeze([2, 3, 4]);
export const dificultades = Object.freeze(["facil", "media", "dificil"]);

export function configurarMesa(numeroDeRivales, dificultad) {
  if (!rivalesDisponibles.includes(numeroDeRivales)) {
    throw new RangeError("Elige entre 2, 3 o 4 rivales.");
  }
  if (!dificultades.includes(dificultad)) {
    throw new RangeError("Nivel de dificultad desconocido.");
  }
  return {
    dificultad,
    jugadores: [
      { id: 0, tipo: "humano" },
      ...Array.from({ length: numeroDeRivales }, (_, i) => ({ id: i + 1, tipo: "bot" }))
    ]
  };
}
