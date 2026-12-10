import { useEffect, useState } from "react";

type Mesa = { id: string; nombre: string; jugadores: string[]; plazas: number; estado: string };

export function Directorio() {
  const [mesas, setMesas] = useState<Mesa[]>([]);
  const [estado, setEstado] = useState("Consultando mesas…");
  useEffect(() => {
    const control = new AbortController();
    async function listar() {
      try {
        const respuesta = await fetch("/api/mesa", { cache: "no-store", signal: control.signal });
        if (!respuesta.ok) throw Error();
        const lista: Mesa[] = await respuesta.json();
        if (!control.signal.aborted) {
          setMesas(lista);
          setEstado(lista.length ? "" : "Ahora mismo no hay mesas abiertas.");
        }
      } catch {
        if (!control.signal.aborted) setEstado("No se pudo actualizar la lista de mesas.");
      }
    }
    void listar();
    const timer = window.setInterval(listar, 7000);
    return () => {
      control.abort();
      window.clearInterval(timer);
    };
  }, []);
  return (
    <section className="directorio" aria-label="Mesas multijugador">
      <h2>Mesas multijugador</h2>
      {estado && <p role="status">{estado}</p>}
      {mesas.map((m) => (
        <div key={m.id} className="fila-sala">
          <div>
            <strong>{m.nombre}</strong> · {m.estado} · {m.jugadores.length}/{m.plazas}
            <p>{m.jugadores.join(" · ") || "Sin jugadores"}</p>
          </div>
          <a href={`?sala=${encodeURIComponent(m.id)}`}>
            {m.estado === "Abierta" ? "Entrar" : "Ver mesa"}
          </a>
        </div>
      ))}
    </section>
  );
}
