// app/api/pedidos/route.js
import { Conexion } from "@/conexion";
import { respuestaJson } from "@/lib/respuestaJson";
import { conCache, invalidarCache, leerCache, edadCache, mantenerCaliente } from "@/lib/cacheBackend";

export const dynamic = "force-dynamic";

const CLAVE = "pedidos/listar";

const obtenerPedidos = async () => {
  const res = await fetch(`${Conexion.url}/pedidos/listar`, { cache: "no-store" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  if (!Array.isArray(data)) throw new Error("Respuesta inválida del servidor");
  return data;
};

const normalizar = (valor) => String(valor ?? "").trim().toUpperCase();

// Códigos -> nombres que muestra la app (iguales a los de /pedidos/listar)
const NOMBRES = {
  ESTADO: ["ESTADONOMBRE", { N: "NORMAL", B: "BACKORDER", F: "FACTURADO", C: "CANCELADO" }],
  AUTORIZADO: ["AUTORIZADONOM", { S: "APROBADO", F: "RETENIDO", N: "NO TIENE" }],
  IMPRESO: ["IMPRESONOM", { S: "SI", N: "NO" }],
};
// Campos que se toman siempre del encabezado (consulta rápida y al día)
const CAMPOS_FRESCOS = [
  "ESTADO", "AUTORIZADO", "IMPRESO", "U_COMPESPECIAL", "TOTAL_A_FACTURAR",
  "TOTAL_MERCADERIA", "TOTAL_IMPUESTO1", "U_EDITADOPOR", "OBSERVACIONES", "VENDEDOR",
];

// Encabezado de un pedido: ~0,07 s (la lista completa tarda ~2,5 s)
async function obtenerEncabezado(pedidoId) {
  try {
    const res = await fetch(
      `${Conexion.url}/pedidos/encabezado/${encodeURIComponent(pedidoId)}`,
      { cache: "no-store" },
    );
    if (!res.ok) return null;
    const data = await res.json();
    return Array.isArray(data) ? data[0] ?? null : data;
  } catch {
    return null;
  }
}

function actualizarConEncabezado(fila, encabezado) {
  if (!encabezado) return fila;
  const resultado = { ...fila };
  for (const campo of CAMPOS_FRESCOS) {
    if (encabezado[campo] !== undefined && encabezado[campo] !== null) {
      resultado[campo] = encabezado[campo];
    }
  }
  for (const [codigo, [nombre, mapa]] of Object.entries(NOMBRES)) {
    const valor = normalizar(resultado[codigo]);
    if (mapa[valor]) resultado[nombre] = mapa[valor];
  }
  return resultado;
}

// Algunos pedidos (p. ej. antiguos o facturados) no vienen en /pedidos/listar.
// Se arma la fila con su encabezado y la ficha del cliente (~0,02 s), con los
// mismos campos que trae la lista.
async function filaDesdeEncabezado(encabezado) {
  let cliente = null;
  try {
    const res = await fetch(
      `${Conexion.url}/clientes/listar/${encodeURIComponent(String(encabezado.CLIENTE ?? "").trim())}`,
      { cache: "no-store", signal: AbortSignal.timeout(5000) },
    );
    if (res.ok) {
      const data = await res.json();
      cliente = Array.isArray(data) ? data[0] ?? null : data;
    }
  } catch {
    // Sin ficha del cliente: se muestra el pedido igual, sin ciudad/departamento
  }
  const fila = {
    ...encabezado,
    NOMBRE_RAZON: encabezado.NOMBRE_CLIENTE ?? cliente?.NOMBREALIAS ?? "",
    CIUDAD: cliente?.CIUDAD ?? "",
    DEPTO: cliente?.DEPARTAMENTO ?? "",
    COMENTARIO_CXC: encabezado.COMENTARIO_CXC ?? "",
  };
  return actualizarConEncabezado(fila, encabezado);
}

// Mantener la lista en caché "caliente" para que abrir un pedido desde
// cualquier pantalla (links) sea tan rápido como desde la lista de Pedidos.
const REFRESCO_FONDO_MS = 4 * 60 * 1000;

// GET /api/pedidos              -> lista completa (con caché)
// GET /api/pedidos?pedidoId=X   -> solo ese pedido (arreglo de 0 o 1 elemento)
export async function GET(request) {
  try {
    mantenerCaliente(CLAVE, obtenerPedidos, { cadaMs: REFRESCO_FONDO_MS });
    const { searchParams } = new URL(request.url);
    const pedidoId = searchParams.get("pedidoId");
    const refrescar = searchParams.get("refrescar") === "1";

    if (!pedidoId) {
      return respuestaJson(request, await conCache(CLAVE, obtenerPedidos, { refrescar }));
    }

    // Un pedido: se busca en la lista guardada (respuesta inmediata aunque
    // tenga unos minutos) y se pide su encabezado (~0,07 s), que actualiza
    // estado, autorización, impreso y totales. El refresco de la lista se
    // lanza DESPUÉS: el backend atiende de una en una y, si se lanzara antes,
    // el encabezado quedaría esperando los ~2,5 s de la lista completa.
    const buscado = normalizar(pedidoId);
    const buscar = (lista) => lista.filter((p) => normalizar(p.PEDIDO) === buscado);
    const encabezadoPromesa = obtenerEncabezado(pedidoId.trim());

    let lista = refrescar ? undefined : leerCache(CLAVE);
    if (!lista) lista = await conCache(CLAVE, obtenerPedidos, { refrescar: true });
    let resultado = buscar(lista);
    const encabezado = await encabezadoPromesa;

    // No está en la lista guardada pero sí existe: armarlo con el encabezado
    // (no hace falta volver a pedir la lista completa, que tarda ~2,5 s).
    if (resultado.length === 0 && encabezado?.PEDIDO) {
      return respuestaJson(request, [await filaDesdeEncabezado(encabezado)]);
    }

    // No hubo encabezado (backend con problemas): consultar la lista de nuevo
    if (resultado.length === 0 && !refrescar) {
      lista = await conCache(CLAVE, obtenerPedidos, { refrescar: true });
      resultado = buscar(lista);
    }

    // Refrescar en segundo plano solo si la lista tiene más de 3 minutos: el
    // encabezado ya trae el estado al día, y cada refresco ocupa el backend
    // ~2,5 s (atiende de una en una), demorando a los demás usuarios.
    if (edadCache(CLAVE) > 3 * 60 * 1000) {
      setTimeout(() => conCache(CLAVE, obtenerPedidos).catch(() => {}), 0);
    }

    return respuestaJson(
      request,
      resultado.map((fila) => actualizarConEncabezado(fila, encabezado)),
    );
  } catch (error) {
    return respuestaJson(request, { error: "Error al obtener pedidos" }, 500);
  }
}

// POST - Guardar pedido
export async function POST(req) {
  try {
    // leer el body que viene en el request
    const body = await req.json();

    // enviar el pedido al backend
    const res = await fetch(`${Conexion.url}/pedidos/encabezado_pedido`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      throw new Error(`Error al guardar el pedido (HTTP ${res.status})`);
    }
    const data = await res.json();
    invalidarCache(CLAVE);

    return new Response(JSON.stringify(data), {
      status: 201,
      headers: { "Content-Type": "application/json" },
    });
  } catch (error) {
    return new Response(
      JSON.stringify({
        error: "Error al guardar pedido",
        details: error.message,
      }),
      { status: 500 }
    );
  }
}
