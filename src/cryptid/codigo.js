// El nombre que se dice en voz alta y el código de la mesa son el mismo texto.
export function codigoMesa(nombre) {
  const limpio = String(nombre || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 24);
  return limpio.length >= 3 ? limpio : "";
}
