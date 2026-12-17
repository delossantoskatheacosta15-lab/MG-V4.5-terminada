// Las líneas de un pedido se ven e imprimen en el orden en que se ingresaron:
// el servidor las numera así, pero a veces las devuelve revueltas.
const numeroLinea = (linea) => {
  const numero = parseInt(
    linea?.PEDIDO_LINEA ??
      linea?.pedido_linea ??
      String(linea?.ID ?? "").split("-").pop(), // ID: "PLW804-1"
    10,
  );
  // Sin número (recién agregadas, sin guardar): van al final, como estaban
  return Number.isFinite(numero) ? numero : Number.MAX_SAFE_INTEGER;
};

export const ordenarLineas = (lineas) =>
  Array.isArray(lineas)
    ? [...lineas].sort((a, b) => numeroLinea(a) - numeroLinea(b))
    : lineas;
