// Next.js llama register() una vez al arrancar el servidor
// (ver node_modules/next/dist/docs/01-app/02-guides/instrumentation.md).
//
// Deja cargándose la lista de gestiones del CEDI (~10 s en el backend), para
// que la primera persona que abra Recepción, Asignación, Consultar Gestión o
// Seguimiento no tenga que esperarla. Ver src/lib/gestionesCedi.js.
//
// Antes deja listas las listas cortas (empleados, tipos de gestión, empaques,
// transportadores; centésimas cada una), para que no hagan fila detrás de las
// gestiones en el backend. Ver src/lib/listasPequenas.js.
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const [{ prepararListas }, { prepararGestiones }] = await Promise.all([
    import("@/lib/listasPequenas"),
    import("@/lib/gestionesCedi"),
  ]);
  prepararListas().finally(prepararGestiones);
}
