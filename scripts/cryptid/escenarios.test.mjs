import assert from "node:assert/strict";
import test from "node:test";
import { escenarios } from "../../src/cryptid/escenarios.js";
import { crearEnigma } from "../../src/cryptid/mapa.js";
import { nuevaPartida, recuperarPartida } from "../../src/cryptid/motor.js";

test("las 6000 filas de Setups tienen como único hábitat la solución de Numbers", () => {
  const grupos = new Map();
  assert.equal(escenarios.length, 6000);
  for (const [indice, [id, modo, jugadores, , , , , solucion]] of escenarios.entries()) {
    assert.equal(id, indice + 1);
    const { mapa, catalogo, pistas } = crearEnigma(jugadores, Boolean(modo), Math.random, id);
    const habitats = mapa.filter(c => pistas.every(p => catalogo[p].si[c.i]));
    assert.deepEqual(habitats.map(c => c.i), [solucion], `Escenario ${id}`);
    const grupo = `${modo}/${jugadores}`;
    grupos.set(grupo, (grupos.get(grupo) || 0) + 1);
  }
  for (const modo of [0, 1]) for (const jugadores of [3, 4, 5]) {
    assert.equal(grupos.get(`${modo}/${jugadores}`), 1000);
  }
});

test("un número ajeno al catálogo nunca inicia una partida aleatoria", () => {
  for (const id of [0, -1, 6001, 8.5]) assert.equal(nuevaPartida(2, "media", false, Math.random, id), null);
});

test("la reanudación reconstruye el mapa original y comprueba las fichas", () => {
  const partida = nuevaPartida(2, "media", false, Math.random, 8);
  const celda = partida.mapa[0];
  const terreno = celda.terreno;
  celda.terreno = "?";
  assert.equal(recuperarPartida(partida).mapa[0].terreno, terreno);
  partida.fichas[0].push({ jugador: 0, si: !partida.catalogo[partida.pistas[0]].si[0] });
  assert.equal(recuperarPartida(partida), null);
});
