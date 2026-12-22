// Si un mismo código viene varias veces en el Excel, se deja una sola fila
// con las cantidades sumadas (las demás columnas se toman de la primera).
// Así no salen productos repetidos en la cotización o el pedido.

const CAMPOS_CANTIDAD = ["CANT", "cantped", "CANTIDAD_PEDIDA", "CPed"];

const codigoDe = (fila) =>
  String(fila?.CODIGO || fila?.ARTICULO || "").trim().toUpperCase();

export function agruparPorCodigo(filas = []) {
  const porCodigo = new Map();
  const resultado = [];
  let repetidos = 0;

  for (const fila of filas) {
    const codigo = codigoDe(fila);
    if (!codigo) {
      resultado.push(fila);
      continue;
    }
    const primera = porCodigo.get(codigo);
    if (!primera) {
      const copia = { ...fila };
      porCodigo.set(codigo, copia);
      resultado.push(copia);
      continue;
    }
    repetidos++;
    for (const campo of CAMPOS_CANTIDAD) {
      if (fila[campo] === undefined && primera[campo] === undefined) continue;
      primera[campo] =
        (parseFloat(primera[campo]) || 0) + (parseFloat(fila[campo]) || 0);
    }
  }

  return { filas: resultado, repetidos };
}

// Mismo código, sin importar mayúsculas ni espacios
export const mismoCodigo = (a, b) =>
  String(a ?? "").trim().toUpperCase() === String(b ?? "").trim().toUpperCase();
