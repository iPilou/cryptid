// @ts-nocheck
// Los autómatas no resuelven el libro entero. Se les olvida parte de lo visto
// y no buscan hasta haber preguntado bastante: un humano no cruza todas las pistas.
function mejor(lista, valor, rng) {
  let elegido = lista[0], maximo = -Infinity;
  for (const x of lista) {
    const v = valor(x) + rng() * 0.0001;
    if (v > maximo) {
      maximo = v;
      elegido = x;
    }
  }
  return elegido;
}

const OLVIDO = { facil: 0.9, media: 0.72, dificil: 0.55 };
const ESPERA = { facil: 14, media: 11, dificil: 11 };
const UMBRAL = { facil: 0.97, media: 0.9, dificil: 0.86 };

export function decidir(v, rng = Math.random) {
  const { mapa, catalogo, propia, fichas, n, yo, fase, dificultad } = v;
  const indice = mapa.map((c) => c.i);
  const abiertas = indice.filter((i) => !fichas[i].some((f) => !f.si));
  const sinMarca = (i, j) => !fichas[i].some((f) => f.jugador === j);
  const pista = catalogo[propia];
  const marcas = Array.from({ length: n }, () => []);
  for (const i of indice) for (const f of fichas[i]) marcas[f.jugador].push({ i, si: f.si });
  const olvido = OLVIDO[dificultad] ?? 0.62;
  const memoria = (j) => marcas[j].filter(() => rng() >= olvido);
  function hipotesis(j) {
    const datos = memoria(j);
    const posibles = catalogo.filter(
      (p, k) => (j === yo || k !== propia) && datos.every((m) => p.si[m.i] === m.si),
    );
    return posibles.length ? posibles : catalogo.filter((_, k) => j === yo || k !== propia);
  }
  if (fase !== "turno") {
    const si = fase === "disco";
    const opciones = abiertas.filter((i) => sinMarca(i, yo) && pista.si[i] === si);
    if (!opciones.length) {
      const cualquiera = abiertas.filter((i) => sinMarca(i, yo));
      return { tipo: si ? "disco" : "cubo", i: cualquiera[Math.floor(rng() * cualquiera.length)] };
    }
    const alAzar = dificultad !== "dificil" || rng() < 0.65;
    const i = alAzar
      ? opciones[Math.floor(rng() * opciones.length)]
      : mejor(opciones, (k) => hipotesis(yo).filter((p) => p.si[k] === si).length, rng);
    return { tipo: si ? "disco" : "cubo", i };
  }
  const rivales = Array.from({ length: n }, (_, i) => i).filter((i) => i !== yo);
  const modelos = Array.from({ length: n }, (_, j) => (j === yo ? [pista] : hipotesis(j)));
  const probabilidades = modelos.map((ps) =>
    indice.map((i) => ps.reduce((t, p) => t + Number(p.si[i]), 0) / ps.length),
  );
  const propias = abiertas.filter((i) => pista.si[i]);
  const candidatas = propias.filter((i) => rivales.every((j) => probabilidades[j][i] > 0.08));
  const bolsa = candidatas.length ? candidatas : propias;
  const peso = (i) => rivales.reduce((p, j) => p * probabilidades[j][i], 1);
  const objetivo = mejor(bolsa, (i) => peso(i) + (dificultad === "facil" ? rng() : rng() * 0.35), rng);
  const respuestas = marcas.reduce((t, m) => t + m.length, 0) - 2 * n;
  const todosSi = (i) => rivales.every((j) => fichas[i].some((f) => f.jugador === j && f.si));
  const preguntas = [];
  for (const i of abiertas) {
    for (const j of rivales) {
      const p = probabilidades[j][i];
      if (!sinMarca(i, j) || p <= 0 || p >= 1) continue;
      if (dificultad === "facil" && !pista.si[i] && rng() < 0.72) continue;
      preguntas.push({ tipo: "preguntar", i, jugador: j });
    }
  }
  const puedeBuscar =
    Boolean(objetivo) &&
    (todosSi(objetivo) ||
      (respuestas >= (ESPERA[dificultad] ?? 8) && peso(objetivo) >= (UMBRAL[dificultad] ?? 0.84)));
  if (puedeBuscar || !preguntas.length) return { tipo: "buscar", i: objetivo };
  const pregunta = mejor(preguntas, ({ i, jugador }) => {
    const p = probabilidades[jugador][i];
    const duda = 4 * p * (1 - p);
    if (dificultad === "facil") return (pista.si[i] ? 0.4 : 0) + rng();
    if (dificultad === "media") return duda + (pista.si[i] ? 0.15 : 0) + rng() * 0.9;
    return duda + peso(i) * 0.2 + rng() * 0.35;
  }, rng);
  return pregunta;
}
