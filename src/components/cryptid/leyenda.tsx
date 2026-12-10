import { fondos, pieza } from "@/cryptid/cartografia.js";
import { terrenos } from "@/cryptid/mapa.js";

function Mini({ tipo, color }: { tipo: string; color: string }) {
  return (
    <svg
      viewBox="-12 -13 24 26"
      width="18"
      height="20"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: pieza(tipo, color) }}
    />
  );
}

export function Leyenda() {
  return (
    <div className="leyenda" aria-label="Leyenda del mapa">
      <div>
        <p>Terrenos</p>
        <div className="claves">
          {Object.entries(fondos).map(([id, color]) => (
            <span key={id}>
              <i style={{ background: color }} />
              {terrenos[id as keyof typeof terrenos]}
            </span>
          ))}
        </div>
      </div>
      <div>
        <p>Estructuras</p>
        <div className="claves">
          <span>
            <Mini tipo="monolito" color="#60b97f" />
            Monolito
          </span>
          <span>
            <Mini tipo="cabaña" color="#60b97f" />
            Cabaña
          </span>
        </div>
      </div>
      <div>
        <p>Animales</p>
        <div className="claves">
          <span>
            <i className="animal oso" />
            Oso, borde negro discontinuo
          </span>
          <span>
            <i className="animal puma" />
            Puma, borde rojo continuo
          </span>
        </div>
      </div>
    </div>
  );
}
