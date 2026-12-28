"use client";

// Título de la pestaña del navegador según la pantalla en la que se está:
// "Usuarios", "Pedidos", "Pedido PLW770"... (sin "MG": ya lo muestra el ícono)
// Las pantallas son de cliente y no pueden exportar `metadata`, por eso el
// título se pone aquí, una sola vez para toda la aplicación.

import { Suspense } from "react";
import { usePathname, useSearchParams } from "next/navigation";

// De la ruta más específica a la más general (gana la primera que coincida)
const TITULOS = [
  ["/start/usuarios/registrar", "Nuevo usuario"],
  ["/start/usuarios/actualizar", "Editar usuario"],
  ["/start/usuarios", "Usuarios"],
  ["/start/clientes/clientesTemp", "Cliente"],
  ["/start/clientes", "Clientes"],
  ["/start/cotizaciones/crearCotizacion", "Crear cotización"],
  ["/start/cotizaciones", "Cotizaciones"],
  ["/start/pedidos/crearPedido", "Crear pedido"],
  ["/start/pedidos/pedidosCaja", "Pedidos de caja"],
  ["/start/pedidos/ReciboCaja", "Recibo de caja"],
  ["/start/pedidos/pedidosC", "Pedido"],
  ["/start/pedidos", "Pedidos"],
  ["/start/buscarProd", "Buscar productos"],
  ["/start/productosMG", "Productos"],
  ["/start/ProductosBodega", "Productos por bodega"],
  ["/start/Cartera", "Autorizar"],
  ["/start/facturas", "Facturas"],
  ["/start/caja", "Caja"],
  ["/start/dashboard", "Reportes"],
  ["/start/Depurar_Pendientes", "Depurar pendientes"],
  ["/start/Guias/Nueva_guia", "Nueva guía"],
  ["/start/Guias/Consultar_guia", "Consultar guía"],
  ["/start/Guias/admin_emp", "Empresas de guías"],
  ["/start/Guias/admin_trans", "Transportadoras"],
  ["/start/Guias/Seguimiento_cedi", "Seguimiento CEDI"],
  ["/start/InformesInexistente/ByArticulos", "Inexistentes por artículo"],
  ["/start/InformesInexistente/ByEncabezado", "Inexistentes por pedido"],
  ["/start/procesos/recepcion", "Recepción"],
  ["/start/procesos/asignacionPedidos", "Asignación de pedidos"],
  ["/start/procesos/consultarGestion", "Consultar gestión"],
  ["/start/procesos/seguimiento_pedidos", "Seguimiento de pedidos"],
  ["/start/procesos/DetallePendientesFacturar", "Pendientes por facturar"],
  ["/start/procesos/ResumenPendientesFacturar", "Resumen por vendedor"],
  ["/start", "Inicio"],
  ["/accesoInvitados/menuInvitados", "Invitados"],
  ["/accesoInvitados/ingresos", "Ingresos"],
  ["/accesoInvitados/productos", "Productos"],
  ["/accesoInvitados/asignaciones", "Asignaciones"],
  ["/", "Ingresar"],
];

const nombreDe = (ruta) => {
  const limpia = (ruta || "/").replace(/\/+$/, "") || "/";
  const encontrado = TITULOS.find(
    ([base]) => limpia === base || (base !== "/" && limpia.startsWith(base + "/")),
  );
  return encontrado?.[1] || null;
};

// En el detalle del pedido se muestra también el número (viene en la URL)
function TituloPedido() {
  const numero = useSearchParams().get("pedidoId");
  return <title>{numero ? `Pedido ${numero}` : "Pedido"}</title>;
}

// Se usa el <title> de React: sale ya correcto desde el servidor (también
// al duplicar o recargar la pestaña) y React lo pone en el <head>.
export default function TituloPestana() {
  const nombre = nombreDe(usePathname());
  if (nombre === "Pedido") {
    return (
      <Suspense fallback={<title>Pedido</title>}>
        <TituloPedido />
      </Suspense>
    );
  }
  return <title>{nombre || "Miguel Gómez & Cía"}</title>;
}
