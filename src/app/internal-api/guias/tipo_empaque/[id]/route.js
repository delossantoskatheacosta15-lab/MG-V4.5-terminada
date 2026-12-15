import { URL_API_SERVIDOR as API_URL } from "@/conexion";
import { leerLista, olvidarLista, RUTAS } from "@/lib/listasPequenas";

export const dynamic = "force-dynamic";
export const revalidate = 0;

// Un tipo de empaque: sale de la lista que ya está en memoria
export async function GET(_request, { params }) {
  const { id } = await params;
  const headers = { "Cache-Control": "no-store" };
  try {
    const tipos = await leerLista(RUTAS.tiposEmpaque);
    const tipo = tipos.find((t) => String(t.idtipoempaque).trim() === String(id).trim());
    return tipo
      ? Response.json(tipo, { headers })
      : Response.json({ detail: "Tipo de empaque no encontrado" }, { status: 404, headers });
  } catch (error) {
    console.warn(`GET /guias/tipo_empaque/${id}:`, error.message);
    return Response.json(
      { error: "El servidor de la aplicación no pudo consultar el tipo de empaque." },
      { status: 502, headers },
    );
  }
}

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
