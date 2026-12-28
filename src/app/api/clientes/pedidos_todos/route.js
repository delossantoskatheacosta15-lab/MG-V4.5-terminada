// app/api/clientes/pedidos_todos/route.js  ->  /api/clientes/pedidos_todos/?cliente=X
//
// Pedidos de un cliente: los pendientes Y los ya facturados.
//
// Va con ?cliente= y no como /api/clientes/pedidos/[cliente]: el rewrite de
// /api/* (next.config.mjs) se aplica antes que las rutas con [parámetro], así
// que una ruta dinámica aquí nunca se ejecutaría.
//
// El backend (/clientes/pedidos/<cliente>) solo devuelve los pendientes y
// backorder, y responde 500 si el cliente no tiene ninguno. Los facturados
// se sacan de las facturas del cliente (cada línea trae su PEDIDO); de los
// más recientes se pide el encabezado (fecha real, quién lo hizo, estado…).
import { Conexion } from "@/conexion";
import { respuestaJson } from "@/lib/respuestaJson";
import { conCache } from "@/lib/cacheBackend";
import { facturasDelCliente } from "@/lib/facturasCliente";

export const dynamic = "force-dynamic";

// De cuántos pedidos facturados se pide el encabezado (~0,07 s cada uno).
// Los más viejos se muestran con lo que traen las facturas.
const CON_ENCABEZADO = 40;
const A_LA_VEZ = 6;

const NOMBRES = {
  ESTADO: ["ESTADONOMBRE", { N: "NORMAL", B: "BACKORDER", F: "FACTURADO", C: "CANCELADO" }],
  AUTORIZADO: ["AUTORIZADONOM", { S: "APROBADO", F: "RETENIDO", N: "NO TIENE" }],
  IMPRESO: ["IMPRESONOM", { S: "SI", N: "NO" }],
};

const normalizar = (v) => String(v ?? "").trim().toUpperCase();

async function pedirJson(ruta) {
  try {
    const res = await fetch(`${Conexion.url}${ruta}`, {
      cache: "no-store",
      signal: AbortSignal.timeout(20000),
    });
    if (!res.ok) return { ok: false, datos: [] };
    const datos = await res.json();
    return { ok: true, datos };
  } catch {
    return { ok: false, datos: [] };
  }
}

// Corre las tareas de a pocas a la vez (el backend atiende de una en una)
async function deAPocas(elementos, tarea) {
  const resultados = new Array(elementos.length);
  let siguiente = 0;
  const trabajador = async () => {
    while (siguiente < elementos.length) {
      const i = siguiente++;
      resultados[i] = await tarea(elementos[i]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(A_LA_VEZ, elementos.length) }, trabajador));
  return resultados;
}

function conNombres(fila) {
  const resultado = { ...fila };
  for (const [codigo, [nombre, mapa]] of Object.entries(NOMBRES)) {
    const valor = normalizar(resultado[codigo]);
    if (mapa[valor]) resultado[nombre] = mapa[valor];
  }
  return resultado;
}

async function armarPedidos(cliente) {
  const [pendientes, facturas] = await Promise.all([
    pedirJson(`/clientes/pedidos/${encodeURIComponent(cliente)}`),
    facturasDelCliente(cliente),
  ]);
  const listaPendientes = Array.isArray(pendientes.datos) ? pendientes.datos : [];
  const lineas = Array.isArray(facturas.datos) ? facturas.datos : [];
  // Sin las facturas no se puede saber cuáles se facturaron: mejor que la
  // pantalla avise (y use su plan B) a mostrar la lista incompleta como si
  // estuviera completa. Los pendientes solos sí sirven si hay alguno.
  if (!facturas.ok && !listaPendientes.length) return null;

  // Pedidos que aparecen en las facturas (sin los que siguen pendientes)
  const yaEstan = new Set(listaPendientes.map((p) => normalizar(p.PEDIDO)));
  const porPedido = new Map();
  for (const l of lineas) {
    const pedido = normalizar(l.PEDIDO);
    // Facturas antiguas sin pedido real traen solo ceros
    if (!pedido || /^0+$/.test(pedido) || yaEstan.has(pedido)) continue;
    let p = porPedido.get(pedido);
    if (!p) {
      p = { PEDIDO: String(l.PEDIDO).trim(), facturas: new Set(), fecha: "", OBSERVACIONES: l.OBSERVACIONES || "" };
      porPedido.set(pedido, p);
    }
    if (l.FACTURA) p.facturas.add(String(l.FACTURA).trim());
    if (String(l.FECHA_DESPACHO || "") > p.fecha) p.fecha = String(l.FECHA_DESPACHO);
  }

  const facturados = [...porPedido.values()].sort((a, b) => b.fecha.localeCompare(a.fecha));
  const recientes = facturados.slice(0, CON_ENCABEZADO);
  const encabezados = await deAPocas(recientes, async (p) => {
    const r = await pedirJson(`/pedidos/encabezado/${encodeURIComponent(p.PEDIDO)}`);
    const datos = Array.isArray(r.datos) ? r.datos[0] : r.datos;
    return r.ok && datos?.PEDIDO ? datos : null;
  });

  const filasFacturadas = facturados.map((p, i) => {
    const encabezado = encabezados[i];
    const base = {
      PEDIDO: p.PEDIDO,
      CLIENTE: cliente,
      FECHA_PEDIDO: p.fecha,
      ESTADO: "F",
      OBSERVACIONES: p.OBSERVACIONES,
      TOTAL_A_FACTURAR: null,
      FACTURAS: [...p.facturas].join(", "),
    };
    if (!encabezado) return conNombres(base);
    return conNombres({
      ...encabezado,
      ...{ FACTURAS: base.FACTURAS },
      NOMBRE_RAZON: encabezado.NOMBRE_CLIENTE ?? "",
      CreatedBy: encabezado.CreatedBy ?? encabezado.U_CREADOPOR ?? String(encabezado.USUARIO ?? "").toLowerCase(),
    });
  });

  return [...listaPendientes.map(conNombres), ...filasFacturadas];
}

export async function GET(request) {
  const cliente = String(new URL(request.url).searchParams.get("cliente") ?? "").trim();
  if (!cliente) return respuestaJson(request, { error: "Falta el cliente" }, 400);
  try {
    const pedidos = await conCache(`clientes/pedidos/${cliente}`, () => armarPedidos(cliente), {
      frescoMs: 20 * 1000,
      maximoMs: 60 * 1000,
    });
    if (pedidos === null) {
      return respuestaJson(request, { error: "El servidor no respondió" }, 502);
    }
    return respuestaJson(request, pedidos);
  } catch (error) {
    return respuestaJson(request, { error: error.message || "Error al cargar pedidos" }, 500);
  }
}
