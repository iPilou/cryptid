import { useEffect, useState } from "react";

type Preferencias = { plana: boolean; detalles: boolean };
const inicial = { plana: false, detalles: true };
const clave = "cryptid.vista";

export function useVistaTablero() {
  const [vista, setVista] = useState<Preferencias>(inicial);
  useEffect(() => {
    try {
      const dato = JSON.parse(localStorage.getItem(clave) || "null");
      if (typeof dato?.plana === "boolean" && typeof dato.detalles === "boolean") setVista(dato);
    } catch {
      /* La vista también funciona sin almacenamiento. */
    }
  }, []);
  function cambiar(cambio: Partial<Preferencias>) {
    const siguiente = { ...vista, ...cambio };
    setVista(siguiente);
    try {
      localStorage.setItem(clave, JSON.stringify(siguiente));
    } catch {
      /* La preferencia se mantiene durante la partida. */
    }
  }
  const controles = (
    <>
      <span role="group" aria-label="Perspectiva del tablero" className="perspectiva">
        <button type="button" aria-pressed={vista.plana} onClick={() => cambiar({ plana: true })}>
          2D
        </button>
        <button type="button" aria-pressed={!vista.plana} onClick={() => cambiar({ plana: false })}>
          3D
        </button>
      </span>
      <button
        type="button"
        aria-pressed={vista.detalles}
        onClick={() => cambiar({ detalles: !vista.detalles })}
      >
        Ilustraciones
      </button>
    </>
  );
  return {
    modo: vista.plana ? ("2d" as const) : ("3d" as const),
    detalles: vista.detalles,
    controles,
  };
}
