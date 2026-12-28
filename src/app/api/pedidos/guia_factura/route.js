// app/api/pedidos/guia_factura/route.js
//   ->  /api/pedidos/guia_factura/?cliente=X&factura=FE123&desde=2026-12-01
//
// La guía en que salió una factura (botón "Ver guía" de la pestaña
// Adicionales del pedido). Ver src/lib/guiasFactura.js.
//
// Va con ?parámetros y no como ruta con [parámetro]: el rewrite de /api/*
// (next.config.mjs) se aplica antes que las rutas dinámicas.
import { respuestaJson } from "@/lib/respuestaJson";
import { buscarGuiasDeFactura } from "@/lib/guiasFactura";

export const dynamic = "force-dynamic";

export async function GET(request) {
  const params = new URL(request.url).searchParams;
  const cliente = String(params.get("cliente") ?? "").trim();
  const factura = String(params.get("factura") ?? "").trim();
  const desde = String(params.get("desde") ?? "").trim();
  if (!cliente || !factura) {
    return respuestaJson(request, { error: "Falta el cliente o la factura" }, 400);
  }
  if (desde && !/^\d{4}-\d{2}-\d{2}$/.test(desde)) {
    return respuestaJson(request, { error: "Fecha inválida" }, 400);
  }
  try {
    const resultado = await buscarGuiasDeFactura({
      cliente,
      factura,
      desde,
      refrescar: params.get("refrescar") === "1",
    });
    return respuestaJson(request, { FACTURA: factura, ...resultado });
  } catch (error) {
    console.error("GET /api/pedidos/guia_factura:", error?.message ?? error);
    return respuestaJson(request, { error: "No se pudo consultar las guías" }, 502);
  }
}
