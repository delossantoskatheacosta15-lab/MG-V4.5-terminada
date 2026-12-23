// app/api/pedidos/adicionales/route.js  ->  /api/pedidos/adicionales/?pedido=X
//
// Datos de la pestaña "Adicionales" del pedido (como en el sistema viejo):
// sus facturas, ruteros, guías (con transportador y empaques) y la
// autorización de cartera.
//
// El backend no tiene una consulta para esto; se arma aquí con varias:
//   /pedidos/encabezado/<pedido>          cliente, estado, autorización
//   /clientes/facturas/<cliente>          líneas facturadas (traen el PEDIDO)
//   /guias/?cliente_id=<cliente>          guías del cliente (las más nuevas)
//   /guias/<guía>/facturas/               qué facturas/pedidos lleva cada guía
//   /guias/detalle/<guía>/                empaques de la guía
//   /guias/transportadores/<código>       nombre del transportador
//   /pedidos/seguimiento_autorizar_cartera  quién autorizó (solo pendientes)
//
// Va con ?pedido= y no como /api/pedidos/adicionales/[pedido]: el rewrite de
// /api/* (next.config.mjs) se aplica antes que las rutas con [parámetro].
import { Conexion } from "@/conexion";
import { respuestaJson } from "@/lib/respuestaJson";
import { conCache } from "@/lib/cacheBackend";

export const dynamic = "force-dynamic";

const A_LA_VEZ = 6;
// El backend entrega como mucho 100 guías por consulta (las más nuevas primero)
const GUIAS_POR_CLIENTE = 100;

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

// Estos cambian poco: se guardan un rato en memoria del servidor
const transportador = (codigo) =>
  conCache(`guias/transportador/${codigo}`, async () => {
    const r = await pedirJson(`/guias/transportadores/${encodeURIComponent(codigo)}`);
    return r.ok && r.datos ? r.datos : { codtransportador: String(codigo), nombretransp: "" };
  }, { frescoMs: 60 * 60 * 1000, maximoMs: 24 * 60 * 60 * 1000 });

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

async function armarGuias(cliente, pedido, facturas) {
  if (!facturas.length) return [];
  const numerosFactura = new Set(facturas.map((f) => normalizar(f.FACTURA)));
  // Una guía se hace después de facturar: solo se miran las de ese día en adelante
  const desde = facturas.map((f) => f.FECHA.slice(0, 10)).filter(Boolean).sort()[0] || "";
  const r = await pedirJson(
    `/guias/?cliente_id=${encodeURIComponent(cliente)}&skip=0&limit=${GUIAS_POR_CLIENTE}`,
  );
  const candidatas = lista(r).filter((g) => !desde || texto(g.fechaguia).slice(0, 10) >= desde);

  const conFacturas = await deAPocas(candidatas, async (g) => {
    const rf = await pedirJson(`/guias/${encodeURIComponent(g.idguia)}/facturas/`);
    const suyas = lista(rf).filter(
      (fg) => normalizar(fg.idpedguia) === pedido || numerosFactura.has(normalizar(fg.idfactguia)),
    );
    return suyas.length ? { guia: g, facturas: suyas } : null;
  });

  const encontradas = conFacturas.filter(Boolean);
  return Promise.all(
    encontradas.map(async ({ guia, facturas: facturasGuia }) => {
      const [transp, detalle] = await Promise.all([
        guia.codtransportadorguia != null ? transportador(guia.codtransportadorguia) : null,
        pedirJson(`/guias/detalle/${encodeURIComponent(guia.idguia)}/`),
      ]);
      // La hora viene como 1899-12-30T15:18:07 (solo vale la parte de la hora)
      const hora = texto(guia.horaguia).split("T")[1] || "";
      return {
        GUIA: texto(guia.idguia),
        FECHA: texto(guia.fechaguia),
        HORA: hora,
        TRANSPORTADOR: texto(transp?.nombretransp) || texto(guia.codtransportadorguia),
        TIPO_TRANSPORTADOR: texto(transp?.tipotransp),
        DIGITADA_POR: texto(guia.guiadigitadapor),
        DIRECCION: texto(guia.direccionguia),
        NOTAS: texto(guia.notasguia),
        FACTURAS: facturasGuia.map((fg) => texto(fg.idfactguia)).filter(Boolean),
        EMPAQUES: lista(detalle).map((d) => ({
          CANTIDAD: numero(d.cantguiadet),
          DESCRIPCION: texto(d.descempaque),
          KILOS: d.cantkilos == null ? null : numero(d.cantkilos),
        })),
      };
    }),
  );
}

async function armarAdicionales(pedido) {
  const re = await pedirJson(`/pedidos/encabezado/${encodeURIComponent(pedido)}`);
  const encabezado = Array.isArray(re.datos) ? re.datos[0] : re.datos;
  if (!re.ok || !encabezado?.PEDIDO) return null;
  const cliente = texto(encabezado.CLIENTE);

  const [rf, seguimiento] = await Promise.all([
    pedirJson(`/clientes/facturas/${encodeURIComponent(cliente)}`),
    seguimientoCartera(),
  ]);
  const facturas = armarFacturas(lista(rf), pedido);
  const guias = await armarGuias(cliente, pedido, facturas);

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
    guias,
    cartera,
    // Para avisar en pantalla si alguna consulta no respondió
    faltaron: [!rf.ok && "facturas"].filter(Boolean),
  };
}

export async function GET(request) {
  const pedido = normalizar(new URL(request.url).searchParams.get("pedido"));
  if (!pedido) return respuestaJson(request, { error: "Falta el pedido" }, 400);
  try {
    const datos = await conCache(`pedidos/adicionales/${pedido}`, () => armarAdicionales(pedido), {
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
