// Convierte un dato en texto seguro para meterlo en HTML (avisos de Swal con
// `html:`). Así, si un nombre de cliente, una descripción de un Excel o un
// mensaje del servidor trae algo como "<img onerror=...>", se ve como texto y
// no se ejecuta en el navegador.
export const esc = (valor) =>
  String(valor ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
