import { URL_API_SERVIDOR as API_URL } from "@/conexion";
import { olvidarLista, responderLista, RUTAS } from "@/lib/listasPequenas";

export const dynamic = "force-dynamic";
export const revalidate = 0;

async function forward(request, target) {
  const method = request.method.toUpperCase();

  try {
    const headers = new Headers();
    const contentType = request.headers.get("content-type");
    if (contentType) headers.set("content-type", contentType);

    const response = await fetch(target, {
      method,
      headers,
      body: ["GET", "HEAD"].includes(method) ? undefined : await request.arrayBuffer(),
      cache: "no-store",
    });
    const body = method === "HEAD" || response.status === 204
      ? null
      : await response.arrayBuffer();

    return new Response(body, {
      status: response.status,
      headers: {
        "Content-Type": response.headers.get("content-type") || "application/json",
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.warn(`Proxy API ${method} ${target}:`, error.message);
    return Response.json(
      { error: "El servidor de la aplicación no pudo consultar los tipos de empaque." },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}

export async function GET() {
  return responderLista(
    RUTAS.tiposEmpaque,
    "El servidor de la aplicación no pudo consultar los tipos de empaque.",
  );
}

export async function POST(request) {
  const respuesta = await forward(request, `${API_URL}/guias/tipo_empaque/`);
  olvidarLista("guias/tipo_empaque");
  return respuesta;
}
