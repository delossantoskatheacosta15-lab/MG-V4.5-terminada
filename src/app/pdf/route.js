import { guardarPdf, TAMANO_MAXIMO } from "./almacen";

export const dynamic = "force-dynamic";

// Recibe un PDF generado en el navegador y devuelve el id para abrirlo
export async function POST(request) {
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
