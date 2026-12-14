import { leerPdf } from "../../almacen";

export const dynamic = "force-dynamic";

// Muestra el PDF en el navegador; el último tramo de la dirección es el
// nombre con el que se descarga (Content-Disposition lo confirma).
export async function GET(request, { params }) {
  const { id, nombre } = await params;
  const bytes = leerPdf(id);
  if (!bytes) {
    return new Response(
      "Este PDF ya no está disponible (pasaron más de 10 minutos). Vuelve a generarlo desde la aplicación.",
      { status: 404, headers: { "Content-Type": "text/plain; charset=utf-8" } },
    );
  }
  const nombreArchivo = decodeURIComponent(nombre);
  // Versión solo con letras básicas para navegadores viejos
  const nombreSimple = nombreArchivo
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^\w .-]/g, "_");
  return new Response(bytes, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${nombreSimple}"; filename*=UTF-8''${encodeURIComponent(nombreArchivo)}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
