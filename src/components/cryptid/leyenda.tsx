import { pieza } from "@/cryptid/cartografia.js";
import { colores } from "@/cryptid/mapa.js";

function Mini({ tipo, color }: { tipo: string; color: string }) {
  return (
    <svg viewBox="-12 -14 24 28" width="22" height="26" aria-hidden="true" dangerouslySetInnerHTML={{ __html: pieza(tipo, color) }} />
  );
}

function Hex({ color, clase = "" }: { color?: string; clase?: string }) {
  return <i className={"hex " + clase} style={color ? { background: color } : undefined} />;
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
          <span>
            <Hex clase="oso" />
            Zona animal
          </span>
          <span>
            <Hex clase="puma" />
            Zona animal
          </span>
        </div>
      </section>

      <section>
        <h3>A 2 o menos de una estructura o zona animal</h3>
        <div className="claves muestras">
          <span>
            <Mini tipo="monolito" color={colores.azul} />
            Monolito
          </span>
          <span>
            <Mini tipo="cabaña" color={colores.verde} />
            Cabaña
          </span>
          <span>
            <Hex clase="oso" />
            Osos
          </span>
          <span>
            <Hex clase="puma" />
            Pumas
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
