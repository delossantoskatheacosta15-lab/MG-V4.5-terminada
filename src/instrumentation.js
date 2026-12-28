// Next.js llama register() una vez al arrancar el servidor
// (ver node_modules/next/dist/docs/01-app/02-guides/instrumentation.md).
//
// Deja cargándose la lista de gestiones del CEDI (~10 s en el backend), para
// que la primera persona que abra Recepción, Asignación, Consultar Gestión o
// Seguimiento no tenga que esperarla. Ver src/lib/gestionesCedi.js.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { prepararGestiones } = await import("@/lib/gestionesCedi");
  prepararGestiones();
}
