// Todas las gestiones del CEDI (/pedidos_gestion/listar): ~127 mil filas,
// ~25 MB y ~10 s en el backend, que mientras tanto no atiende a nadie más.
// Por eso el servidor Next guarda una copia (src/lib/cacheBackend.js) y:
//
// - Lo que se guarda o edita desde la app se le aplica a la copia
//   (registrarGestion), en vez de volver a bajarla completa.
// - Si en ese momento ya venía en camino una copia nueva del backend, el
//   cambio también se le aplica al llegar: así ninguna consulta se bota.
// - Se carga al arrancar el servidor y se mantiene lista en horario de
//   trabajo (src/instrumentation.js), para que nadie espere los 10 s.

import { Conexion } from "@/conexion";
import { actualizarCache, conCache, mantenerCaliente } from "@/lib/cacheBackend";

export const CLAVE_GESTIONES = "pedidos_gestion/listar";

// Una copia de hasta 5 minutos se entrega sin consultar; más vieja se entrega
// igual y se renueva en segundo plano. Lo guardado desde la app ya está en la
// copia, así que esto solo afecta lo que se cambie por fuera de la app.
const FRESCO_MS = 5 * 60 * 1000;
const RENOVAR_CADA_MS = 9 * 60 * 1000;
const USADA_HACE_MENOS_DE_MS = 60 * 60 * 1000;

// Cambios hechos desde la app: { registro, momento }. Se guardan unos
// minutos para aplicarlos a la copia que esté llegando del backend.
const recientes = (globalThis.__gestionesRecientes ??= []);
const GUARDAR_CAMBIOS_MS = 10 * 60 * 1000;

function aplicarCambios(lista, cambios) {
  if (!cambios.length) return lista;
  const porId = new Map(cambios.map((c) => [Number(c.ID), c]));
  const nuevas = [];
  const resultado = lista.map((g) => {
    const cambio = porId.get(Number(g.ID));
    if (!cambio) return g;
    porId.delete(Number(g.ID));
    return cambio;
  });
  // Las que no estaban van de primeras (la lista va de la más nueva a la más
  // vieja por ID).
  for (const c of porId.values()) nuevas.push(c);
  nuevas.sort((a, b) => Number(b.ID) - Number(a.ID));
  return nuevas.length ? [...nuevas, ...resultado] : resultado;
}

async function obtenerGestiones() {
  const inicio = Date.now();
  const res = await fetch(`${Conexion.url}/pedidos_gestion/listar/`, { cache: "no-store" });
  if (!res.ok) throw new Error("Error al obtener los datos del servidor");
  const data = await res.json();
  if (!Array.isArray(data)) throw new Error("Respuesta inválida del servidor");

  // Lo hecho antes de empezar esta consulta ya viene en `data`; lo hecho
  // mientras tanto quizá no (unos segundos de margen por si acaso).
  const ahora = Date.now();
  while (recientes.length && ahora - recientes[0].momento > GUARDAR_CAMBIOS_MS) recientes.shift();
  const durante = recientes.filter((c) => c.momento >= inicio - 5000).map((c) => c.registro);
  return aplicarCambios(data, durante);
}

/** La lista completa (de la copia del servidor si está). */
export function leerGestiones({ refrescar = false } = {}) {
  mantenerCaliente(CLAVE_GESTIONES, obtenerGestiones, {
    cadaMs: RENOVAR_CADA_MS,
    usadoHaceMenosDe: USADA_HACE_MENOS_DE_MS,
    tambienSi: enHorarioDeTrabajo,
  });
  return conCache(CLAVE_GESTIONES, obtenerGestiones, { refrescar, frescoMs: FRESCO_MS });
}

/** Agrega o reemplaza (por ID) una gestión recién guardada en el backend. */
export function registrarGestion(registro) {
  recientes.push({ registro, momento: Date.now() });
  actualizarCache(CLAVE_GESTIONES, (lista) => aplicarCambios(lista, [registro]), {
    conservarConsulta: true,
  });
}

// Lunes a sábado de 6 a. m. a 8 p. m., hora de Colombia.
export function enHorarioDeTrabajo(fecha = new Date()) {
  const partes = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Bogota",
    weekday: "short",
    hour: "numeric",
    hourCycle: "h23",
  }).formatToParts(fecha);
  const dia = partes.find((p) => p.type === "weekday")?.value;
  const hora = Number(partes.find((p) => p.type === "hour")?.value);
  return dia !== "Sun" && hora >= 6 && hora < 20;
}

/** Al arrancar el servidor: deja la lista cargándose y la mantiene al día. */
export function prepararGestiones() {
  leerGestiones().catch((error) =>
    console.error("No se pudieron precargar las gestiones del CEDI:", error?.message ?? error),
  );
}
