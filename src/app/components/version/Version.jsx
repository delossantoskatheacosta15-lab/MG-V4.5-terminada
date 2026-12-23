// Versión y fecha que se muestran en el inicio de sesión.
function Version() {
  const versionDate = "2026-12-23";

  const [year, month, day] = versionDate.split("-").map(Number);

  const fecha = new Date(year, month - 1, day).toLocaleDateString("es-CO", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return <>Versión 6.1 del {fecha}.</>;
}

export default Version;
