import { guardarPdf, TAMANO_MAXIMO } from "./almacen";

export const dynamic = "force-dynamic";

// Recibe un PDF generado en el navegador y devuelve el id para abrirlo
export async function POST(request) {
  // Solo desde la propia app y con la sesión iniciada: así nadie de afuera
  // (otra página o un programa) puede subir PDFs para llenar la memoria
  const sitio = request.headers.get("sec-fetch-site");
  const origen = request.headers.get("origin");
  const mismaApp =
    sitio === "same-origin" ||
    (!sitio && origen && new URL(origen).host === request.headers.get("host"));
  if (!mismaApp || !request.cookies.get("authTokens")) {
    return Response.json({ error: "No autorizado" }, { status: 403 });
  }
  // Se revisa el tamaño antes de leer el archivo completo
  const largo = Number(request.headers.get("content-length") || 0);
  if (largo > TAMANO_MAXIMO) {
    return Response.json({ error: "Archivo demasiado grande" }, { status: 413 });
  }
  const bytes = new Uint8Array(await request.arrayBuffer());
  const esPdf =
    bytes.length > 4 &&
    bytes[0] === 0x25 && // %PDF
    bytes[1] === 0x50 &&
    bytes[2] === 0x44 &&
    bytes[3] === 0x46;
  if (!esPdf || bytes.length > TAMANO_MAXIMO) {
    return Response.json({ error: "Archivo no válido" }, { status: 400 });
  }
  return Response.json(
    { id: guardarPdf(bytes) },
    { headers: { "Cache-Control": "no-store" } },
  );
}
