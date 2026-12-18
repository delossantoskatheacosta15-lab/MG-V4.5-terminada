// Corre en el navegador antes que cualquier pantalla (archivo especial de Next).
//
// Llamadas a la API sin "/" al final: con `trailingSlash: true` (next.config)
// Next responde a "/api/pedidos/encabezado/PLW1" con una redirección a
// "/api/pedidos/encabezado/PLW1/" y el navegador la pide otra vez: cada
// consulta costaba dos viajes. Aquí se agrega la "/" antes de salir, que es
// justo a donde llevaba la redirección, así que al servidor le llega lo mismo.
//
// No se usa `skipTrailingSlashRedirect` porque también cambiaría cómo navegan
// las pantallas.

const RUTAS_API = /^\/(api|internal-api)\//;

const conBarraFinal = (direccion) => {
  try {
    const url = new URL(direccion, window.location.href);
    if (url.origin !== window.location.origin) return direccion;
    const { pathname } = url;
    // Con punto en el último tramo Next lo toma como archivo y no redirige
    const ultimo = pathname.slice(pathname.lastIndexOf("/") + 1);
    if (!RUTAS_API.test(pathname) || pathname.endsWith("/") || ultimo.includes("."))
      return direccion;
    url.pathname = `${pathname}/`;
    return url.href;
  } catch {
    return direccion;
  }
};

try {
  const fetchOriginal = window.fetch.bind(window);
  window.fetch = (recurso, opciones) => {
    if (typeof recurso === "string" || recurso instanceof URL)
      return fetchOriginal(conBarraFinal(String(recurso)), opciones);
    if (recurso instanceof Request) {
      const nueva = conBarraFinal(recurso.url);
      if (nueva !== recurso.url)
        return fetchOriginal(new Request(nueva, recurso), opciones);
    }
    return fetchOriginal(recurso, opciones);
  };
} catch (error) {
  // Si algo falla, la app sigue con el fetch normal
  console.warn("No se pudo ajustar fetch:", error);
}
