// La partida vive en la base de datos. Cada ficha solo recibe su propia pista.
import { randomBytes } from "node:crypto";
import { getSql, type Sql } from "@/lib/db";
import { codigoMesa } from "./codigo.js";
import { coloresJugador } from "./colores-jugador.js";
import { crearEnigma } from "./mapa.js";
import { jugar } from "./motor.js";

export { coloresJugador };

const globalRef = globalThis as typeof globalThis & { __cryptidMesaSchema__?: Promise<void> };

function ensure(sql: Sql): Promise<void> {
  globalRef.__cryptidMesaSchema__ ??= (async () => {
    await sql.query(
      `CREATE TABLE IF NOT EXISTS cryptid_mesas (
         codigo TEXT PRIMARY KEY,
         secreto TEXT NOT NULL,
         actualizada TIMESTAMPTZ NOT NULL DEFAULT now()
       )`,
    );
    await sql.query(
      `CREATE TABLE IF NOT EXISTS cryptid_fichas (
         ficha TEXT PRIMARY KEY,
         codigo TEXT NOT NULL,
         color INT NOT NULL,
         UNIQUE (codigo, color)
       )`,
    );
  })().catch((error) => {
    globalRef.__cryptidMesaSchema__ = undefined;
    throw error;
  });
  return globalRef.__cryptidMesaSchema__;
}

function fallo(mensaje: string): never {
  const error = new Error(mensaje) as Error & { status?: number };
  error.status = 400;
  throw error;
}

function publicar(partida: Record<string, unknown>, asientos: unknown[]) {
  const mapa = (partida.mapa as Array<Record<string, unknown>>).map((celda) => ({
    i: celda.i,
    terreno: celda.terreno,
    animal: celda.animal,
    estructura: celda.estructura ?? null,
    loseta: celda.loseta,
    esquina: celda.esquina,
  }));
  const fin = partida.fase === "fin";
  const pistas = partida.pistas as number[];
  const catalogo = partida.catalogo as Array<{ texto: string }>;
  return {
    n: partida.n,
    escenario: partida.escenario,
    avanzada: partida.avanzada,
    turno: partida.turno,
    fase: partida.fase,
    apertura: partida.apertura,
    ronda: partida.ronda,
    busqueda: partida.busqueda,
    victoria: fin ? partida.victoria : null,
    historial: partida.historial,
    fichas: partida.fichas,
    mapa,
    asientos,
    apodos: partida.apodos,
    completa: asientos.every((asiento) => (asiento as { ocupado: boolean }).ocupado),
    pistasFin: fin ? pistas.map((indice) => catalogo[indice].texto) : null,
  };
}

async function asientosDe(sql: Sql, codigo: string, n: number) {
  const filas = await sql.query<{ color: number }>(
    `SELECT color FROM cryptid_fichas WHERE codigo = $1`,
    [codigo],
  );
  const ocupados = new Set(filas.map((fila) => Number(fila.color)));
  return Array.from({ length: n }, (_, color) => ({
    color,
    nombre: coloresJugador[color].nombre,
    tinta: coloresJugador[color].tinta,
    ocupado: ocupados.has(color),
  }));
}

async function leer(sql: Sql, codigo: string) {
  const filas = await sql.query<{ secreto: string }>(
    `SELECT secreto FROM cryptid_mesas WHERE codigo = $1`,
    [codigo],
  );
  if (!filas[0]) fallo("No hay ninguna mesa con ese nombre.");
  return JSON.parse(filas[0].secreto);
}

async function guardar(sql: Sql, codigo: string, partida: unknown) {
  await sql.query(`UPDATE cryptid_mesas SET secreto = $2, actualizada = now() WHERE codigo = $1`, [
    codigo,
    JSON.stringify(partida),
  ]);
}

function respuesta(partida: Record<string, unknown>, asientos: unknown[], yo: number | null, ficha: string | null) {
  const pista = yo === null
    ? null
    : (() => {
        const indice = (partida.pistas as number[])[yo];
        const carta = (partida.catalogo as Array<{ texto: string; negativa?: boolean }>)[indice];
        return { texto: carta.texto, negativa: Boolean(carta.negativa) };
      })();
  return { codigo: partida.codigo, yo, ficha, pista, publica: yo === null ? null : publicar(partida, asientos), asientos };
}

function nueva(plazas: number, avanzada: boolean, escenario?: number) {
  const enigma = crearEnigma(plazas, avanzada, Math.random, escenario || undefined);
  if (!enigma) fallo("Ese número no está entre los escenarios verificados.");
  const primero = Math.floor(Math.random() * enigma.n);
  return {
    mapa: enigma.mapa,
    catalogo: enigma.catalogo,
    pistas: enigma.pistas,
    escenario: enigma.escenario,
    n: enigma.n,
    avanzada: enigma.avanzada,
    dificultad: "media",
    turno: primero,
    fase: "inicio",
    apertura: 0,
    ronda: 1,
    fichas: enigma.mapa.map(() => []),
    historial: [`Escenario ${enigma.escenario}.`],
    busqueda: null,
    victoria: null,
    primero,
    apodos: coloresJugador.slice(0, enigma.n).map((color) => color.nombre),
  };
}

export async function abrirMesa(entrada: { nombre?: string; plazas?: number; avanzada?: boolean; escenario?: number }) {
  const codigo = codigoMesa(entrada.nombre);
  if (!codigo) fallo("El nombre necesita al menos 3 letras o números.");
  const plazas = Number(entrada.plazas);
  if (![3, 4, 5].includes(plazas)) fallo("La mesa es de 3, 4 o 5 jugadores.");
  const sql = await getSql();
  await ensure(sql);
  const existente = await sql.query<{ secreto: string }>(`SELECT secreto FROM cryptid_mesas WHERE codigo = $1`, [codigo]);
  if (existente[0]) {
    const partida = JSON.parse(existente[0].secreto);
    if (partida.fase !== "fin") {
      partida.codigo = codigo;
      const asientos = await asientosDe(sql, codigo, partida.n);
      return { ...respuesta(partida, asientos, null, null), codigo, abierta: false };
    }
    await sql.query(`DELETE FROM cryptid_fichas WHERE codigo = $1`, [codigo]);
  }
  const partida = nueva(plazas, Boolean(entrada.avanzada), entrada.escenario ? Number(entrada.escenario) : undefined);
  await sql.query(
    `INSERT INTO cryptid_mesas (codigo, secreto) VALUES ($1, $2)
     ON CONFLICT (codigo) DO UPDATE SET secreto = EXCLUDED.secreto, actualizada = now()`,
    [codigo, JSON.stringify(partida)],
  );
  const asientos = await asientosDe(sql, codigo, partida.n);
  return { ...respuesta({ ...partida, codigo }, asientos, null, null), codigo, abierta: true };
}

export async function entrarMesa(codigoEntrada: string) {
  const codigo = codigoMesa(codigoEntrada);
  if (!codigo) fallo("Ese nombre de mesa no vale.");
  const sql = await getSql();
  await ensure(sql);
  const partida = await leer(sql, codigo);
  partida.codigo = codigo;
  const asientos = await asientosDe(sql, codigo, partida.n);
  return { ...respuesta(partida, asientos, null, null), codigo };
}

async function colorDe(sql: Sql, codigo: string, ficha: string) {
  const filas = await sql.query<{ color: number }>(
    `SELECT color FROM cryptid_fichas WHERE ficha = $1 AND codigo = $2`,
    [ficha, codigo],
  );
  if (!filas[0]) fallo("Esta entrada no es de esta mesa.");
  return Number(filas[0].color);
}

export async function sentar(entrada: { codigo?: string; color?: number; ficha?: string }) {
  const codigo = codigoMesa(entrada.codigo);
  if (!codigo) fallo("Ese nombre de mesa no vale.");
  const sql = await getSql();
  await ensure(sql);
  if (entrada.ficha) {
    const yo = await colorDe(sql, codigo, entrada.ficha);
    const partida = await leer(sql, codigo);
    partida.codigo = codigo;
    const asientos = await asientosDe(sql, codigo, partida.n);
    return { ...respuesta(partida, asientos, yo, entrada.ficha), codigo };
  }
  const color = Number(entrada.color);
  const partida = await leer(sql, codigo);
  if (!Number.isInteger(color) || color < 0 || color >= partida.n) fallo("Ese color no juega en esta mesa.");
  if (partida.fase === "fin") fallo("Esa mesa ya terminó. Abrid otra con otro nombre.");
  const ficha = randomBytes(16).toString("hex");
  const puestas = await sql.query<{ ficha: string }>(
    `INSERT INTO cryptid_fichas (ficha, codigo, color)
     SELECT $1, $2, $3
     WHERE NOT EXISTS (SELECT 1 FROM cryptid_fichas WHERE codigo = $2 AND color = $3)
     RETURNING ficha`,
    [ficha, codigo, color],
  );
  if (!puestas.length) fallo("Ese color ya lo ha elegido otra persona.");
  partida.codigo = codigo;
  const asientos = await asientosDe(sql, codigo, partida.n);
  return { ...respuesta(partida, asientos, color, ficha), codigo };
}

export async function estadoMesa(codigoEntrada: string, ficha: string) {
  const codigo = codigoMesa(codigoEntrada);
  if (!codigo || !ficha) fallo("Falta la mesa o la ficha.");
  const sql = await getSql();
  await ensure(sql);
  const yo = await colorDe(sql, codigo, ficha);
  const partida = await leer(sql, codigo);
  partida.codigo = codigo;
  const asientos = await asientosDe(sql, codigo, partida.n);
  return { ...respuesta(partida, asientos, yo, ficha), codigo };
}

export async function mover(entrada: { codigo?: string; ficha?: string; movimiento?: { tipo?: string; i?: number; jugador?: number } }) {
  const codigo = codigoMesa(entrada.codigo);
  if (!codigo || !entrada.ficha) fallo("Falta la mesa o la ficha.");
  const sql = await getSql();
  await ensure(sql);
  const yo = await colorDe(sql, codigo, entrada.ficha);
  const partida = await leer(sql, codigo);
  const asientos = await asientosDe(sql, codigo, partida.n);
  if (!asientos.every((asiento) => asiento.ocupado)) fallo("Aún faltan jugadores.");
  if (partida.fase === "fin") fallo("La partida ya terminó.");
  if (partida.turno !== yo) fallo("No es tu turno.");
  try {
    jugar(partida, entrada.movimiento);
  } catch {
    fallo("Tu pista no admite ese movimiento.");
  }
  await guardar(sql, codigo, partida);
  partida.codigo = codigo;
  return { ...respuesta(partida, asientos, yo, entrada.ficha), codigo };
}
