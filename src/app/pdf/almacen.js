// PDFs generados en el navegador que se guardan unos minutos en el servidor
// para abrirlos desde una dirección con nombre (/pdf/<id>/Pedido PLW770.pdf).
// Así, al descargarlos desde el visor del navegador, el archivo queda con ese
// nombre y no con un código raro (lo que pasa con las direcciones blob:).
//
// Se guardan en memoria del servidor: duran 10 minutos, como máximo 50 y
// entre todos no pasan de 200 MB (para que nadie pueda llenar la memoria del
// servidor subiendo PDFs).

const DURACION_MS = 10 * 60 * 1000;
const MAXIMO = 50;
const TOTAL_MAXIMO = 200 * 1024 * 1024; // 200 MB entre todos
export const TAMANO_MAXIMO = 15 * 1024 * 1024; // 15 MB por PDF

// En globalThis para que en desarrollo (recarga en vivo) no se pierda
const pdfs = globalThis.__pdfsMG ?? (globalThis.__pdfsMG = new Map());

const limpiarVencidos = () => {
  const ahora = Date.now();
  for (const [id, pdf] of pdfs) {
    if (pdf.vence < ahora) pdfs.delete(id);
  }
  // Si aun así hay demasiados o pesan demasiado, se van los más viejos
  let total = 0;
  for (const pdf of pdfs.values()) total += pdf.bytes.length;
  while (pdfs.size > MAXIMO || (pdfs.size > 0 && total > TOTAL_MAXIMO)) {
    const id = pdfs.keys().next().value;
    total -= pdfs.get(id).bytes.length;
    pdfs.delete(id);
  }
};

export const guardarPdf = (bytes) => {
  const id = crypto.randomUUID();
  pdfs.set(id, { bytes, vence: Date.now() + DURACION_MS });
  limpiarVencidos();
  return id;
};

export const leerPdf = (id) => {
  limpiarVencidos();
  return pdfs.get(id)?.bytes ?? null;
};
