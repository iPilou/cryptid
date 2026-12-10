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
const motivos = `
  <g id="arbol"><ellipse cx="1" cy="3" rx="3.6" ry="1.3" fill="#17623d"/><path d="M0-6 -3.4 2 .3 3 3.2 1Z" fill="#1e7144"/><path d="M0-6 .3 3 3.2 1Z" fill="#124b35"/></g>
  <g id="terreno-F"><use href="#arbol" x="-10" y="-3"/><use href="#arbol" x="0" y="-6"/><use href="#arbol" x="9" y="-2"/><use href="#arbol" x="-5" y="3"/><use href="#arbol" x="4" y="5"/></g>
  <g id="terreno-M"><path d="m-15 6 8-12 9 10 5-15 10 15-10 3Z" fill="#939a9a"/><path d="m-14 6 8-15 7 12-7 5Z" fill="#677a7c"/><path d="m-6-9 7 12-7 5Z" fill="#475c61"/><path d="m-10-2 4-7 4 7-4-2Z" fill="#f3f4e9"/><path d="m-1 6 8-17 9 17-9 3Z" fill="#718185"/><path d="m7-11 9 17-9 3Z" fill="#526368"/><path d="m3-3 4-8 4 8-4-2Z" fill="#fffdf3"/></g>
  <g id="terreno-D"><path d="m-14 6 5-4 5 3-4 3Z" fill="#e8b337"/><path d="m-3 4 3-10 4-1 3 10-5 3Z" fill="#ecad32"/><path d="M0-6 4-7 7 3 2 6Z" fill="#d58b23"/><path d="m9 6 1-3m2 3 2-2m-26-5 1-2" stroke="#828847" stroke-width="1.3"/></g>
  <g id="isla"><ellipse cy="2.4" rx="7.5" ry="3" fill="#bce3d9"/><path d="m-7 2 3-4 5-2 5 2 1 4-6 2Z" fill="#e0ca8b"/><path d="m-4-2 5-2 4 2-3 2-5 1Z" fill="#a5ad7e"/></g>
  <g id="matorral"><ellipse cy="3" rx="6" ry="2" fill="#37283d"/><path d="m-5 1 2-5 4-2 4 3 1 4-5 2Z" fill="#829a4a"/><path d="m-3-4 4-2 3 2-2 3-6 1Z" fill="#b8bc59"/></g>
  <g id="terreno-A" fill="none" stroke="#bcecf7" stroke-width="1.25" stroke-linecap="round"><path d="M-14 0q3 2 7 0m3-5q3 1.8 7 0m0 11q4 2 8-1"/></g>
  <g id="terreno-P"><path d="m-12 4 5-3 5 3-6 2Zm13-5 5-3 7 3-5 2Z" fill="#776078"/><g stroke="#c3a246" stroke-width="1.1"><path d="m-8 3-1-8m2 8 2-6m12 2-1-7m2 7 2-5"/></g><path d="m-10-6 2 3m13-5 2 3" stroke="#d79759" stroke-width="2"/></g>`;

export function pieza(tipo, color, numero) {
  let forma;
  if (tipo === "disco") {
    const cuerpo = "M-9.2-2.2v6.6a9.2 4.4 0 0 0 18.4 0v-6.6";
    forma = `<path d="${cuerpo}Z" fill="none" stroke="#f7f3e6" stroke-width="4.2" stroke-linejoin="round"/><path d="${cuerpo}Z" fill="${color}" stroke="#101614" stroke-width="1.9" stroke-linejoin="round"/><path d="${cuerpo}Z" fill="#000" opacity=".2"/><path d="M-6.6 4q2.2 2.2 5.4 2" fill="none" stroke="#fff" stroke-width="1.2" opacity=".4"/><ellipse cy="-2.2" rx="9.2" ry="4.6" fill="none" stroke="#f7f3e6" stroke-width="4.2"/><ellipse cy="-2.2" rx="9.2" ry="4.6" fill="${color}" stroke="#101614" stroke-width="1.9"/>`;
  } else if (tipo === "cubo") {
    const cuerpo = "m-8.2-4.6 8.2-3.4 8.2 3.4v10.4L0 9.4l-8.2-3.6Z";
    forma = `<path d="${cuerpo}" fill="none" stroke="#f7f3e6" stroke-width="4.2" stroke-linejoin="round"/><path d="${cuerpo}" fill="${color}" stroke="#101614" stroke-width="1.9" stroke-linejoin="round"/><path d="m-8.2-4.6 8.2 3.4 8.2-3.4-8.2-3.4Z" fill="#fff" opacity=".3"/><path d="M0-1.2 8.2-4.6v10.4L0 9.4Z" fill="#000" opacity=".28"/>`;
  } else if (tipo === "monolito") {
    const cuerpo = "m-7-10 3.4-3.4h7.2l3.4 3.4v18l-4.6 3.6h-6.2l-3.2-3.6Z";
    forma = `<path d="${cuerpo}" fill="none" stroke="#f7f3e6" stroke-width="4.4" stroke-linejoin="round"/><path d="${cuerpo}" fill="${color}" stroke="#101614" stroke-width="2.15" stroke-linejoin="round"/><path d="m-7-10 3.4-3.4h7.2l3.4 3.4-3.4 3.2h-7.2Z" fill="#fff" opacity=".22"/><path d="m3.6-6.6 3.4-3.4v18l-3.4 3.4Z" fill="#000" opacity=".34"/>`;
  } else {
    const cuerpo = "M-10 8 0-15 11 7 2.6 12Z";
    forma = `<path d="${cuerpo}" fill="none" stroke="#f7f3e6" stroke-width="4.4" stroke-linejoin="round"/><path d="${cuerpo}" fill="${color}" stroke="#101614" stroke-width="2.15" stroke-linejoin="round"/><path d="m0-15 11 22-8.4 5Z" fill="#000" opacity=".32"/><path d="m-10 8 10-23 2.4 27Z" fill="#fff" opacity=".16"/>`;
  }
  return numero == null ? forma : forma + `<text class="token" y="${tipo === "disco" ? 0.6 : 4.3}" text-anchor="middle">${numero}</text>`;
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

function senal() {
  return `<g class="senal"><ellipse cx="0" cy="3" rx="6.5" ry="2.5" fill="#070b0c" opacity=".45"/><path d="M0 2C-6.2 1.2-8.4-4.2-8.2-8.4-8-14.2-4.2-18 0-18S8-14.2 8.2-8.4C8.4-4.2 6.2 1.2 0 2Z" fill="#16191d" stroke="#f4efe2" stroke-width="1.15"/><circle cy="-9.2" r="2.1" fill="#f3cb79"/></g>`;
}
function criatura() {
  return `<g class="criatura"><ellipse cx="1" cy="8" rx="11" ry="3.4" fill="#06261c" opacity=".4"/><path d="M-12 5c1-7 6-12 12-14 1 4 1 7-1 10 5-1 9 2 9 6-5 3-13 3-20-2z" fill="#217a48"/><path d="M-2-8c2-5 7-7 11-4-3 1-5 3-6 6" fill="#145c34"/><path d="M6-9c2-4 6-4 7 0-3 0-5 1-6 3" fill="#145c34"/><circle cx="4" cy="-6" r="1.15" fill="#ffe56a"/><circle cx="7.4" cy="-5.6" r="1.15" fill="#ffe56a"/></g>`;
}
function ocupantes(celda, fichas, mostrarCriatura) {
  const discos = [];
  const cubos = [];
  for (const f of fichas) (f.si ? discos : cubos).push(f);
  const partes = [];
  const sombra = `<ellipse cx="1" cy="7" rx="9" ry="2.8" fill="#192827" opacity=".35"/>`;
  const total = fichas.length;
  const escala = total > 4 ? 0.7 : total > 2 ? 0.86 : 1.02;
  const x = celda.estructura ? 6 : 0;
  const pasoDisco = 6.4 * escala;
  const pasoCubo = 9.2 * escala;
  const separacion = discos.length && cubos.length ? 7 * escala : 0;
  const alto = Math.max(0, discos.length - 1) * pasoDisco + cubos.length * pasoCubo + separacion;
  const base = alto / 2;
  if (celda.estructura) {
    partes.push(colocar(-8, 2, 0.7, `${sombra}${pieza(celda.estructura.tipo, colores[celda.estructura.color])}`));
  }
  discos.forEach((f, indice) => {
    partes.push(colocar(x, base - indice * pasoDisco, escala, `${sombra}${pieza("disco", tintas[f.jugador], f.jugador + 1)}`));
  });
  cubos.forEach((f, indice) => {
    const y = base - Math.max(0, discos.length - 1) * pasoDisco - separacion - indice * pasoCubo;
    partes.push(colocar(x, y, escala, `${sombra}${pieza("cubo", tintas[f.jugador], f.jugador + 1)}`));
  });
  if (mostrarCriatura) {
    const y = 4 - Math.max(discos.length, 1) * 5.4 - 6;
    partes.push(colocar(3, y, 0.78, criatura()));
  }
  return partes.join("");
}

const paletas = { F: ["#71b96a", "#36895a"], M: ["#d9d8c8", "#9aa7a7"], A: ["#60c2e8", "#2c91c5"], P: ["#674771", "#392744"], D: ["#ffe578", "#edbc42"] };
const gradientes = Object.entries(paletas).map(([t, [claro, oscuro]]) => `<linearGradient id="tinta-${t}" x2=".8" y2="1" gradientUnits="objectBoundingBox"><stop stop-color="${claro}"/><stop offset="1" stop-color="${oscuro}"/></linearGradient>`).join("");

function paisaje(c, sutil = true) {
  let semilla = 17 + (c.loseta || 1) * 131 + (c.local ?? c.i) * 73;
  const azar = () => (semilla = (Math.imul(1664525, semilla) + 1013904223) >>> 0) / 4294967296;
  const cantidad = { F: 30, M: 7, P: 8, D: 6, A: 10 }[c.terreno];
  const detalles = [];
  const opacidad = sutil ? 0.42 : 1;
  const factor = sutil ? 0.65 : 1;
  for (let i = 0; i < cantidad; i++) {
    const x = azar() * 48 - 24, y = azar() * 42 - 21;
    const escala = ((0.32 + azar() * (c.terreno === "F" ? 0.85 : 0.46)) * factor).toFixed(2);
    const motivo = c.terreno === "F" ? "arbol" : "terreno-" + c.terreno;
    detalles.push({ y, svg: colocar(x.toFixed(1), y.toFixed(1), escala, `<use href="#${motivo}"/>`) });
  }
  if (c.terreno === "P" || (c.terreno === "A" && azar() > 0.55)) {
    const motivo = c.terreno === "P" ? "matorral" : "isla";
    detalles.push({ y: 1, svg: colocar(-7, 1, 0.95 * factor, `<use href="#${motivo}"/>`) });
  }
  return `<g clip-path="url(#recorte-hex)" pointer-events="none" opacity="${opacidad}"><g transform="scale(${c.girada ? -1 : 1} 1)">${detalles.sort((a, b) => a.y - b.y).map((d) => d.svg).join("")}</g></g>`;
}

function encuadre(modo, alto) {
  const verts = Array.from({ length: 6 }, (_, i) => {
    const angulo = (i * Math.PI) / 3;
    return [28 * Math.cos(angulo), 28 * Math.sin(angulo)];
  });
  const m = modo === "2d" ? [1, 0, 0, 1] : [0.985, 0.118, -0.174, 0.67];
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const sumar = (x, y) => {
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  };
  for (let i = 0; i < 108; i++) {
    const col = i % 12;
    const fila = Math.floor(i / 12);
    const x = 32 + 42 * col;
    const y = 4 + alto * (fila + 0.5 + (col % 2) * 0.5);
    const px = modo === "2d" ? x + 40 : 87 + 0.985 * x - 0.174 * y;
    const py = modo === "2d" ? y + 20 : 14 + 0.118 * x + 0.67 * y;
    for (const [hx, hy] of verts) {
      sumar(px + m[0] * hx + m[2] * hy, py + m[1] * hx + m[3] * hy);
      sumar(px + m[0] * (hx + 1) + m[2] * (hy + 4), py + m[1] * (hx + 1) + m[3] * (hy + 4));
    }
    sumar(px - 24, py - 40);
    sumar(px + 24, py + 22);
  }
  const margen = 14;
  const vx = Math.floor(minX - margen);
  const vy = Math.floor(minY - margen);
  return `${vx} ${vy} ${Math.ceil(maxX + margen - vx)} ${Math.ceil(maxY + margen - vy)}`;
}

function escapar(texto) {
  return texto.replace(/[&<>"']/g, (c) => ({
    "&": "\u0026amp;",
    "<": "\u0026lt;",
    ">": "\u0026gt;",
    '"': "\u0026quot;",
    "'": "\u0026#39;",
  })[c]);
}

/** @param {any[]} mapa @param {{fichas?: any[], seleccion?: number, posibles?: boolean[] | null, apodos?: string[], detalles?: boolean, modo?: "2d"|"3d", pista?: boolean[] | null, marca?: number, criatura?: number, tinte?: string | null}} opciones */
export function dibujar(mapa, { fichas, seleccion = -1, posibles, apodos, detalles = true, modo = "3d", pista = null, marca = -1, criatura: nido = -1, tinte = null } = {}) {
  const quien = (j) => apodos?.[j] || nombres[j];
  const alto = Math.sqrt(3) * 28;
  function profundidad(c) {
    const col = c.i % 12;
    return 0.118 * 42 * col + 0.67 * alto * (Math.floor(c.i / 12) + (col % 2) / 2);
  }
  const superficie = modo === "2d" ? "" : "matrix(.985 .118 -.174 .67 0 0)";
  const contenido = [...mapa]
    .sort((a, b) => profundidad(a) - profundidad(b))
    .map((c) => {
      const f = fichas?.[c.i] || [];
      const col = c.i % 12;
      const fila = Math.floor(c.i / 12);
      const x = 32 + 42 * col;
      const y = 4 + alto * (fila + 0.5 + (col % 2) * 0.5);
      const px = modo === "2d" ? x + 40 : 87 + 0.985 * x - 0.174 * y;
      const py = modo === "2d" ? y + 20 : 14 + 0.118 * x + 0.67 * y;
      const atenuada = posibles && !posibles[c.i];
      const esOso = c.animal === "oso";
      const anillo = hexagono(26.6);
      const animal = c.animal
        ? `<polygon points="${anillo}" fill="none" stroke="#fffaf0" stroke-width="4"/><polygon points="${anillo}" fill="none" stroke="${esOso ? "#16130f" : "#d10f1c"}" stroke-width="2.35" ${esOso ? 'stroke-dasharray="5.5 3.4"' : ""}/>`
        : "";
      const etiqueta = escapar([describir(c), ...f.map((v) => quien(v.jugador) + " " + (v.si ? "disco" : "cubo"))].join(", "));
      const elegida = c.i === seleccion;
      const dato = pista ? (pista[c.i] ? "si" : "no") : "";
      const consultada = c.i === marca;
      const anilloSel = hexagono(27.4);
      return `<g transform="translate(${px.toFixed(2)} ${py.toFixed(2)})" role="button" tabindex="${c.i === Math.max(0, seleccion) ? 0 : -1}" data-celda="${c.i}" data-pista="${dato}" aria-pressed="${elegida}" aria-label="${etiqueta}">
      <title>${etiqueta}</title><g transform="${superficie}"><polygon transform="translate(1 4)" points="${hex}" fill="#564b39" stroke="#362f25" stroke-width=".8"/><polygon points="${hex}" fill="url(#tinta-${c.terreno})" stroke="#f7f1e4" stroke-width="1.15"/>
      ${detalles ? paisaje(c, true) : ""}
      ${posibles && posibles[c.i] && tinte === "cubo" ? `<polygon points="${hex}" fill="#f6d48a" class="hueco" opacity=".55"/>` : ""}
      ${atenuada ? `<polygon points="${hex}" fill="#08141a" class="fuera-pista" opacity=".8"/>` : ""}
      ${animal}
      ${elegida || consultada ? `<polygon points="${anilloSel}" fill="${consultada ? "#f6d48a" : "#fff6d2"}" opacity=".42"/><polygon points="${hexagono(26.8)}" fill="none" stroke="#fffdf6" stroke-width="3.6"/><polygon points="${hexagono(30.5)}" fill="none" stroke="#f3cb79" stroke-width="2.2"/>` : ""}
      </g><g opacity="${atenuada ? 0.48 : 1}">${ocupantes(c, f, c.i === nido)}</g>${consultada ? `<g transform="translate(0 -18)">${senal()}</g>` : ""}</g>`;
    })
    .join("");
  return `<svg class="mapa" viewBox="${encuadre(modo, alto)}" aria-label="Mapa de la expedición" role="group" xmlns="http://www.w3.org/2000/svg"><defs><clipPath id="recorte-hex"><polygon points="${hexagono(27.4)}"/></clipPath>${gradientes}${motivos}</defs>${contenido}</svg>`;
}
