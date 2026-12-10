import { pieza } from "@/cryptid/cartografia.js";
import { colores, terrenos } from "@/cryptid/mapa.js";

const suelos: Record<string, string> = {
  A: "#49b8ee",
  M: "#c5c6c6",
  F: "#39ab64",
  P: "#4b3263",
  D: "#ffda49",
};

function Mini({ tipo, color }: { tipo: string; color: string }) {
  return (
    <svg viewBox="-12 -14 24 28" width="18" height="22" aria-hidden="true" dangerouslySetInnerHTML={{ __html: pieza(tipo, color) }} />
  );
}

const pares = [
  "Bosque o desierto",
  "Bosque o agua",
  "Bosque o pantano",
  "Bosque o montaña",
  "Desierto o agua",
  "Desierto o pantano",
  "Desierto o montaña",
  "Agua o pantano",
  "Agua o montaña",
  "Pantano o montaña",
];

export function Leyenda({ avanzada = false }: { avanzada?: boolean }) {
  const tintas = avanzada ? ["azul", "verde", "blanco", "negro"] : ["azul", "verde", "blanco"];
  return (
    <div className="leyenda" aria-label="Leyenda del mapa">
      <div>
        <p>Terrenos</p>
        <div className="claves">
          {Object.entries(suelos).map(([id, color]) => (
            <span key={id}>
              <i className="hex" style={{ background: color }} />
              {terrenos[id as keyof typeof terrenos]}
            </span>
          ))}
        </div>
      </div>
      <div>
        <p>Estructuras</p>
        <div className="claves">
          <span>
            <Mini tipo="cabaña" color={colores.verde} />
            Cabaña
          </span>
          {tintas.map((color) => (
            <span key={color}>
              <Mini tipo="monolito" color={colores[color as keyof typeof colores]} />
              Monolito {color}
            </span>
          ))}
        </div>
      </div>
      <div>
        <p>Animales</p>
        <div className="claves">
          <span>
            <i className="animal oso" />
            Oso
          </span>
          <span>
            <i className="animal puma" />
            Puma
          </span>
        </div>
      </div>
      <div>
        <p>Respuestas</p>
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
      </div>
      <details className="libreto">
        <summary>Pistas del libreto</summary>
        <p>En alguno de dos terrenos:</p>
        <ul>
          {pares.map((texto) => (
            <li key={texto}>{texto}</li>
          ))}
        </ul>
        <p>A 1 o menos de agua, montaña, bosque, pantano, desierto o de zona animal.</p>
        <p>A 2 o menos de un monolito, una cabaña, territorio de oso o territorio de puma.</p>
        <p>A 3 o menos de una estructura azul, verde, blanca{avanzada ? " o negra" : ""}.</p>
        {avanzada ? (
          <p>Pista inversa: la negación. Por ejemplo, «A más de 1 de bosque».</p>
        ) : (
          <p>Con tarjetas negras aparece la inversa de cada pista.</p>
        )}
      </details>
    </div>
  );
}
