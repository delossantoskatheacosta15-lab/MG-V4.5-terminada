// Caché en memoria (servidor Next) para consultas pesadas al backend.
//
// - Si los datos tienen menos de FRESCO_MS se devuelven directamente.
// - Si son más viejos pero de menos de MAXIMO_MS, se devuelven al instante y
//   se refrescan en segundo plano (la siguiente carga ya trae lo nuevo).
// - Si no hay datos o son muy viejos, se espera la consulta.
// - Si varias personas piden lo mismo a la vez, se hace UNA sola consulta.

const FRESCO_MS = 15 * 1000; // 15 segundos
const MAXIMO_MS = 10 * 60 * 1000; // 10 minutos

// globalThis: compartido entre rutas y estable entre recargas en modo dev
const almacen = (globalThis.__cacheBackend ??= new Map());

const leer = (clave) => {
  if (!almacen.has(clave)) almacen.set(clave, { version: 0 });
  return almacen.get(clave);
};

function consultar(clave, obtener) {
  const entrada = leer(clave);
  if (entrada.enCurso) return entrada.enCurso;

  const versionInicial = entrada.version;
  const enCurso = obtener()
    .then((datos) => {
      const actual = leer(clave);
      // Si hubo una invalidación mientras se consultaba, no se guardan
      // estos datos (podrían ser anteriores al cambio).
      if (actual.version === versionInicial) {
        actual.datos = datos;
        actual.fecha = Date.now();
      }
      return datos;
    })
    .finally(() => {
      const actual = leer(clave);
      if (actual.enCurso === enCurso) actual.enCurso = undefined;
    });

  entrada.enCurso = enCurso;
  return enCurso;
}

/**
 * @param {string} clave  identificador del caché
 * @param {() => Promise<any>} obtener  función que consulta el backend
 * @param {{ refrescar?: boolean, frescoMs?: number, maximoMs?: number }} opciones
 *   refrescar: ignora el caché; frescoMs / maximoMs: cambian los tiempos de arriba
 */
export async function conCache(
  clave,
  obtener,
  { refrescar = false, frescoMs = FRESCO_MS, maximoMs = MAXIMO_MS } = {},
) {
  const entrada = leer(clave);
  const edad = entrada.fecha ? Date.now() - entrada.fecha : Infinity;

  if (refrescar) {
    invalidarCache(clave);
    return consultar(clave, obtener);
  }

  if (entrada.datos !== undefined) {
    if (edad < frescoMs) return entrada.datos;
    if (edad < maximoMs) {
      consultar(clave, obtener).catch(() => {});
      return entrada.datos;
    }
  }

  return consultar(clave, obtener);
}

/**
 * Datos guardados sin disparar ningún refresco (undefined si no hay o si son
 * más viejos que edadMaxima). Útil cuando otra consulta rápida no debe
 * quedar en cola detrás del refresco (el backend atiende de una en una).
 */
export function leerCache(clave, edadMaxima = MAXIMO_MS) {
  const entrada = leer(clave);
  if (entrada.datos === undefined || !entrada.fecha) return undefined;
  return Date.now() - entrada.fecha <= edadMaxima ? entrada.datos : undefined;
}

/** Milisegundos desde la última actualización (Infinity si no hay datos). */
export function edadCache(clave) {
  const entrada = leer(clave);
  return entrada.fecha && entrada.datos !== undefined
    ? Date.now() - entrada.fecha
    : Infinity;
}

/** Marca los datos como viejos: la próxima consulta irá al backend. */
export function invalidarCache(clave) {
  const entrada = leer(clave);
  entrada.version += 1;
  entrada.datos = undefined;
  entrada.fecha = undefined;
  entrada.enCurso = undefined;
}

/**
 * Cambia los datos guardados sin volver a pedirlos al backend (p. ej. agregar
 * la gestión que se acaba de crear, en vez de bajar otra vez la lista
 * completa). `cambiar` recibe los datos y debe devolver un objeto NUEVO (las
 * respuestas se guardan ya convertidas a texto por objeto, ver respuestaJson).
 * Si había una consulta en curso, su resultado se descarta: pudo salir del
 * backend antes del cambio. Con conservarConsulta: true se conserva (quien
 * llama se encarga de aplicarle el cambio al resultado, ver gestionesCedi).
 * Devuelve false si no había datos guardados.
 */
export function actualizarCache(clave, cambiar, { conservarConsulta = false } = {}) {
  const entrada = leer(clave);
  if (entrada.datos === undefined) return false;
  if (!conservarConsulta) {
    entrada.version += 1;
    entrada.enCurso = undefined;
  }
  entrada.datos = cambiar(entrada.datos);
  return true;
}

/**
 * Vuelve a pedir los datos cada cierto tiempo para que nadie encuentre la copia
 * vencida. La copia anterior se sigue entregando mientras llega la nueva (y se
 * conserva si la consulta falla).
 *
 * usadoHaceMenosDe: si nadie ha pedido estos datos en ese tiempo, no se molesta
 * al backend (salvo que tambienSi() diga que sí, p. ej. en horario de trabajo).
 * La ruta debe llamar a esta función en cada lectura.
 */
export function mantenerCaliente(
  clave,
  obtener,
  { cadaMs, usadoHaceMenosDe = Infinity, tambienSi = () => false },
) {
  const entrada = leer(clave);
  entrada.ultimoUso = Date.now();
  if (entrada.temporizador) return;
  entrada.temporizador = setInterval(() => {
    if (Date.now() - entrada.ultimoUso > usadoHaceMenosDe && !tambienSi()) return;
    consultar(clave, obtener).catch(() => {});
  }, cadaMs);
  entrada.temporizador.unref?.();
}

/**
 * Para informes que tardan mucho (4 a 20 s) y que la pantalla muestra con su
 * hora. El backend se pone mucho más lento si recibe el mismo informe dos
 * veces a la vez (de 18 s pasa a 72 s), así que siempre se comparte la
 * consulta que ya esté en curso.
 *
 * - guardado: true  -> la última respuesta, si la hay (sin ir al backend)
 * - guardado: false -> consulta nueva (o la que ya está en curso)
 *
 * @returns {Promise<{ datos: any, fecha: number }>}
 */
const MAXIMO_INFORME_MS = 12 * 60 * 60 * 1000; // 12 horas

export async function conCacheInforme(clave, obtener, { guardado = false } = {}) {
  if (guardado) {
    const datos = leerCache(clave, MAXIMO_INFORME_MS);
    if (datos !== undefined) return { datos, fecha: leer(clave).fecha };
  }
  const datos = await consultar(clave, obtener);
  return { datos, fecha: leer(clave).fecha ?? Date.now() };
}
