import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { crearMapa, coordenada } from "@/cryptid/mapa.js";
import { describir, dibujar, tintas } from "@/cryptid/cartografia.js";
import { disponible, jugar, nombres, nuevaPartida, vista } from "@/cryptid/motor.js";
import { decidir } from "@/cryptid/rivales.js";
import "@/cryptid/mesa.css";

const CLAVE = "cryptid.cuaderno.1";
const NIVELES = [
  ["facil", "Fácil"],
  ["media", "Media"],
  ["dificil", "Difícil"],
] as const;

const JUEGO_NEGRO = "Las pistas pueden ser afirmativas o negativas. Incluye estructuras negras.";
const JUEGO_BLANCO = "Todas las pistas son afirmativas. Tres colores de estructuras.";

type Dificultad = "facil" | "media" | "dificil";
type Fase = "inicio" | "turno" | "cubo" | "disco" | "fin";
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
  escenario?: number;
  primero: number;
};

function semilla(inicio: number) {
  let estado = inicio >>> 0;
  return () => {
    estado = (Math.imul(1664525, estado) + 1013904223) >>> 0;
    return estado / 4294967296;
  };
}

const muestra = crearMapa(false, semilla(7)) as Celda[];

function cargar(): Partida | null {
  try {
    const copia = JSON.parse(localStorage.getItem(CLAVE) ?? "null") as Partida | null;
    if (copia?.mapa?.length === 108 && copia.pistas?.length === copia.n && copia.fichas?.length === 108) {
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

function Opcion({
  titulo,
  nombre,
  pares,
  valor,
  onChange,
}: {
  titulo: string;
  nombre: string;
  pares: readonly (readonly [string, string])[];
  valor: string;
  onChange: (valor: string) => void;
}) {
  return (
    <fieldset>
      <legend>{titulo}</legend>
      <div className="grupo">
        {pares.map(([id, etiqueta]) => (
          <label key={id}>
            <input type="radio" name={nombre} value={id} checked={valor === id} onChange={() => onChange(id)} />
            {etiqueta}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Expedicion() {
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
  const [objetivo, setObjetivo] = useState(1);
  const [marcar, setMarcar] = useState(false);
  const [ampliar, setAmpliar] = useState(false);
  const [registro, setRegistro] = useState(false);
  const [guiaAbierta, setGuiaAbierta] = useState(false);
  const [numero, setNumero] = useState("");
  const [aviso, setAviso] = useState("");
  const [listo, setListo] = useState(false);

  useLayoutEffect(() => {
    const marcoEl = marco.current;
    if (!marcoEl) return;
    marcoEl.scrollLeft = scroll.current.x;
    marcoEl.scrollTop = scroll.current.y;
  });

  useEffect(() => {
    const previa = cargar();
    if (previa) {
      setGuardada(previa);
      setRivales(String(previa.n - 1));
      setTarjetas(previa.avanzada ? "negras" : "blancas");
      setNivel(previa.dificultad);
    }
    setListo(true);
  }, []);

  useEffect(() => {
    if (!enMesa || !partida || guiaAbierta || partida.fase === "fin" || partida.turno === 0) return;
    const espera = window.setTimeout(() => {
      setPartida((actual) => {
        if (!actual || actual.fase === "fin" || actual.turno === 0) return actual;
        const copia = structuredClone(actual);
        jugar(copia, decidir(vista(copia, copia.turno)));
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

  function empezar(nueva: Partida) {
    scroll.current = { x: 0, y: 0 };
    guardar(nueva);
    setGuardada(nueva);
    setPartida(nueva);
    setSeleccion(-1);
    setObjetivo(1);
    setMarcar(false);
    setAmpliar(false);
    setRegistro(false);
    setEnMesa(true);
  }

  function instrucciones() {
    if (!partida) return "";
    if (partida.fase === "fin") {
      return partida.victoria === 0
        ? "Has encontrado al críptido."
        : `${nombres[partida.victoria ?? 0]} ha encontrado al críptido.`;
    }
    if (partida.turno !== 0) return `${nombres[partida.turno]} está investigando…`;
    if (partida.fase === "inicio") {
      return `Coloca tu ${partida.apertura < partida.n ? "primer" : "segundo"} cubo inicial.`;
    }
    if (partida.fase === "turno") return "¿Preguntas o inicias una búsqueda?";
    if (partida.fase === "cubo") return "Coloca un cubo en otra casilla.";
    return "Coloca tu disco en otra casilla compatible.";
  }

  const mapaOpciones = {
    fichas: partida?.fichas,
    seleccion: partida?.fase === "fin" ? (partida.busqueda ?? -1) : seleccion,
    posibles: marcar && partida ? partida.catalogo[partida.pistas[0]].si : null,
    mini: !enMesa,
  };
  const mapaHtml = dibujar(enMesa && partida ? partida.mapa : muestra, mapaOpciones);

  const mia = partida ? partida.catalogo[partida.pistas[0]] : null;
  const elegida = seleccion >= 0 && partida ? partida.mapa[seleccion] : null;
  const fichasElegidas = elegida && partida ? partida.fichas[seleccion] : [];
  const hayCubo = fichasElegidas.some((ficha) => !ficha.si);
  const puedePreguntar = Boolean(partida && elegida && disponible(partida, seleccion, objetivo));
  const puedeBuscar = Boolean(mia && elegida && mia.si[seleccion] && !hayCubo);
  const modoDisco = partida?.fase === "disco";
  const puedeColocar = Boolean(
    partida && mia && elegida && disponible(partida, seleccion, 0) && mia.si[seleccion] === modoDisco,
  );

  return (
    <div className="cuaderno">
      <header>
        <div className="marca">
          <span className="marca-icon" aria-hidden="true">
            ✷
          </span>
          Cryptid
        </div>
        <button
          type="button"
          className="enlace"
          onClick={() => {
            guia.current?.showModal();
            setGuiaAbierta(true);
          }}
        >
          Guía de campo
        </button>
      </header>
      <main>
        {!enMesa || !partida ? (
          <>
            <section className="portada">
              <div className="intro">
                <small>Cuaderno de campo</small>
                <h1>Cryptid</h1>
                <p>Un único hábitat. Cada investigador conoce una parte del mapa.</p>
              </div>
              <div className="atlas" aria-hidden="true" dangerouslySetInnerHTML={{ __html: mapaHtml }} />
            </section>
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
                  setAviso("Ese número no está entre los 5.011 escenarios verificados.");
                  return;
                }
                setAviso("");
                setRivales(String(creada.n - 1));
                setTarjetas(creada.avanzada ? "negras" : "blancas");
                empezar(creada);
              }}
            >
              <h2>Preparar expedición</h2>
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
                    ["blancas", "Blancas"],
                    ["negras", "Negras"],
                  ]}
                  valor={tarjetas}
                  onChange={setTarjetas}
                />
                <Opcion titulo="Dificultad de los rivales" nombre="nivel" pares={NIVELES} valor={nivel} onChange={(valor) => setNivel(valor as Dificultad)} />
              </div>
              <p className="nota">{tarjetas === "negras" ? JUEGO_NEGRO : JUEGO_BLANCO}</p>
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
              <p className="nota">
                5.011 escenarios del generador, cada uno con un solo hábitat. Déjalo vacío o escribe uno, por ejemplo 5738.
              </p>
              {aviso ? <p className="nota aviso">{aviso}</p> : null}
              <div className="pie-setup">
                {listo && guardada && guardada.fase !== "fin" ? (
                  <button type="button" className="primario" onClick={() => empezar(structuredClone(guardada))}>
                    Continuar partida
                  </button>
                ) : null}
                <button className={guardada && guardada.fase !== "fin" ? "secundario" : "primario"} type="submit">
                  {guardada && guardada.fase !== "fin" ? "Nueva partida" : "Iniciar expedición"} →
                </button>
              </div>
            </form>
          </>
        ) : (
          <>
            <section className="cabecera">
              <div>
                <small>
                  {partida.escenario ? `Escenario ${partida.escenario} · ` : ""}
                  {partida.avanzada ? "Tarjeta negra" : "Tarjeta blanca"} · IA {NIVELES.find(([id]) => id === partida.dificultad)?.[1]}
                </small>
                <h2>Mapa de campo</h2>
              </div>
              <button type="button" className="enlace" onClick={() => setEnMesa(false)}>
                Menú
              </button>
            </section>
            <div className="cinta">
              {nombres.slice(0, partida.n).map((nombre, indice) => (
                <span key={nombre} className={indice === partida.turno ? "jug activo" : "jug"}>
                  <span className="muestra" style={{ background: tintas[indice] }}>
                    {indice + 1}
                  </span>
                  {nombre}
                </span>
              ))}
            </div>
            <div className="tablero">
              <div className="tapete">
                <div
                  className={ampliar ? "marco zoom" : "marco"}
                  ref={marco}
                  onScroll={(event) => {
                    scroll.current = { x: event.currentTarget.scrollLeft, y: event.currentTarget.scrollTop };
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
                    const delta: Record<string, number> = { ArrowUp: -12, ArrowDown: 12, ArrowLeft: -1, ArrowRight: 1 };
                    if (!(event.key in delta) && event.key !== "Enter" && event.key !== " ") return;
                    event.preventDefault();
                    teclado.current = true;
                    setSeleccion(Math.max(0, Math.min(107, actual + (delta[event.key] ?? 0))));
                  }}
                  dangerouslySetInnerHTML={{ __html: mapaHtml }}
                />
                <ul className="leyenda">
                  <li><i style={{ background: "#3e9a46" }} />Bosque</li>
                  <li><i style={{ background: "#efc53a" }} />Desierto</li>
                  <li><i style={{ background: "#5aaee0" }} />Agua</li>
                  <li><i style={{ background: "#6a3a88" }} />Pantano</li>
                  <li><i style={{ background: "#c8ccd1" }} />Montaña</li>
                  <li><i className="piedra" />Menhir</li>
                  <li><i className="casa" />Cabaña</li>
                  <li><i className="oso" />Oso</li>
                  <li><i className="puma" />Puma</li>
                </ul>
                <div className="herramientas">
                  <button type="button" className="pildora" onClick={() => setAmpliar((valor) => !valor)}>
                    {ampliar ? "Ajustar mapa" : "Ampliar mapa"}
                  </button>
                  <button
                    type="button"
                    className="pildora"
                    aria-pressed={marcar}
                    onClick={() => setMarcar((valor) => !valor)}
                  >
                    {marcar ? "Ocultar filtro" : "Resaltar mi pista"}
                  </button>
                </div>
              </div>
              <aside className="panel">
                <div className={mia?.negativa ? "carta negra" : "carta"}>
                  <small>{mia?.negativa ? "Tu pista negra" : "Tu pista blanca"}</small>
                  <p className="pista">{mia?.texto}</p>
                </div>
                <div className="carta">
                  <small>
                    {partida.fase === "fin"
                      ? "Fin de la expedición"
                      : partida.fase === "inicio"
                        ? `Preparación · vuelta ${1 + Math.floor(partida.apertura / partida.n)}`
                        : `Ronda ${partida.ronda} · ${partida.turno === 0 ? "tu turno" : nombres[partida.turno]}`}
                  </small>
                  <p className="mensaje" role="status">
                    {instrucciones()}
                  </p>
                  {partida.fase === "fin" ? (
                    <>
                      <p>
                        Hábitat en <strong>{coordenada(partida.busqueda ?? 0)}</strong>.
                      </p>
                      <ul className="fin">
                        {partida.pistas.map((pista, jugador) => (
                          <li key={nombres[jugador]}>
                            <b>{nombres[jugador]}</b> · {partida.catalogo[pista].texto}
                          </li>
                        ))}
                      </ul>
                      <button type="button" className="primario" onClick={() => setEnMesa(false)}>
                        Volver a la expedición
                      </button>
                    </>
                  ) : (
                    <>
                      <p className="detalle">
                        {elegida ? (
                          <>
                            <b>{describir(elegida)}</b>
                            <br />
                            {fichasElegidas.map((ficha) => `${nombres[ficha.jugador]} · ${ficha.si ? "disco" : "cubo"}`).join(" / ") ||
                              "Sin fichas"}
                          </>
                        ) : (
                          "Selecciona una casilla del mapa."
                        )}
                      </p>
                      {partida.turno === 0 && partida.fase === "turno" ? (
                        <>
                          <div className="acciones">
                            <select
                              id="objetivo"
                              aria-label="Rival al que preguntar"
                              value={objetivo}
                              onChange={(event) => setObjetivo(Number(event.target.value))}
                            >
                              {nombres.slice(1, partida.n).map((nombre, indice) => (
                                <option key={nombre} value={indice + 1}>
                                  Preguntar a {nombre}
                                </option>
                              ))}
                            </select>
                            <button
                              type="button"
                              className="secundario"
                              disabled={!puedePreguntar}
                              onClick={() => aplicar({ tipo: "preguntar", i: seleccion, jugador: objetivo })}
                            >
                              Preguntar
                            </button>
                            <button
                              type="button"
                              className="primario"
                              disabled={!puedeBuscar}
                              onClick={() => aplicar({ tipo: "buscar", i: seleccion })}
                            >
                              Buscar aquí
                            </button>
                          </div>
                          {elegida && !puedeBuscar && !hayCubo ? (
                            <p className="nota">Tu pista descarta esta casilla para una búsqueda.</p>
                          ) : null}
                        </>
                      ) : null}
                      {partida.turno === 0 && (partida.fase === "inicio" || partida.fase === "cubo" || partida.fase === "disco") ? (
                        <>
                          <button
                            type="button"
                            className="primario"
                            disabled={!puedeColocar}
                            onClick={() => aplicar({ tipo: modoDisco ? "disco" : "cubo", i: seleccion })}
                          >
                            Colocar {modoDisco ? "disco" : "cubo"}
                          </button>
                          {elegida && !puedeColocar ? (
                            <p className="nota">Elige una casilla libre que cumpla la condición de tu ficha.</p>
                          ) : null}
                        </>
                      ) : null}
                      {elegida && hayCubo ? <p className="nota">Un cubo ya ha descartado esta casilla.</p> : null}
                    </>
                  )}
                </div>
                {partida.historial.length ? (
                  <div>
                    <p className="resumen">{partida.historial.at(-1)}</p>
                    <details className="registro" open={registro} onToggle={(event) => setRegistro(event.currentTarget.open)}>
                      <summary>Diario de la partida ({partida.historial.length})</summary>
                      <ol reversed>
                        {[...partida.historial].reverse().map((linea, indice) => (
                          <li key={`${partida.historial.length - indice}-${linea}`}>{linea}</li>
                        ))}
                      </ol>
                    </details>
                  </div>
                ) : null}
              </aside>
            </div>
          </>
        )}
      </main>
      <dialog
        ref={guia}
        onClose={() => setGuiaAbierta(false)}
      >
        <div className="dialogo">
          <button
            type="button"
            className="cerrar"
            aria-label="Cerrar guía"
            onClick={() => guia.current?.close()}
          >
            ×
          </button>
          <small>Cuaderno de campo</small>
          <h2>Cómo rastrear al críptido</h2>
          <p>
            Una única casilla cumple todas las pistas. Gana quien inicie allí una búsqueda. Las distancias se cuentan
            entre hexágonos y la casilla de origen cuenta como cero.
          </p>
          <h3>Preparación</h3>
          <p>En dos vueltas, cada participante coloca un cubo por vuelta en una casilla que su pista descarta.</p>
          <h3>En tu turno</h3>
          <p>
            <b>Pregunta</b> a un rival por cualquier casilla libre de cubos donde ese rival aún no tenga ficha. Responderá
            con un disco si su pista lo permite o con un cubo si lo descarta. Cuando provocas un cubo, debes colocar otro
            en una casilla distinta que tu pista descarte.
          </p>
          <p>
            <b>Busca</b> en una casilla compatible con tu pista y coloca tu disco. Si ya tenías uno allí, coloca el disco
            adicional en otra casilla compatible. Los demás responden en orden y saltan quienes ya tienen disco allí. El
            primer cubo detiene la búsqueda. Si todos la admiten, ganas.
          </p>
          <h3>Cómo leer el mapa</h3>
          <p>
            Los números de las fichas identifican a cada investigador. Un círculo admite la casilla y un cuadrado la
            descarta. El contorno discontinuo marca territorio de oso y el rojo continuo, de puma. Un triángulo es una
            cabaña y un octógono, un menhir. Toca una casilla para ver sus detalles. Usa las flechas del teclado para
            recorrer el mapa.
          </p>
          <h3>Pistas posibles</h3>
          <ul>
            <li>En uno de dos terrenos.</li>
            <li>A 1 o menos de un terreno, o de cualquier territorio animal.</li>
            <li>A 2 o menos de oso, puma, cabaña o menhir.</li>
            <li>A 3 o menos de estructuras de un color.</li>
          </ul>
          <p>
            Las tarjetas negras añaden estructuras negras y la negación de estas pistas. Cada expedición sale de un
            escenario ya resuelto: una sola casilla cumple todas las pistas a la vez.
          </p>
          <p className="credito">
            Adaptación de aficionados de Cryptid, de Ruth Veevers y Hal Duncan. Cartografía y escenarios digitales
            propios basados en las seis losetas del juego.
          </p>
        </div>
      </dialog>
    </div>
  );
}
