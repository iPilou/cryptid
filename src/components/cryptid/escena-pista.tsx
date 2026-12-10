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
    <svg className="monstruo" viewBox="0 0 150 110" aria-hidden="true">
      <ellipse className="charco" cx="78" cy="96" rx="58" ry="10" />
      <path className="onda" d="M28 96q10-6 20 0t20 0 20 0 20 0 18 0" />
      <g className="cuerpo">
        <path d="M18 78c8-18 22-28 40-30 6 10 4 22-4 30-14 6-28 6-36 0z" />
        <path className="lomo" d="M34 58c10-8 24-10 36-4 4 8-2 16-12 18-12 2-22-4-24-14z" />
        <path className="cola" d="M20 70c-12 4-18 16-14 22 6-6 12-8 18-10" />
        <g className="cuello">
          <path d="M62 62c8-16 10-34 6-50 10 2 16 12 16 24 0 14-8 26-18 32" />
          <path className="cabeza" d="M58 18c8-16 28-18 36-4 4 8-2 14-10 16-6 8-18 10-26 4-2-6-2-12 0-16z" />
          <path className="cresta" d="M64 10c2-8 8-12 10-14 0 6-2 10-6 14" />
          <path className="cresta" d="M74 6c4-8 10-8 12-2-4 0-8 2-10 6" />
          <g className="ojo">
            <ellipse cx="78" cy="16" rx="4.2" ry="3.2" />
            <ellipse cx="90" cy="15" rx="4.2" ry="3.2" />
            <ellipse className="pupila" cx="79" cy="16.2" rx="1.5" ry="2.2" />
            <ellipse className="pupila" cx="91" cy="15.2" rx="1.5" ry="2.2" />
          </g>
        </g>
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
