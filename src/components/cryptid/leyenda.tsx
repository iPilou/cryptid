import { pieza } from "@/cryptid/cartografia.js";
import { colores } from "@/cryptid/mapa.js";

function Mini({ tipo, color }: { tipo: string; color: string }) {
  const estructura = tipo === "monolito" || tipo === "cabaña";
  return (
    <svg
      viewBox={estructura ? "-16 -20 32 40" : "-12 -14 24 28"}
      width={estructura ? 30 : 22}
      height={estructura ? 36 : 26}
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: pieza(tipo, color) }}
    />
  );
}

function Hex({ color }: { color: string }) {
  return <i className="hex" style={{ background: color }} />;
}

function MuestraAnimal({ tipo }: { tipo: "oso" | "puma" }) {
  const oso = tipo === "oso";
  return (
    <svg className="muestra-animal" viewBox="0 0 36 40" width="28" height="32" aria-hidden="true">
      <rect width="36" height="40" rx="4" fill="#f6f3e8" />
      <polygon
        points="18,5 31,12.5 31,27.5 18,35 5,27.5 5,12.5"
        fill="#efe2b8"
        stroke={oso ? "#16130f" : "#d10f1c"}
        strokeWidth="2.4"
        strokeDasharray={oso ? "3.4 2.2" : undefined}
      />
    </svg>
  );
}

const pares = [
  ["Bosque", "Desierto"],
  ["Bosque", "Agua"],
  ["Bosque", "Pantano"],
  ["Bosque", "Montaña"],
  ["Desierto", "Agua"],
  ["Desierto", "Pantano"],
  ["Desierto", "Montaña"],
  ["Agua", "Pantano"],
  ["Agua", "Montaña"],
  ["Pantano", "Montaña"],
];

const aUno = [
  ["Agua", "#49b8ee"],
  ["Montaña", "#c5c6c6"],
  ["Bosque", "#39ab64"],
  ["Pantano", "#4b3263"],
  ["Desierto", "#ffda49"],
];

export function Leyenda({ avanzada = false }: { avanzada?: boolean }) {
  return (
    <div className="ayuda" aria-label="Ayuda de pistas">
      <p className="ayuda-titulo">Respuestas</p>
      <div className="claves">
        <span>
          <Mini tipo="cubo" color="#d94c37" />
          Cubo: no es el hábitat
        </span>
        <span>
          <Mini tipo="disco" color="#c23a32" />
          Disco: podría serlo
        </span>
      </div>

      <p className="ayuda-titulo">Pistas posibles</p>

      <section>
        <h3>En alguno de dos terrenos</h3>
        <ul className="pares">
          {pares.map(([a, b]) => (
            <li key={a + b}>
              {a} o {b}
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h3>A 1 o menos de un terreno o zona animal</h3>
        <div className="claves muestras">
          {aUno.map(([nombre, color]) => (
            <span key={nombre}>
              <Hex color={color} />
              {nombre}
            </span>
          ))}
          <span className="pareja">
            <MuestraAnimal tipo="oso" />
            <MuestraAnimal tipo="puma" />
            Oso y puma
          </span>
        </div>
      </section>

      <section>
        <h3>A 2 o menos de una estructura o zona animal</h3>
        <div className="claves muestras">
          <span className="colores">
            {(["azul", "verde", "blanco", "negro"] as const).map((color) => (
              <Mini key={color} tipo="monolito" color={colores[color]} />
            ))}
            Monolito
          </span>
          <span className="colores">
            {(["azul", "verde", "blanco", "negro"] as const).map((color) => (
              <Mini key={color} tipo="cabaña" color={colores[color]} />
            ))}
            Cabaña
          </span>
          <span className="salto" />
          <span>
            <MuestraAnimal tipo="oso" />
            Oso
          </span>
          <span>
            <MuestraAnimal tipo="puma" />
            Puma
          </span>
        </div>
      </section>

      <section>
        <h3>A 3 o menos de una estructura de un color</h3>
        <div className="claves muestras">
          {(["azul", "verde", "blanco"] as const).map((color) => (
            <span key={color}>
              <Mini tipo="monolito" color={colores[color]} />
              <Mini tipo="cabaña" color={colores[color]} />
              {color}
            </span>
          ))}
          <span>
            <Mini tipo="monolito" color={colores.negro} />
            <Mini tipo="cabaña" color={colores.negro} />
            negra{avanzada ? "" : " · avanzadas"}
          </span>
        </div>
      </section>

      <p className="ayuda-titulo">Pistas inversas</p>
      <p className="inversa">
        Con tarjetas negras, cada pista puede salir al revés. Por ejemplo: «A más de 1 de bosque».
      </p>
    </div>
  );
}
