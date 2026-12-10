// @ts-nocheck
// Losetas, territorios y distancias del generador abierto de Cryptid (sionar),
// en el mismo orden de casillas: 6 losetas de 18 hexágonos, columnas de 3.
import { escenarios } from "./escenarios.js";

export const terrenos = { A: "agua", F: "bosque", P: "pantano", M: "montaña", D: "desierto" };
export const colores = { azul: "#4592dc", verde: "#60b97f", blanco: "#fff7df", negro: "#222829" };
export const coordenada = (i) => String.fromCharCode(65 + (i % 12)) + (1 + Math.floor(i / 12));

const MAPA = [
  "WSSWSSWWDWDDFFDFFF",
  "SSSFSMFFMFDMFDMFDD",
  "SSMSSMFFMFMMFWWWWW",
  "DDDDDDMMDMWFMWFMWF",
  "SSDSDDSDWMWWMMWMMW",
  "DMMDMWSSWSSWSFWFFF",
];
const OSO = [
  "000000000001001001",
  "000000000000000000",
  "000000000000000000",
  "000000000000000000",
  "000000000000001011",
  "110000000000000000",
];
const PUMA = [
  "000000000000000000",
  "100100100000000000",
  "011010000000000000",
  "000000000000000011",
  "000000000000000000",
  "000000000000000000",
];
const TERRENO = { W: "A", S: "P", F: "F", M: "M", D: "D" };
const PIEZAS = ["OW", "TW", "OB", "TB", "OG", "TG", "OD", "TD"];
const TIPO = { O: "monolito", T: "cabaña" };
const COLOR = { W: "blanco", B: "azul", G: "verde", D: "negro" };

const CERCA = Array.from({ length: 108 }, () => [[], [], [], []]);
for (let x = 1; x <= 12; x++) {
  for (let y = 1; y <= 9; y++) {
    const anillos = x % 2 === 1
      ? [
          [[x, y]],
          [[x - 1, y - 1], [x - 1, y], [x, y - 1], [x, y + 1], [x + 1, y - 1], [x + 1, y]],
          [[x - 2, y - 1], [x - 2, y], [x - 2, y + 1], [x - 1, y - 2], [x - 1, y + 1], [x, y - 2], [x, y + 2], [x + 1, y - 2], [x + 1, y + 1], [x + 2, y - 1], [x + 2, y], [x + 2, y + 1]],
          [[x - 3, y - 2], [x - 3, y - 1], [x - 3, y], [x - 3, y + 1], [x - 2, y - 2], [x - 2, y + 2], [x - 1, y - 3], [x - 1, y + 2], [x, y - 3], [x, y + 3], [x + 1, y - 3], [x + 1, y + 2], [x + 2, y - 2], [x + 2, y + 2], [x + 3, y - 2], [x + 3, y - 1], [x + 3, y], [x + 3, y + 1]],
        ]
      : [
          [[x, y]],
          [[x - 1, y], [x - 1, y + 1], [x, y - 1], [x, y + 1], [x + 1, y], [x + 1, y + 1]],
          [[x - 2, y - 1], [x - 2, y], [x - 2, y + 1], [x - 1, y - 1], [x - 1, y + 2], [x, y - 2], [x, y + 2], [x + 1, y - 1], [x + 1, y + 2], [x + 2, y - 1], [x + 2, y], [x + 2, y + 1]],
          [[x - 3, y - 1], [x - 3, y], [x - 3, y + 1], [x - 3, y + 2], [x - 2, y - 2], [x - 2, y + 2], [x - 1, y - 2], [x - 1, y + 3], [x, y - 3], [x, y + 3], [x + 1, y - 2], [x + 1, y + 3], [x + 2, y - 2], [x + 2, y + 2], [x + 3, y - 1], [x + 3, y], [x + 3, y + 1], [x + 3, y + 2]],
        ];
    const origen = (y - 1) * 12 + (x - 1);
    anillos.forEach((anillo, radio) => {
      for (const [a, b] of anillo) {
        if (a < 1 || a > 12 || b < 1 || b > 9) continue;
        const destino = (b - 1) * 12 + (a - 1);
        for (let d = radio; d < 4; d++) CERCA[origen][d].push(destino);
      }
    });
  }
}

// Misma lista que el libro de pistas: 24 afirmaciones y, en avanzado, su negación.
const LIBRO = [
  ["En bosque o desierto.", "Ni en bosque ni en desierto.", "terreno", 0, "F", "D"],
  ["En bosque o agua.", "Ni en bosque ni en agua.", "terreno", 0, "F", "A"],
  ["En bosque o pantano.", "Ni en bosque ni en pantano.", "terreno", 0, "F", "P"],
  ["En bosque o montaña.", "Ni en bosque ni en montaña.", "terreno", 0, "F", "M"],
  ["En desierto o agua.", "Ni en desierto ni en agua.", "terreno", 0, "D", "A"],
  ["En desierto o pantano.", "Ni en desierto ni en pantano.", "terreno", 0, "D", "P"],
  ["En desierto o montaña.", "Ni en desierto ni en montaña.", "terreno", 0, "D", "M"],
  ["En agua o pantano.", "Ni en agua ni en pantano.", "terreno", 0, "A", "P"],
  ["En agua o montaña.", "Ni en agua ni en montaña.", "terreno", 0, "A", "M"],
  ["En pantano o montaña.", "Ni en pantano ni en montaña.", "terreno", 0, "P", "M"],
  ["A 1 o menos de bosque.", "A más de 1 de bosque.", "terreno", 1, "F"],
  ["A 1 o menos de desierto.", "A más de 1 de desierto.", "terreno", 1, "D"],
  ["A 1 o menos de pantano.", "A más de 1 de pantano.", "terreno", 1, "P"],
  ["A 1 o menos de montaña.", "A más de 1 de montaña.", "terreno", 1, "M"],
  ["A 1 o menos de agua.", "A más de 1 de agua.", "terreno", 1, "A"],
  ["A 1 o menos de cualquier territorio animal.", "A más de 1 de cualquier territorio animal.", "animal", 1, "oso", "puma"],
  ["A 2 o menos de un monolito.", "A más de 2 de un monolito.", "tipo", 2, "monolito"],
  ["A 2 o menos de una cabaña.", "A más de 2 de una cabaña.", "tipo", 2, "cabaña"],
  ["A 2 o menos de territorio de oso.", "A más de 2 de territorio de oso.", "animal", 2, "oso"],
  ["A 2 o menos de territorio de puma.", "A más de 2 de territorio de puma.", "animal", 2, "puma"],
  ["A 3 o menos de una estructura blanca.", "A más de 3 de una estructura blanca.", "color", 3, "blanco"],
  ["A 3 o menos de una estructura azul.", "A más de 3 de una estructura azul.", "color", 3, "azul"],
  ["A 3 o menos de una estructura verde.", "A más de 3 de una estructura verde.", "color", 3, "verde"],
  ["A 3 o menos de una estructura negra.", "A más de 3 de una estructura negra.", "color", 3, "negro"],
];

export function interpretarPista(texto) {
  const fila = LIBRO.find((pista) => pista[0] === texto || pista[1] === texto);
  if (!fila) return null;
  return {
    negativa: fila[1] === texto,
    campo: fila[2],
    radio: fila[3],
    v1: fila[4],
    v2: fila[5] ?? null,
  };
}

function leer(celda, campo) {
  if (campo === "terreno") return celda.terreno;
  if (campo === "animal") return celda.animal;
  if (campo === "tipo") return celda.estructura?.tipo;
  return celda.estructura?.color;
}

function admite(mapa, i, campo, radio, v1, v2) {
  for (const j of CERCA[i][radio]) {
    const valor = leer(mapa[j], campo);
    if (valor === v1 || (v2 != null && valor === v2)) return true;
  }
  return false;
}

const porId = new Map();
const bolsas = new Map();
for (const rec of escenarios) {
  porId.set(rec[0], rec);
  const clave = `${rec[1]}:${rec[2]}`;
  const lista = bolsas.get(clave);
  if (lista) lista.push(rec);
  else bolsas.set(clave, [rec]);
}

export function montar(rec) {
  const orden = rec[3];
  const giros = rec[4];
  const mapa = Array.from({ length: 108 }, (_, i) => ({ i, terreno: "D", animal: null }));
  for (let posicion = 0; posicion < 6; posicion++) {
    const girada = ((giros >> (5 - posicion)) & 1) === 1;
    const loseta = orden[posicion] - 1;
    const x0 = 1 + 6 * (posicion % 2);
    const y0 = 1 + Math.floor(posicion / 2) * 3;
    for (let paso = 1; paso <= 18; paso++) {
      const local = girada ? 18 - paso : paso - 1;
      const x = x0 + Math.floor((paso - 1) / 3);
      const y = y0 + ((paso - 1) % 3);
      const i = (y - 1) * 12 + (x - 1);
      mapa[i].terreno = TERRENO[MAPA[loseta][local]];
      mapa[i].animal = PUMA[loseta][local] === "1" ? "puma" : OSO[loseta][local] === "1" ? "oso" : null;
      mapa[i].loseta = loseta + 1;
      mapa[i].local = local;
      mapa[i].girada = girada;
      mapa[i].esquina = local === 0;
    }
  }
  rec[5].forEach((codigo, k) => {
    if (codigo === 255) return;
    const col = Math.floor(codigo / 9);
    const fila = codigo % 9;
    const pieza = PIEZAS[k];
    mapa[fila * 12 + col].estructura = { tipo: TIPO[pieza[0]], color: COLOR[pieza[1]] };
  });
  return mapa;
}

export function crearCatalogo(mapa, avanzada) {
  const afirmativas = LIBRO.map(([, , campo, radio, v1, v2], indice) => ({
    texto: LIBRO[indice][0],
    si: mapa.map((_, i) => admite(mapa, i, campo, radio, v1, v2)),
    negativa: false,
  }));
  if (!avanzada) return afirmativas;
  return afirmativas.concat(afirmativas.map((pista, indice) => ({
    texto: LIBRO[indice][1],
    si: pista.si.map((valor) => !valor),
    negativa: true,
  })));
}

export function crearEnigma(n, avanzada, rng = Math.random, id) {
  const rec = id != null
    ? porId.get(Number(id))
    : bolsas.get(`${avanzada ? 1 : 0}:${n}`)[Math.floor(rng() * bolsas.get(`${avanzada ? 1 : 0}:${n}`).length)];
  if (!rec) return null;
  const esAvanzada = rec[1] === 1;
  const mapa = montar(rec);
  return {
    mapa,
    catalogo: crearCatalogo(mapa, esAvanzada),
    pistas: rec[6],
    escenario: rec[0],
    avanzada: esAvanzada,
    n: rec[2],
  };
}

export function crearMapa(avanzada, rng = Math.random) {
  return crearEnigma(avanzada ? 5 : 3, Boolean(avanzada), rng).mapa;
}
