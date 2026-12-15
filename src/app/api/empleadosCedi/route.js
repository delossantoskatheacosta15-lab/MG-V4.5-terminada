// app/api/empleadosCedi/route.js
import { responderLista, RUTAS } from "@/lib/listasPequenas";

export const dynamic = "force-dynamic";

export async function GET() {
  return responderLista(RUTAS.empleadosCedi, "Error al obtener empleados");
}
