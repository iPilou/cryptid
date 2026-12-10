import { createFileRoute } from "@tanstack/react-router";
import {
  abrirMesa,
  entrarMesa,
  estadoMesa,
  mover,
  sentar,
  listarMesas,
  salirMesa,
  cerrarMesa,
  iniciarMesa,
  observarMesa,
  completarMesa,
  disolverMesa,
  anotarVictoria,
} from "@/cryptid/sala.server";

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
}

async function responder(trabajo: () => Promise<unknown>) {
  try {
    return json(await trabajo());
  } catch (error) {
    const status = (error as { status?: number }).status ?? 500;
    if (status === 500) console.error("Error en el almacenamiento de mesas", error instanceof Error ? error.message.replace(/https?:\/\/[^ ]+/g,"[url]") : "desconocido");
    const message = status === 400 ? (error as Error).message : "La mesa no ha respondido.";
    return json({ error: message }, status);
  }
}

const handle = ({ request }: { request: Request }) => {
  const url = new URL(request.url);
  if (request.method === "GET") {
    const codigo = url.searchParams.get("codigo") ?? "";
    const ficha = url.searchParams.get("ficha") ?? "";
    return responder(() =>
      !codigo ? listarMesas() : ficha ? estadoMesa(codigo, ficha) : entrarMesa(codigo),
    );
  }
  if (request.method !== "POST") return json({ error: "method not allowed" }, 405);
  return responder(async () => {
    const body = await request.json();
    if (body.op === "consultar") return entrarMesa(body.codigo, body.id);
    if (body.op === "estado") return estadoMesa(body.codigo, body.ficha);
    if (body.op === "salir") return salirMesa(body.codigo, body.ficha);
    if (body.op === "cerrar") return cerrarMesa(body.codigo, body.ficha);
    if (body.op === "disolver") return disolverMesa(body.id, body.ficha);
    if (body.op === "iniciar") return iniciarMesa(body.codigo, body.ficha);
    if (body.op === "completar") return completarMesa(body);
    if (body.op === "anotar") return anotarVictoria(body);
    if (body.op === "observar") return observarMesa(body.id, body.codigo);
    if (body.op === "abrir") return abrirMesa(body);
    if (body.op === "sentar") return sentar(body);
    if (body.op === "jugar") return mover(body);
    const error = new Error("Operación desconocida.") as Error & { status?: number };
    error.status = 400;
    throw error;
  });
};

export const Route = createFileRoute("/api/mesa")({
  server: { handlers: { GET: handle, POST: handle } },
});
