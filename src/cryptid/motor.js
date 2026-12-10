// @ts-nocheck
import {configurarMesa, dificultades} from "./config.js";
import {crearEnigma, coordenada} from "./mapa.js";

export const nombres = ["Tú","Vega","Darwin","Lince","Atlas"];
function apodo(s, j) {
  return (s.apodos && s.apodos[j]) || nombres[j];
}
export function nuevaPartida(rivales, dificultad, avanzada, rng = Math.random, id) {
  if (!dificultades.includes(dificultad)) throw new RangeError("Nivel de dificultad desconocido.");
  const enigma = id != null
    ? crearEnigma(0, false, rng, id)
    : crearEnigma(configurarMesa(rivales, dificultad).jugadores.length, avanzada, rng);
  if (!enigma) return null;
  const n = enigma.n;
  const turno = Math.floor(rng()*n);
  return {mapa:enigma.mapa, catalogo:enigma.catalogo, pistas:enigma.pistas, escenario:enigma.escenario,
    n, dificultad, avanzada:enigma.avanzada, turno, fase:"inicio", apertura:0, ronda:1,
    fichas:enigma.mapa.map(()=>[]), historial:[`Escenario ${enigma.escenario}.`], busqueda:null, victoria:null, primero:turno};
}
// Recarga la ficha del escenario desde el catálogo actual, conservando las jugadas compatibles.
export function recuperarPartida(copia) {
  if (!Number.isInteger(copia?.escenario)) return null;
  const enigma = crearEnigma(0, false, Math.random, copia.escenario);
  if (!enigma || !Array.isArray(copia.fichas) || copia.fichas.length !== 108 ||
      copia.n !== enigma.n || !Array.isArray(copia.pistas) ||
      !enigma.pistas.every((p, j) => copia.pistas[j] === p)) return null;
  const compatibles = copia.fichas.every((fichas, i) => Array.isArray(fichas) &&
    fichas.every(f => enigma.catalogo[enigma.pistas[f?.jugador]]?.si[i] === f?.si && typeof f?.si === "boolean"));
  return compatibles ? { ...copia, ...enigma } : null;
}

export function libres(s, jugador, si) {
  const pista = s.catalogo[s.pistas[jugador]];
  return s.mapa.filter(({i})=>pista.si[i] === si && disponible(s,i,jugador)).map(c=>c.i);
}
export function disponible(s,i,jugador) {
  return Number.isInteger(i) && i>=0 && i<s.mapa.length &&
    !s.fichas[i].some(f=>!f.si || f.jugador === jugador);
}
function colocar(s,i,jugador,si) {
  if (!disponible(s,i,jugador) || s.catalogo[s.pistas[jugador]].si[i] !== si) throw Error("Ficha incompatible");
  s.fichas[i].push({jugador,si});
}
function siguiente(s) {
  s.turno = (s.turno+1)%s.n;
  if (s.turno === s.primero && s.fase !== "inicio") s.ronda++;
  s.fase = "turno";
  s.busqueda = null;
}
function compensar(s) {
  s.fase = "cubo";
  if (!libres(s,s.turno,false).length) {
    s.historial.push("Sin casillas legales para el cubo adicional.");
    siguiente(s);
  }
}
function resolverBusqueda(s) {
  const i = s.busqueda;
  for (let paso = 1; paso < s.n; paso++) {
    const j = (s.turno+paso)%s.n;
    if (s.fichas[i].some(f=>f.jugador===j)) continue;
    const si = s.catalogo[s.pistas[j]].si[i];
    colocar(s,i,j,si);
    s.historial.push(`${apodo(s, j)} · ${si?"disco":"cubo"} en ${coordenada(i)}.`);
    if (!si) return compensar(s);
  }
  s.victoria = s.turno;
  s.fase = "fin";
  s.historial.push(`Hábitat descubierto en ${coordenada(i)}.`);
}
export function jugar(s, movimiento) {
  const {tipo,i,jugador} = movimiento;
  const j = s.turno;
  const miPista = s.catalogo[s.pistas[j]];
  if (tipo==="cubo" && ["inicio","cubo"].includes(s.fase)) {
    colocar(s,i,j,false);
    s.historial.push(`${apodo(s, j)} · cubo en ${coordenada(i)}.`);
    if (s.fase==="inicio") {
      s.apertura++;
      s.turno=(j+1)%s.n;
      if (s.apertura===2*s.n) s.fase="turno";
    } else siguiente(s);
    return;
  }
  if (tipo==="disco" && s.fase==="disco") {
    colocar(s,i,j,true);
    s.historial.push(`${apodo(s, j)} · disco adicional en ${coordenada(i)}.`);
    return resolverBusqueda(s);
  }
  if (s.fase!=="turno") throw Error("Acción fuera de turno");
  if (tipo==="preguntar" && Number.isInteger(jugador) && jugador>=0 && jugador<s.n && jugador!==j && disponible(s,i,jugador)) {
    const si = s.catalogo[s.pistas[jugador]].si[i];
    colocar(s,i,jugador,si);
    s.historial.push(`${apodo(s, j)} → ${apodo(s, jugador)} en ${coordenada(i)} · ${si?"sí, disco":"no, cubo"}.`);
    return si ? siguiente(s) : compensar(s);
  }
  if (tipo==="buscar" && miPista.si[i] && !s.fichas[i].some(f=>!f.si)) {
    s.busqueda = i;
    s.historial.push(`${apodo(s, j)} inicia una búsqueda en ${coordenada(i)}.`);
    if (disponible(s,i,j)) colocar(s,i,j,true);
    else if (libres(s,j,true).length) { s.fase="disco"; return; }
    return resolverBusqueda(s);
  }
  throw Error("Movimiento no disponible");
}
// La estrategia solo recibe la información visible desde su asiento.
export function vista(s,j) {
  return {mapa:s.mapa, catalogo:s.catalogo, propia:s.pistas[j], fichas:s.fichas,
    n:s.n, yo:j, fase:s.fase, dificultad:s.dificultad};
}
