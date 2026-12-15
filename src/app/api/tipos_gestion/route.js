// app/api/tipos_gestion/route.js
import { responderLista, RUTAS } from "@/lib/listasPequenas";

export const dynamic = "force-dynamic";

export async function GET() {
  return responderLista(RUTAS.tiposGestion, "No se pudo conectar al servidor");
}
