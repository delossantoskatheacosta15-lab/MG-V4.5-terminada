"use client";

// Título de la pestaña del navegador según la pantalla en la que se está:
// "MG - Usuarios", "MG - Pedidos", "MG - Pedido PLW770"...
// Las pantallas son de cliente y no pueden declarar su propio título, por eso
// se pone aquí, una sola vez para toda la aplicación.

import { useEffect } from "react";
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
  ["/start/InformesInexistente/ByArticulos", "Inexistentes por artículo"],
  ["/start/InformesInexistente/ByEncabezado", "Inexistentes por pedido"],
  ["/start/procesos/recepcion", "Recepción"],
  ["/start/procesos/asignacionPedidos", "Asignación de pedidos"],
  ["/start/procesos/consultarGestion", "Consultar gestión"],
  ["/start/procesos/seguimiento_pedidos", "Seguimiento de pedidos"],
  ["/start/procesos/DetallePendientesFacturar", "Pendientes por facturar"],
  ["/start", "Inicio"],
  ["/accesoInvitados/menuInvitados", "Invitados"],
  ["/accesoInvitados/ingresos", "Ingresos"],
  ["/accesoInvitados/productos", "Productos"],
  ["/accesoInvitados/asignaciones", "Asignaciones"],
  ["/", "Ingresar"],
];

const tituloDe = (ruta, parametros) => {
  const limpia = (ruta || "/").replace(/\/+$/, "") || "/";
  const encontrado = TITULOS.find(
    ([base]) => limpia === base || (base !== "/" && limpia.startsWith(base + "/")),
  );
  let nombre = encontrado?.[1];
  if (!nombre) return "MG";
  // En el detalle del pedido se muestra también el número
  if (nombre === "Pedido") {
    const numero = parametros?.get("pedidoId");
    if (numero) nombre = `Pedido ${numero}`;
  }
  return `MG - ${nombre}`;
};

export default function TituloPestana() {
  const ruta = usePathname();
  const parametros = useSearchParams();
  const titulo = tituloDe(ruta, parametros);

  useEffect(() => {
    document.title = titulo;
    // Al navegar, Next vuelve a poner el título general (a veces cambiando
    // el elemento <title> por otro): se vigila el <head> y se corrige
    const vigilante = new MutationObserver(() => {
      if (document.title !== titulo) document.title = titulo;
    });
    vigilante.observe(document.head, { childList: true, characterData: true, subtree: true });
    return () => vigilante.disconnect();
  }, [titulo]);

  return null;
}
