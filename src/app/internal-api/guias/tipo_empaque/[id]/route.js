import { URL_API_SERVIDOR as API_URL } from "@/conexion";
import { olvidarLista } from "@/lib/listasPequenas";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function PUT(request, { params }) {
  const { id } = await params;
  const target = `${API_URL}/guias/tipo_empaque/${encodeURIComponent(id)}`;

  try {
    const headers = new Headers();
    const contentType = request.headers.get("content-type");
    if (contentType) headers.set("content-type", contentType);

    const response = await fetch(target, {
      method: "PUT",
      headers,
      body: await request.arrayBuffer(),
      cache: "no-store",
    });
    olvidarLista("guias/tipo_empaque");
    const body = response.status === 204 ? null : await response.arrayBuffer();

    return new Response(body, {
      status: response.status,
      headers: {
        "Content-Type": response.headers.get("content-type") || "application/json",
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.warn(`Proxy API PUT ${target}:`, error.message);
    return Response.json(
      { error: "El servidor de la aplicación no pudo actualizar el tipo de empaque." },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}
