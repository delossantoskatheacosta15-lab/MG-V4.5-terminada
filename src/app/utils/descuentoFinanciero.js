// Descuento financiero (%) de una línea de la cotización. Antes era uno solo
// para toda la cotización (cotizacion.descuentoFinanciero): las cotizaciones
// viejas usan ese valor en las líneas que no tienen el suyo.
export const descuentoFinancieroLinea = (articulo, general = 0) => {
  const valor = articulo?.DESC_FINANCIERO;
  return Number(valor ?? general) || 0;
};

// Precio × cantidad, menos %DESC. Sobre este valor se calculan tanto el
// descuento financiero como el IVA.
const baseLinea = (articulo) =>
  (Number(articulo?.PRECIO) || 0) *
  (Number(articulo?.cantped) || 0) *
  (1 - (Number(articulo?.PORC_DCTO) || 0) / 100);

// SUBTOTAL de una línea: sin IVA, restados el %DESC y el financiero
export const netoLinea = (articulo, general = 0) =>
  baseLinea(articulo) * (1 - descuentoFinancieroLinea(articulo, general) / 100);

// IVA de una línea. Va sobre el valor ANTES del financiero: así el total da lo
// mismo que el Excel de la empresa (IVA 19 con financiero 2 = sumar 17 %). Si
// se calcula después del financiero, el total queda más bajo.
export const ivaLinea = (articulo) =>
  baseLinea(articulo) * ((Number(articulo?.PORC_IMPUESTO) || 0) / 100);

// SubTotal, IVA y TOTAL de la cotización (SubTotal + IVA = TOTAL)
export const totalesCotizacion = (articulos, general = 0) => {
  let subTotal = 0;
  let iva = 0;
  (articulos || []).forEach((articulo) => {
    subTotal += netoLinea(articulo, general);
    iva += ivaLinea(articulo);
  });
  return { subTotal, iva, total: subTotal + iva };
};

// IVA para imprimir: si por redondear cada valor sobra o falta 1 peso, se
// ajusta para que lo impreso (SubTotal + IVA) dé el TOTAL impreso.
export const ivaParaImprimir = (iva, subTotal, total) => {
  const diferencia = Math.round(total) - Math.round(subTotal);
  return Math.abs(diferencia - iva) < 2 ? diferencia : iva;
};
