// app/api/clientes/listar/route.js
//
// Lista completa de clientes (~15.700 clientes, ~10 MB, ~3 s en el backend).
// Se guarda en memoria del servidor: abrir el buscador de clientes responde de
// inmediato y, si la copia tiene más de unos segundos, se actualiza en segundo
// plano (ver src/lib/cacheBackend.js).
//
// Solo atiende /api/clientes/listar (sin código). /api/clientes/listar/<código>
// sigue yendo directo al backend por el proxy.
import { Conexion } from "@/conexion";
import { respuestaJson } from "@/lib/respuestaJson";
import { conCache, mantenerCaliente } from "@/lib/cacheBackend";

export const dynamic = "force-dynamic";

const CLAVE = "clientes/listar";

// ?campos=buscador -> solo lo que usa el buscador de clientes (sin notas,
// correos, fechas…): ~70% menos datos para descargar y procesar
const CAMPOS_BUSCADOR = [
  "CLIENTE", "NOMBREALIAS", "DIRECCION", "TELEFONO1", "NOMVENDEDOR", "SALDO",
  "VENDEDOR", "CONDICION_PAGO", "CIUDAD", "DEPARTAMENTO", "CODCIU", "CODDEPT",
  "RUBRO", "E_MAIL",
];
const listasLivianas = new WeakMap();
function listaLiviana(clientes) {
  let liviana = listasLivianas.get(clientes);
  if (!liviana) {
    liviana = clientes.map((c) => {
      const fila = {};
      for (const campo of CAMPOS_BUSCADOR) if (c[campo] != null) fila[campo] = c[campo];
      return fila;
    });
    listasLivianas.set(clientes, liviana);
  }
  return liviana;
}

async function obtenerClientes() {
  const res = await fetch(`${Conexion.url}/clientes/listar/`, { cache: "no-store" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  if (!Array.isArray(data)) throw new Error("Respuesta inválida del servidor");
  return data;
}

// Refrescar cada 9 minutos (la copia se descarta a los 10) para que nadie
// tenga que esperar los ~3 s de la consulta completa. Solo si alguien la pidió
// en la última media hora: mientras el backend arma esta lista sus demás
// consultas esperan (probado: una lista de 0,01 s tardó 7 s), y cada navegador
// ya guarda su propia copia (ver src/app/utils/catalogoClientes.js).
const REFRESCO_FONDO_MS = 9 * 60 * 1000;
const SOLO_SI_SE_USO_EN_MS = 30 * 60 * 1000;

export async function GET(request) {
  try {
    mantenerCaliente(CLAVE, obtenerClientes, {
      cadaMs: REFRESCO_FONDO_MS,
      usadoHaceMenosDe: SOLO_SI_SE_USO_EN_MS,
    });
    const parametros = new URL(request.url).searchParams;
    const refrescar = parametros.get("refrescar") === "1";
    const clientes = await conCache(CLAVE, obtenerClientes, { refrescar });
    return respuestaJson(
      request,
      parametros.get("campos") === "buscador" ? listaLiviana(clientes) : clientes,
    );
  } catch {
    return respuestaJson(request, { error: "Error al obtener clientes" }, 500);
  }
}
