// @ts-nocheck
import {coordenada, terrenos, colores} from "./mapa.js";
import {nombres} from "./motor.js";
export const tintas = ["#c64538","#3a56c8","#e09212","#9a3d8c","#0e8a86"];
const fondos = {F:"#2f9a3e",A:"#4eb4ee",M:"#c5c9d0",P:"#5a2d88",D:"#f0c22e"};

function puntos(r) {
  return Array.from({length:6},(_,k)=>{
    const a=k*Math.PI/3;
    return (r*Math.cos(a)).toFixed(2)+","+(r*Math.sin(a)).toFixed(2);
  }).join(" ");
}

function bosque() {
  const copas = [[-11,-7,6.2],[0,-9,7.2],[10,-5,6],[ -12,4,5.4],[1,2,6.6],[11,4,5.2],[-5,11,5],[7,12,4.6]];
  return copas.map(([x,y,r])=>`<circle cx="${x}" cy="${y}" r="${r}" fill="#145c28"/><circle cx="${(x-1.4).toFixed(1)}" cy="${(y-1.6).toFixed(1)}" r="${(r*0.42).toFixed(1)}" fill="#8ed36a"/>`).join("");
}
function agua() {
  return `<path d="M-18 0q4.5 2.4 9 0t9 0t9 0t9 0" fill="none" stroke="#eef8ff" stroke-width="1.6" opacity=".85"/><path d="M-18 7q4.5 2.4 9 0t9 0t9 0t9 0" fill="none" stroke="#d7f1ff" stroke-width="1.5" opacity=".7"/><ellipse cx="-7" cy="1" rx="5.2" ry="3.1" fill="#e4c15e"/><ellipse cx="-7" cy="0" rx="2.3" ry="1.2" fill="#f6e7a4"/><ellipse cx="9" cy="9" rx="3.6" ry="2.2" fill="#d7b252"/>`;
}
function montana() {
  return `<path d="M-15 11 L-5 -9 L3 11Z" fill="#8d949d"/><path d="M-5 -9 L-2 -3 L-8 -3Z" fill="#f7fbff"/><path d="M-1 11 L9 -12 L17 11Z" fill="#6d747d"/><path d="M9 -12 L12 -5 L6 -5Z" fill="#fff"/><path d="M-7 11 L3 -1 L9 11Z" fill="#aeb4bc"/>`;
}
function pantano() {
  return `<ellipse cx="-3" cy="5" rx="11" ry="5.2" fill="#2c1248" opacity=".55"/><path d="M-13 9 L-8 -7 L-3 9Z" fill="#1d0e2e"/><circle cx="-8" cy="-7" r="3.3" fill="#6b4524"/><path d="M5 10 L9 -9 L13 10Z" fill="#160a24"/><circle cx="9" cy="-9" r="3.5" fill="#7a5230"/><path d="M-1 7q7-3 13 1" fill="none" stroke="#6a4124" stroke-width="2.3" stroke-linecap="round"/>`;
}
function desierto() {
  return `<path d="M-17 3q8-8 16 0t16 0" fill="none" stroke="#c89012" stroke-width="2.2"/><path d="M-15 10q8-6 14 0" fill="none" stroke="#b47c0c" stroke-width="2"/><path d="M-3 7V-8M-3-2h4M-3-5h2.4" fill="none" stroke="#1f6b34" stroke-width="1.9" stroke-linecap="round"/><path d="M8 8V-3M8 1h3.2M8-1h2" fill="none" stroke="#18602c" stroke-width="1.7" stroke-linecap="round"/><ellipse cx="-10" cy="8" rx="2.6" ry="1.7" fill="#c47a28"/>`;
}
const motivos = {F:bosque, A:agua, M:montana, P:pantano, D:desierto};

function menhir(color) {
  const piedras = Array.from({length:6},(_,k)=>{
    const a=-Math.PI/2+k*Math.PI/3;
    const x=Math.cos(a)*7, y=Math.sin(a)*7;
    const g=(a*180/Math.PI+90).toFixed(1);
    return `<rect x="${(x-1.7).toFixed(2)}" y="${(y-3.4).toFixed(2)}" width="3.4" height="6.8" rx="1.1" transform="rotate(${g} ${x.toFixed(2)} ${y.toFixed(2)})" fill="#f3efe6" stroke="#241c16" stroke-width=".8"/>`;
  }).join("");
  return `<g filter="url(#sombra)">${piedras}<circle r="2.6" fill="${color}" stroke="#241c16" stroke-width=".9"/></g>`;
}
function cabana(color) {
  return `<g filter="url(#sombra)"><path d="M0-12 12-1v10H-12V-1Z" fill="${color}" stroke="#241c16" stroke-width="1.15"/><path d="M0-12 12-1H-12Z" fill="#6a3b20" stroke="#241c16" stroke-width=".8"/><rect x="-2.3" y="2" width="4.6" height="7" fill="#1a120c"/><rect x="3.4" y="0" width="3.1" height="3.1" fill="#d7ebf8" stroke="#241c16" stroke-width=".5"/></g>`;
}
function huella(tipo) {
  if (tipo==="oso") {
    return `<g transform="translate(-13,11)"><ellipse cx="0" cy="1.6" rx="3.3" ry="2.6" fill="#1a120e"/><circle cx="-2.5" cy="-2.2" r="1.15" fill="#1a120e"/><circle cx="0" cy="-2.9" r="1.15" fill="#1a120e"/><circle cx="2.5" cy="-2.2" r="1.15" fill="#1a120e"/></g>`;
  }
  return `<g transform="translate(13,11)"><ellipse cx="0" cy="1.7" rx="2.3" ry="2.1" fill="#d24a28"/><circle cx="-2.2" cy="-1.5" r=".9" fill="#d24a28"/><circle cx="-.5" cy="-2.5" r=".9" fill="#d24a28"/><circle cx="1.3" cy="-2.2" r=".9" fill="#d24a28"/><circle cx="2.3" cy="-1" r=".85" fill="#d24a28"/></g>`;
}
function pieza(jugador, si, dx) {
  const tinta = tintas[jugador];
  const cuerpo = si
    ? `<circle r="7.4" fill="${tinta}" stroke="#fff8ea" stroke-width="1.7"/><ellipse cx="-1.6" cy="-2.4" rx="3.1" ry="1.7" fill="#fff" opacity=".38"/>`
    : `<rect x="-6.4" y="-6.4" width="12.8" height="12.8" rx="1.5" fill="${tinta}" stroke="#fff8ea" stroke-width="1.5"/><path d="M-6.4-6.4-3.6-3.6h7.2l2.8-2.8z" fill="#fff" opacity=".3"/>`;
  return `<g transform="translate(${dx},-12)" filter="url(#sombra)">${cuerpo}<text class="token" y="3.2" text-anchor="middle">${jugador+1}</text></g>`;
}

export function describir(c) {
  const partes = [coordenada(c.i),terrenos[c.terreno]];
  if (c.animal) partes.push("territorio de "+c.animal);
  if (c.estructura) partes.push(c.estructura.tipo+" de color "+c.estructura.color);
  return partes.join(" · ");
}

export function dibujar(mapa, {fichas,seleccion=-1,posibles,mini=false}={}) {
  const r = 28, h = Math.sqrt(3)*r;
  const contenido = mapa.map(c=>{
    const f=fichas?.[c.i] || [];
    const x=r+1.5*r*(c.i%12)+4, y=h*(0.5+Math.floor(c.i/12)+(c.i%2)*0.5)+4;
    let interior = `<polygon points="${puntos(r)}" fill="${fondos[c.terreno]}" stroke="#f6f1e4" stroke-width="1.7"/>${motivos[c.terreno]()}`;
    if (c.animal && !c.estructura) {
      const oso = c.animal==="oso";
      interior += `<polygon points="${puntos(r-2.5)}" fill="none" stroke="${oso?"#f6f1e6":"#e24b2c"}" stroke-width="2.7" ${oso?'stroke-dasharray="5 3"':""}/>`;
    }
    if (c.estructura) {
      const tinta = colores[c.estructura.color];
      interior += `<polygon points="${puntos(r-2.2)}" fill="none" stroke="${tinta}" stroke-width="3.6"/>`;
      if (c.estructura.color==="blanco" || c.estructura.color==="negro") {
        interior += `<polygon points="${puntos(r-4.4)}" fill="none" stroke="${c.estructura.color==="blanco"?"#241c16":"#f4efe4"}" stroke-width="1.15"/>`;
      }
      interior += `<g transform="translate(0,1)">${c.estructura.tipo==="menhir"?menhir(tinta):cabana(tinta)}</g>`;
    }
    if (c.animal) interior += huella(c.animal);
    if (!mini) {
      interior += `<text class="coord" y="16" text-anchor="middle">${coordenada(c.i)}</text>`;
      f.forEach(({jugador,si},k)=>{
        interior += pieza(jugador, si, (k-(f.length-1)/2)*16);
      });
    }
    if (posibles && !posibles[c.i]) interior += `<polygon points="${puntos(r-.8)}" fill="#120e0c" opacity=".42"/>`;
    if (c.i===seleccion) interior += `<polygon points="${puntos(r-2)}" fill="none" stroke="#fffef6" stroke-width="5"/><polygon points="${puntos(r-4.2)}" fill="none" stroke="#1c1610" stroke-width="2.2"/>`;
    const etiqueta = [describir(c),...f.map(v=>nombres[v.jugador]+" "+(v.si?"disco":"cubo"))].join(", ");
    const control = mini?"":`role="button" tabindex="${c.i===Math.max(0,seleccion)?0:-1}" data-celda="${c.i}" aria-label="${etiqueta}"`;
    return `<g transform="translate(${x.toFixed(1)},${y.toFixed(1)})" ${control}><title>${etiqueta}</title>${interior}</g>`;
  }).join("");
  return `<svg class="mapa" viewBox="0 0 526 472" aria-label="Mapa hexagonal de la expedición" role="${mini?"img":"group"}" xmlns="http://www.w3.org/2000/svg"><defs><filter id="sombra" x="-50%" y="-50%" width="200%" height="200%"><feDropShadow dx="0" dy="1.1" stdDeviation=".7" flood-color="#1a120c" flood-opacity=".5"/></filter></defs>${contenido}</svg>`;
}
