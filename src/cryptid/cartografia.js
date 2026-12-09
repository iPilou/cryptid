// @ts-nocheck
import {coordenada, terrenos, colores} from "./mapa.js";
import {nombres} from "./motor.js";
export const tintas = ["#b55248","#3d5cb5","#c4892a","#8a4d86","#2a7f7c"];
const fondos = {F:"#3e9a46",A:"#5aaee0",M:"#c8ccd1",P:"#6a3a88",D:"#efc53a"};

function puntos(r) {
  return Array.from({length:6},(_,k)=>{
    const a=k*Math.PI/3;
    return (r*Math.cos(a)).toFixed(2)+","+(r*Math.sin(a)).toFixed(2);
  }).join(" ");
}

function marca(tipo, color) {
  if (tipo==="menhir") {
    return `<polygon points="-5,-2 -2,-5 2,-5 5,-2 5,2 2,5 -2,5 -5,2" fill="${color}" stroke="#241c16" stroke-width="1.1"/>`;
  }
  return `<path d="M0-6 6 5H-6Z" fill="${color}" stroke="#241c16" stroke-width="1.1"/>`;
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
    let interior = `<polygon points="${puntos(r)}" fill="${fondos[c.terreno]}" stroke="#161410" stroke-width="1.2"/>`;
    if (c.animal === "oso") {
      interior += `<polygon points="${puntos(r-2.1)}" fill="none" stroke="#f7f4ee" stroke-width="5.2"/>`;
      interior += `<polygon points="${puntos(r-2.1)}" fill="none" stroke="#1a140e" stroke-width="3.4" stroke-dasharray="7 4"/>`;
    } else if (c.animal === "puma") {
      interior += `<polygon points="${puntos(r-2.1)}" fill="none" stroke="#e10600" stroke-width="4.4"/>`;
    }
    if (c.estructura) interior += marca(c.estructura.tipo, colores[c.estructura.color]);
    if (c.esquina) {
      interior += `<g transform="translate(-12,-11)"><circle r="6.2" fill="#16120e" stroke="#f6f1e4" stroke-width="1"/><text class="num" y="2.6" text-anchor="middle">${c.loseta}</text></g>`;
    }
    if (!mini) {
      interior += `<text class="coord" y="18" text-anchor="middle">${coordenada(c.i)}</text>`;
      f.forEach(({jugador,si},k)=>{
        const dx=(k-(f.length-1)/2)*15;
        const tinta=tintas[jugador];
        const cuerpo=si
          ? `<circle r="6.2" fill="${tinta}" stroke="#fffaf0" stroke-width="1.4"/>`
          : `<rect x="-5.4" y="-5.4" width="10.8" height="10.8" rx="1.2" fill="${tinta}" stroke="#fffaf0" stroke-width="1.3"/>`;
        interior += `<g transform="translate(${dx},-10)">${cuerpo}<text class="token" y="3" text-anchor="middle">${jugador+1}</text></g>`;
      });
    }
    if (posibles && !posibles[c.i]) interior += `<polygon points="${puntos(r-.6)}" fill="#141210" opacity=".38"/>`;
    if (c.i===seleccion) interior += `<polygon points="${puntos(r-1.6)}" fill="none" stroke="#fffaf2" stroke-width="3.2"/>`;
    const etiqueta = [describir(c),...f.map(v=>nombres[v.jugador]+" "+(v.si?"disco":"cubo"))].join(", ");
    const control = mini?"":`role="button" tabindex="${c.i===Math.max(0,seleccion)?0:-1}" data-celda="${c.i}" aria-label="${etiqueta}"`;
    return `<g transform="translate(${x.toFixed(1)},${y.toFixed(1)})" ${control}><title>${etiqueta}</title>${interior}</g>`;
  }).join("");
  return `<svg class="mapa" viewBox="0 0 526 472" aria-label="Mapa hexagonal de la expedición" role="${mini?"img":"group"}" xmlns="http://www.w3.org/2000/svg">${contenido}</svg>`;
}
