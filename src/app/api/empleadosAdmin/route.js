// app/api/empleadosAdmin/route.js
import { responderLista, RUTAS } from "@/lib/listasPequenas";

export const dynamic = "force-dynamic";

export async function GET() {
  return responderLista(RUTAS.empleadosAdmin, "Error al obtener empleados");
}
