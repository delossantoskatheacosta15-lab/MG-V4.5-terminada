// Descuento financiero (%) de una línea de la cotización. Antes era uno solo
// para toda la cotización (cotizacion.descuentoFinanciero): las cotizaciones
// viejas usan ese valor en las líneas que no tienen el suyo.
export const descuentoFinancieroLinea = (articulo, general = 0) => {
  const valor = articulo?.DESC_FINANCIERO;
  return Number(valor ?? general) || 0;
};
