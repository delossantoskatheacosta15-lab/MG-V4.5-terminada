// PDFs generados en el navegador que se guardan unos minutos en el servidor
// para abrirlos desde una dirección con nombre (/pdf/<id>/Pedido PLW770.pdf).
// Así, al descargarlos desde el visor del navegador, el archivo queda con ese
// nombre y no con un código raro (lo que pasa con las direcciones blob:).
//
// Se guardan en memoria del servidor: duran 10 minutos y como máximo 100.

const DURACION_MS = 10 * 60 * 1000;
const MAXIMO = 100;
export const TAMANO_MAXIMO = 30 * 1024 * 1024; // 30 MB

// En globalThis para que en desarrollo (recarga en vivo) no se pierda
const pdfs = globalThis.__pdfsMG ?? (globalThis.__pdfsMG = new Map());

const limpiarVencidos = () => {
  const ahora = Date.now();
  for (const [id, pdf] of pdfs) {
    if (pdf.vence < ahora) pdfs.delete(id);
  }
  // Si aun así hay demasiados, se van los más viejos
  while (pdfs.size > MAXIMO) pdfs.delete(pdfs.keys().next().value);
};

export const guardarPdf = (bytes) => {
  limpiarVencidos();
  const id = crypto.randomUUID();
  pdfs.set(id, { bytes, vence: Date.now() + DURACION_MS });
  return id;
};

export const leerPdf = (id) => {
  limpiarVencidos();
  return pdfs.get(id)?.bytes ?? null;
};
