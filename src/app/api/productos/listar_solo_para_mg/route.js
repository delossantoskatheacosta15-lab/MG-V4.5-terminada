// app/api/productos/listar_solo_para_mg/route.js
//
// Lista completa de productos (~8.450 productos, 2,6 MB, ~2 s en el backend).
// La pide el panel de productos cada vez que se le da al botón "Ingresar
// productos". Mientras el backend la arma, sus demás consultas esperan
// (probado: una lista que responde en 0,01 s tardó 1,8 s), así que:
// - si varias personas la piden a la vez, se hace UNA sola consulta;
// - lo pedido en los 15 s siguientes usa esa misma respuesta.
// Pasados los 15 s siempre se consulta el backend de nuevo (no se entrega una
// copia vieja: el botón es para traer precios y disponible al día).
//
// ?guardado=1 (Pedidos caja): entrega al instante la última lista guardada,
// con su edad en milisegundos en X-Datos-Edad; la pantalla la muestra y pide
// enseguida la lista al día (sin ?guardado) para reemplazarla. Si no hay
// ninguna guardada, se responde como siempre.
//
// Solo atiende /api/productos/listar_solo_para_mg. La búsqueda paginada
// (/api/productos/listar_solo_para_mg/paginacion) sigue por el proxy.
import { Conexion } from "@/conexion";
import { respuestaJson } from "@/lib/respuestaJson";
import { conCache, edadCache, leerCache } from "@/lib/cacheBackend";

export const dynamic = "force-dynamic";

const CLAVE = "productos/listar_solo_para_mg";
const COMPARTIR_MS = 15 * 1000;
// Solo se ve unos segundos, hasta que llega la lista al día
const GUARDADO_MAXIMO_MS = 12 * 60 * 60 * 1000;

async function obtenerProductos() {
  const res = await fetch(`${Conexion.url}/productos/listar_solo_para_mg/`, {
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  if (!Array.isArray(data)) throw new Error("Respuesta inválida del servidor");
  return data;
}

export async function GET(request) {
  try {
    if (new URL(request.url).searchParams.get("guardado") === "1") {
      const guardados = leerCache(CLAVE, GUARDADO_MAXIMO_MS);
      if (guardados !== undefined) {
        const respuesta = respuestaJson(request, guardados);
        respuesta.headers.set("X-Datos-Edad", String(Math.round(edadCache(CLAVE))));
        return respuesta;
      }
    }
    const productos = await conCache(CLAVE, obtenerProductos, {
      frescoMs: COMPARTIR_MS,
      maximoMs: COMPARTIR_MS,
    });
    const respuesta = respuestaJson(request, productos);
    respuesta.headers.set("X-Datos-Edad", String(Math.round(edadCache(CLAVE))));
    return respuesta;
  } catch {
    return respuestaJson(request, { error: "Error al obtener productos" }, 500);
  }
}
