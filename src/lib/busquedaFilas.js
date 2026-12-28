// Búsqueda por palabras en listas grandes (las gestiones del CEDI son más de
// 100 mil filas). El texto de cada fila (en minúsculas y sin tildes) se arma
// una sola vez y queda guardado junto a la fila; las búsquedas siguientes
// solo comparan textos ya listos.

const textos = new WeakMap();

export const quitarTildes = (texto) =>
  texto ? texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "") : "";

export function palabrasDeBusqueda(busqueda) {
  return quitarTildes(String(busqueda ?? "").toLowerCase())
    .split(/\s+/)
    .filter(Boolean);
}

function textoDeFila(fila) {
  let texto = textos.get(fila);
  if (texto === undefined) {
    texto = quitarTildes(
      Object.values(fila)
        .filter((v) => v != null && (typeof v === "string" || typeof v === "number"))
        .map((v) => v.toString().toLowerCase())
        .join(" ")
    );
    textos.set(fila, texto);
  }
  return texto;
}

export function filtrarPorPalabras(filas, busqueda) {
  const palabras = palabrasDeBusqueda(busqueda);
  if (palabras.length === 0) return filas;
  return filas.filter((fila) => {
    const texto = textoDeFila(fila);
    return palabras.every((palabra) => texto.includes(palabra));
  });
}
