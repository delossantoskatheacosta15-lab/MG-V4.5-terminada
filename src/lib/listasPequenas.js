// Listas cortas que casi nunca cambian (empleados, tipos de gestión,
// transportadores, empaques). El backend las responde en centésimas, pero si
// está armando una consulta pesada quedan en fila y la pantalla espera hasta
// 8 s por ellas. Se guardan en la memoria del servidor: se entregan al
// instante y, si tienen más de un minuto, se actualizan en segundo plano.
import { URL_API_SERVIDOR as API_URL } from "@/conexion";
import { conCache, invalidarCache } from "@/lib/cacheBackend";

const FRESCO_MS = 60 * 1000; // 1 minuto
const MAXIMO_MS = 12 * 60 * 60 * 1000; // 12 horas

export const RUTAS = {
  empleadosCedi: "pedidos_gestion/listar_empleados_cedi/",
  empleadosAdmin: "pedidos_gestion/listar_empleados_admin/",
  tiposGestion: "pedidos_gestion/listar_tipos_gestion/",
  tiposEmpaque: "guias/tipo_empaque/",
  transportadores: "guias/transportadores/",
};

export function leerLista(ruta) {
  return conCache(
    ruta,
    async () => {
      const res = await fetch(`${API_URL}/${ruta}`, { cache: "no-store" });
      if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status}`), { status: res.status });
      return res.json();
    },
    { frescoMs: FRESCO_MS, maximoMs: MAXIMO_MS },
  );
}

/** Responde la lista, o el mensaje de error con el estado del backend. */
export async function responderLista(ruta, mensajeError) {
  const headers = { "Cache-Control": "no-store" };
  try {
    return Response.json(await leerLista(ruta), { headers });
  } catch (error) {
    console.warn(`Lista /${ruta}:`, error.message);
    return Response.json({ error: mensajeError }, { status: error.status || 502, headers });
  }
}

/** Después de crear, editar o borrar: la próxima lectura va al backend. */
export function olvidarLista(rutaModificada) {
  for (const ruta of Object.values(RUTAS)) {
    if (`${rutaModificada}/`.startsWith(ruta)) invalidarCache(ruta);
  }
}
