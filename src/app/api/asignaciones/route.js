// app/api/asignaciones/route.js
import { Conexion } from "@/conexion";
import { respuestaJson } from "@/lib/respuestaJson";
import { actualizarCache, conCache, invalidarCache, mantenerCaliente } from "@/lib/cacheBackend";
import { leerLista, RUTAS } from "@/lib/listasPequenas";

export const dynamic = "force-dynamic";

const CLAVE = "pedidos_gestion/listar";

// El backend devuelve TODAS las gestiones (~23 MB, ~8 s), por eso se guarda
// en caché del servidor. Ver src/lib/cacheBackend.js.
// Mientras el backend arma esta lista, las demás consultas de gestión esperan
// en fila: por eso se vuelve a pedir como mucho una vez por minuto. Lo que se
// guarda o edita desde la app se le aplica a la copia (ver aplicarEnCopia),
// así que los cambios se ven enseguida sin volver a bajar todo.
const FRESCO_MS = 60 * 1000;

const obtenerGestiones = async () => {
  const res = await fetch(`${Conexion.url}/pedidos_gestion/listar/`, {
    cache: "no-store",
  });
  if (!res.ok) throw new Error("Error al obtener los datos del servidor");
  const data = await res.json();
  if (!Array.isArray(data)) throw new Error("Respuesta inválida del servidor");
  return data;
};

// Recepción y Asignación solo usan un tipo de gestión: se les manda solo ese
// (la mitad de los datos o menos). El resultado se recuerda mientras no
// cambie la lista, para no volver a filtrar ni a convertir a texto 60.000
// gestiones en cada visita (ver respuestaJson).
const filtrados = new WeakMap(); // lista -> Map(clave -> lista filtrada)
function filtrarPorTipos(data, tipos, desde) {
  const clave = `${tipos}|${desde}`;
  let porClave = filtrados.get(data);
  if (!porClave) filtrados.set(data, (porClave = new Map()));
  if (!porClave.has(clave)) {
    const buscados = new Set(tipos.split(",").map((t) => Number(t)).filter(Number.isFinite));
    porClave.set(
      clave,
      data.filter(
        (item) =>
          buscados.has(Number(item.ID_TIPO_GESTION)) &&
          (!desde || String(item.FECHA_GESTION ?? "") >= desde),
      ),
    );
  }
  return porClave.get(clave);
}

// Una gestión guardada, con los mismos campos que trae /pedidos_gestion/listar
// (el backend responde sin el nombre del empleado ni el de la gestión).
// Las fechas se guardan como las entrega la lista: UTC sin "Z".
const fechaComoLista = (valor) => {
  const texto = String(valor ?? "");
  if (!/[zZ]$|[+-]\d\d:?\d\d$/.test(texto)) return texto;
  const fecha = new Date(texto);
  return Number.isNaN(fecha.getTime()) ? texto : fecha.toISOString().replace("Z", "000");
};
async function completarGestion(gestion) {
  const [cedi, admin, tiposGestion] = await Promise.all([
    leerLista(RUTAS.empleadosCedi).catch(() => []),
    leerLista(RUTAS.empleadosAdmin).catch(() => []),
    leerLista(RUTAS.tiposGestion).catch(() => []),
  ]);
  const empleado = [...(Array.isArray(cedi) ? cedi : []), ...(Array.isArray(admin) ? admin : [])].find(
    (e) => String(e.CEDULA) === String(gestion.ID_EMPLEADO),
  );
  const tipo = (Array.isArray(tiposGestion) ? tiposGestion : []).find(
    (t) => Number(t.ID) === Number(gestion.ID_TIPO_GESTION),
  );
  return {
    PEDIDO: gestion.PEDIDO,
    ID_EMPLEADO: gestion.ID_EMPLEADO,
    GESTION: tipo?.GESTION ?? "",
    NOMBRE: empleado?.NOMBRE ?? "",
    ID_TIPO_GESTION: gestion.ID_TIPO_GESTION,
    FECHA_GESTION: fechaComoLista(gestion.FECHA_GESTION),
    ID: gestion.ID,
    NOTAS: gestion.NOTAS ?? "",
  };
}

// Después de guardar no se borra la copia (bajarla otra vez tarda ~10 s y
// mientras tanto el backend no atiende a nadie más): se le aplica el cambio.
// Si algo no cuadra (sin ID, sin nombres), se descarta como antes.
async function aplicarEnCopia(gestionBackend, cambiar) {
  try {
    if (gestionBackend?.ID == null) throw new Error("sin ID");
    const registro = await completarGestion(gestionBackend);
    if (!registro.NOMBRE || !registro.GESTION) throw new Error("sin nombres");
    actualizarCache(CLAVE, (lista) => cambiar(lista, registro));
  } catch {
    invalidarCache(CLAVE);
  }
}

// GET /api/asignaciones                -> todas las gestiones
// GET /api/asignaciones?pedidoId=X     -> solo las de ese pedido
// GET /api/asignaciones?refrescar=1    -> ignora el caché (botón Actualizar)
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const pedidoId = searchParams.get("pedidoId");
    const refrescar = searchParams.get("refrescar") === "1";

    // La copia vence a los 10 minutos. Si se usó en la última hora se renueva
    // antes, para que nadie espere los ~9 s de la lista completa.
    mantenerCaliente(CLAVE, obtenerGestiones, {
      cadaMs: 9 * 60 * 1000,
      usadoHaceMenosDe: 60 * 60 * 1000,
    });

    const data = await conCache(CLAVE, obtenerGestiones, { refrescar, frescoMs: FRESCO_MS });

    // ?tipos=2,3,6&desde=2026-12-01 -> solo esos tipos de gestión desde esa
    // fecha (lo usa Digitar facturas para seguimiento CEDI)
    const tipos = searchParams.get("tipos");
    if (!pedidoId && tipos) {
      return respuestaJson(request, filtrarPorTipos(data, tipos, searchParams.get("desde") || ""));
    }

    if (!pedidoId) return respuestaJson(request, data);

    const buscado = pedidoId.trim().toUpperCase();
    return respuestaJson(request, 
      data.filter((item) => String(item.PEDIDO ?? "").trim().toUpperCase() === buscado)
    );
  } catch (error) {
    console.error("GET /api/asignaciones:", error);
    return respuestaJson(request, { error: "Error al obtener los datos" }, 500);
  }
}

export async function POST(req) {
  try {
    const nuevaAsignacion = await req.json();

    const res = await fetch(`${Conexion.url}/pedidos_gestion/crear`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(nuevaAsignacion),
    });

    if (!res.ok) throw new Error("Error al guardar la asignación");

    const data = await res.json();
    // La nueva va de primera, como en la lista (de la más nueva a la más vieja)
    await aplicarEnCopia(data, (lista, registro) => [registro, ...lista]);

    return new Response(JSON.stringify(data), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("POST /api/asignaciones:", error);
    return new Response(
      JSON.stringify({ error: "Error al guardar la asignación" }),
      { status: 500 },
    );
  }
}

// PUT /api/asignaciones?id=123  -> edita la gestión 123 (/pedidos_gestion/editar)
// y corrige esa gestión en la copia guardada.
export async function PUT(req) {
  const id = new URL(req.url).searchParams.get("id");
  if (!id || !/^\d+$/.test(id)) {
    return Response.json({ error: "Falta el número de la gestión" }, { status: 400 });
  }
  try {
    const cambios = await req.json();
    const res = await fetch(`${Conexion.url}/pedidos_gestion/editar/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(cambios),
    });
    const texto = await res.text();
    if (!res.ok) {
      return new Response(texto || JSON.stringify({ error: "Error al editar la gestión" }), {
        status: res.status,
        headers: { "Content-Type": res.headers.get("content-type") || "application/json" },
      });
    }
    let data = null;
    try {
      data = JSON.parse(texto);
    } catch {
      data = null;
    }
    // Sin la gestión editada en la respuesta, aplicarEnCopia descarta la copia.
    await aplicarEnCopia(data, (lista, registro) =>
      lista.map((g) => (Number(g.ID) === Number(id) ? registro : g)),
    );
    return new Response(texto || "{}", {
      status: res.status,
      headers: { "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("PUT /api/asignaciones:", error);
    return Response.json({ error: "Error al editar la gestión" }, { status: 500 });
  }
}
