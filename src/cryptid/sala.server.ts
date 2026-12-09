// La partida vive fuera del navegador. Cada ficha solo recibe su propia pista.
import { randomBytes } from "node:crypto";
import { get, put } from "@vercel/blob";
import { getSql, type Sql } from "@/lib/db";
import { codigoMesa } from "./codigo.js";
import { coloresJugador } from "./colores-jugador.js";
import { crearEnigma } from "./mapa.js";
import { jugar } from "./motor.js";

type Ficha = { ficha: string; color: number };
type Doc = { partida: Record<string, any>; fichas: Ficha[] };

const globalRef = globalThis as typeof globalThis & { __cryptidMesaSchema__?: Promise<void> };

function fallo(mensaje: string): never {
  const error = new Error(mensaje) as Error & { status?: number };
  error.status = 400;
  throw error;
}

function ruta(codigo: string) {
  return `mesas/${codigo}.json`;
}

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

async function leerMesa(codigo: string): Promise<Doc | null> {
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const hallado = await get(ruta(codigo), { access: "private", useCache: false });
    if (!hallado || hallado.statusCode !== 200 || !hallado.stream) return null;
    return JSON.parse(await new Response(hallado.stream).text()) as Doc;
  }
  const sql = await getSql();
  await ensure(sql);
  const filas = await sql.query<{ secreto: string }>(`SELECT secreto FROM cryptid_mesas WHERE codigo = $1`, [codigo]);
  if (!filas[0]) return null;
  const fichas = await sql.query<Ficha>(`SELECT ficha, color FROM cryptid_fichas WHERE codigo = $1`, [codigo]);
  return {
    partida: JSON.parse(filas[0].secreto),
    fichas: fichas.map((fila) => ({ ficha: fila.ficha, color: Number(fila.color) })),
  };
}

async function escribirMesa(codigo: string, doc: Doc) {
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    await put(ruta(codigo), JSON.stringify(doc), {
      access: "private",
      addRandomSuffix: false,
      allowOverwrite: true,
      contentType: "application/json",
      cacheControlMaxAge: 60,
    });
    return;
  }
  const sql = await getSql();
  await ensure(sql);
  await sql.query(
    `INSERT INTO cryptid_mesas (codigo, secreto) VALUES ($1, $2)
     ON CONFLICT (codigo) DO UPDATE SET secreto = EXCLUDED.secreto, actualizada = now()`,
    [codigo, JSON.stringify(doc.partida)],
  );
  await sql.query(`DELETE FROM cryptid_fichas WHERE codigo = $1`, [codigo]);
  for (const ficha of doc.fichas) {
    await sql.query(`INSERT INTO cryptid_fichas (ficha, codigo, color) VALUES ($1, $2, $3)`, [
      ficha.ficha,
      codigo,
      ficha.color,
    ]);
  }
}

function asientosDe(doc: Doc) {
  const ocupados = new Set(doc.fichas.map((ficha) => ficha.color));
  return Array.from({ length: doc.partida.n }, (_, color) => ({
    color,
    nombre: coloresJugador[color].nombre,
    tinta: coloresJugador[color].tinta,
    ocupado: ocupados.has(color),
  }));
}

function publicar(doc: Doc) {
  const partida = doc.partida;
  const mapa = (partida.mapa as Array<Record<string, unknown>>).map((celda) => ({
    i: celda.i,
    terreno: celda.terreno,
    animal: celda.animal,
    estructura: celda.estructura ?? null,
    loseta: celda.loseta,
    esquina: celda.esquina,
  }));
  const fin = partida.fase === "fin";
  const asientos = asientosDe(doc);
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
    completa: asientos.every((asiento) => asiento.ocupado),
    pistasFin: fin
      ? (partida.pistas as number[]).map((indice) => partida.catalogo[indice].texto)
      : null,
  };
}

function responder(doc: Doc, codigo: string, yo: number | null, ficha: string | null) {
  const pista = yo === null
    ? null
    : {
        texto: doc.partida.catalogo[doc.partida.pistas[yo]].texto as string,
        negativa: Boolean(doc.partida.catalogo[doc.partida.pistas[yo]].negativa),
      };
  return {
    codigo,
    yo,
    ficha,
    pista,
    publica: yo === null ? null : publicar(doc),
    asientos: asientosDe(doc),
  };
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
  const existente = await leerMesa(codigo);
  if (existente && existente.partida.fase !== "fin") {
    return { ...responder(existente, codigo, null, null), abierta: false };
  }
  const doc = {
    partida: nueva(plazas, Boolean(entrada.avanzada), entrada.escenario ? Number(entrada.escenario) : undefined),
    fichas: [] as Ficha[],
  };
  await escribirMesa(codigo, doc);
  return { ...responder(doc, codigo, null, null), abierta: true };
}

export async function entrarMesa(codigoEntrada: string) {
  const codigo = codigoMesa(codigoEntrada);
  if (!codigo) fallo("Ese nombre de mesa no vale.");
  const doc = await leerMesa(codigo);
  if (!doc) fallo("No hay ninguna mesa con ese nombre.");
  return responder(doc, codigo, null, null);
}

export async function sentar(entrada: { codigo?: string; color?: number; ficha?: string }) {
  const codigo = codigoMesa(entrada.codigo);
  if (!codigo) fallo("Ese nombre de mesa no vale.");
  const doc = await leerMesa(codigo);
  if (!doc) fallo("No hay ninguna mesa con ese nombre.");
  if (entrada.ficha) {
    const asiento = doc.fichas.find((ficha) => ficha.ficha === entrada.ficha);
    if (!asiento) fallo("Esta entrada no es de esta mesa.");
    return responder(doc, codigo, asiento.color, entrada.ficha);
  }
  const color = Number(entrada.color);
  if (!Number.isInteger(color) || color < 0 || color >= doc.partida.n) fallo("Ese color no juega en esta mesa.");
  if (doc.partida.fase === "fin") fallo("Esa mesa ya terminó. Abrid otra con otro nombre.");
  if (doc.fichas.some((ficha) => ficha.color === color)) fallo("Ese color ya lo ha elegido otra persona.");
  const ficha = randomBytes(16).toString("hex");
  doc.fichas.push({ ficha, color });
  await escribirMesa(codigo, doc);
  return responder(doc, codigo, color, ficha);
}

export async function estadoMesa(codigoEntrada: string, ficha: string) {
  const codigo = codigoMesa(codigoEntrada);
  if (!codigo || !ficha) fallo("Falta la mesa o la ficha.");
  const doc = await leerMesa(codigo);
  if (!doc) fallo("No hay ninguna mesa con ese nombre.");
  const asiento = doc.fichas.find((entrada) => entrada.ficha === ficha);
  if (!asiento) fallo("Esta entrada no es de esta mesa.");
  return responder(doc, codigo, asiento.color, ficha);
}

export async function mover(entrada: { codigo?: string; ficha?: string; movimiento?: { tipo?: string; i?: number; jugador?: number } }) {
  const codigo = codigoMesa(entrada.codigo);
  if (!codigo || !entrada.ficha) fallo("Falta la mesa o la ficha.");
  const doc = await leerMesa(codigo);
  if (!doc) fallo("No hay ninguna mesa con ese nombre.");
  const asiento = doc.fichas.find((ficha) => ficha.ficha === entrada.ficha);
  if (!asiento) fallo("Esta entrada no es de esta mesa.");
  if (doc.fichas.length < doc.partida.n) fallo("Aún faltan jugadores.");
  if (doc.partida.fase === "fin") fallo("La partida ya terminó.");
  if (doc.partida.turno !== asiento.color) fallo("No es tu turno.");
  try {
    jugar(doc.partida, entrada.movimiento);
  } catch {
    fallo("Tu pista no admite ese movimiento.");
  }
  await escribirMesa(codigo, doc);
  return responder(doc, codigo, asiento.color, entrada.ficha);
}
