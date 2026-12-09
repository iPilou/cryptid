// @ts-nocheck
import {coordenada, terrenos, colores} from "./mapa.js";
import {nombres} from "./motor.js";
export const tintas = ["#a93d34","#3449ad","#c57602","#8e3880","#087275"];
const fondos = {F:"#769568",A:"#72adbb",M:"#b3a995",P:"#a68ba3",D:"#e4c16e"};
const ilustraciones = {
  F:'<path d="M-11 5l4-9 4 9m-4-3v6M1 4l5-12 5 12m-5-3v7" />',
  A:'<path d="M-14-2q4 3 8 0t8 0t8 0M-8 4q4 3 8 0t8 0"/>',
  M:'<path d="M-13 6l8-13 7 11m-10-6 3 1 2-1M-1 6l6-10 8 10"/>',
  P:'<path d="M-13 6q6-2 12 0t13 0M-6 3v-8m0 7-4-5m10 5 3-10m1 11 4-5"/>',
  D:'<path d="M-13 4q7-7 13-2t13-2M-6 7q6-2 10 0" />'
};
function puntos(r) {
  return Array.from({length:6},(_,k)=>{
    const a=k*Math.PI/3;
    return (r*Math.cos(a)).toFixed(2)+","+(r*Math.sin(a)).toFixed(2);
  }).join(" ");
}
export function describir(c) {
  const partes = [coordenada(c.i),terrenos[c.terreno]];
  if (c.animal) partes.push("territorio de "+c.animal);
  if (c.estructura) partes.push(c.estructura.tipo+" de color "+c.estructura.color);
  return partes.join(" · ");
}
export function dibujar(mapa, {fichas,seleccion=-1,posibles,mini=false}={}) {
  const r = 28, h = Math.sqrt(3)*r;
  const defs = Object.entries(ilustraciones).map(([k,forma])=>`<g id="tr-${k}" fill="none" stroke="#283726" stroke-opacity=".5" stroke-width="1.25" stroke-linecap="round" stroke-linejoin="round">${forma}</g>`).join("");
  const contenido = mapa.map(c=>{
    const f=fichas?.[c.i] || [];
    const x=r+1.5*r*(c.i%12)+3, y=h*(0.5+Math.floor(c.i/12)+(c.i%2)*0.5)+3;
    let interior = `<polygon points="${puntos(r)}" fill="${fondos[c.terreno]}" stroke="#f4e9cf" stroke-width="1.25"/><use href="#tr-${c.terreno}" y="-3"/>`;
    if (c.animal) interior += `<polygon points="${puntos(r-3)}" fill="none" stroke="${c.animal==="oso"?"#342f28":"#9d362c"}" stroke-width="2.1" ${c.animal==="oso"?'stroke-dasharray="4 2"':""}/>`;
    if (c.estructura) {
      const tipo=c.estructura.tipo;
      interior+=`<g transform="translate(0,-5)" fill="${colores[c.estructura.color]}" stroke="#2f322d" stroke-width="1.7">${tipo==="menhir"?'<polygon points="-4,-8 4,-8 8,-4 8,4 4,8 -4,8 -8,4 -8,-4"/>':'<path d="M0-9 10 8H-10Z"/>'}</g>`;
    }
    if (!mini) {
      interior+=`<text class="coord" y="13" text-anchor="middle">${coordenada(c.i)}</text>`;
      f.forEach(({jugador,si},k)=>{
        const dx=(k-(f.length-1)/2)*8.5;
        interior+=`<g transform="translate(${dx},-15)" fill="${tintas[jugador]}" stroke="#fffae8" stroke-width="1.2">${si?'<circle r="5.6"/>':'<rect x="-5.5" y="-5.5" width="11" height="11"/>'}<text class="token" y="2.4" text-anchor="middle">${jugador+1}</text></g>`;
      });
    }
    if (posibles && !posibles[c.i]) interior+=`<polygon points="${puntos(r-1)}" fill="#342e24" opacity=".38"/>`;
    if (c.i===seleccion) interior+=`<polygon points="${puntos(r-2)}" fill="none" stroke="#fffef0" stroke-width="5"/><polygon points="${puntos(r-4)}" fill="none" stroke="#202a22" stroke-width="2.4"/>`;
    const etiqueta = [describir(c),...f.map(v=>nombres[v.jugador]+" "+(v.si?"disco":"cubo"))].join(", ");
    const control = mini?"":`role="button" tabindex="${c.i===Math.max(0,seleccion)?0:-1}" data-celda="${c.i}" aria-label="${etiqueta}"`;
    return `<g transform="translate(${x},${y})" ${control}><title>${etiqueta}</title>${interior}</g>`;
  }).join("");
  return `<svg class="mapa" viewBox="0 0 524 469" aria-label="Mapa hexagonal de la expedición" role="${mini?"img":"group"}" xmlns="http://www.w3.org/2000/svg"><defs>${defs}</defs>${contenido}</svg>`;
}
