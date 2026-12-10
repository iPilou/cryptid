import { useEffect, useState, type FormEvent } from "react";
import { codigoMesa } from "@/cryptid/codigo.js";
import { coloresJugador } from "@/cryptid/colores-jugador.js";
import { dibujar } from "@/cryptid/cartografia.js";
import { coordenada } from "@/cryptid/mapa.js";

const CLAVE = "cryptid.mesa.amigos";

type Asiento = { color: number; nombre: string; tinta: string; ocupado: boolean };
type Pista = { texto: string; negativa: boolean };
type Publica = {
  n: number;
  escenario: number;
  avanzada: boolean;
  turno: number;
  fase: string;
  apertura: number;
  ronda: number;
  busqueda: number | null;
  victoria: number | null;
  historial: string[];
  fichas: { jugador: number; si: boolean }[][];
  mapa: { i: number; terreno: string; animal: string | null; estructura: { tipo: string; color: string } | null }[];
  asientos: Asiento[];
  apodos: string[];
  completa: boolean;
  pistasFin: string[] | null;
};
type Sala = {
  codigo: string;
  yo: number | null;
  ficha: string | null;
  pista: Pista | null;
  asientos: Asiento[];
  publica: Publica | null;
};

async function pedir(url: string, cuerpo?: unknown): Promise<Sala> {
  const respuesta = await fetch(url, cuerpo
    ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(cuerpo) }
    : undefined);
  const datos = await respuesta.json().catch(() => ({}));
  if (!respuesta.ok) throw new Error(datos.error || "No se pudo contactar con la mesa.");
  return datos as Sala;
}

export function Amigos({ onPartida }: { onPartida?: (enJuego: boolean) => void }) {
  const [nombre, setNombre] = useState("");
  const [plazas, setPlazas] = useState("3");
  const [tarjetas, setTarjetas] = useState("blancas");
  const [numero, setNumero] = useState("");
  const [aviso, setAviso] = useState("");
  const [sala, setSala] = useState<Sala | null>(null);
  const [seleccion, setSeleccion] = useState(-1);
  const [objetivo, setObjetivo] = useState(0);
  const [ampliar, setAmpliar] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [copiado, setCopiado] = useState(false);

  useEffect(() => {
    onPartida?.(Boolean(sala && sala.yo !== null && sala.pista));
  }, [sala, onPartida]);

  useEffect(() => () => onPartida?.(false), [onPartida]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const mesa = params.get("mesa");
    if (mesa) setNombre(mesa);
    const guardado = localStorage.getItem(CLAVE);
    if (!guardado) return;
    const { codigo, ficha } = JSON.parse(guardado) as { codigo?: string; ficha?: string };
    if (!codigo || !ficha) return;
    pedir(`/api/mesa?codigo=${encodeURIComponent(codigo)}&ficha=${encodeURIComponent(ficha)}`)
      .then(setSala)
      .catch(() => localStorage.removeItem(CLAVE));
  }, []);

  useEffect(() => {
    if (!sala?.codigo) return;
    const espera = window.setInterval(() => {
      if (ocupado) return;
      const consulta = sala.ficha
        ? `/api/mesa?codigo=${encodeURIComponent(sala.codigo)}&ficha=${encodeURIComponent(sala.ficha)}`
        : `/api/mesa?codigo=${encodeURIComponent(sala.codigo)}`;
      pedir(consulta).then(setSala).catch(() => {});
    }, 1500);
    return () => window.clearInterval(espera);
  }, [sala?.codigo, sala?.ficha, ocupado]);

  const codigo = codigoMesa(nombre);
  const publica = sala?.publica;
  const yo = sala?.yo;
  const miTurno = publica && yo !== null && publica.turno === yo && publica.completa && publica.fase !== "fin";

  async function abrir(event: FormEvent) {
    event.preventDefault();
    setAviso("");
    try {
      const creada = await pedir("/api/mesa", {
        op: "abrir",
        nombre,
        plazas: Number(plazas),
        avanzada: tarjetas === "negras",
        escenario: numero ? Number(numero) : undefined,
      });
      setSala(creada);
      const enlace = `${window.location.pathname}?mesa=${creada.codigo}`;
      window.history.replaceState(null, "", enlace);
    } catch (error) {
      setAviso(error instanceof Error ? error.message : "No se pudo abrir la mesa.");
    }
  }

  async function entrar() {
    setAviso("");
    try {
      const encontrada = await pedir(`/api/mesa?codigo=${encodeURIComponent(codigo)}`);
      setSala(encontrada);
      window.history.replaceState(null, "", `${window.location.pathname}?mesa=${encontrada.codigo}`);
    } catch (error) {
      setAviso(error instanceof Error ? error.message : "No se pudo entrar.");
    }
  }

  async function elegir(color: number) {
    if (!sala) return;
    setAviso("");
    setOcupado(true);
    try {
      const sentado = await pedir("/api/mesa", { op: "sentar", codigo: sala.codigo, color });
      localStorage.setItem(CLAVE, JSON.stringify({ codigo: sentado.codigo, ficha: sentado.ficha }));
      setSala(sentado);
      setObjetivo(sentado.asientos.find((asiento) => asiento.color !== sentado.yo)?.color ?? 0);
    } catch (error) {
      setAviso(error instanceof Error ? error.message : "Ese color no está libre.");
    } finally {
      setOcupado(false);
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

  function salir() {
    localStorage.removeItem(CLAVE);
    setSala(null);
    setSeleccion(-1);
  }

  if (!sala) {
    return (
      <form className="setup" onSubmit={abrir}>
        <h2>Mesa con amigos</h2>
        <p className="explicacion">
          Quien abre la mesa pone un nombre. Los demás escriben el mismo nombre, eligen un color libre y solo entonces ven su pista. Nadie recibe la pista de otro.
        </p>
        <label className="numero">
          <span>Nombre de la mesa</span>
          <input
            value={nombre}
            placeholder="bosque norte"
            aria-label="Nombre de la mesa"
            onChange={(event) => setNombre(event.target.value.slice(0, 32))}
          />
        </label>
        <p className="nota">{codigo ? "Nombre válido. Quien entre no verá este nombre en el enlace." : "Hacen falta al menos 3 letras o números."}</p>
        <div className="opciones">
          <fieldset>
            <legend>Jugadores</legend>
            <div className="grupo">
              {["3", "4", "5"].map((valor) => (
                <label key={valor}>
                  <input type="radio" name="plazas" value={valor} checked={plazas === valor} onChange={() => setPlazas(valor)} />
                  {valor}
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset>
            <legend>Tarjetas</legend>
            <div className="grupo">
              <label>
                <input type="radio" name="tarjetas-amigos" value="blancas" checked={tarjetas === "blancas"} onChange={() => setTarjetas("blancas")} />
                Blancas
              </label>
              <label>
                <input type="radio" name="tarjetas-amigos" value="negras" checked={tarjetas === "negras"} onChange={() => setTarjetas("negras")} />
                Negras
              </label>
            </div>
          </fieldset>
        </div>
        <label className="numero">
          <span>Escenario</span>
          <input
            inputMode="numeric"
            value={numero}
            placeholder="Al azar"
            aria-label="Número de escenario, vacío para uno al azar"
            onChange={(event) => setNumero(event.target.value.replace(/\D/g, "").slice(0, 4))}
          />
        </label>
        {aviso ? <p className="nota aviso">{aviso}</p> : null}
        <div className="pie-setup">
          <button className="primario" type="submit" disabled={!codigo}>Abrir mesa</button>
          <button className="secundario" type="button" disabled={!codigo} onClick={entrar}>Entrar</button>
        </div>
      </form>
    );
  }

  if (yo === null || !publica || !sala.pista) {
    const enlace = `${window.location.origin}${window.location.pathname}?mesa=${sala.codigo}`;
    return (
      <section className="setup">
        <h2>Elige tu color</h2>
        <p className="nota">En cuanto lo hagas verás solo tu pista. Pasa el enlace: ahí no sale el nombre de la mesa.</p>
        <button
          type="button"
          className="primario"
          onClick={() => {
            if (!navigator.clipboard) {
              setAviso("No se pudo copiar el enlace.");
              return;
            }
            navigator.clipboard.writeText(enlace).then(() => setCopiado(true)).catch(() => setAviso("No se pudo copiar el enlace."));
          }}
        >
          {copiado ? "Enlace copiado" : "Copiar enlace"}
        </button>
        <div className="colores">
          {sala.asientos.map((asiento) => (
            <button
              key={asiento.color}
              type="button"
              className="color"
              style={{ background: asiento.tinta }}
              disabled={asiento.ocupado || ocupado}
              onClick={() => elegir(asiento.color)}
            >
              {asiento.nombre}{asiento.ocupado ? " · ocupado" : ""}
            </button>
          ))}
        </div>
        {aviso ? <p className="nota aviso">{aviso}</p> : null}
        <button type="button" className="enlace" onClick={salir}>Otra mesa</button>
      </section>
    );
  }

  const mapaHtml = dibujar(publica.mapa, {
    fichas: publica.fichas,
    seleccion,
    apodos: publica.apodos,
  });
  const otros = publica.asientos.filter((asiento) => asiento.color !== yo && asiento.ocupado);
  const faltan = publica.asientos.filter((asiento) => !asiento.ocupado).map((asiento) => asiento.nombre);

  return (
    <>
      <section className="cabecera">
        <div>
          <small>
            Mesa · escenario {publica.escenario} · {publica.avanzada ? "Tarjeta negra" : "Tarjeta blanca"}
          </small>
          <h2>Eres {publica.apodos[yo]}</h2>
        </div>
        <button type="button" className="enlace" onClick={salir}>Salir de la mesa</button>
      </section>
      <div className="cinta">
        {publica.asientos.map((asiento) => (
          <span key={asiento.color} className={asiento.color === publica.turno && publica.completa ? "jug activo" : "jug"}>
            <span className="muestra" style={{ background: asiento.tinta }}>{asiento.color + 1}</span>
            {asiento.nombre}{asiento.ocupado ? "" : " · falta"}
          </span>
        ))}
      </div>
      <div className="tablero">
        <div className="tapete">
          <div
            className={ampliar ? "marco zoom" : "marco"}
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
          </div>
        </div>
        <aside className="panel">
          <div className={sala.pista.negativa ? "carta negra" : "carta"}>
            <small>{sala.pista.negativa ? "Tu pista negra" : "Tu pista"}</small>
            <p className="pista">{sala.pista.texto}</p>
          </div>
          <div className="carta">
            <small>
              {!publica.completa
                ? "Esperando jugadores"
                : publica.fase === "fin"
                  ? "Fin de la expedición"
                  : miTurno
                    ? "Tu turno"
                    : `Turno de ${publica.apodos[publica.turno]}`}
            </small>
            <p className="mensaje" role="status">
              {!publica.completa
                ? `Faltan ${faltan.join(", ")}. Pásales el enlace.`
                : publica.fase === "inicio"
                  ? "Coloca un cubo en una casilla que tu pista descarte."
                  : publica.fase === "cubo"
                    ? "Te toca otro cubo, en una casilla distinta que tu pista descarte."
                    : publica.fase === "disco"
                      ? "Tu búsqueda necesita un disco en otra casilla que tu pista admita."
                      : publica.fase === "fin"
                        ? `Hábitat en ${coordenada(publica.busqueda ?? 0)}.`
                        : "Pregunta a otro color o inicia la búsqueda."}
            </p>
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
          {miTurno && publica.fase === "turno" ? (
            <div className="confirmar">
              <select aria-label="Jugador al que preguntar" value={objetivo} onChange={(event) => setObjetivo(Number(event.target.value))}>
                {otros.map((asiento) => (
                  <option key={asiento.color} value={asiento.color}>Preguntar a {asiento.nombre}</option>
                ))}
              </select>
              <button type="button" className="secundario" disabled={seleccion < 0 || ocupado} onClick={() => actuar({ tipo: "preguntar", i: seleccion, jugador: objetivo })}>
                Preguntar{seleccion >= 0 ? ` en ${coordenada(seleccion)}` : ""}
              </button>
              <button type="button" className="primario" disabled={seleccion < 0 || ocupado} onClick={() => actuar({ tipo: "buscar", i: seleccion })}>
                Buscar{seleccion >= 0 ? ` en ${coordenada(seleccion)}` : " aquí"}
              </button>
            </div>
          ) : null}
          {miTurno && (publica.fase === "inicio" || publica.fase === "cubo" || publica.fase === "disco") ? (
            <button
              type="button"
              className="primario confirmar"
              disabled={seleccion < 0 || ocupado}
              onClick={() => actuar({ tipo: publica.fase === "disco" ? "disco" : "cubo", i: seleccion })}
            >
              Colocar {publica.fase === "disco" ? "disco" : "cubo"}
              {seleccion >= 0 ? ` en ${coordenada(seleccion)}` : ""}
            </button>
          ) : null}
          {aviso ? <p className="nota aviso">{aviso}</p> : null}
          <p className="nota">La pista de los demás no sale de la mesa. Si el movimiento no encaja con la tuya, se rechaza.</p>
          {publica.historial.length ? <p className="resumen">{publica.historial.at(-1)}</p> : null}
        </aside>
      </div>
    </>
  );
}
