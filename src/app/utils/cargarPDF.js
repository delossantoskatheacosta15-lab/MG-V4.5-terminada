"use client";

// La librería del PDF (jsPDF + tablas + letra Sora) pesa unos 570 KB. Antes
// se descargaba al abrir Cotizaciones y Pedidos aunque no se imprimiera; ahora
// la pantalla abre sin ella y se descarga aparte (una sola vez).

let promesa = null;

export function cargarPDF() {
  if (!promesa) {
    promesa = Promise.all([import("jspdf"), import("jspdf-autotable")])
      .then(async ([modJsPDF, modTabla]) => {
        // La letra Sora se registra en jsPDF al cargarse
        await import("@/fonts/Sora-normal");
        return {
          jsPDF: modJsPDF.jsPDF ?? modJsPDF.default,
          autoTable: modTabla.autoTable ?? modTabla.default,
        };
      })
      .catch((error) => {
        promesa = null; // si falló la red, se puede intentar otra vez
        throw error;
      });
  }
  return promesa;
}

// Se descarga por detrás un rato después de abrir la pantalla, para que al
// darle imprimir ya esté lista (y el PDF salga igual de rápido que antes)
export function precargarPDF(esperaMs = 3000) {
  if (typeof window === "undefined") return () => {};
  const id = setTimeout(() => {
    cargarPDF().catch(() => {});
  }, esperaMs);
  return () => clearTimeout(id);
}
