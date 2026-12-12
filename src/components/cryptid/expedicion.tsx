import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Focus,
  History,
  Search,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { coordenada, terrenos } from "@/cryptid/mapa.js";
import { describir, dibujar, fondos, pieza, tintas } from "@/cryptid/cartografia.js";
import { coloresJugador } from "@/cryptid/colores-jugador.js";
import {
  disponible,
  jugar,
  nombres,
  nuevaPartida,
  recuperarPartida,
  vista,
} from "@/cryptid/motor.js";
import { decidir } from "@/cryptid/rivales.js";
import { Directorio } from "@/components/cryptid/directorio";
import { Amigos } from "@/components/cryptid/amigos";
import { Leyenda } from "@/components/cryptid/leyenda";
import "@/cryptid/mesa.css";

const CLAVE = "cryptid.cuaderno.1";
const NIVELES = [
  ["facil", "Fácil"],
  ["media", "Media"],
  ["dificil", "Difícil"],
] as const;

type Dificultad = "facil" | "media" | "dificil";
type Fase = "inicio" | "turno" | "cubo" | "disco" | "confirma" | "fin";
type Ficha = { jugador: number; si: boolean };
type Pista = { texto: string; si: boolean[]; negativa: boolean };
type Celda = {
  i: number;
  terreno: string;
  animal: string | null;
  estructura?: { tipo: string; color: string };
};
type Partida = {
  mapa: Celda[];
  catalogo: Pista[];
  pistas: number[];
  n: number;
  dificultad: Dificultad;
  avanzada: boolean;
  turno: number;
  fase: Fase;
  apertura: number;
  ronda: number;
  fichas: Ficha[][];
  historial: string[];
  busqueda: number | null;
  victoria: number | null;
  consulta?: { jugador: number; i: number; de: number } | null;
  escenario?: number;
  primero: number;
  marca?: string;
  anotada?: boolean;
};

function Miniatura({
  tipo,
  color = "#c8b997",
  numero,
}: {
  tipo: string;
  color?: string;
  numero?: number;
}) {
  return (
    <svg
      viewBox="-12 -13 24 26"
      width="22"
      height="24"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: pieza(tipo, color, numero) }}
    />
  );
}

function cargar(): Partida | null {
  try {
    const copia = JSON.parse(localStorage.getItem(CLAVE) ?? "null") as Partida | null;
    if (
      copia?.mapa?.length === 108 &&
      copia.pistas?.length === copia.n &&
      copia.fichas?.length === 108
    ) {
      return copia;
    }
  } catch {
    /* cuaderno ilegible */
  }
  return null;
}

function guardar(partida: Partida | null) {
  try {
    if (partida) localStorage.setItem(CLAVE, JSON.stringify(partida));
  } catch {
    /* modo privado */
  }
}

function olvidar() {
  try {
    localStorage.removeItem(CLAVE);
  } catch {
    /* modo privado */
  }
}

function Opcion({
  titulo,
  nombre,
  pares,
  valor,
  onChange,
}: {
  titulo: string;
  nombre: string;
  pares: readonly (readonly [string, string, string?])[];
  valor: string;
  onChange: (valor: string) => void;
}) {
  return (
    <fieldset>
      <legend>{titulo}</legend>
      <div className="grupo">
        {pares.map(([id, etiqueta, detalle]) => (
          <label key={id}>
            <input
              type="radio"
              name={nombre}
              value={id}
              checked={valor === id}
              onChange={() => onChange(id)}
            />
            {detalle ? (
              <span className="doble">
                {etiqueta}
                <span className="detalle">{detalle}</span>
              </span>
            ) : (
              etiqueta
            )}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Expedicion() {
  const diario = useRef<HTMLDialogElement>(null);
  const guia = useRef<HTMLDialogElement>(null);
  const marco = useRef<HTMLDivElement>(null);
  const teclado = useRef(false);
  const scroll = useRef({ x: 0, y: 0 });
  const [enMesa, setEnMesa] = useState(false);
  const [partida, setPartida] = useState<Partida | null>(null);
  const [guardada, setGuardada] = useState<Partida | null>(null);
  const [rivales, setRivales] = useState("2");
  const [tarjetas, setTarjetas] = useState("blancas");
  const [nivel, setNivel] = useState<Dificultad>("media");
  const [seleccion, setSeleccion] = useState(-1);
  const [marcar, setMarcar] = useState(false);
  const [ampliar, setAmpliar] = useState(false);
  const [guiaAbierta, setGuiaAbierta] = useState(false);
  const [vistaMapa, setVistaMapa] = useState<"2d" | "3d">("3d");
  const [numero, setNumero] = useState("");
  const [nombre, setNombre] = useState("");
  const [aviso, setAviso] = useState("");
  const [anuncio, setAnuncio] = useState<number | null>(null);
  const [listo, setListo] = useState(false);
  const [modo, setModo] = useState<"solo" | "amigos">("solo");
  const [amigosEnJuego, setAmigosEnJuego] = useState(false);

  useLayoutEffect(() => {
    const marcoEl = marco.current;
    if (!marcoEl) return;
    marcoEl.scrollLeft = scroll.current.x;
    marcoEl.scrollTop = scroll.current.y;
  });

  useEffect(() => {
    const previa = cargar();
    if (previa) {
      const compatible = recuperarPartida(previa) as Partida | null;
      setGuardada(compatible);
      if (!compatible && previa.fase !== "fin") {
        const id = previa.escenario;
        if (id && id >= 1 && id <= 6000) setNumero(String(id));
        setAviso(
          "La partida guardada usa otro mapa o contiene fichas incompatibles. Pulsa Jugar para empezar de nuevo.",
        );
      }
      setRivales(String(previa.n - 1));
      setTarjetas(previa.avanzada ? "negras" : "blancas");
      setNivel(previa.dificultad);
    }
    setListo(true);
    try {
      setNombre(localStorage.getItem("cryptid.nombre")?.trim() || "");
    } catch {
      /* modo privado */
    }
    if (["sala", "mesa"].some((k) => new URLSearchParams(window.location.search).has(k)))
      setModo("amigos");
  }, []);

  const anotando = useRef("");

  useEffect(() => {
    const fuente =
      partida?.fase === "fin" && partida.victoria === 0
        ? partida
        : guardada?.fase === "fin" && guardada.victoria === 0
          ? guardada
          : null;
    const quien = nombre.trim();
    if (!listo || !fuente || fuente.anotada || !quien || ![3, 4, 5].includes(fuente.n)) return;
    const marca = fuente.marca || anotando.current || crypto.randomUUID().replace(/-/g, "");
    if (anotando.current === marca && fuente.marca) return;
    anotando.current = marca;
    if (!fuente.marca) {
      const conMarca = { ...fuente, marca };
      guardar(conMarca);
      setGuardada((base) => (base?.fase === "fin" && base.victoria === 0 ? { ...base, marca } : base));
      setPartida((base) => (base?.fase === "fin" && base.victoria === 0 ? { ...base, marca } : base));
    }
    void fetch("/api/mesa", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ op: "anotar", nombre: quien, n: fuente.n, marca, rondas: fuente.ronda }),
    })
      .then((respuesta) => {
        if (!respuesta.ok) {
          anotando.current = "";
          return;
        }
        const marcada = { ...fuente, marca, anotada: true };
        guardar(marcada);
        setGuardada((base) => (base?.fase === "fin" && base.victoria === 0 ? { ...base, marca, anotada: true } : base));
        setPartida((base) => (base?.fase === "fin" && base.victoria === 0 ? { ...base, marca, anotada: true } : base));
      })
      .catch(() => {
        anotando.current = "";
      });
  }, [listo, partida, guardada, nombre]);

  useEffect(() => {
    if (!enMesa || !partida || guiaAbierta || partida.fase === "fin" || partida.fase === "confirma" || partida.turno === 0) return;
    const espera = window.setTimeout(() => {
      setPartida((actual) => {
        if (!actual || actual.fase === "fin" || actual.fase === "confirma" || actual.turno === 0) return actual;
        const copia = structuredClone(actual);
        jugar(copia, decidir(vista(copia, copia.turno)), { frenar: 0 });
        guardar(copia);
        return copia;
      });
    }, 820);
    return () => window.clearTimeout(espera);
  }, [enMesa, partida, guiaAbierta]);

  useEffect(() => {
    if (!teclado.current || seleccion < 0) return;
    marco.current?.querySelector<SVGGElement>(`[data-celda="${seleccion}"]`)?.focus();
    teclado.current = false;
  }, [seleccion, partida]);

  function preguntarA(jugador: number) {
    if (anuncio != null || seleccion < 0) return;
    const casilla = seleccion;
    setAnuncio(casilla);
    window.setTimeout(() => {
      aplicar({ tipo: "preguntar", i: casilla, jugador });
      setAnuncio(null);
    }, 700);
  }

  function aplicar(movimiento: { tipo: string; i: number; jugador?: number }) {
    setPartida((actual) => {
      if (!actual) return actual;
      const copia = structuredClone(actual);
      jugar(copia, movimiento);
      guardar(copia);
      return copia;
    });
    setSeleccion(-1);
  }

  function confirmar() {
    setPartida((actual) => {
      if (!actual || actual.fase !== "confirma" || !actual.consulta) return actual;
      const espera = actual.consulta;
      const copia = structuredClone(actual);
      jugar(copia, { tipo: "confirmar", i: espera.i }, { frenar: 0 });
      guardar(copia);
      return copia;
    });
  }

  function empezar(nueva: Partida) {
    scroll.current = { x: 0, y: 0 };
    const lista = nueva.marca ? nueva : { ...nueva, marca: crypto.randomUUID().replace(/-/g, "") };
    guardar(lista);
    setGuardada(lista);
    setPartida(lista);
    setSeleccion(-1);
    setMarcar(false);
    setAmpliar(false);
    setEnMesa(true);
  }

  const marca =
    partida?.fase === "confirma" && partida.consulta
      ? partida.consulta.i
      : partida?.fase === "disco" && partida.busqueda != null
        ? partida.busqueda
        : anuncio != null
          ? anuncio
          : partida?.turno === 0 && partida.fase === "turno" && seleccion >= 0
            ? seleccion
            : -1;
  const colocarCubo = Boolean(partida && partida.turno === 0 && partida.fase === "cubo");
  const modoDisco = Boolean(partida && partida.turno === 0 && partida.fase === "disco");
  const mapaOpciones = {
    fichas: partida?.fichas,
    seleccion: partida?.fase === "fin" ? (partida.busqueda ?? -1) : seleccion,
    posibles: colocarCubo
      ? partida!.catalogo[partida!.pistas[0]].si.map(
          (vale: boolean, i: number) => !vale && disponible(partida!, i, 0),
        )
      : modoDisco
        ? partida!.catalogo[partida!.pistas[0]].si.map(
            (vale: boolean, i: number) => vale && disponible(partida!, i, 0),
          )
        : marcar && partida
          ? partida.catalogo[partida.pistas[0]].si
          : null,
    tinte: colocarCubo ? "cubo" : modoDisco ? "disco" : null,
    modo: vistaMapa,
    marca,
    criatura: partida?.fase === "fin" ? (partida.busqueda ?? -1) : -1,
  };
  const mapaHtml = enMesa && partida ? dibujar(partida.mapa, mapaOpciones) : "";

  const mia = partida ? partida.catalogo[partida.pistas[0]] : null;
  const elegida = seleccion >= 0 && partida ? partida.mapa[seleccion] : null;
  const fichasElegidas = elegida && partida ? partida.fichas[seleccion] : [];
  const hayCubo = fichasElegidas.some((ficha) => !ficha.si);
  const puedeBuscar = Boolean(mia && elegida && mia.si[seleccion] && !hayCubo);
  const puedeColocar = Boolean(
    partida &&
    mia &&
    elegida &&
    disponible(partida, seleccion, 0) &&
    mia.si[seleccion] === modoDisco,
  );

  return (
    <div className="cuaderno">
      <header>
        <div className={enMesa || amigosEnJuego ? "marca chica" : "marca"}>
          <img className="rotulo-nombre" src="/cryptid-rotulo.png" alt="Cryptid" />
        </div>
        <nav aria-label="Herramientas">
          {enMesa && (
            <>
              <button
                type="button"
                className="enlace"
                onClick={() => {
                  setGuardada(partida);
                  setEnMesa(false);
                }}
              >
                <ArrowLeft /> Inicio
              </button>
              <button
                type="button"
                className="enlace"
                onClick={() => {
                  diario.current?.showModal();
                  setGuiaAbierta(true);
                }}
              >
                <History /> Diario
              </button>
            </>
          )}
          <button
            type="button"
            className="enlace"
            onClick={() => {
              guia.current?.showModal();
              setGuiaAbierta(true);
            }}
          >
            <BookOpen /> Reglas
          </button>
        </nav>
      </header>
      <main>
        {!enMesa || !partida ? (
          <section className={amigosEnJuego ? "partida-amigos" : "portada"}>
            {amigosEnJuego ? null : (
              <>
                <div className="banner-cryptid">
                  <svg className="rotulo" viewBox="0 250 1290 680" role="img" aria-label="Cryptid">
                    <image href="/cryptid-portada.jpg" width="1290" height="1644" />
                  </svg>
                </div>
                <div className="modos">
                  <button
                    type="button"
                    className="pildora"
                    disabled={!listo}
                    aria-pressed={modo === "solo"}
                    onClick={() => {
                      setModo("solo");
                      setAmigosEnJuego(false);
                      window.history.replaceState(null, "", window.location.pathname);
                    }}
                  >
                    Contra la máquina
                  </button>
                  <button
                    type="button"
                    className="pildora"
                    disabled={!listo}
                    aria-pressed={modo === "amigos"}
                    onClick={() => setModo("amigos")}
                  >
                    Con amigos
                  </button>
                </div>
              </>
            )}
            {modo === "amigos" ? (
              <Amigos onPartida={setAmigosEnJuego} />
            ) : (
              <form
                className="setup"
                onSubmit={(event) => {
                  event.preventDefault();
                  if (
                    guardada &&
                    guardada.fase !== "fin" &&
                    !confirm("¿Sustituir la partida guardada por una expedición nueva?")
                  ) {
                    return;
                  }
                  const pedido = numero.trim();
                  const creada = nuevaPartida(
                    Number(rivales),
                    nivel,
                    tarjetas === "negras",
                    Math.random,
                    pedido ? Number(pedido) : undefined,
                  ) as Partida | null;
                  if (!creada) {
                    setAviso("Elige un escenario del 1 al 6000.");
                    return;
                  }
                  setAviso("");
                  setRivales(String(creada.n - 1));
                  setTarjetas(creada.avanzada ? "negras" : "blancas");
                  empezar(creada);
                }}
              >
                <small>Juego de deducción · Solitario</small>
                <h1>Preparar expedición</h1>
                <div className="opciones">
                  <Opcion
                    titulo="Rivales"
                    nombre="rivales"
                    pares={[
                      ["2", "2"],
                      ["3", "3"],
                      ["4", "4"],
                    ]}
                    valor={rivales}
                    onChange={setRivales}
                  />
                  <Opcion
                    titulo="Tarjetas"
                    nombre="tarjetas"
                    pares={[
                      ["blancas", "Blancas", "estándar"],
                      ["negras", "Negras", "avanzadas"],
                    ]}
                    valor={tarjetas}
                    onChange={setTarjetas}
                  />
                  <Opcion
                    titulo="Dificultad"
                    nombre="nivel"
                    pares={NIVELES}
                    valor={nivel}
                    onChange={(valor) => setNivel(valor as Dificultad)}
                  />
                </div>

                <label className="numero">
                  <span>Tu nombre</span>
                  <input
                    maxLength={32}
                    value={nombre}
                    placeholder="El mismo de siempre"
                    aria-label="Tu nombre, para el ranking"
                    autoComplete="nickname"
                    suppressHydrationWarning
                    onChange={(event) => {
                      const valor = event.target.value.slice(0, 32);
                      setNombre(valor);
                      try {
                        localStorage.setItem("cryptid.nombre", valor.trim());
                      } catch {
                        /* modo privado */
                      }
                    }}
                  />
                </label>
                <label className="numero">
                  <span>Escenario</span>
                  <input
                    inputMode="numeric"
                    value={numero}
                    placeholder="Al azar"
                    aria-label="Número de escenario, vacío para uno al azar"
                    suppressHydrationWarning
                    onChange={(event) => {
                      setNumero(event.target.value.replace(/\D/g, "").slice(0, 4));
                      setAviso("");
                    }}
                  />
                </label>
                <p className="nota">6.000 escenarios · Del 1 al 6000</p>
                {aviso ? <p className="nota aviso">{aviso}</p> : null}
                {listo && guardada && guardada.fase !== "fin" ? (
                  <p className="nota partida-guardada">
                    Partida a medias, escenario {guardada.escenario ?? "—"}. Contra la máquina solo
                    se guarda una.
                  </p>
                ) : null}
                <div className="pie-setup">
                  {listo && guardada && guardada.fase !== "fin" ? (
                    <>
                      <button
                        type="button"
                        className="primario"
                        onClick={() => empezar(structuredClone(guardada))}
                      >
                        Continuar partida
                      </button>
                      <button
                        type="button"
                        className="salir-guardada"
                        onClick={() => {
                          olvidar();
                          setGuardada(null);
                        }}
                      >
                        Salir de la partida
                      </button>
                    </>
                  ) : null}
                  <button
                    className={guardada && guardada.fase !== "fin" ? "secundario" : "primario"}
                    disabled={!listo}
                    type="submit"
                  >
                    {guardada && guardada.fase !== "fin" ? "Nueva partida" : "Jugar"}{" "}
                    <ArrowRight size={17} />
                  </button>
                </div>
              </form>
            )}
            {!amigosEnJuego && <Directorio />}
          </section>
        ) : (
          <>
            <section className="cabecera">
              <h1>Mapa de campo</h1>
              <small>
                {partida.escenario ? `N.º ${partida.escenario} · ` : ""}
                {partida.avanzada ? "Negra" : "Blanca"}
              </small>
            </section>
            <div className="tablero">
              <div className="tapete">
                <div
                  className={(ampliar ? "marco zoom" : "marco") + (colocarCubo ? " cubo" : "")}
                  ref={marco}
                  onScroll={(event) => {
                    scroll.current = {
                      x: event.currentTarget.scrollLeft,
                      y: event.currentTarget.scrollTop,
                    };
                  }}
                  onClick={(event) => {
                    if (partida.fase === "fin") return;
                    const celda = (event.target as Element).closest("[data-celda]");
                    if (!celda) return;
                    setSeleccion(Number((celda as HTMLElement).dataset.celda));
                  }}
                  onKeyDown={(event) => {
                    const celda = (event.target as Element).closest("[data-celda]");
                    if (!celda || partida.fase === "fin") return;
                    const actual = Number((celda as HTMLElement).dataset.celda);
                    const delta: Record<string, number> = {
                      ArrowUp: -12,
                      ArrowDown: 12,
                      ArrowLeft: -1,
                      ArrowRight: 1,
                    };
                    if (!(event.key in delta) && event.key !== "Enter" && event.key !== " ") return;
                    event.preventDefault();
                    teclado.current = true;
                    setSeleccion(Math.max(0, Math.min(107, actual + (delta[event.key] ?? 0))));
                  }}
                  dangerouslySetInnerHTML={{ __html: mapaHtml }}
                />
                <div className="herramientas">
                  <button type="button" aria-pressed={ampliar} onClick={() => setAmpliar(!ampliar)}>
                    {ampliar ? <ZoomOut /> : <ZoomIn />} {ampliar ? "Ajustar" : "Ampliar"}
                  </button>
                  <button type="button" aria-pressed={marcar} onClick={() => setMarcar(!marcar)}>
                    <Focus /> Ver mi hábitat
                  </button>
                  <button
                    type="button"
                    aria-pressed={vistaMapa === "3d"}
                    onClick={() => setVistaMapa((valor) => (valor === "3d" ? "2d" : "3d"))}
                  >
                    {vistaMapa === "3d" ? "Vista 2D" : "Vista 3D"}
                  </button>
                  <span className="ronda">
                    {partida.fase === "fin" ? `Ganada en ${partida.ronda}` : `Ronda ${partida.ronda}`}
                  </span>
                </div>
              </div>
              <aside className="panel">
                <div className={mia?.negativa ? "carta negra" : "carta"}>
                  <small>Tu pista</small>
                  <p className="pista">{mia?.texto}</p>
                </div>
                <section className="turno">
                  <small role="status" className={partida.turno === 0 ? "tu-turno" : "turno-ajeno"}>
                    {partida.fase === "fin"
                      ? "Fin de la partida"
                      : partida.fase === "confirma" && partida.consulta
                        ? `${nombres[partida.consulta.de]} te pregunta`
                        : partida.turno !== 0
                          ? `Turno de ${nombres[partida.turno]}`
                          : partida.fase === "inicio"
                            ? `Tu turno · Cubo inicial ${1 + Math.floor(partida.apertura / partida.n)}/2`
                            : `Tu turno · Ronda ${partida.ronda}`}
                  </small>
                  {partida.fase === "fin" ? (
                    <>
                      <h2>
                        {partida.victoria === 0
                          ? "Has encontrado al críptido"
                          : `Gana ${nombres[partida.victoria ?? 0]}`}
                      </h2>
                      <p>
                        Hábitat en <strong>{coordenada(partida.busqueda ?? 0)}</strong>
                        {partida.victoria === 0 && partida.anotada
                          ? `. Entran en el ranking ${partida.n === 5 ? 30 : partida.n === 4 ? 20 : 10} puntos.`
                          : ""}
                      </p>
                      {partida.victoria === 0 && !nombre.trim() ? (
                        <label className="numero">
                          <span>Tu nombre, para el ranking</span>
                          <input
                            maxLength={32}
                            value={nombre}
                            placeholder="El mismo de siempre"
                            onChange={(event) => {
                              const valor = event.target.value.slice(0, 32);
                              setNombre(valor);
                              try {
                                localStorage.setItem("cryptid.nombre", valor.trim());
                              } catch {
                                /* modo privado */
                              }
                            }}
                          />
                        </label>
                      ) : null}
                      <ul className="fin">
                        {partida.pistas.map((pista, j) => (
                          <li key={j}>
                            <b>{nombres[j]}</b> · {partida.catalogo[pista].texto}
                          </li>
                        ))}
                      </ul>
                      <button
                        className="primario"
                        onClick={() => {
                          setGuardada(partida);
                          setEnMesa(false);
                        }}
                      >
                        Volver al inicio
                      </button>
                    </>
                  ) : (
                    <>
                      <p className="detalle">{elegida ? describir(elegida) : "Toca una casilla"}</p>
                      {fichasElegidas.length > 0 && (
                        <div className="ocupacion">
                          {fichasElegidas.map((f) => (
                            <span
                              key={f.jugador}
                              aria-label={`${nombres[f.jugador]}, ${f.si ? "disco" : "cubo"}`}
                            >
                              <Miniatura tipo={f.si ? "disco" : "cubo"} color={tintas[f.jugador]} numero={f.jugador + 1} />
                            </span>
                          ))}
                        </div>
                      )}
                      {partida.fase === "confirma" && partida.consulta && mia && (
                        <div className="preguntas">
                          <p className="nota">
                            {nombres[partida.consulta.de]} marca {coordenada(partida.consulta.i)}. Tu
                            pista responde{" "}
                            <b>{mia.si[partida.consulta.i] ? "disco" : "cubo"}</b>.
                          </p>
                          <button type="button" className="primario" onClick={confirmar}>
                            De acuerdo
                          </button>
                        </div>
                      )}
                      {partida.turno === 0 && partida.fase === "turno" && !elegida && (
                        <p className="nota">Elige una casilla para buscar ahí o preguntar a un rival.</p>
                      )}
                      {partida.turno === 0 && partida.fase === "turno" && elegida && (
                        <div className="preguntas">
                          {nombres.slice(1, partida.n).map((nombre, indice) => {
                            const jugador = indice + 1;
                            const libre = disponible(partida, seleccion, jugador);
                            return (
                              <button
                                key={nombre}
                                type="button"
                                disabled={!libre || anuncio != null}
                                onClick={() => preguntarA(jugador)}
                              >
                                Preguntar a {nombre} ({coloresJugador[jugador].nombre})
                              </button>
                            );
                          })}
                          <button
                            type="button"
                            className="primario"
                            disabled={!puedeBuscar}
                            onClick={() => aplicar({ tipo: "buscar", i: seleccion })}
                          >
                            <Search /> Buscar aquí
                          </button>
                          {!puedeBuscar ? (
                            <p className="nota">
                              {hayCubo
                                ? "Hay un cubo: esta casilla ya está descartada y no se puede buscar."
                                : fichasElegidas.length
                                  ? "Los discos no impiden buscar. Tu pista no admite esta casilla."
                                  : "Tu pista no admite esta casilla."}
                            </p>
                          ) : fichasElegidas.some((ficha) => ficha.jugador === 0) ? (
                            <p className="nota">
                              Puedes buscar aquí. Ya tienes un disco, así que el de esta búsqueda lo
                              pondrás después en otra casilla de tu pista. La búsqueda no se mueve.
                            </p>
                          ) : fichasElegidas.length ? (
                            <p className="nota">
                              Puedes buscar aquí. Los discos de otros jugadores no lo impiden.
                            </p>
                          ) : null}
                        </div>
                      )}
                      {partida.turno === 0 && partida.fase !== "turno" && (
                        <div className="preguntas">
                          {modoDisco && (
                            <p className="nota">
                              La búsqueda sigue en {coordenada(partida.busqueda ?? 0)}. Ya tienes un
                              disco ahí, así que coloca este en otra casilla iluminada de tu pista.
                            </p>
                          )}
                          {puedeColocar && (
                            <button
                              className="primario"
                              onClick={() =>
                                aplicar({
                                  tipo: modoDisco ? "disco" : "cubo",
                                  i: seleccion,
                                })
                              }
                            >
                              <Miniatura tipo={modoDisco ? "disco" : "cubo"} color={tintas[0]} />
                              Colocar {modoDisco ? "disco" : "cubo"}
                            </button>
                          )}
                        </div>
                      )}
                      {elegida &&
                        partida.turno === 0 &&
                        partida.fase !== "turno" &&
                        !puedeColocar && (
                          <p className="nota">
                            {!disponible(partida, seleccion, 0)
                              ? seleccion === partida.busqueda
                                ? "Esa es la casilla de la búsqueda. El disco nuevo va en otra."
                                : "Casilla ocupada."
                              : modoDisco
                                ? "Elige una casilla iluminada de tu pista."
                                : "Elige una casilla fuera de tu pista."}
                          </p>
                        )}
                    </>
                  )}
                </section>
                <div className="cinta" aria-label="Investigadores">
                  {nombres.slice(0, partida.n).map((nombre, j) => (
                    <span key={nombre} aria-current={partida.turno === j ? "true" : undefined}>
                      <Miniatura tipo="disco" color={tintas[j]} numero={j + 1} />
                      {nombre}
                    </span>
                  ))}
                </div>
                <p className="resumen">{partida.historial.at(-1)}</p>
              </aside>
              <Leyenda avanzada={partida.avanzada} />
            </div>
          </>
        )}
      </main>
      <dialog ref={diario} onClose={() => setGuiaAbierta(false)} aria-labelledby="titulo-diario">
        <div className="dialogo">
          <button
            type="button"
            className="cerrar"
            aria-label="Cerrar diario"
            onClick={() => diario.current?.close()}
          >
            ×
          </button>
          <h2 id="titulo-diario">Diario de partida</h2>
          <ol className="diario" reversed>
            {partida?.historial
              .slice()
              .reverse()
              .map((linea, i) => (
                <li key={i}>{linea}</li>
              ))}
          </ol>
        </div>
      </dialog>
      <dialog ref={guia} onClose={() => setGuiaAbierta(false)}>
        <div className="dialogo">
          <button
            type="button"
            className="cerrar"
            aria-label="Cerrar reglas"
            onClick={() => guia.current?.close()}
          >
            ×
          </button>
          <small>Cuaderno de campo</small>
          <h2>Cómo rastrear al críptido</h2>
          <p>
            Una única casilla cumple todas las pistas. Gana quien inicie allí una búsqueda. Las
            distancias se cuentan entre hexágonos y la casilla de origen cuenta como cero.
          </p>
          <h3>Preparación</h3>
          <p>
            En dos vueltas, cada participante coloca un cubo por vuelta en una casilla que su pista
            descarta.
          </p>
          <h3>En tu turno</h3>
          <p>
            <b>Pregunta</b> a un rival por cualquier casilla libre de cubos donde ese rival aún no
            tenga ficha. Responderá con un disco si su pista lo permite o con un cubo si lo
            descarta. Cuando provocas un cubo, debes colocar otro en una casilla distinta que tu
            pista descarte.
          </p>
          <p>
            <b>Busca</b> en una casilla compatible con tu pista y coloca tu disco. Si ya tenías uno
            allí, coloca el disco adicional en otra casilla compatible. Los demás responden en orden
            y saltan quienes ya tienen disco allí. El primer cubo detiene la búsqueda. Si todos la
            admiten, ganas.
          </p>
          <h3>Cómo leer el mapa</h3>
          <div className="claves">
            {Object.entries(fondos).map(([id, color]) => (
              <span key={id}>
                <i style={{ background: color }} />
                {terrenos[id as keyof typeof terrenos]}
              </span>
            ))}
          </div>
          <div className="claves">
            {["cubo", "disco", "monolito", "cabaña"].map((tipo) => (
              <span key={tipo}>
                <Miniatura tipo={tipo} />
                {tipo}
              </span>
            ))}
          </div>
          <p>
            Disco: posible. Cubo: descartada. El número identifica al investigador. El oso lleva un
            borde negro discontinuo y el puma, uno rojo continuo.
          </p>
          <h3>Pistas posibles</h3>
          <ul>
            <li>En uno de dos terrenos.</li>
            <li>A 1 o menos de un terreno, o de cualquier territorio animal.</li>
            <li>A 2 o menos de oso, puma, cabaña o monolito.</li>
            <li>A 3 o menos de estructuras de un color.</li>
          </ul>
          <p>
            Las tarjetas negras añaden estructuras negras y la negación de estas pistas. Cada
            expedición sale de un escenario ya resuelto: una sola casilla cumple todas las pistas a
            la vez.
          </p>
          <p className="credito">
            Adaptación de aficionados de Cryptid, de Ruth Veevers y Hal Duncan. Escenarios de
            Cryptid Game Generator v1.1. Ilustración de portada de Kwanchai Moriya para Osprey
            Games.
          </p>
        </div>
      </dialog>
    </div>
  );
}
