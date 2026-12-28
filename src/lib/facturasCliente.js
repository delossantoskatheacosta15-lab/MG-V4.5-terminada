// Líneas facturadas de un cliente (/clientes/facturas/<cliente>). Para un
// cliente grande son ~2 MB y ~1,4 s en el backend, y las usan la lista de
// pedidos del cliente (api/clientes/pedidos_todos) y la pestaña Adicionales
// del pedido (api/pedidos/adicionales): se guardan un rato en el servidor
// para que pasar de una a otra no las vuelva a pedir.
import { Conexion } from "@/conexion";
import { conCache } from "@/lib/cacheBackend";

// Hasta 30 s se entregan sin consultar; hasta 5 min se entregan y se
// renuevan en segundo plano. "Actualizar" en Adicionales las pide de nuevo.
const FRESCO_MS = 30 * 1000;
const MAXIMO_MS = 5 * 60 * 1000;

/** @returns {Promise<{ ok: boolean, datos: any[] }>} */
export async function facturasDelCliente(cliente, { refrescar = false } = {}) {
  const codigo = String(cliente ?? "").trim();
  if (!codigo) return { ok: false, datos: [] };
  try {
    const datos = await conCache(
      `clientes/facturas/${codigo}`,
      async () => {
        const res = await fetch(`${Conexion.url}/clientes/facturas/${encodeURIComponent(codigo)}`, {
          cache: "no-store",
          signal: AbortSignal.timeout(20000),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json = await res.json();
        return Array.isArray(json) ? json : [];
      },
      { refrescar, frescoMs: FRESCO_MS, maximoMs: MAXIMO_MS },
    );
    return { ok: true, datos };
  } catch {
    return { ok: false, datos: [] };
  }
}
