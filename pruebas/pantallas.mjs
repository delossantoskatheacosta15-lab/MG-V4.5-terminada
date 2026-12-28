// Prueba de humo: abre todas las pantallas de la app en un navegador real
// (Chromium sin interfaz) y falla si alguna muestra error o lanza un error
// de JavaScript.
//
// Uso:
//   npm run test:pantallas                      (app en http://localhost:3000)
//   BASE_URL=http://localhost:3001 npm run test:pantallas
//   CHROME_PATH=/usr/bin/google-chrome npm run test:pantallas
//
// Guarda una captura de cada pantalla con problemas en pruebas/resultados/.
import puppeteer from "puppeteer-core";
import fs from "node:fs";
import path from "node:path";

const BASE_URL = (process.env.BASE_URL || "http://localhost:3000").replace(/\/$/, "");
const CHROME_PATH = process.env.CHROME_PATH || "/usr/bin/chromium";
const CARPETA_RESULTADOS = path.join(path.dirname(new URL(import.meta.url).pathname), "resultados");

const PANTALLAS = [
  "/", "/start/", "/start/pedidos/", "/start/pedidos/crearPedido/",
  "/start/pedidos/pedidosCaja/", "/start/pedidos/ReciboCaja/", "/start/caja/",
  "/start/clientes/", "/start/clientes/clientesTemp/", "/start/cotizaciones/",
  "/start/cotizaciones/crearCotizacion/", "/start/facturas/", "/start/Cartera/",
  "/start/Depurar_Pendientes/", "/start/dashboard/", "/start/buscarProd/",
  "/start/productosMG/", "/start/ProductosBodega/", "/start/usuarios/",
  "/start/usuarios/registrar/", "/start/usuarios/actualizar/",
  "/start/Guias/Nueva_guia/", "/start/Guias/Consultar_guia/",
  "/start/Guias/admin_emp/", "/start/Guias/admin_trans/", "/start/Guias/Seguimiento_cedi/",
  "/start/InformesInexistente/ByArticulos/", "/start/InformesInexistente/ByEncabezado/",
  "/start/procesos/asignacionPedidos/", "/start/procesos/consultarGestion/",
  "/start/procesos/DetallePendientesFacturar/", "/start/procesos/ResumenPendientesFacturar/", "/start/procesos/recepcion/",
  "/start/procesos/seguimiento_pedidos/", "/accesoInvitados/menuInvitados/",
  "/accesoInvitados/ingresos/", "/accesoInvitados/productos/",
  "/accesoInvitados/asignaciones/",
];

// Sesión de prueba (solo para abrir las pantallas; no inicia sesión real)
const SESION = JSON.stringify({
  USUARIO: "PRUEBA", PER_Nom: "USUARIO PRUEBA", PER_Usuario: "PRUEBA",
  user: { NOMBRE: "USUARIO PRUEBA" },
});

if (!fs.existsSync(CHROME_PATH)) {
  console.error(`No se encontró Chromium en ${CHROME_PATH}. Use CHROME_PATH=/ruta/al/navegador`);
  process.exit(2);
}

const navegador = await puppeteer.launch({
  executablePath: CHROME_PATH,
  headless: true,
  args: ["--no-sandbox", "--disable-gpu"],
});
const host = new URL(BASE_URL).hostname;
const fallas = [];

for (const ruta of PANTALLAS) {
  const pagina = await navegador.newPage();
  await pagina.setViewport({ width: 1440, height: 900 });
  await pagina.setCookie({ name: "authTokens", value: SESION, domain: host, path: "/" });
  await pagina.evaluateOnNewDocument((s) => localStorage.setItem("auth", s), SESION);

  const errores = [];
  pagina.on("pageerror", (e) => errores.push(e.message.split("\n")[0]));

  let estado = 0;
  try {
    const respuesta = await pagina.goto(BASE_URL + ruta, { waitUntil: "networkidle2", timeout: 60000 });
    estado = respuesta?.status() ?? 0;
  } catch (e) {
    errores.push(`No cargó: ${e.message.split("\n")[0]}`);
  }
  await new Promise((r) => setTimeout(r, 1000));

  const texto = await pagina.evaluate(() => document.body?.innerText?.slice(0, 300) || "").catch(() => "");
  if (/Application error|Unhandled Runtime Error|client-side exception/i.test(texto)) {
    errores.push("La pantalla muestra un error de la aplicación");
  }
  if (estado >= 500) errores.push(`El servidor respondió ${estado}`);

  if (errores.length) {
    fs.mkdirSync(CARPETA_RESULTADOS, { recursive: true });
    const nombre = ruta.replace(/[^a-zA-Z0-9]+/g, "_").replace(/^_|_$/g, "") || "inicio";
    await pagina.screenshot({ path: path.join(CARPETA_RESULTADOS, `${nombre}.png`) }).catch(() => {});
    fallas.push({ ruta, errores: [...new Set(errores)] });
    console.log(`❌ ${ruta}`);
    for (const e of new Set(errores)) console.log(`     ${e.slice(0, 200)}`);
  } else {
    console.log(`✅ ${ruta}`);
  }
  await pagina.close();
}

await navegador.close();
console.log(`\n${PANTALLAS.length - fallas.length} de ${PANTALLAS.length} pantallas sin errores.`);
process.exit(fallas.length ? 1 : 0);
