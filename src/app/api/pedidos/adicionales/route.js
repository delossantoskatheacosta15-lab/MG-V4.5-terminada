// app/api/pedidos/adicionales/route.js  ->  /api/pedidos/adicionales/?pedido=X
//
// Datos de la pestaña "Adicionales" del pedido (como en el sistema viejo):
// sus facturas, ruteros y la autorización de cartera.
//
// Las guías NO se buscan aquí: el backend no tiene "factura -> guía" y hay
// que revisar las guías del cliente una por una. Se buscan solo cuando se
// hace clic en "Ver guía" de una factura (api/pedidos/guia_factura).
//
// El backend no tiene una consulta para esto; se arma aquí con varias:
//   /pedidos/encabezado/<pedido>          cliente, estado, autorización
//   /clientes/facturas/<cliente>          líneas facturadas (traen el PEDIDO),
//                                         compartidas con pedidos_todos
//   /pedidos/seguimiento_autorizar_cartera  quién autorizó (solo pendientes)
//
// Va con ?pedido= y no como /api/pedidos/adicionales/[pedido]: el rewrite de
// /api/* (next.config.mjs) se aplica antes que las rutas con [parámetro].
import { Conexion } from "@/conexion";
import { respuestaJson } from "@/lib/respuestaJson";
import { conCache } from "@/lib/cacheBackend";
import { facturasDelCliente } from "@/lib/facturasCliente";

export const dynamic = "force-dynamic";

const normalizar = (v) => String(v ?? "").trim().toUpperCase();
const texto = (v) => String(v ?? "").trim();
const numero = (v) => Number(v) || 0;

async function pedirJson(ruta) {
  try {
    const res = await fetch(`${Conexion.url}${ruta}`, {
      cache: "no-store",
      signal: AbortSignal.timeout(20000),
    });
    if (!res.ok) return { ok: false, datos: null };
    return { ok: true, datos: await res.json() };
  } catch {
    return { ok: false, datos: null };
  }
}

const lista = (r) => (Array.isArray(r?.datos) ? r.datos : []);

// Cambia poco: se guarda un rato en memoria del servidor
const seguimientoCartera = () =>
  conCache("pedidos/seguimiento_autorizar_cartera", async () => {
    const r = await pedirJson("/pedidos/seguimiento_autorizar_cartera");
    return lista(r);
  }, { frescoMs: 30 * 1000, maximoMs: 2 * 60 * 1000 });

function armarFacturas(lineas, pedido) {
  const porFactura = new Map();
  for (const l of lineas) {
    if (normalizar(l.PEDIDO) !== pedido) continue;
    const numeroFactura = texto(l.FACTURA);
    if (!numeroFactura) continue;
    let f = porFactura.get(numeroFactura);
    if (!f) {
      f = {
        FACTURA: numeroFactura,
        FECHA: texto(l.FECHA_DESPACHO),
        FACTURADO_POR: texto(l.CreatedBy),
        ANULADA: normalizar(l.ANULADA) === "S",
        LINEAS: 0,
        UNIDADES: 0,
        SUBTOTAL: numero(l.TOTAL_MERCADERIA),
        IVA: 0,
        OBSERVACIONES: texto(l.OBSERVACIONES),
        rutero: null,
      };
      porFactura.set(numeroFactura, f);
    }
    f.LINEAS += 1;
    f.UNIDADES += numero(l.CANTIDAD);
    f.IVA += numero(l.TOTAL_IMPUESTO1) + numero(l.TOTAL_IMPUESTO2);
    // El rutero viene en cada línea (hoy el servidor lo manda vacío)
    if (!f.rutero && (texto(l.IDRUTERO) || texto(l.NUMGUIARUT))) {
      f.rutero = {
        RUTERO: texto(l.IDRUTERO),
        FECHA: texto(l.FECHARUT),
        HORA: texto(l.HORARUT),
        GUIA: texto(l.NUMGUIARUT),
        TRANSPORTADOR: texto(l.NOMBRETRANSP),
      };
    }
  }
  return [...porFactura.values()]
    .map((f) => ({ ...f, TOTAL: Math.round((f.SUBTOTAL + f.IVA) * 100) / 100 }))
    .sort((a, b) => a.FECHA.localeCompare(b.FECHA));
}

async function armarAdicionales(pedido, refrescar) {
  const re = await pedirJson(`/pedidos/encabezado/${encodeURIComponent(pedido)}`);
  const encabezado = Array.isArray(re.datos) ? re.datos[0] : re.datos;
  if (!re.ok || !encabezado?.PEDIDO) return null;
  const cliente = texto(encabezado.CLIENTE);

  const [rf, seguimiento] = await Promise.all([
    facturasDelCliente(cliente, { refrescar }),
    seguimientoCartera(),
  ]);
  const facturas = armarFacturas(lista(rf), pedido);

  const enCartera = seguimiento.find((s) => normalizar(s.PEDIDO) === pedido) || null;
  const cartera = {
    AUTORIZADO: normalizar(encabezado.AUTORIZADO),
    COMENTARIO_CXC: texto(encabezado.COMENTARIO_CXC),
    // Solo los pedidos pendientes están en el seguimiento de cartera
    ENVIADO_POR: texto(enCartera?.ENVIADOPOR),
    AUTORIZADO_POR: texto(enCartera?.USUARIO_CREDITO),
    FECHA_AUTORIZACION: texto(enCartera?.FECHA_HORA_CREDITO),
    COMENTARIO: texto(enCartera?.COMENTARIO),
    APROBADA_CREDITO: normalizar(enCartera?.APROBADA_CREDITO),
    DOC_VENCIDO: normalizar(enCartera?.DOC_VENCIDO),
    LIM_CREDITO: normalizar(enCartera?.LIM_CREDITO),
    MOROSO: normalizar(enCartera?.MOROSO),
    enSeguimiento: Boolean(enCartera),
  };

  return {
    PEDIDO: texto(encabezado.PEDIDO),
    CLIENTE: cliente,
    ESTADO: normalizar(encabezado.ESTADO),
    facturas,
    ruteros: facturas.filter((f) => f.rutero).map((f) => ({ FACTURA: f.FACTURA, ...f.rutero })),
    cartera,
    // Para avisar en pantalla si alguna consulta no respondió
    faltaron: [!rf.ok && "facturas"].filter(Boolean),
  };
}

export async function GET(request) {
  const params = new URL(request.url).searchParams;
  const pedido = normalizar(params.get("pedido"));
  const refrescar = params.get("refrescar") === "1";
  if (!pedido) return respuestaJson(request, { error: "Falta el pedido" }, 400);
  try {
    const datos = await conCache(`pedidos/adicionales/${pedido}`, () => armarAdicionales(pedido, refrescar), {
      refrescar,
      frescoMs: 20 * 1000,
      maximoMs: 60 * 1000,
    });
    if (datos === null) {
      return respuestaJson(request, { error: "No se encontró el pedido o el servidor no respondió" }, 404);
    }
    return respuestaJson(request, datos);
  } catch (error) {
    return respuestaJson(request, { error: error.message || "Error al cargar los adicionales" }, 500);
  }
}
