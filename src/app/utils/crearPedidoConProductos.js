import { Conexion } from "@/conexion";

// Crea el encabezado de un pedido nuevo y, si trae productos, sus líneas.
// La usan Crear Pedido y Crear Cotización (al guardar con tipo de pedido).
// Devuelve { idPedido, lineasOk }; si el encabezado no se crea, lanza Error.
export const crearPedidoConProductos = async ({
  cliente,
  direccionEmbarque,
  notas = "",
  articulos = [],
  prefijo,
  usuario = "",
}) => {
  const nombre =
    cliente.NOMBRE_CLIENTE ||
    cliente.NOMBREALIAS ||
    cliente.NOMBRE ||
    cliente.NOMBRE_RAZON ||
    "CLIENTE SIN NOMBRE";

  const datosCliente = {
    FECHA: new Date().toISOString(),
    CLIENTE: cliente.CLIENTE || "",
    NOMBRE_CLIENTE: nombre,
    DIREC_EMBARQUE: direccionEmbarque?.DIRECCION,
    DESC_DIREC_EMBARQUE: direccionEmbarque?.DESCRIPCION,
    DIRECCION_FACTURA: direccionEmbarque?.DESCRIPCION,
    CONDICION_PAGO: parseInt(cliente.CONDICION_PAGO) || 0,
    VENDEDOR: cliente.VENDEDOR || "",
    DIVISION_GEOGRAFICA1:
      cliente.DIVISION_GEOGRAFICA1 || cliente.DEPTO_CODIGO || "",
    DIVISION_GEOGRAFICA2:
      cliente.DIVISION_GEOGRAFICA2 || cliente.CIUDAD_CODIGO || "",
    U_CREADOPOR: usuario,
    U_EDITADOPOR: usuario,
    RUBRO1: cliente.RUBRO1 || cliente.RUBRO || "",
    RUBRO2: cliente.RUBRO2 || "",
    RUBRO3: cliente.RUBRO3 || "",
    RUBRO4: cliente.RUBRO4 || "",
    RUBRO5: cliente.RUBRO5 || "",
    OBSERVACIONES: notas || "",
    EMBARCAR_A: nombre,
  };

  // Total de las líneas (precio × cantidad, menos descuento, más IVA)
  if (articulos.length > 0) {
    datosCliente.TOTAL_A_FACTURAR = Math.round(
      articulos.reduce((suma, art) => {
        const bruto =
          (parseFloat(art.PRECIO) || 0) * (parseFloat(art.cantped) || 0);
        const descuento = parseFloat(art.PORC_DCTO) / 100 || 0;
        const iva = parseFloat(art.PORC_IMPUESTO) / 100 || 0;
        return suma + bruto * (1 - descuento) * (1 + iva);
      }, 0),
    );
  }

  const response = await fetch(
    `${Conexion.url}/pedidos/encabezado_pedido/${prefijo}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(datosCliente),
    },
  );
  const responseText = await response.text();
  if (!response.ok) {
    throw new Error(`Error ${response.status}: ${responseText}`);
  }

  let nuevoPedidoId;
  try {
    const responseData = JSON.parse(responseText);
    nuevoPedidoId = responseData.numped || responseData.NUMPED || responseData;
  } catch {
    nuevoPedidoId = responseText;
  }
  if (!nuevoPedidoId) {
    throw new Error("No se pudo obtener el ID del pedido");
  }
  const idPedido = String(nuevoPedidoId).trim();

  if (articulos.length === 0) return { idPedido, lineasOk: true };

  const hoy = new Date().toISOString().split("T")[0];
  const lineasPedido = articulos.map((article) => ({
    ARTICULO: article.ARTICULO || "",
    PRECIO_UNITARIO: parseFloat(article.PRECIO) || 0,
    CANTIDAD_PEDIDA: parseFloat(article.cantped) || 0,
    PORC_DESCUENTO: parseFloat(article.PORC_DCTO) || 0,
    PORC_IMPUESTO1: parseFloat(article.PORC_IMPUESTO) || 0,
    BODEGA: "1",
    FECHA_ENTREGA: hoy,
    FECHA_PROMETIDA: hoy,
  }));
  let lineasOk = false;
  try {
    const respLineas = await fetch(
      `${Conexion.url}/pedidos/${encodeURIComponent(idPedido)}/lineas-masivas/`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(lineasPedido),
      },
    );
    lineasOk = respLineas.ok;
    if (!lineasOk) {
      console.warn("No se guardaron las líneas:", await respLineas.text());
    }
  } catch (errLineas) {
    console.warn("No se guardaron las líneas:", errLineas.message);
  }
  return { idPedido, lineasOk };
};
