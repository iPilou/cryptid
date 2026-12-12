import { useEffect, useState, type FormEvent } from "react";
import { codigoMesa } from "@/cryptid/codigo.js";
import { coloresJugador } from "@/cryptid/colores-jugador.js";
import { dibujar } from "@/cryptid/cartografia.js";
import { coordenada } from "@/cryptid/mapa.js";
import { Leyenda } from "@/components/cryptid/leyenda";

const CLAVE = "cryptid.mesa.amigos";

type Asiento = { color: number; nombre: string; tinta: string; ocupado: boolean; maquina?: boolean };
type Pista = { texto: string; negativa: boolean; si: boolean[] };
type Publica = {
  iniciada: boolean;
  n: number;
  escenario: number;
  avanzada: boolean;
  turno: number;
  fase: string;
  apertura: number;
  ronda: number;
  busqueda: number | null;
  victoria: number | null;
  consulta?: { jugador: number; i: number; de: number } | null;
  historial: string[];
  fichas: { jugador: number; si: boolean }[][];
  mapa: {
    i: number;
    terreno: string;
    animal: string | null;
    estructura: { tipo: string; color: string } | null;
  }[];
  asientos: Asiento[];
  apodos: string[];
  completa: boolean;
  pistasFin: string[] | null;
};
type Sala = {
  observando?: boolean;
  libre: boolean;
  id: string;
  nombre: string;
  codigo: string;
  yo: number | null;
  ficha: string | null;
  pista: Pista | null;
  asientos: Asiento[];
  publica: Publica | null;
};

async function pedir(url: string, cuerpo?: unknown): Promise<Sala> {
  const respuesta = await fetch(
    url,
    cuerpo
      ? {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(cuerpo),
        }
      : undefined,
  );
  const datos = await respuesta.json().catch(() => ({}));
  if (!respuesta.ok) throw new Error(datos.error || "No se pudo contactar con la mesa.");
  return datos as Sala;
}

export function Amigos({ onPartida }: { onPartida?: (enJuego: boolean) => void }) {
  const [jugador, setJugador] = useState("");
  const [nombreManual, setNombreManual] = useState("");
  const [nombreTocado, setNombreTocado] = useState(false);
  const [codigo, setCodigo] = useState("");
  const [id, setId] = useState("");
  const [libre, setLibre] = useState(false);
  const [acepta, setAcepta] = useState(false);
  const [mirar, setMirar] = useState(false);
  const [crear, setCrear] = useState(false);
  const [plazas, setPlazas] = useState("3");
  const [tarjetas, setTarjetas] = useState("blancas");
  const [numero, setNumero] = useState("");
  const [aviso, setAviso] = useState("");
  const [sala, setSala] = useState<Sala | null>(null);
  const [seleccion, setSeleccion] = useState(-1);
  const [ampliar, setAmpliar] = useState(false);
  const [marcar, setMarcar] = useState(false);
  const [vista, setVista] = useState<"2d" | "3d">("3d");
  const [nivelMaquina, setNivelMaquina] = useState<"facil" | "media" | "dificil">("media");
  const [ocupado, setOcupado] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const [guardada, setGuardada] = useState<{
    codigo: string;
    ficha: string;
    jugador?: string;
  } | null>(null);

  useEffect(() => {
    try {
      const guardado = localStorage.getItem("cryptid.nombre")?.trim();
      if (guardado) setJugador(guardado);
    } catch {
      /* modo privado */
    }
  }, []);

  useEffect(() => {
    onPartida?.(Boolean(sala?.pista || sala?.observando));
    return () => onPartida?.(false);
  }, [Boolean(sala?.pista || sala?.observando), onPartida]);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const invitacion = params.get("sala") || "";
    setId(invitacion);
    setMirar(params.get("ver") === "1");
    if (invitacion) {
      setLibre(params.get("libre") === "1");
      fetch("/api/mesa")
        .then((r) => r.json())
        .then((lista: { id: string; libre: boolean }[]) => {
          const m = lista.find((m) => m.id === invitacion);
          if (m) setLibre(m.libre);
        })
        .catch(() => {});
    }
    if (params.has("mesa")) window.history.replaceState(null, "", location.pathname);
    if (!invitacion) return;
    let dato = null;
    try {
      dato = JSON.parse(localStorage.getItem(CLAVE + "." + invitacion) || "null");
      if (dato?.ficha && dato.codigo) setGuardada(dato);
    } catch {
      /* almacenamiento no disponible */
    }
    if (params.get("ver") === "1" || !dato?.ficha || !dato.codigo) return;
    pedir("/api/mesa", { op: "estado", codigo: dato.codigo, ficha: dato.ficha })
      .then((propia) => ocupar(propia))
      .catch(() => setAviso("No he podido recuperar tu asiento en esta mesa."));
  }, []);

  useEffect(() => {
    if (!sala?.codigo || ocupado) return;
    let activa = true;
    const t = window.setInterval(async () => {
      try {
        const nueva = await pedir("/api/mesa", {
          op: sala.observando ? "observar" : sala.ficha ? "estado" : "consultar",
          id: sala.id,
          codigo: sala.codigo,
          ficha: sala.ficha,
        });
        if (activa) setSala(nueva);
      } catch {
        /* se reintentará en el siguiente sondeo */
      }
    }, 1800);
    return () => {
      activa = false;
      window.clearInterval(t);
    };
  }, [sala?.codigo, sala?.ficha, ocupado]);

  const sugerida = jugador.trim() ? `Mesa de ${jugador.trim()}`.slice(0, 40) : "";
  const nombre = nombreTocado ? nombreManual : sugerida;
  const publica = sala?.publica;
  const yo = sala?.yo;
  const miTurno =
    publica &&
    publica.iniciada &&
    yo !== null &&
    publica.turno === yo &&
    publica.completa &&
    publica.fase !== "fin";

  function ocupar(nueva: Sala) {
    setId(nueva.id);
    setSala(nueva);
    setCopiado(false);
    const asiento = {
      codigo: nueva.codigo,
      ficha: nueva.ficha!,
      jugador: nueva.publica?.apodos[nueva.yo!],
    };
    try {
      localStorage.setItem(CLAVE + "." + nueva.id, JSON.stringify(asiento));
    } catch {}
    setGuardada(asiento);
    window.history.replaceState(
      null,
      "",
      location.pathname + "?sala=" + encodeURIComponent(nueva.id),
    );
  }
  async function enviar(event: FormEvent) {
    event.preventDefault();
    if (ocupado) return;
    setOcupado(true);
    setAviso("");
    try {
      if (crear) {
        const nueva = await pedir("/api/mesa", {
          op: "abrir",
          libre,
          espectadores: acepta,
          nombre,
          codigo,
          jugador,
          plazas: Number(plazas),
          avanzada: tarjetas === "negras",
          escenario: numero ? Number(numero) : undefined,
        });
        ocupar(nueva);
        if (nueva.ficha) localStorage.setItem("cryptid.mesa.dueno." + nueva.id, nueva.ficha);
      } else {
        if (mirar) {
          setSala(await pedir("/api/mesa", { op: "observar", id, codigo: libre ? "" : codigo }));
          return;
        }
        const mesa = await pedir("/api/mesa", { op: "consultar", codigo: libre ? "" : codigo, id });
        // Recupera un asiento del formato antiguo solo después de introducir su código.
        let anterior;
        try {
          anterior = JSON.parse(localStorage.getItem(CLAVE) || "null");
        } catch {}
        if (anterior?.codigo === mesa.codigo && anterior.ficha) {
          try {
            const propia = await pedir("/api/mesa", {
              op: "estado",
              codigo: mesa.codigo,
              ficha: anterior.ficha,
            });
            ocupar(propia);
            localStorage.removeItem(CLAVE);
            return;
          } catch {
            /* el asiento antiguo puede haber caducado */
          }
        }
        setSala(mesa);
      }
    } catch (e) {
      setAviso(e instanceof Error ? e.message : "No se pudo abrir la mesa.");
    } finally {
      setOcupado(false);
    }
  }
  async function elegir(color: number) {
    if (!sala || ocupado) return;
    setOcupado(true);
    setAviso("");
    try {
      ocupar(
        await pedir("/api/mesa", {
          op: "sentar",
          id: sala.id,
          codigo: sala.codigo,
          jugador,
          color,
        }),
      );
    } catch (e) {
      setAviso(e instanceof Error ? e.message : "No se pudo ocupar el asiento.");
    } finally {
      setOcupado(false);
    }
  }
  async function reanudar() {
    if (!guardada) return;
    try {
      ocupar(await pedir("/api/mesa", { op: "estado", ...guardada }));
    } catch {
      setGuardada(null);
      setAviso("Ese asiento ya no está disponible.");
    }
  }
  async function copiar() {
    if (!sala) return;
    try {
      await navigator.clipboard.writeText(
        location.origin + location.pathname + "?sala=" + encodeURIComponent(sala.id),
      );
      setCopiado(true);
    } catch {
      setAviso("Puedes copiar la dirección de esta página.");
    }
  }
  async function actuar(movimiento: { tipo: string; i: number; jugador?: number }) {
    if (!sala?.ficha) return;
    setAviso("");
    setOcupado(true);
    try {
      const siguiente = await pedir("/api/mesa", {
        op: "jugar",
        codigo: sala.codigo,
        ficha: sala.ficha,
        movimiento,
      });
      setSala(siguiente);
    } catch (error) {
      setAviso(error instanceof Error ? error.message : "Movimiento rechazado.");
    } finally {
      setOcupado(false);
    }
  }

  async function iniciar() {
    if (!sala?.ficha || ocupado) return;
    setOcupado(true);
    setAviso("");
    try {
      setSala(await pedir("/api/mesa", { op: "iniciar", codigo: sala.codigo, ficha: sala.ficha }));
    } catch (e) {
      setAviso(e instanceof Error ? e.message : "No se pudo iniciar.");
    } finally {
      setOcupado(false);
    }
  }
  async function completar() {
    if (!sala?.ficha || ocupado) return;
    setOcupado(true);
    setAviso("");
    try {
      setSala(
        await pedir("/api/mesa", {
          op: "completar",
          codigo: sala.codigo,
          ficha: sala.ficha,
          dificultad: nivelMaquina,
        }),
      );
    } catch (e) {
      setAviso(e instanceof Error ? e.message : "No se pudo completar la mesa.");
    } finally {
      setOcupado(false);
    }
  }
  async function salir() {
    if (!sala) return;
    setOcupado(true);
    setAviso("");
    try {
      if (sala.ficha) {
        await pedir("/api/mesa", {
          op: "salir",
          codigo: sala.codigo,
          ficha: sala.ficha,
        });
        try {
          localStorage.removeItem(CLAVE + "." + sala.id);
        } catch {
          /* almacenamiento no disponible */
        }
      }
      setSala(null);
      setId("");
      setGuardada(null);
      setOcupado(false);
      window.history.replaceState(null, "", location.pathname);
    } catch (e) {
      setAviso(e instanceof Error ? e.message : "No se pudo salir.");
      setOcupado(false);
    }
  }

  if (!sala)
    return (
      <form className="setup" onSubmit={enviar}>
        <h2>{id ? "Entrar por invitación" : crear ? "Crear una mesa" : "Entrar en una mesa"}</h2>
        {!id && (
          <div className="modo-mesa" role="group" aria-label="Entrar o crear mesa">
            <button
              type="button"
              aria-pressed={!crear}
              onClick={() => {
                setCrear(false);
                setLibre(false);
                setAviso("");
              }}
            >
              <strong>Entrar</strong>
              <span>Únete con el código que te han pasado.</span>
            </button>
            <button
              type="button"
              aria-pressed={crear}
              onClick={() => {
                setCrear(true);
                setLibre(false);
                setAviso("");
              }}
            >
              <strong>Crear mesa</strong>
              <span>Abre una partida nueva e invita al resto.</span>
            </button>
          </div>
        )}
        {guardada && (
          <button type="button" onClick={reanudar}>
            Reanudar como {guardada.jugador || "jugador"}
          </button>
        )}
        <div className="entrada-mesa">
          {!mirar && (
            <label>
              Tu nombre
              <input
                maxLength={32}
                required
                value={jugador}
                onChange={(e) => {
                  setJugador(e.target.value);
                  try {
                    localStorage.setItem("cryptid.nombre", e.target.value.trim());
                  } catch {
                    /* modo privado */
                  }
                }}
                autoComplete="off"
              />
            </label>
          )}
          {crear && (
            <label>
              Nombre público de la mesa
              <input
                maxLength={40}
                value={nombre}
                placeholder="Mesa de tu nombre"
                onChange={(e) => {
                  const valor = e.target.value;
                  if (!valor.trim() || valor === sugerida) {
                    setNombreTocado(false);
                    setNombreManual("");
                    return;
                  }
                  setNombreTocado(true);
                  setNombreManual(valor.slice(0, 40));
                }}
              />
            </label>
          )}
          {crear && (
            <fieldset>
              <legend>Acceso</legend>
              <label>
                <input
                  type="checkbox"
                  checked={libre}
                  onChange={(e) => setLibre(e.target.checked)}
                />{" "}
                Entrada sin clave
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={acepta}
                  onChange={(e) => setAcepta(e.target.checked)}
                />{" "}
                Se aceptan espectadores
              </label>
            </fieldset>
          )}
          {!libre && (
            <label>
              Código de mesa
              <input
                required
                maxLength={24}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                value={codigo}
                onChange={(e) => setCodigo(e.target.value)}
                placeholder={
                  crear ? "Elige un código para el grupo" : "Escribe el código compartido"
                }
              />
            </label>
          )}
        </div>
        {crear && (
          <>
            <div className="opciones">
              <fieldset>
                <legend>Jugadores</legend>
                <div className="grupo">
                  {["3", "4", "5"].map((n) => (
                    <label key={n}>
                      <input
                        type="radio"
                        name="plazas"
                        value={n}
                        checked={plazas === n}
                        onChange={() => setPlazas(n)}
                      />
                      {n}
                    </label>
                  ))}
                </div>
              </fieldset>
              <fieldset>
                <legend>Tarjetas</legend>
                <div className="grupo">
                  {(
                    [
                      ["blancas", "Blancas", "estándar"],
                      ["negras", "Negras", "avanzadas"],
                    ] as const
                  ).map(([t, etiqueta, detalle]) => (
                    <label key={t}>
                      <input
                        type="radio"
                        name="cartas"
                        checked={t === tarjetas}
                        onChange={() => setTarjetas(t)}
                      />
                      <span className="doble">
                        {etiqueta}
                        <span className="detalle">{detalle}</span>
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
            </div>
            <label className="numero">
              <span>Escenario</span>
              <input
                aria-label="Escenario"
                inputMode="numeric"
                placeholder="Al azar"
                value={numero}
                onChange={(e) => setNumero(e.target.value.replace(/\D/g, "").slice(0, 4))}
              />
            </label>
          </>
        )}
        {aviso && <p role="alert">{aviso}</p>}
        <button
          className="primario"
          disabled={
            ocupado ||
            (!mirar && !jugador.trim()) ||
            (!libre && !codigoMesa(codigo)) ||
            (crear && !nombre.trim())
          }
        >
          {crear ? "Crear la mesa" : mirar ? "Ver partida" : "Entrar en la mesa"}
        </button>
      </form>
    );

  if (sala.observando && publica)
    return (
      <section className="panel">
        <h2>{sala.nombre} · Espectador</h2>
        <p>
          {publica.fase === "fin"
            ? "Partida terminada"
            : "Turno de " + publica.apodos[publica.turno]}
        </p>
        <div className="tapete">
          <div
            className={ampliar ? "marco zoom" : "marco"}
            dangerouslySetInnerHTML={{
              __html: dibujar(publica.mapa, {
                fichas: publica.fichas,
                apodos: publica.apodos,
                modo: vista,
              }),
            }}
          />
          <Leyenda avanzada={publica.avanzada} />
        </div>
        <p>{publica.historial.at(-1)}</p>
        <button onClick={() => setAmpliar(!ampliar)}>{ampliar ? "Ajustar" : "Ampliar"}</button>
        <button type="button" aria-pressed={vista === "3d"} onClick={() => setVista(vista === "3d" ? "2d" : "3d")}>
          {vista === "3d" ? "Vista 2D" : "Vista 3D"}
        </button>
        <span className="ronda">
          {publica.fase === "fin" ? `Ganada en ${publica.ronda}` : `Ronda ${publica.ronda}`}
        </span>
        <button onClick={() => salir()}>Salir</button>
      </section>
    );
  if (yo == null || !publica || !sala.pista)
    return (
      <section className="setup">
        <h2>{sala.nombre}</h2>
        <p>Elige tu color, {jugador}.</p>
        <div className="colores">
          {sala.asientos.map((a) => (
            <button
              type="button"
              className="color"
              key={a.color}
              style={{ background: a.tinta }}
              disabled={a.ocupado || ocupado}
              onClick={() => elegir(a.color)}
            >
              {a.nombre}
              {a.ocupado ? " · ocupado" : ""}
            </button>
          ))}
        </div>
        {aviso && <p role="alert">{aviso}</p>}
        <button type="button" onClick={() => salir()}>
          Volver al vestíbulo
        </button>
      </section>
    );

  const marca =
    publica.fase === "confirma" && publica.consulta
      ? publica.consulta.i
      : publica.fase === "disco" && publica.busqueda != null
        ? publica.busqueda
        : miTurno && publica.fase === "turno" && seleccion >= 0
          ? seleccion
          : -1;
  const colocarCubo = Boolean(miTurno && publica.fase === "cubo" && sala.pista);
  const modoDisco = Boolean(miTurno && publica.fase === "disco" && sala.pista);
  const mapaHtml = dibujar(publica.mapa, {
    fichas: publica.fichas,
    seleccion,
    apodos: publica.apodos,
    posibles: colocarCubo
      ? sala.pista.si.map(
          (vale, i) => !vale && !publica.fichas[i]?.some((f) => !f.si || f.jugador === yo),
        )
      : modoDisco
        ? sala.pista.si.map(
            (vale, i) => vale && !publica.fichas[i]?.some((f) => f.jugador === yo),
          )
        : marcar
          ? sala.pista.si
          : null,
    tinte: colocarCubo ? "cubo" : modoDisco ? "disco" : null,
    modo: vista,
    marca,
    criatura: publica.fase === "fin" ? (publica.busqueda ?? -1) : -1,
  });
  const otros = publica.asientos.filter((asiento) => asiento.color !== yo && asiento.ocupado);
  const puedeBuscarAqui = Boolean(
    sala.pista &&
    seleccion >= 0 &&
    sala.pista.si[seleccion] &&
    !publica.fichas[seleccion]?.some((f) => !f.si),
  );
  const faltan = publica.asientos
    .filter((asiento) => !asiento.ocupado)
    .map((asiento) => asiento.nombre);

  return (
    <>
      <section className="cabecera">
        <div>
          <small>
            Mesa · escenario {publica.escenario} ·{" "}
            {publica.avanzada ? "Tarjeta negra" : "Tarjeta blanca"}
          </small>
          <h2>{sala.nombre}</h2>
          <p>
            {publica.apodos[yo]} · {coloresJugador[yo].nombre}
          </p>
          <div className="invitacion">
            <span>
              {sala.libre ? (
                "Entrada sin clave"
              ) : (
                <>
                  Código: <strong>{sala.codigo}</strong>
                </>
              )}
            </span>
            <button type="button" onClick={copiar}>
              {copiado ? "Enlace copiado" : "Copiar invitación"}
            </button>
          </div>
        </div>
        <button
          type="button"
          className="enlace"
          onClick={() => salir()}
        >
          Salir
        </button>
        {!publica.iniciada && publica.completa && (
          <button className="primario" disabled={ocupado} onClick={iniciar}>
            Iniciar partida
          </button>
        )}
      </section>
      <div className="cinta">
        {publica.asientos.map((asiento) => (
          <span
            key={asiento.color}
            className={asiento.color === publica.turno && publica.completa ? "jug activo" : "jug"}
          >
            <span className="muestra" style={{ background: asiento.tinta }}>
              {asiento.color + 1}
            </span>
            {asiento.nombre}
            {asiento.maquina ? " · máquina" : asiento.ocupado || publica.iniciada ? "" : " · falta"}
          </span>
        ))}
      </div>
      <div className="tablero">
        <div className="tapete">
          <div
            className={(ampliar ? "marco zoom" : "marco") + (colocarCubo ? " cubo" : "")}
            onClick={(event) => {
              const celda = (event.target as HTMLElement).closest?.("[data-celda]");
              if (!celda) return;
              setSeleccion(Number((celda as HTMLElement).dataset.celda));
            }}
            dangerouslySetInnerHTML={{ __html: mapaHtml }}
          />
          <div className="herramientas">
            <button type="button" className="pildora" onClick={() => setAmpliar((valor) => !valor)}>
              {ampliar ? "Ajustar mapa" : "Ampliar mapa"}
            </button>
            <button
              type="button"
              className="pildora"
              aria-pressed={marcar}
              onClick={() => setMarcar(!marcar)}
            >
              Ver mi hábitat
            </button>
            <button
              type="button"
              className="pildora"
              aria-pressed={vista === "3d"}
              onClick={() => setVista((valor) => (valor === "3d" ? "2d" : "3d"))}
            >
              {vista === "3d" ? "Vista 2D" : "Vista 3D"}
            </button>
            <span className="ronda">
              {publica.fase === "fin" ? `Ganada en ${publica.ronda}` : `Ronda ${publica.ronda}`}
            </span>
          </div>
        </div>
        <aside className="panel">
          <div className={sala.pista.negativa ? "carta negra" : "carta"}>
            <small>{sala.pista.negativa ? "Tu pista negra" : "Tu pista"}</small>
            <p className="pista">{sala.pista.texto}</p>
          </div>
          <div className="carta">
            <small className={miTurno || (publica.fase === "confirma" && publica.consulta?.jugador === yo) ? "tu-turno" : "turno-ajeno"}>
              {publica.iniciada
                ? publica.fase === "fin"
                  ? "Fin de la expedición"
                  : publica.fase === "confirma" && publica.consulta
                    ? `${publica.apodos[publica.consulta.de]} te pregunta`
                    : miTurno
                      ? "Tu turno"
                      : `Turno de ${publica.apodos[publica.turno]}`
                : !publica.completa
                  ? "Esperando jugadores"
                  : "Mesa completa"}
            </small>
            <p className="mensaje" role="status">
              {!publica.iniciada && !publica.completa
                ? `Faltan ${faltan.join(", ")}. Pásales el enlace.`
                : !publica.iniciada
                  ? "Mesa completa. Pulsa Iniciar partida."
                  : publica.fase === "inicio"
                    ? "Coloca un cubo en una casilla que tu pista descarte."
                    : publica.fase === "cubo"
                      ? "Te toca otro cubo, en una casilla distinta que tu pista descarte."
                      : publica.fase === "disco"
                        ? `La búsqueda sigue en ${coordenada(publica.busqueda ?? 0)}. Ya tienes un disco ahí: coloca este en otra casilla iluminada de tu pista.`
                        : publica.fase === "fin"
                          ? `Hábitat en ${coordenada(publica.busqueda ?? 0)}.`
                          : "Pregunta a otro color o inicia la búsqueda."}
            </p>
            {!publica.iniciada && !publica.completa && yo === 0 && publica.n >= 3 ? (
              <div className="opciones">
                <fieldset>
                  <legend>Dificultad de las máquinas</legend>
                  <div className="grupo">
                    {(
                      [
                        ["facil", "Fácil"],
                        ["media", "Media"],
                        ["dificil", "Difícil"],
                      ] as const
                    ).map(([id, etiqueta]) => (
                      <label key={id}>
                        <input
                          type="radio"
                          name="nivel-maquina"
                          checked={nivelMaquina === id}
                          onChange={() => setNivelMaquina(id)}
                        />
                        {etiqueta}
                      </label>
                    ))}
                  </div>
                </fieldset>
                <button type="button" className="primario" disabled={ocupado} onClick={completar}>
                  Completar con máquinas y empezar
                </button>
              </div>
            ) : null}
            {publica.fase === "fin" && publica.pistasFin ? (
              <ul className="fin">
                {publica.pistasFin.map((texto, indice) => (
                  <li key={publica.apodos[indice]}>
                    <b>{publica.apodos[indice]}</b> · {texto}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
          {publica.fase === "confirma" && publica.consulta?.jugador === yo && sala.pista ? (
            <div className="confirmar">
              <p className="nota">
                {publica.apodos[publica.consulta.de]} marca {coordenada(publica.consulta.i)}. Tu pista
                responde <b>{sala.pista.si[publica.consulta.i] ? "disco" : "cubo"}</b>.
              </p>
              <button
                type="button"
                className="primario"
                disabled={ocupado}
                onClick={() => actuar({ tipo: "confirmar", i: publica.consulta!.i })}
              >
                De acuerdo
              </button>
            </div>
          ) : null}
          {miTurno && publica.fase === "turno" ? (
            <div className="confirmar">
              {otros.map((a) => (
                <button
                  key={a.color}
                  type="button"
                  disabled={
                    ocupado ||
                    seleccion < 0 ||
                    publica.fichas[seleccion]?.some((f) => !f.si || f.jugador === a.color)
                  }
                  onClick={() => actuar({ tipo: "preguntar", i: seleccion, jugador: a.color })}
                >
                  Preguntar a {a.nombre} ({coloresJugador[a.color].nombre})
                </button>
              ))}
              <button
                type="button"
                className="primario"
                disabled={
                  seleccion < 0 ||
                  ocupado ||
                  !puedeBuscarAqui
                }
                onClick={() => actuar({ tipo: "buscar", i: seleccion })}
              >
                Buscar{seleccion >= 0 ? ` en ${coordenada(seleccion)}` : " aquí"}
              </button>
              {seleccion >= 0 && !puedeBuscarAqui ? (
                <p className="nota">
                  {publica.fichas[seleccion]?.some((f) => !f.si)
                    ? "Hay un cubo: esta casilla ya está descartada y no se puede buscar."
                    : publica.fichas[seleccion]?.some((f) => f.si)
                      ? "Los discos no impiden buscar. Tu pista no admite esta casilla."
                      : "Tu pista no admite esta casilla."}
                </p>
              ) : seleccion >= 0 && publica.fichas[seleccion]?.some((f) => f.jugador === yo) ? (
                <p className="nota">
                  Puedes buscar en {coordenada(seleccion)}. Ya tienes un disco, así que el de esta
                  búsqueda lo pondrás después en otra casilla. La búsqueda no se mueve.
                </p>
              ) : seleccion >= 0 && publica.fichas[seleccion]?.some((f) => f.si) ? (
                <p className="nota">
                  Puedes buscar en {coordenada(seleccion)}. Los discos de otros jugadores no lo impiden.
                </p>
              ) : null}
            </div>
          ) : null}
          {miTurno &&
          (publica.fase === "inicio" || publica.fase === "cubo" || publica.fase === "disco") ? (
            <button
              type="button"
              className="primario confirmar"
              disabled={
                seleccion < 0 ||
                ocupado ||
                (publica.fase === "disco" &&
                  (!sala.pista?.si[seleccion] ||
                    Boolean(publica.fichas[seleccion]?.some((f) => f.jugador === yo))))
              }
              onClick={() =>
                actuar({ tipo: publica.fase === "disco" ? "disco" : "cubo", i: seleccion })
              }
            >
              Colocar {publica.fase === "disco" ? "disco" : "cubo"}
              {seleccion >= 0 ? ` en ${coordenada(seleccion)}` : ""}
            </button>
          ) : null}
          {aviso ? <p className="nota aviso">{aviso}</p> : null}

          {publica.historial.length ? <p className="resumen">{publica.historial.at(-1)}</p> : null}
        </aside>
        <Leyenda avanzada={publica.avanzada} />
      </div>
    </>
  );
}
