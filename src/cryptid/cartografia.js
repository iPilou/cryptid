// @ts-nocheck
import { coordenada, terrenos, colores } from "./mapa.js";
import { nombres } from "./motor.js";

export const tintas = ["#d94c37", "#279dd2", "#ee9628", "#9553b4", "#109b84"];
export const fondos = { F: "#39ab64", A: "#49b8ee", M: "#c5c6c6", P: "#4b3263", D: "#ffda49" };

function hexagono(radio) {
  return Array.from({ length: 6 }, (_, i) => {
    const angulo = (i * Math.PI) / 3;
    return [radio * Math.cos(angulo), radio * Math.sin(angulo)].map((n) => n.toFixed(2)).join(",");
  }).join(" ");
}

const hex = hexagono(28);
const interior = hexagono(24.8);
// Motivos pequeños, con facetas y siluetas distintas incluso sin el color de fondo.
const motivos = `
  <g id="arbol"><ellipse cx="1" cy="3" rx="3.6" ry="1.3" fill="#17623d"/><path d="M0-6 -3.4 2 .3 3 3.2 1Z" fill="#1e7144"/><path d="M0-6 .3 3 3.2 1Z" fill="#124b35"/></g>
  <g id="terreno-F"><use href="#arbol" x="-10" y="-3"/><use href="#arbol" x="0" y="-6"/><use href="#arbol" x="9" y="-2"/><use href="#arbol" x="-5" y="3"/><use href="#arbol" x="4" y="5"/></g>
  <g id="terreno-M"><path d="m-15 6 8-12 9 10 5-15 10 15-10 3Z" fill="#939a9a"/><path d="m-14 6 8-15 7 12-7 5Z" fill="#677a7c"/><path d="m-6-9 7 12-7 5Z" fill="#475c61"/><path d="m-10-2 4-7 4 7-4-2Z" fill="#f3f4e9"/><path d="m-1 6 8-17 9 17-9 3Z" fill="#718185"/><path d="m7-11 9 17-9 3Z" fill="#526368"/><path d="m3-3 4-8 4 8-4-2Z" fill="#fffdf3"/></g>
  <g id="terreno-D"><path d="m-14 6 5-4 5 3-4 3Z" fill="#e8b337"/><path d="m-3 4 3-10 4-1 3 10-5 3Z" fill="#ecad32"/><path d="M0-6 4-7 7 3 2 6Z" fill="#d58b23"/><path d="m9 6 1-3m2 3 2-2m-26-5 1-2" stroke="#828847" stroke-width="1.3"/></g>
  <g id="terreno-A" fill="none" stroke="#bcecf7" stroke-width="1.25" stroke-linecap="round"><path d="M-14 0q3 2 7 0m3-5q3 1.8 7 0m0 11q4 2 8-1"/></g>
  <g id="terreno-P"><path d="m-12 4 5-3 5 3-6 2Zm13-5 5-3 7 3-5 2Z" fill="#776078"/><g stroke="#c3a246" stroke-width="1.1"><path d="m-8 3-1-8m2 8 2-6m12 2-1-7m2 7 2-5"/></g><path d="m-10-6 2 3m13-5 2 3" stroke="#d79759" stroke-width="2"/></g>`;

export function pieza(tipo, color, numero) {
  const contorno = 'stroke="#172b30" stroke-width=".95" stroke-linejoin="round"';
  let forma;
  if (tipo === "disco") {
    forma = `<path d="M-8-2v4a8 3.8 0 0 0 16 0v-4Z" fill="${color}" ${contorno}/><path d="M-8-2v4a8 3.8 0 0 0 16 0v-4Z" fill="#000" opacity=".23"/><ellipse cy="-2" rx="8" ry="4.6" fill="${color}" ${contorno}/>`;
  } else if (tipo === "cubo") {
    forma = `<path d="m-7-4 7-3 7 3v9L0 8l-7-3Z" fill="${color}" ${contorno}/><path d="m-7-4 7 3 7-3-7-3Z" fill="#fff" opacity=".28"/><path d="M0-1 7-4v9L0 8Z" fill="#000" opacity=".25"/>`;
  } else if (tipo === "menhir") {
    forma = `<path d="m-6-8 3-3h6l3 3v15l-4 3h-5l-3-3Z" fill="${color}" ${contorno}/><path d="m-6-8 3-3h6l3 3-3 3h-6Z" fill="#fff" opacity=".42"/><path d="m3-5 3-3v15l-3 3Z" fill="#000" opacity=".28"/>`;
  } else {
    forma = `<path d="M-8 7 0-12 9 6 2 10Z" fill="${color}" ${contorno}/><path d="m0-12 9 18-7 4Z" fill="#000" opacity=".25"/><path d="m-8 7 8-19 2 22Z" fill="#fff" opacity=".12"/>`;
  }
  return numero == null
    ? forma
    : forma +
        `<text class="token" y="${tipo === "disco" ? 0.6 : 4.3}" text-anchor="middle">${numero}</text>`;
}

export function describir(c) {
  const partes = [coordenada(c.i), terrenos[c.terreno]];
  if (c.animal) partes.push("territorio de " + c.animal);
  if (c.estructura) partes.push(c.estructura.tipo + " " + c.estructura.color);
  return partes.join(" · ");
}

function colocar(x, y, escala, dibujo) {
  return `<g transform="translate(${x} ${y}) scale(${escala})">${dibujo}</g>`;
}

function ocupantes(celda, fichas) {
  const piezas = [];
  if (celda.estructura) piezas.push(pieza(celda.estructura.tipo, colores[celda.estructura.color]));
  fichas.forEach((f) =>
    piezas.push(pieza(f.si ? "disco" : "cubo", tintas[f.jugador], f.jugador + 1)),
  );
  const dosFilas = piezas.length > 3;
  const escala = piezas.length < 3 ? 1.06 : 0.82;
  return piezas
    .map((p, i) => {
      const fila = dosFilas && i >= 3 ? 1 : 0;
      const cantidad = dosFilas ? (fila ? piezas.length - 3 : 3) : piezas.length;
      return colocar(
        ((i % 3) - (cantidad - 1) / 2) * (escala * 17),
        dosFilas ? -7 + fila * 15 : 0,
        escala,
        p,
      );
    })
    .join("");
}

// Centros de las cuatro casillas extremas de cada loseta en la fotografía.
const esquinasFoto = [
  [
    [99, 407],
    [554, 442],
    [91, 619],
    [558, 660],
  ],
  [
    [725, 782],
    [1186, 836],
    [733, 1005],
    [1208, 1060],
  ],
  [
    [717, 46],
    [1164, 90],
    [728, 241],
    [1170, 288],
  ],
  [
    [82, 783],
    [554, 840],
    [84, 1003],
    [561, 1059],
  ],
  [
    [718, 410],
    [1179, 455],
    [717, 627],
    [1192, 674],
  ],
  [
    [119, 56],
    [556, 94],
    [114, 248],
    [558, 293],
  ],
];

function textura(c) {
  if (!Number.isInteger(c.local) || !esquinasFoto[c.loseta - 1]) return "";
  const [a, b, d, e] = esquinasFoto[c.loseta - 1];
  const col = Math.floor(c.local / 3),
    u = col / 5;
  const v = (c.local % 3) / 2 + ((col % 2) - u) / 4;
  const [x, y] = [0, 1].map(
    (k) => (1 - v) * ((1 - u) * a[k] + u * b[k]) + v * ((1 - u) * d[k] + u * e[k]),
  );
  const escala = 53 / (((1 - u) * (d[1] - a[1])) / 2 + (u * (e[1] - b[1])) / 2);
  return `<g clip-path="url(#recorte-hex)"><use href="#foto-losetas" transform="rotate(${c.girada ? 180 : 0}) scale(${escala}) translate(${-x} ${-y})"/></g>`;
}

function escapar(texto) {
  return texto.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c],
  );
}

/** @param {any[]} mapa @param {{fichas?: any[], seleccion?: number, posibles?: boolean[] | null, apodos?: string[]}} opciones */
export function dibujar(mapa, { fichas, seleccion = -1, posibles, apodos } = {}) {
  const quien = (j) => apodos?.[j] || nombres[j];
  const alto = Math.sqrt(3) * 28;
  const contenido = mapa
    .map((c) => {
      const f = fichas?.[c.i] || [];
      const col = c.i % 12;
      const fila = Math.floor(c.i / 12);
      const x = 32 + 42 * col;
      const y = 4 + alto * (fila + 0.5 + (col % 2) * 0.5);
      const ocupado = c.estructura || f.length;
      const esOso = c.animal === "oso";
      const animal = c.animal
        ? `<polygon points="${interior}" fill="none" stroke="#fff4dd" stroke-width="2.6"/><polygon points="${interior}" fill="none" stroke="${esOso ? "#272531" : "#d82a34"}" stroke-width="1.8" ${esOso ? 'stroke-dasharray="4 3"' : ""}/>`
        : "";
      const etiqueta = escapar(
        [describir(c), ...f.map((v) => quien(v.jugador) + " " + (v.si ? "disco" : "cubo"))].join(
          ", ",
        ),
      );
      const elegida = c.i === seleccion;
      return `<g transform="translate(${x.toFixed(2)} ${y.toFixed(2)})" role="button" tabindex="${c.i === Math.max(0, seleccion) ? 0 : -1}" data-celda="${c.i}" aria-pressed="${elegida}" aria-label="${etiqueta}">
      <title>${etiqueta}</title><polygon points="${hex}" fill="${fondos[c.terreno]}" stroke="#f7f1e4" stroke-width="1.15"/>
      ${textura(c) || (ocupado ? "" : `<use href="#terreno-${c.terreno}" transform="translate(${(c.i % 3) * 1.3 - 1.3} -2)"/>`)}
      ${animal}${posibles && !posibles[c.i] ? `<polygon points="${hex}" fill="#11242b" class="fuera-pista" opacity=".77"/>` : ""}
      ${elegida ? `<polygon points="${hexagono(26.5)}" fill="none" stroke="#15272b" stroke-width="3.2"/><polygon points="${hexagono(26.5)}" fill="none" stroke="white" stroke-width="1.5"/>` : ""}
      ${ocupantes(c, f)}
      ${c.esquina ? `<text class="num" x="-10" y="-13" text-anchor="middle">${c.loseta}</text>` : ""}
      <text class="coord" y="19" text-anchor="middle">${coordenada(c.i)}</text></g>`;
    })
    .join("");
  return `<svg class="mapa" viewBox="0 0 526 471" aria-label="Mapa de la expedición" role="group" xmlns="http://www.w3.org/2000/svg"><defs><clipPath id="recorte-hex"><polygon points="${hexagono(27.4)}"/></clipPath><image id="foto-losetas" href="/cryptid-losetas.jpg" width="1290" height="1135"/>${motivos}</defs>${contenido}</svg>`;
}
