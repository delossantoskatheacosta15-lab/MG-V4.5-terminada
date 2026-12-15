// Descuento financiero (%) de una línea de la cotización. Antes era uno solo
// para toda la cotización (cotizacion.descuentoFinanciero): las cotizaciones
// viejas usan ese valor en las líneas que no tienen el suyo.
export const descuentoFinancieroLinea = (articulo, general = 0) => {
  const valor = articulo?.DESC_FINANCIERO;
  return Number(valor ?? general) || 0;
};

// Valor de una línea sin IVA, restado solo el %DESC (el financiero se resta
// junto con el IVA, ver ivaLinea).
export const netoLinea = (articulo) =>
  (Number(articulo?.PRECIO) || 0) *
  (Number(articulo?.cantped) || 0) *
  (1 - (Number(articulo?.PORC_DCTO) || 0) / 100);

// IVA de una línea, ya restado el descuento financiero. Los dos porcentajes se
// aplican sobre el mismo valor antes del IVA: IVA 19 con financiero 2 = 17 %.
// No es un segundo descuento al precio (eso daba un total más bajo).
export const ivaLinea = (articulo, general = 0) =>
  (netoLinea(articulo) *
    ((Number(articulo?.PORC_IMPUESTO) || 0) -
      descuentoFinancieroLinea(articulo, general))) /
  100;

// SubTotal, IVA y TOTAL de la cotización (SubTotal + IVA = TOTAL)
export const totalesCotizacion = (articulos, general = 0) => {
  let subTotal = 0;
  let iva = 0;
  (articulos || []).forEach((articulo) => {
    subTotal += netoLinea(articulo);
    iva += ivaLinea(articulo, general);
  });
  return { subTotal, iva, total: subTotal + iva };
};

// IVA para imprimir: si por redondear cada valor sobra o falta 1 peso, se
// ajusta para que lo impreso (SubTotal + IVA) dé el TOTAL impreso.
export const ivaParaImprimir = (iva, subTotal, total) => {
  const diferencia = Math.round(total) - Math.round(subTotal);
  return Math.abs(diferencia - iva) < 2 ? diferencia : iva;
};
