// Descuento financiero (%) de una línea de la cotización. Antes era uno solo
// para toda la cotización (cotizacion.descuentoFinanciero): las cotizaciones
// viejas usan ese valor en las líneas que no tienen el suyo.
export const descuentoFinancieroLinea = (articulo, general = 0) => {
  const valor = articulo?.DESC_FINANCIERO;
  return Number(valor ?? general) || 0;
};

// IVA de una línea, ya restados el %DESC y el descuento financiero: así
// SubTotal + IVA da el TOTAL de la cotización.
export const ivaLinea = (articulo, general = 0) =>
  netoLinea(articulo, general) * ((Number(articulo?.PORC_IMPUESTO) || 0) / 100);

// Valor de una línea sin IVA, restados el %DESC y el descuento financiero
export const netoLinea = (articulo, general = 0) =>
  (Number(articulo?.PRECIO) || 0) *
  (Number(articulo?.cantped) || 0) *
  (1 - (Number(articulo?.PORC_DCTO) || 0) / 100) *
  (1 - descuentoFinancieroLinea(articulo, general) / 100);

// IVA para imprimir: si por redondear cada valor sobra o falta 1 peso, se
// ajusta para que lo impreso (SubTotal + IVA) dé el TOTAL impreso.
export const ivaParaImprimir = (iva, subTotal, total) => {
  const diferencia = Math.round(total) - Math.round(subTotal);
  return Math.abs(diferencia - iva) < 2 ? diferencia : iva;
};
