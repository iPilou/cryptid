// La partida vive fuera del navegador. Cada ficha solo recibe su propia pista.
import { createHash, randomBytes } from "node:crypto";
import { del, head, get, list, put, BlobPreconditionFailedError } from "@vercel/blob";
import type { Sql } from "@/lib/db";

async function getSql() {
  const db = await import("@/lib/db");
  return db.getSql();
}
import { codigoMesa } from "./codigo.js";
import { coloresJugador } from "./colores-jugador.js";
import { dificultades } from "./config.js";
import { crearEnigma } from "./mapa.js";
import { jugar, recuperarPartida, vista } from "./motor.js";
import { decidir } from "./rivales.js";

type Ficha = { ficha: string; color: number };
type Doc = {
  partida: Record<string, any>;
  fichas: Ficha[];
  id?: string;
  nombre?: string;
  dueno?: string;
  version?: string;
};
function idPublico(codigo: string, doc: Doc) {
  return (
    doc.id ||
    createHash("sha256")
      .update("mesa:" + codigo)
      .digest("hex")
      .slice(0, 20)
  );
}
function tituloMesa(codigo: string, doc: Doc) {
  return doc.nombre || "Mesa " + idPublico(codigo, doc).slice(0, 5).toUpperCase();
}
function nombreJugador(valor: unknown) {
  const texto = typeof valor === "string" ? valor.trim() : "";
  if (!texto || texto.length > 32) fallo("Escribe tu nombre (hasta 32 caracteres).");
  return texto;
}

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

function repararMaquinas(doc: Doc) {
  const humanos = new Set(doc.fichas.map((ficha) => ficha.color));
  const dichas = new Set<number>(
    (Array.isArray(doc.partida.maquinas) ? doc.partida.maquinas : []).map(Number),
  );
  if (!iniciada(doc) || humanos.size + dichas.size >= doc.partida.n) {
    doc.partida.maquinas = [...dichas];
    return;
  }
  for (let color = 0; color < doc.partida.n; color++) {
    if (!humanos.has(color)) dichas.add(color);
  }
  doc.partida.maquinas = [...dichas];
}

async function leerMesa(codigo: string): Promise<Doc | null> {
  const doc = await leerDocumento(codigo);
  if (!doc) return null;
  if (doc.partida.mapa && doc.partida.mapa[0]?.local == null) {
    const maquinas = doc.partida.maquinas;
    const marca = doc.partida.iniciada;
    const apodos = doc.partida.apodos;
    const revisada = recuperarPartida(doc.partida);
    if (revisada) doc.partida = { ...revisada, maquinas, iniciada: marca, apodos };
  }
  repararMaquinas(doc);
  return doc;
}

async function leerDocumento(codigo: string): Promise<Doc | null> {
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const hallado = await get(ruta(codigo), { access: "private", useCache: false });
    if (!hallado || hallado.statusCode !== 200 || !hallado.stream) return null;
    return { ...JSON.parse(await new Response(hallado.stream).text()), version: hallado.blob.etag.replace(/^W\//, "").replace(/^"|"$/g, "") };
  }
  const sql = await getSql();
  await ensure(sql);
  const filas = await sql.query<{ secreto: string }>(
    `SELECT secreto FROM cryptid_mesas WHERE codigo = $1`,
    [codigo],
  );
  if (!filas[0]) return null;
  const secreto = filas[0].secreto;
  const previo = JSON.parse(secreto);
  if (previo.partida && Array.isArray(previo.fichas)) return { ...previo, version: secreto };
  const fichas = await sql.query<Ficha>(
    `SELECT ficha, color FROM cryptid_fichas WHERE codigo = $1`,
    [codigo],
  );
  return {
    partida: previo,
    version: secreto,
    fichas: fichas.map((fila) => ({ ficha: fila.ficha, color: Number(fila.color) })),
  };
}

async function escribirMesa(codigo: string, doc: Doc) {
  const { version, ...datos } = doc;
  const contenido = JSON.stringify(datos);
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    try {
      await put(ruta(codigo), contenido, {
        access: "private",
        addRandomSuffix: false,
        allowOverwrite: Boolean(version),
        ifMatch: version,
        contentType: "application/json",
        cacheControlMaxAge: 60,
      });
    } catch (error) {
      if (error instanceof BlobPreconditionFailedError || String(error).includes("already exists"))
        fallo("La mesa ha cambiado. Vuelve a intentarlo.");
      throw error;
    }
  } else {
    const sql = await getSql();
    await ensure(sql);
    const filas = version
      ? await sql.query(
          "UPDATE cryptid_mesas SET secreto=$2, actualizada=now() WHERE codigo=$1 AND secreto=$3 RETURNING codigo",
          [codigo, contenido, version],
        )
      : await sql.query(
          "INSERT INTO cryptid_mesas(codigo,secreto) VALUES ($1,$2) ON CONFLICT DO NOTHING RETURNING codigo",
          [codigo, contenido],
        );
    if (!filas.length) fallo("La mesa ha cambiado. Vuelve a intentarlo.");
  }
  cacheDirectorio = null;
}

function puntosDe(n: number) {
  return n === 5 ? 30 : n === 4 ? 20 : n === 3 ? 10 : 0;
}

function anotarResultado(doc: Doc) {
  const maquinas = new Set<number>(doc.partida.maquinas || []);
  const victoria = doc.partida.victoria;
  const n = Number(doc.partida.n);
  doc.partida.resultado = {
    fecha: new Date().toISOString(),
    jugadores: [...doc.partida.apodos],
    ganador: doc.partida.apodos[victoria],
    ganadorMaquina: victoria != null && maquinas.has(Number(victoria)),
    puntos: puntosDe(n),
    rondas: Math.max(1, Number(doc.partida.ronda) || 1),
  };
}

async function archivar(codigo: string, doc: Doc) {
  if (doc.partida.fase !== "fin" || doc.partida.victoria == null) return;
  const id = idPublico(codigo, doc),
    clave = "historiadepartidas-" + id;
  if (await leerDocumento(clave)) return;
  const p = doc.partida;
  try {
    await escribirMesa(clave, {
      id,
      nombre: tituloMesa(codigo, doc),
      fichas: [],
      partida: {
        n: p.n,
        fase: "fin",
        victoria: p.victoria,
        apodos: p.apodos,
        resultado: p.resultado || {
          jugadores: p.apodos,
          ganador: p.apodos[p.victoria],
          ganadorMaquina: new Set<number>(p.maquinas || []).has(Number(p.victoria)),
          puntos: puntosDe(Number(p.n)),
          rondas: Math.max(1, Number(p.resultado?.rondas) || Number(p.ronda) || 1),
        },
        maquinas: p.maquinas || [],
      },
    });
  } catch (error) {
    if (!(await leerDocumento(clave))) throw error;
  }
}

async function guardarHistoria(codigo: string, doc: Doc) {
  if (codigo.startsWith("historiadepartidas-") || doc.partida.fase !== "fin") return;
  await archivar(codigo, doc);
}
async function eliminarMesa(codigo: string, doc: Doc) {
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const blob = await head(ruta(codigo));
    if (blob.etag.replace(/^"|"$/g, "") !== doc.version) fallo("La mesa ha cambiado. Inténtalo otra vez.");
    await del(blob.url, {ifMatch: blob.etag});
  }
  else {
    const sql = await getSql();
    const filas = await sql.query(
      "WITH borrada AS (DELETE FROM cryptid_mesas WHERE codigo=$1 AND secreto=$2 RETURNING codigo), fichas AS (DELETE FROM cryptid_fichas WHERE codigo IN (SELECT codigo FROM borrada)) SELECT codigo FROM borrada",
      [codigo, doc.version],
    );
    if (!filas.length) fallo("La mesa ha cambiado. Actualiza e inténtalo otra vez.");
  }
  cacheDirectorio = null;
}

// Migración limitada a las tres mesas identificadas en el vestíbulo antes del cambio.
const limpiezaInicial = new Set([
  "04511468168f34e2ed64",
  "3d41a9253debc7ec5c1e",
  "8999eb7396f978463eb9",
]);
function iniciada(doc: Doc) {
  return doc.partida.iniciada ?? (doc.partida.apertura > 0 || doc.partida.fase !== "inicio");
}

type MesaPublica = {
  id: string;
  nombre: string;
  plazas: number;
  jugadores: string[];
  estado: string;
  libre: boolean;
  espectadores: boolean;
  fecha?: string;
  ganador?: string;
  ganadorMaquina?: boolean;
  puntos?: number;
  rondas?: number;
  solitaria?: boolean;
};
let cacheDirectorio: { hasta: number; mesas: MesaPublica[] } | null = null;
export async function listarMesas() {
  if (cacheDirectorio && Date.now() < cacheDirectorio.hasta) return cacheDirectorio.mesas;
  const mesas: MesaPublica[] = [];
  const agregar = async (codigo: string, doc: Doc) => {
    if (limpiezaInicial.has(idPublico(codigo, doc))) {
      await eliminarMesa(codigo, doc);
      return;
    }
    const plazas = doc.partida.n;
    const jugadores = asientosDe(doc)
      .filter((a) => a.ocupado)
      .map((a) => a.nombre);
    const maquinas = new Set<number>((doc.partida.maquinas || []).map(Number));
    const ganoMaquina =
      doc.partida.resultado?.ganadorMaquina ??
      (doc.partida.victoria != null && maquinas.has(Number(doc.partida.victoria)));
    const ganador =
      doc.partida.resultado?.ganador ||
      (doc.partida.fase === "fin" && doc.partida.victoria != null
        ? doc.partida.apodos?.[doc.partida.victoria]
        : undefined);
    const puntos = !ganoMaquina && ganador ? Number(doc.partida.resultado?.puntos) || puntosDe(plazas) : 0;
    if (doc.partida.fase === "fin" && !codigo.startsWith("historiadepartidas-"))
      await guardarHistoria(codigo, doc);
    if (doc.partida.fase !== "fin" || doc.partida.victoria != null)
      mesas.push({
        id: idPublico(codigo, doc),
        nombre: tituloMesa(codigo, doc),
        plazas,
        jugadores: doc.partida.resultado?.jugadores || jugadores,
        estado:
          doc.partida.fase === "fin"
            ? "Terminada"
            : iniciada(doc)
              ? "En curso"
              : "Esperando jugadores",
        fecha: doc.partida.resultado?.fecha,
        ganador,
        puntos,
        rondas: Number(doc.partida.resultado?.rondas) || undefined,
        ganadorMaquina: Boolean(ganoMaquina),
        libre: Boolean(doc.partida.libre),
        espectadores: Boolean(doc.partida.espectadores),
        solitaria: doc.fichas.length <= 1,
      });
  };
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    let cursor: string | undefined;
    do {
      const pagina = await list({ prefix: "mesas/", cursor, limit: 16 });
      await Promise.all(
        pagina.blobs
          .filter((b) => b.pathname.endsWith(".json"))
          .map(async (b) => {
            const codigo = b.pathname.slice(6, -5);
            const doc = await leerMesa(codigo);
            if (doc) await agregar(codigo, doc);
          }),
      );
      cursor = pagina.hasMore ? pagina.cursor : undefined;
    } while (cursor);
  } else {
    const sql = await getSql();
    await ensure(sql);
    const registros = await sql.query<{ codigo: string; secreto: string }>(
      "SELECT codigo,secreto FROM cryptid_mesas",
    );
    for (const r of registros) {
      const dato = JSON.parse(r.secreto);
      const doc = dato.partida ? dato : await leerMesa(r.codigo);
      if (doc) await agregar(r.codigo, doc);
    }
  }
  const unicas = new Map<string, MesaPublica>();
  for (const mesa of mesas) {
    const previa = unicas.get(mesa.id);
    if (!previa || (mesa.ganador && !previa.ganador) || (mesa.puntos && !previa.puntos)) unicas.set(mesa.id, mesa);
  }
  const lista = [...unicas.values()];
  lista.sort((a, b) => a.estado.localeCompare(b.estado) || a.nombre.localeCompare(b.nombre));
  cacheDirectorio = { hasta: Date.now() + 4000, mesas: lista };
  return lista;
}

function asientosDe(doc: Doc) {
  const ocupados = new Set(doc.fichas.map((ficha) => ficha.color));
  const maquinas = new Set<number>(doc.partida.maquinas || []);
  return Array.from({ length: doc.partida.n }, (_, color) => ({
    color,
    nombre: doc.partida.apodos?.[color] || coloresJugador[color].nombre,
    tinta: coloresJugador[color].tinta,
    ocupado: ocupados.has(color) || maquinas.has(color),
    maquina: maquinas.has(color),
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
    local: celda.local,
    girada: celda.girada,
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
    consulta: partida.consulta ?? null,
    historial: partida.historial,
    fichas: partida.fichas,
    mapa,
    asientos,
    apodos: partida.apodos,
    iniciada: iniciada(doc),
    completa: asientos.every((asiento) => asiento.ocupado),
    pistasFin: fin
      ? (partida.pistas as number[]).map((indice) => partida.catalogo[indice].texto)
      : null,
  };
}

function responder(doc: Doc, codigo: string, yo: number | null, ficha: string | null) {
  const pista =
    yo === null
      ? null
      : {
          texto: doc.partida.catalogo[doc.partida.pistas[yo]].texto as string,
          negativa: Boolean(doc.partida.catalogo[doc.partida.pistas[yo]].negativa),
          si: doc.partida.catalogo[doc.partida.pistas[yo]].si as boolean[],
        };
  return {
    codigo,
    libre: Boolean(doc.partida.libre),
    id: idPublico(codigo, doc),
    nombre: tituloMesa(codigo, doc),
    yo,
    ficha,
    pista,
    publica: yo === null ? null : publicar(doc),
    asientos: asientosDe(doc),
  };
}

function nueva(plazas: number, avanzada: boolean, escenario?: number) {
  const enigma = crearEnigma(plazas, avanzada, Math.random, escenario);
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

export async function abrirMesa(entrada: {
  libre?: boolean;
  espectadores?: boolean;
  nombre?: string;
  codigo?: string;
  jugador?: string;
  plazas?: number;
  avanzada?: boolean;
  escenario?: number;
}) {
  const id = randomBytes(10).toString("hex");
  const codigo = entrada.libre === true ? id : codigoMesa(entrada.codigo);
  if (!codigo) fallo("El código necesita al menos 3 letras o números.");
  const jugador = nombreJugador(entrada.jugador);
  const escrito = entrada.nombre?.trim().slice(0, 40);
  const nombre = escrito || `Mesa de ${jugador}`.slice(0, 40);
  const plazas = Number(entrada.plazas);
  if (![3, 4, 5].includes(plazas)) fallo("La mesa es de 3, 4 o 5 jugadores.");
  const existente = await leerMesa(codigo);
  if (existente && existente.partida.fase !== "fin")
    fallo("Ese código ya está en uso. Elige otro.");
  if (existente) await archivar(codigo, existente);
  const partida = nueva(plazas, Boolean(entrada.avanzada), entrada.escenario);
  const ficha = randomBytes(16).toString("hex");
  partida.apodos[0] = jugador;
  const doc = {
    id,
    nombre,
    dueno: ficha,
    partida: {
      ...partida,
      iniciada: false,
      libre: entrada.libre === true,
      espectadores: entrada.espectadores === true,
    },
    fichas: [{ color: 0, ficha }],
    version: existente?.version,
  };
  await escribirMesa(codigo, doc);
  return responder(doc, codigo, 0, ficha);
}

export async function entrarMesa(codigoEntrada: string, id?: string) {
  const codigo = codigoMesa(codigoEntrada || id);
  const doc = codigo && (await leerMesa(codigo));
  if (!doc || (!codigoEntrada && !doc.partida.libre) || (id && id !== idPublico(codigo, doc)))
    fallo("El código no corresponde a esta mesa.");
  return responder(doc, codigo, null, null);
}

export async function sentar(entrada: {
  codigo?: string;
  id?: string;
  jugador?: string;
  color?: number;
}) {
  const codigo = codigoMesa(entrada.codigo);
  const doc = codigo && (await leerMesa(codigo));
  if (!doc || (entrada.id && entrada.id !== idPublico(codigo, doc)))
    fallo("El código no corresponde a esta mesa.");
  if (doc.partida.fase === "fin") fallo("Esta partida ya ha terminado.");
  if (iniciada(doc)) fallo("La partida ya ha empezado.");
  const jugador = nombreJugador(entrada.jugador);
  const libres = asientosDe(doc).filter((a) => !a.ocupado);
  const color = entrada.color ?? libres[0]?.color;
  if (!libres.some((a) => a.color === color)) fallo("No queda un asiento libre de ese color.");
  if (doc.fichas.some((f) => doc.partida.apodos[f.color]?.toLowerCase() === jugador.toLowerCase()))
    fallo("Ya hay un jugador con ese nombre.");
  const ficha = randomBytes(16).toString("hex");
  doc.partida.apodos[color] = jugador;
  doc.fichas.push({ ficha, color });
  await escribirMesa(codigo, doc);
  return responder(doc, codigo, color, ficha);
}

export async function salirMesa(codigoEntrada: string, ficha: string) {
  const codigo = codigoMesa(codigoEntrada);
  const doc = codigo && (await leerMesa(codigo));
  const asiento = doc && doc.fichas.find((f) => f.ficha === ficha);
  if (!doc || !asiento) return { liberado: true };
  // Las máquinas no ocupan ficha: si queda una persona, salir cierra la mesa.
  if (doc.fichas.length === 1) {
    await archivar(codigo, doc);
    await eliminarMesa(codigo, doc);
    return { liberado: true, cerrada: true };
  }
  doc.fichas = doc.fichas.filter((f) => f !== asiento);
  if (doc.partida.fase !== "fin")
    doc.partida.apodos[asiento.color] = coloresJugador[asiento.color].nombre;
  await escribirMesa(codigo, doc);
  return { liberado: true };
}
export async function cerrarMesa(codigoEntrada: string, ficha: string) {
  const codigo = codigoMesa(codigoEntrada);
  const doc = codigo && (await leerMesa(codigo));
  if (!doc) return { cerrada: true };
  if (doc.fichas.length !== 1 || doc.fichas[0].ficha !== ficha)
    fallo("Solo puede cerrar quien queda solo en la mesa.");
  await archivar(codigo, doc);
  await eliminarMesa(codigo, doc);
  return { cerrada: true };
}

export async function disolverMesa(id: string, ficha: string) {
  if (!id || !ficha) fallo("Solo quien creó la mesa puede borrarla.");
  const encontrada = await localizar(id);
  if (!encontrada) return { borrada: true };
  const { codigo, doc } = encontrada;
  if (codigo.startsWith("historiadepartidas-") || doc.partida.fase === "fin")
    fallo("Esa partida ya está en el historial.");
  const esDueno = doc.dueno === ficha;
  const sentado = doc.fichas.some((entrada) => entrada.ficha === ficha);
  if (!esDueno && !(sentado && !doc.dueno)) fallo("Solo quien creó la mesa puede borrarla.");
  if (!esDueno && iniciada(doc) && doc.fichas.length > 1)
    fallo("Hay más gente sentada. No se puede borrar.");
  await eliminarMesa(codigo, doc);
  return { borrada: true };
}

async function localizar(id: string) {
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    let cursor: string | undefined;
    do {
      const pagina = await list({ prefix: "mesas/", cursor, limit: 16 });
      for (const b of pagina.blobs) {
        if (!b.pathname.endsWith(".json")) continue;
        const codigo = b.pathname.slice(6, -5);
        const doc = await leerMesa(codigo);
        if (doc && idPublico(codigo, doc) === id) return { codigo, doc };
      }
      cursor = pagina.hasMore ? pagina.cursor : undefined;
    } while (cursor);
  } else {
    const sql = await getSql();
    await ensure(sql);
    const registros = await sql.query<{ codigo: string; secreto: string }>(
      "SELECT codigo,secreto FROM cryptid_mesas",
    );
    for (const r of registros) {
      const doc = await leerMesa(r.codigo);
      if (doc && idPublico(r.codigo, doc) === id) return { codigo: r.codigo, doc };
    }
  }
  return null;
}
export async function iniciarMesa(codigoEntrada: string, ficha: string) {
  const codigo = codigoMesa(codigoEntrada),
    doc = codigo && (await leerMesa(codigo));
  const asiento = doc && doc.fichas.find((f) => f.ficha === ficha);
  if (!doc || !asiento || doc.fichas.length !== doc.partida.n || doc.partida.fase === "fin")
    fallo("Tienen que estar todos los jugadores sentados.");
  doc.partida.iniciada = true;
  await escribirMesa(codigo, doc);
  return responder(doc, codigo, asiento.color, ficha);
}

const NOMBRES_MAQUINA = ["Vega", "Darwin", "Lince", "Atlas", "Nimbo"];

function nombreMaquina(doc: Doc, preferido: string) {
  const usados = new Set(
    (doc.partida.apodos as string[]).map((nombre) => String(nombre).toLowerCase()),
  );
  if (!usados.has(preferido.toLowerCase())) return preferido;
  let extra = 2;
  while (usados.has(`${preferido} ${extra}`.toLowerCase())) extra++;
  return `${preferido} ${extra}`;
}

function humanosDe(partida: Record<string, any>) {
  const maquinas = new Set<number>(partida.maquinas || []);
  return Array.from({ length: partida.n }, (_, color) => color).filter((color) => !maquinas.has(color));
}

function avanzarMaquinas(partida: Record<string, any>) {
  const maquinas: number[] = partida.maquinas || [];
  const frenar = humanosDe(partida);
  let pasos = 0;
  while (partida.fase !== "fin" && partida.fase !== "confirma" && maquinas.includes(partida.turno)) {
    if (++pasos > 64) fallo("Las máquinas no han podido continuar la partida.");
    const antes = partida.historial.length;
    try {
      jugar(partida, decidir(vista(partida, partida.turno)), { frenar });
    } catch {
      fallo("Una máquina no encuentra un movimiento legal.");
    }
    if (partida.fase !== "confirma" && partida.fase !== "fin" && partida.historial.length === antes)
      fallo("Una máquina no ha avanzado.");
  }
}

export async function anotarVictoria(entrada: { nombre?: string; n?: number; marca?: string; rondas?: number }) {
  const nombre = nombreJugador(entrada.nombre);
  const n = Number(entrada.n);
  if (![3, 4, 5].includes(n)) fallo("La partida tiene que ser de 3, 4 o 5 jugadores.");
  const marca = typeof entrada.marca === "string" ? entrada.marca.toLowerCase().replace(/[^a-f0-9]/g, "") : "";
  if (marca.length < 16 || marca.length > 64) fallo("La partida no se puede anotar.");
  const rondas = Math.min(99, Math.max(1, Math.round(Number(entrada.rondas)) || 1));
  const codigo = "historiadepartidas-" + marca;
  if (await leerMesa(codigo)) return { ok: true, puntos: puntosDe(n) };
  const rivales = Array.from({ length: n - 1 }, (_, i) => i + 1);
  const jugadores = [nombre, ...rivales.map((color) => `Máquina ${color}`)];
  const doc: Doc = {
    id: marca.slice(0, 20),
    nombre: "Contra la máquina",
    fichas: [],
    partida: {
      n,
      fase: "fin",
      victoria: 0,
      apodos: jugadores,
      maquinas: rivales,
      resultado: {
        fecha: new Date().toISOString(),
        jugadores,
        ganador: nombre,
        ganadorMaquina: false,
        puntos: puntosDe(n),
        rondas,
      },
    },
  };
  try {
    await escribirMesa(codigo, doc);
  } catch (error) {
    if (await leerMesa(codigo)) return { ok: true, puntos: puntosDe(n) };
    throw error;
  }
  return { ok: true, puntos: puntosDe(n) };
}

export async function completarMesa(entrada: {
  codigo?: string;
  ficha?: string;
  dificultad?: string;
}) {
  const codigo = codigoMesa(entrada.codigo);
  const doc = codigo && (await leerMesa(codigo));
  const asiento = doc && doc.fichas.find((f) => f.ficha === entrada.ficha);
  if (!doc || !asiento) fallo("Esta entrada no es de esta mesa.");
  if (asiento.color !== 0) fallo("Solo quien abrió la mesa puede completarla con máquinas.");
  if (doc.partida.fase === "fin" || iniciada(doc)) fallo("La partida ya ha empezado.");
  const dificultad = entrada.dificultad || "media";
  if (!dificultades.includes(dificultad)) fallo("Elige una dificultad: fácil, media o difícil.");
  if (doc.partida.n < 3) fallo("Hacen falta al menos 3 jugadores.");
  const libres = asientosDe(doc).filter((hueco) => !hueco.ocupado);
  if (!libres.length) fallo("La mesa ya está completa. Pulsa Iniciar partida.");
  if (doc.fichas.length + libres.length < 3) fallo("Hacen falta al menos 3 jugadores.");
  doc.partida.maquinas = [...(doc.partida.maquinas || [])];
  for (const hueco of libres) {
    const preferido = NOMBRES_MAQUINA[hueco.color] || `Máquina ${hueco.color + 1}`;
    doc.partida.apodos[hueco.color] = nombreMaquina(doc, preferido);
    doc.partida.maquinas.push(hueco.color);
  }
  doc.partida.dificultad = dificultad;
  doc.partida.iniciada = true;
  const etiqueta = dificultad === "facil" ? "fácil" : dificultad === "dificil" ? "difícil" : "media";
  doc.partida.historial.push(`La mesa se completa con máquinas (${etiqueta}).`);
  avanzarMaquinas(doc.partida);
  if (doc.partida.fase === "fin") {
    anotarResultado(doc);
  }
  await escribirMesa(codigo, doc);
  await guardarHistoria(codigo, doc);
  return responder(doc, codigo, asiento.color, entrada.ficha!);
}
export async function observarMesa(id: string, codigoEntrada?: string) {
  const codigo = codigoMesa(codigoEntrada || id),
    doc = codigo && (await leerMesa(codigo));
  if (
    !doc ||
    idPublico(codigo, doc) !== id ||
    (!codigoEntrada && !doc.partida.libre) ||
    !iniciada(doc) ||
    !doc.partida.espectadores
  )
    fallo("No se admite la entrada de espectadores con estos datos.");
  return {
    ...responder(doc, codigo, null, null),
    publica: { ...publicar(doc), pistasFin: null },
    observando: true,
  };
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

export async function mover(entrada: {
  codigo?: string;
  ficha?: string;
  movimiento?: { tipo?: string; i?: number; jugador?: number };
}) {
  const codigo = codigoMesa(entrada.codigo);
  if (!codigo || !entrada.ficha) fallo("Falta la mesa o la ficha.");
  const doc = await leerMesa(codigo);
  if (!doc) fallo("No hay ninguna mesa con ese nombre.");
  const asiento = doc.fichas.find((ficha) => ficha.ficha === entrada.ficha);
  if (!asiento) fallo("Esta entrada no es de esta mesa.");
  if (!iniciada(doc)) fallo("Hay que iniciar la partida primero.");
  if (!asientosDe(doc).every((asiento) => asiento.ocupado)) fallo("Aún faltan jugadores.");
  if (doc.partida.fase === "fin") fallo("La partida ya terminó.");
  const confirmar = entrada.movimiento?.tipo === "confirmar";
  if (confirmar) {
    if (doc.partida.fase !== "confirma" || doc.partida.consulta?.jugador !== asiento.color)
      fallo("Ahora no tienes que confirmar.");
  } else if (doc.partida.turno !== asiento.color) fallo("No es tu turno.");
  try {
    jugar(doc.partida, entrada.movimiento, { frenar: humanosDe(doc.partida) });
  } catch {
    fallo("Tu pista no admite ese movimiento.");
  }
  avanzarMaquinas(doc.partida);
  if (doc.partida.fase === "fin") {
    anotarResultado(doc);
  }
  await escribirMesa(codigo, doc);
  await guardarHistoria(codigo, doc);
  return responder(doc, codigo, asiento.color, entrada.ficha);
}
