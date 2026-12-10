import { pieza } from "@/cryptid/cartografia.js";
import { colores, interpretarPista, terrenos } from "@/cryptid/mapa.js";

const suelos: Record<string, string> = {
  F: "#39ab64",
  A: "#49b8ee",
  M: "#c5c6c6",
  P: "#4b3263",
  D: "#ffda49",
};

function Suelo({ id }: { id: string }) {
  return <i className="suelo" style={{ background: suelos[id] || "#888" }} title={terrenos[id as keyof typeof terrenos]} />;
}

function Pieza({ tipo, color }: { tipo: string; color: string }) {
  return (
    <svg
      className="fichita"
      viewBox="-12 -14 24 28"
      width="28"
      height="32"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: pieza(tipo, color) }}
    />
  );
}

function Monstruo() {
  return (
    <svg className="monstruo" viewBox="0 0 64 52" aria-hidden="true">
      <ellipse cx="34" cy="40" rx="16" ry="8" fill="#1d4a38" />
      <path d="M18 34c-8 2-12 8-10 12 4-2 8-2 12-6" fill="#2f6a4c" />
      <ellipse cx="30" cy="28" rx="16" ry="13" fill="#3f8a60" />
      <ellipse cx="44" cy="16" rx="12" ry="11" fill="#4e9a6c" />
      <path d="M34 8c2-6 8-7 10-2-3 1-5 3-6 6" fill="#2f6a4c" />
      <path d="M50 9c3-5 9-4 9 1-4 1-6 2-8 5" fill="#2f6a4c" />
      <g className="ojo">
        <ellipse cx="40" cy="16" rx="2.3" ry="2.8" fill="#f7f3e4" />
        <ellipse cx="48" cy="16" rx="2.3" ry="2.8" fill="#f7f3e4" />
        <circle cx="40.6" cy="16.4" r="1.1" fill="#1a2420" />
        <circle cx="48.6" cy="16.4" r="1.1" fill="#1a2420" />
      </g>
    </svg>
  );
}

export function EscenaPista({ texto }: { texto: string }) {
  const dato = interpretarPista(texto);
  if (!dato) return null;
  const { negativa, campo, radio, v1, v2 } = dato as {
    negativa: boolean;
    campo: string;
    radio: number;
    v1: string;
    v2: string | null;
  };
  const pasos = radio > 0 ? Array.from({ length: radio }, (_, i) => i) : [];
  return (
    <div
      className={negativa ? "escena niega" : "escena"}
      data-radio={radio}
      data-campo={campo}
      aria-hidden="true"
    >
      <div className="hitos">
        {campo === "terreno" && radio === 0 && v2 && (
          <>
            <Suelo id={v1} />
            <Suelo id={v2} />
          </>
        )}
        {campo === "terreno" && radio > 0 && <Suelo id={v1} />}
        {campo === "animal" && radio === 1 && (
          <>
            <i className="animal oso" />
            <i className="animal puma" />
          </>
        )}
        {campo === "animal" && radio === 2 && <i className={`animal ${v1}`} />}
        {campo === "tipo" && <Pieza tipo={v1} color="#d5e7dc" />}
        {campo === "color" && <Pieza tipo="monolito" color={colores[v1 as keyof typeof colores]} />}
        {pasos.length > 0 && (
          <span className="pasos">
            {pasos.map((paso) => (
              <i key={paso} />
            ))}
          </span>
        )}
        {negativa && <span className="tacha" />}
      </div>
      <Monstruo />
    </div>
  );
}
