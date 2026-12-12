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
    fichas:enigma.mapa.map(()=>[]), historial:[`Escenario ${enigma.escenario}.`], busqueda:null, victoria:null, consulta:null, primero:turno};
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
function debeFrenar(frenar, jugador) {
  if (frenar == null) return false;
  return Array.isArray(frenar) ? frenar.includes(jugador) : frenar === jugador;
}
function resolverBusqueda(s, frenar) {
  const i = s.busqueda;
  for (let paso = 1; paso < s.n; paso++) {
    const j = (s.turno + paso) % s.n;
    if (s.fichas[i].some((f) => f.jugador === j)) continue;
    if (debeFrenar(frenar, j)) {
      s.fase = "confirma";
      s.consulta = { jugador: j, i, de: s.turno };
      s.historial.push(`${apodo(s, s.turno)} pregunta a ${apodo(s, j)} en la búsqueda de ${coordenada(i)}.`);
      return;
    }
    const si = s.catalogo[s.pistas[j]].si[i];
    colocar(s, i, j, si);
    s.historial.push(`${apodo(s, j)} responde a la búsqueda en ${coordenada(i)} · ${si ? "sí, disco" : "no, cubo"}.`);
    if (!si) return compensar(s);
  }
  s.victoria = s.turno;
  s.fase = "fin";
  s.consulta = null;
  s.historial.push(`Hábitat descubierto en ${coordenada(i)} · ronda ${s.ronda}.`);
}
export function jugar(s, movimiento, opciones = {}) {
  const { tipo, i, jugador } = movimiento;
  const frenar = opciones.frenar ?? null;
  const j = s.turno;
  const miPista = s.catalogo[s.pistas[j]];
  if (tipo === "confirmar" && s.fase === "confirma" && s.consulta) {
    const espera = s.consulta;
    const si = s.catalogo[s.pistas[espera.jugador]].si[espera.i];
    const busqueda = s.busqueda != null && s.turno === espera.de;
    colocar(s, espera.i, espera.jugador, si);
    s.historial.push(
      busqueda
        ? `${apodo(s, espera.jugador)} responde a la búsqueda en ${coordenada(espera.i)} · ${si ? "sí, disco" : "no, cubo"}.`
        : `${apodo(s, espera.jugador)} responde a la pregunta en ${coordenada(espera.i)} · ${si ? "sí, disco" : "no, cubo"}.`,
    );
    s.consulta = null;
    if (busqueda) {
      if (!si) return compensar(s);
      return resolverBusqueda(s, frenar);
    }
    return si ? siguiente(s) : compensar(s);
  }
  if (tipo === "cubo" && ["inicio", "cubo"].includes(s.fase)) {
    colocar(s,i,j,false);
    s.historial.push(
      s.fase === "inicio"
        ? `${apodo(s, j)} descarta con un cubo en ${coordenada(i)}.`
        : s.busqueda != null
          ? `${apodo(s, j)} pone un cubo por la búsqueda fallida en ${coordenada(i)}.`
          : `${apodo(s, j)} pone un cubo por la pregunta fallida en ${coordenada(i)}.`,
    );
    if (s.fase==="inicio") {
      s.apertura++;
      s.turno=(j+1)%s.n;
      if (s.apertura===2*s.n) s.fase="turno";
    } else siguiente(s);
    return;
  }
  if (tipo==="disco" && s.fase==="disco") {
    colocar(s,i,j,true);
    s.historial.push(`${apodo(s, j)} coloca el disco de la búsqueda en ${coordenada(i)}.`);
    return resolverBusqueda(s, frenar);
  }
  if (s.fase!=="turno") throw Error("Acción fuera de turno");
  if (tipo==="preguntar" && Number.isInteger(jugador) && jugador>=0 && jugador<s.n && jugador!==j && disponible(s,i,jugador)) {
    if (debeFrenar(frenar, jugador)) {
      s.fase = "confirma";
      s.consulta = { jugador, i, de: j };
      s.historial.push(`${apodo(s, j)} pregunta a ${apodo(s, jugador)} en ${coordenada(i)}.`);
      return;
    }
    const si = s.catalogo[s.pistas[jugador]].si[i];
    colocar(s,i,jugador,si);
    s.historial.push(`${apodo(s, j)} pregunta a ${apodo(s, jugador)} en ${coordenada(i)} · ${si ? "sí, disco" : "no, cubo"}.`);
    return si ? siguiente(s) : compensar(s);
  }
  if (tipo==="buscar" && miPista.si[i] && !s.fichas[i].some(f=>!f.si)) {
    s.busqueda = i;
    s.historial.push(`${apodo(s, j)} busca en ${coordenada(i)}.`);
    if (disponible(s,i,j)) colocar(s,i,j,true);
    else if (libres(s,j,true).length) { s.fase="disco"; return; }
    return resolverBusqueda(s, frenar);
  }
  throw Error("Movimiento no disponible");
}
// La estrategia solo recibe la información visible desde su asiento.
export function vista(s,j) {
  return {mapa:s.mapa, catalogo:s.catalogo, propia:s.pistas[j], fichas:s.fichas,
    n:s.n, yo:j, fase:s.fase, dificultad:s.dificultad};
}
