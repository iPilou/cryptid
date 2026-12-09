// @ts-nocheck
function mejor(lista, valor, rng) {
  let elegido = lista[0], maximo = -Infinity;
  for (const x of lista) {
    const v = valor(x) + rng()*0.0001;
    if (v>maximo) { maximo=v; elegido=x; }
  }
  return elegido;
}
export function decidir(v, rng = Math.random) {
  const {mapa,catalogo,propia,fichas,n,yo,fase,dificultad} = v;
  const indice = mapa.map(c=>c.i);
  const abiertas = indice.filter(i=>!fichas[i].some(f=>!f.si));
  const sinMarca = (i,j)=>!fichas[i].some(f=>f.jugador===j);
  const pista = catalogo[propia];
  const marcas = Array.from({length:n},()=>[]);
  for (const i of indice) for (const f of fichas[i]) marcas[f.jugador].push({i,si:f.si});
  const memoria = j => {
    const datos = marcas[j];
    return dificultad==="facil" ? datos.slice(-2) : datos;
  };
  function hipotesis(j) {
    const datos = memoria(j);
    return catalogo.filter((p,k)=>(j===yo || k!==propia) && datos.every(m=>p.si[m.i]===m.si));
  }
  if (fase!=="turno") {
    const si = fase==="disco";
    const opciones = abiertas.filter(i=>sinMarca(i,yo) && pista.si[i]===si);
    const propiasPublicas = hipotesis(yo);
    const i = mejor(opciones, k=>dificultad==="dificil"
      ? propiasPublicas.filter(p=>p.si[k]===si).length : rng(), rng);
    return {tipo:si?"disco":"cubo",i};
  }
  const rivales = Array.from({length:n},(_,i)=>i).filter(i=>i!==yo);
  const modelos = Array.from({length:n},(_,j)=>j===yo ? [pista] : hipotesis(j));
  const probabilidades = modelos.map(ps=>indice.map(i=>ps.reduce((t,p)=>t+Number(p.si[i]),0)/ps.length));
  const candidatas = abiertas.filter(i=>pista.si[i] && rivales.every(j=>probabilidades[j][i]>0));
  const peso = i=>rivales.reduce((p,j)=>p*probabilidades[j][i],1);
  const objetivo = mejor(candidatas,peso,rng);
  const umbral = {facil:0.6,media:0.45,dificil:0.32}[dificultad];
  if (candidatas.length===1 || peso(objetivo)>=umbral || rng()<0.06) return {tipo:"buscar",i:objetivo};
  const preguntas = [];
  for (const i of abiertas) for (const j of rivales) {
    const p = probabilidades[j][i];
    if (sinMarca(i,j) && p>0 && p<1) preguntas.push({tipo:"preguntar",i,jugador:j});
  }
  if (!preguntas.length) return {tipo:"buscar",i:objetivo};
  const pregunta = mejor(preguntas,({i,jugador})=>{
    if (dificultad==="facil") return rng();
    const p = probabilidades[jugador][i];
    const balance = 4*p*(1-p);
    if (dificultad==="media") return balance + (pista.si[i] ? 0.18:0) + rng()*0.45;
    // Compara cómo la respuesta redistribuye los posibles hábitats.
    const grupo = modelos[jugador];
    let impacto = 0;
    for (const c of candidatas) {
      const conjunto = grupo.filter(h=>h.si[c] && h.si[i]).length/grupo.length;
      impacto += Math.abs(conjunto-p*probabilidades[jugador][c])*peso(c)/probabilidades[jugador][c];
    }
    return impacto + balance*0.2 + peso(i)*0.24;
  },rng);
  return pregunta;
}
