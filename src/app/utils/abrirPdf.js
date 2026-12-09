"use client";

// Abre un PDF en una pestaña nueva (o en esta) con un nombre de archivo
// propio: al descargarlo desde el visor del navegador sale, por ejemplo,
// "Pedido PLW770.pdf" y no un código raro.
//
// `archivo`: un documento de jsPDF o un Blob ya generado.

// Quita caracteres que no se permiten en nombres de archivo
export const nombreDeArchivo = (texto, extension) => {
  const limpio = String(texto ?? "")
    .replace(/[\\/:*?"<>|#%\r\n\t]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);
  return `${limpio || "documento"}.${extension}`;
};

// Fecha de hoy para los nombres: 09-12-2026
export const fechaParaArchivo = (fecha = new Date()) =>
  `${String(fecha.getDate()).padStart(2, "0")}-${String(fecha.getMonth() + 1).padStart(2, "0")}-${fecha.getFullYear()}`;

const descargar = (blob, nombre) => {
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = nombre;
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
};

export async function abrirPdf(archivo, nombre, { enEstaPestana = false } = {}) {
  const nombrePdf = nombreDeArchivo(nombre, "pdf");
  // Título dentro del PDF (lo muestra la pestaña del visor)
  if (typeof archivo?.setProperties === "function") {
    archivo.setProperties({ title: nombrePdf.replace(/\.pdf$/, "") });
  }
  const blob = archivo instanceof Blob ? archivo : archivo.output("blob");

  // La pestaña se abre ya, antes de subir el PDF, para que el navegador no
  // la bloquee como ventana emergente
  const ventana = enEstaPestana ? null : window.open("", "_blank");
  if (ventana) {
    try {
      ventana.document.title = nombrePdf;
      ventana.document.body.innerHTML =
        '<p style="font-family:sans-serif;padding:24px;color:#555">Generando PDF…</p>';
    } catch {
      // si no se puede escribir en la pestaña, no importa
    }
  }

  let url = null;
  try {
    const respuesta = await fetch("/pdf/", {
      method: "POST",
      headers: { "Content-Type": "application/pdf" },
      body: blob,
    });
    if (respuesta.ok) {
      const { id } = await respuesta.json();
      url = `/pdf/${id}/${encodeURIComponent(nombrePdf)}`;
    }
  } catch {
    // sin servidor: se usa la forma de antes (abre bien, pero sin nombre)
  }
  if (!url) {
    url = URL.createObjectURL(blob);
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }

  if (enEstaPestana) {
    window.location.replace(url);
  } else if (ventana) {
    ventana.location.href = url;
  } else {
    // El navegador bloqueó la pestaña nueva: se descarga con su nombre
    descargar(blob, nombrePdf);
  }
}
