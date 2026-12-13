import { useEffect, useRef, useState } from "react";

const REFRESCO_DIRECTORIO_MS = 30_000;

type Mesa = {
  id: string;
  nombre: string;
  jugadores: string[];
  plazas: number;
  estado: string;
  libre: boolean;
  espectadores: boolean;
  puntos?: number;
  rondas?: number;
  solitaria?: boolean;
  fecha?: string;
  ganador?: string;
  ganadorMaquina?: boolean;
};

function asientoPropio(id: string) {
  try {
    const dato = JSON.parse(localStorage.getItem("cryptid.mesa.amigos." + id) || "null");
    return Boolean(dato?.ficha && dato.codigo);
  } catch {
    return false;
  }
}

function fichaDueno(id: string, solitaria: boolean) {
  try {
    const dueno = localStorage.getItem("cryptid.mesa.dueno." + id);
    if (dueno) return dueno;
    if (!solitaria) return "";
    const dato = JSON.parse(localStorage.getItem("cryptid.mesa.amigos." + id) || "null");
    return typeof dato?.ficha === "string" ? dato.ficha : "";
  } catch {
    return "";
  }
}

export function Directorio() {
  const [mesas, setMesas] = useState<Mesa[]>([]);
  const [estado, setEstado] = useState("Consultando mesas…");
  const [error, setError] = useState("");
  const [actualizando, setActualizando] = useState(false);
  const refrescar = useRef<() => void>(() => {});
  const consulta = useRef<AbortController | null>(null);
  async function borrar(mesa: Mesa) {
    const ficha = fichaDueno(mesa.id, Boolean(mesa.solitaria) || mesa.estado === "Esperando jugadores");
    if (!ficha) return;
    if (!window.confirm(`¿Borrar «${mesa.nombre}»?`)) return;
    setError("");
    try {
      const respuesta = await fetch("/api/mesa", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ op: "disolver", id: mesa.id, ficha }),
      });
      const dato = await respuesta.json();
      if (!respuesta.ok) throw new Error(dato.error || "No se pudo borrar.");
      try {
        localStorage.removeItem("cryptid.mesa.amigos." + mesa.id);
        localStorage.removeItem("cryptid.mesa.dueno." + mesa.id);
      } catch {
        /* almacenamiento no disponible */
      }
      consulta.current?.abort();
      setMesas((lista) => lista.filter((m) => m.id !== mesa.id));
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo borrar.");
    }
  }
  useEffect(() => {
    let activa = true;
    let ultimaConsulta = -Infinity;
    async function listar(manual = false) {
      if (!activa || document.hidden || consulta.current) return;
      if (!manual && Date.now() - ultimaConsulta < REFRESCO_DIRECTORIO_MS) return;
      ultimaConsulta = Date.now();
      const control = new AbortController();
      consulta.current = control;
      setActualizando(true);
      try {
        const respuesta = await fetch("/api/mesa", { cache: "no-store", signal: control.signal });
        if (!respuesta.ok) throw Error();
        const lista: Mesa[] = await respuesta.json();
        if (activa && !control.signal.aborted) {
          setMesas(lista);
          setEstado(lista.length ? "" : "Ahora mismo no hay mesas abiertas.");
        }
      } catch {
        if (activa && !control.signal.aborted)
          setEstado("No se pudo actualizar la lista de mesas.");
      } finally {
        if (consulta.current === control) {
          consulta.current = null;
          if (activa) setActualizando(false);
        }
      }
    }
    const estadoVisible = () => {
      if (!document.hidden) void listar();
    };
    refrescar.current = () => void listar(true);
    estadoVisible();
    const timer = window.setInterval(estadoVisible, REFRESCO_DIRECTORIO_MS);
    document.addEventListener("visibilitychange", estadoVisible);
    return () => {
      activa = false;
      consulta.current?.abort();
      consulta.current = null;
      refrescar.current = () => {};
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", estadoVisible);
    };
  }, []);
  const ranking = [
    ...mesas
      .filter((m) => m.estado === "Terminada" && m.ganador && !m.ganadorMaquina)
      .reduce((cuenta, mesa) => {
        const nombre = mesa.ganador!.trim().replace(/\s+/g, " ");
        if (nombre) cuenta.set(nombre, (cuenta.get(nombre) || 0) + (mesa.puntos || 0));
        return cuenta;
      }, new Map<string, number>()),
  ]
    .map(([nombre, puntos]) => ({ nombre, puntos }))
    .sort((a, b) => b.puntos - a.puntos || a.nombre.localeCompare(b.nombre, "es"));
  const puestos = Array.from({ length: 10 }, (_, indice) => ranking[indice] ?? null);
  const metal = ["Oro", "Plata", "Bronce"];
  const terminadas = mesas
    .filter((m) => m.estado === "Terminada")
    .sort((a, b) => (b.fecha || "").localeCompare(a.fecha || ""));
  const conRondas = terminadas.filter((m) => m.rondas);
  const media = conRondas.length
    ? conRondas.reduce((suma, mesa) => suma + (mesa.rondas || 0), 0) / conRondas.length
    : 0;
  return (
    <section className="directorio" aria-label="Mesas multijugador">
      <h2>Mesas multijugador</h2>
      <button type="button" disabled={actualizando} onClick={() => refrescar.current()}>
        Actualizar mesas
      </button>
      {estado && <p role="status">{estado}</p>}
      {error && <p role="alert">{error}</p>}
      {mesas
        .filter((m) => m.estado !== "Terminada")
        .map((m) => (
          <div key={m.id} className="fila-sala">
            <div>
              <strong>{m.nombre}</strong>{" "}
              <span className={"semaforo " + (m.estado === "En curso" ? "ambar" : "verde")}>
                {m.estado}
              </span>
              <p>
                {m.jugadores.length}/{m.plazas} · {m.libre ? "Sin clave" : "Con clave"} ·{" "}
                {m.jugadores.join(" · ")}
              </p>
            </div>
            <div>
              {asientoPropio(m.id) ? (
                <a href={`?sala=${m.id}&libre=${+m.libre}`}>Volver a tu asiento</a>
              ) : m.jugadores.length < m.plazas ? (
                <a href={`?sala=${m.id}&libre=${+m.libre}`}>Entrar</a>
              ) : (
                m.jugadores.length === m.plazas && (
                  <a href={`?sala=${m.id}&libre=${+m.libre}`}>Mesa llena</a>
                )
              )}
              {m.estado === "En curso" && m.espectadores && (
                <a href={`?sala=${m.id}&libre=${+m.libre}&ver=1`}>Ver partida</a>
              )}
              {fichaDueno(m.id, Boolean(m.solitaria)) &&
                (m.estado === "Esperando jugadores" || m.solitaria) && (
                  <button type="button" onClick={() => borrar(m)}>
                    Borrar
                  </button>
                )}
            </div>
          </div>
        ))}
      <h2>Top 10</h2>
      <p>3 jugadores valen 10 puntos, 4 valen 20 y 5 valen 30. Las máquinas no puntúan. El nombre tiene que coincidir.</p>
      <ol className="ranking">
        {puestos.map((fila, indice) => (
          <li key={indice} className={indice < 3 ? ["oro", "plata", "bronce"][indice] : ""}>
            <span>{indice < 3 ? metal[indice] : indice + 1}</span>
            <strong>{fila ? fila.nombre : "Esperando clasificado"}</strong>
            <em>
              {fila
                ? `${fila.puntos} puntos`
                : ""}
            </em>
          </li>
        ))}
      </ol>
      <h2>Partidas terminadas</h2>
      {conRondas.length > 0 && (
        <p>
          Media de las partidas anotadas:{" "}
          {media.toLocaleString("es-ES", { maximumFractionDigits: 1, minimumFractionDigits: 1 })} rondas.
        </p>
      )}
      {!terminadas.length && <p>Todavía no hay resultados.</p>}
      {terminadas.map((m) => (
          <div key={m.id} className="fila-sala">
            <div>
              <strong>{m.nombre}</strong> <span className="semaforo rojo">Terminada</span>
              <p>
                {m.fecha && new Date(m.fecha).toLocaleString("es-ES") + " · "}Ganador: {m.ganador}
                {!m.ganadorMaquina && m.puntos ? ` · ${m.puntos} puntos` : ""}
                {m.rondas ? ` · ${m.rondas} ${m.rondas === 1 ? "ronda" : "rondas"}` : ""} · {m.jugadores.join(" · ")}
              </p>
            </div>
          </div>
        ))}
    </section>
  );
}
