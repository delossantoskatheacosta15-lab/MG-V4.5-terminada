import { URL_API_SERVIDOR as API_URL } from "@/conexion";
import { olvidarLista, responderLista, RUTAS } from "@/lib/listasPequenas";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
  return responderLista(
    RUTAS.transportadores,
    "El servidor de la aplicación no pudo consultar la API de transportadores",
  );
}

// Crear un transportador. No se reintenta si falla, para no crearlo dos veces.
export async function POST(request) {
  const headers = { "Cache-Control": "no-store" };
  try {
    const response = await fetch(`${API_URL}/${RUTAS.transportadores}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: await request.text(),
      cache: "no-store",
    });
    olvidarLista("guias/transportadores");
    return new Response(await response.text(), {
      status: response.status,
      headers: {
        ...headers,
        "Content-Type": response.headers.get("content-type") || "application/json",
      },
    });
  } catch (error) {
    console.warn("POST /guias/transportadores:", error.message);
    return Response.json(
      { detail: "El servidor de la aplicación no pudo guardar el transportador." },
      { status: 502, headers },
    );
  }
}
