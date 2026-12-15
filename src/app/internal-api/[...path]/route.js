import { URL_API_SERVIDOR as API_URL } from "@/conexion";
import { conCacheInforme } from "@/lib/cacheBackend";
import { olvidarLista } from "@/lib/listasPequenas";

export const dynamic = "force-dynamic";
export const revalidate = 0;

// Proxy del navegador hacia el backend FastAPI.
// Todas las llamadas a /api/* (que no tengan una ruta propia en app/api)
// llegan aquí por el rewrite de next.config.mjs.
//
// Importante: el backend redirige entre "/ruta" y "/ruta/" (307) con la URL
// completa del backend. Si esa redirección llegara al navegador, este iría
// directo al backend y CORS la bloquearía. Por eso la redirección se sigue
// aquí, en el servidor (fetch con redirect: "follow").

const HEADERS_PETICION = ["content-type", "accept", "authorization"];
// Encabezados que no deben copiarse en la respuesta (los maneja el servidor)
const HEADERS_OMITIDOS = new Set([
  "connection",
  "keep-alive",
  "transfer-encoding",
  "content-encoding",
  "content-length",
  "set-cookie",
]);

// Informes lentos: nunca se piden dos veces a la vez y se recuerda la última
// respuesta. La pantalla la pide con ?guardado=1 (ver hooks/useInforme).
const INFORMES_LENTOS = new Set([
  "pedidos/informes/auditoria_pedidos_sin_articulos_movil",
  "pedidos/informes/auditoria_pedidos_sin_subir_movil",
  "pedidos/informes/detalle_digitados_por_facturar",
]);

async function responderInforme(ruta, searchParams) {
  const guardado = searchParams.get("guardado") === "1";
  searchParams.delete("guardado");
  const consulta = searchParams.toString();
  const clave = `${ruta}${consulta ? `?${consulta}` : ""}`;

  try {
    const { datos, fecha } = await conCacheInforme(
      clave,
      async () => {
        const res = await fetch(`${API_URL}/${clave}`, { cache: "no-store" });
        if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status}`), { status: res.status });
        const texto = await res.text();
        JSON.parse(texto); // una respuesta dañada no se guarda
        return texto;
      },
      { guardado },
    );
    return new Response(datos, {
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
        "X-Datos-Fecha": String(fecha),
      },
    });
  } catch (error) {
    console.warn(`Informe /${ruta}:`, error.message);
    return Response.json(
      { error: "El servidor de la aplicación no pudo consultar el informe." },
      { status: error.status || 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}

async function forward(request, { params }) {
  const { path = [] } = await params;
  const incomingUrl = new URL(request.url);

  const ruta = path.join("/");
  if (
    request.method === "GET" &&
    INFORMES_LENTOS.has(ruta) &&
    !request.headers.get("authorization")
  ) {
    return responderInforme(ruta, incomingUrl.searchParams);
  }

  // Conservar la "/" final tal como la pidió la app: el backend distingue
  // "/ruta" de "/ruta/" y, si no coincide, responde con una redirección.
  const barraFinal = incomingUrl.pathname.endsWith("/") ? "/" : "";
  const target = `${API_URL}/${path.map(encodeURIComponent).join("/")}${barraFinal}${incomingUrl.search}`;
  const method = request.method.toUpperCase();

  try {
    const headers = new Headers();
    for (const nombre of HEADERS_PETICION) {
      const valor = request.headers.get(nombre);
      if (valor) headers.set(nombre, valor);
    }

    const esLectura = ["GET", "HEAD"].includes(method);
    const opciones = {
      method,
      headers,
      // Blob (no ArrayBuffer): si el backend redirige un POST/PUT, fetch debe
      // reenviar el cuerpo; con ArrayBuffer falla ("detached ArrayBuffer").
      body: esLectura ? undefined : new Blob([await request.arrayBuffer()]),
      cache: "no-store",
      redirect: "follow",
    };
    let response;
    try {
      response = await fetch(target, opciones);
    } catch (errorConexion) {
      // Corte momentáneo de la conexión con el backend: las consultas
      // (GET/HEAD) se reintentan una vez. Las escrituras no, para no
      // duplicar nada.
      if (!esLectura) throw errorConexion;
      await new Promise((r) => setTimeout(r, 400));
      response = await fetch(target, opciones);
    }
    if (!esLectura) olvidarLista(ruta);
    const body = method === "HEAD" || response.status === 204
      ? null
      : await response.arrayBuffer();

    const headersRespuesta = new Headers();
    response.headers.forEach((valor, nombre) => {
      if (!HEADERS_OMITIDOS.has(nombre.toLowerCase())) headersRespuesta.set(nombre, valor);
    });
    if (!headersRespuesta.has("content-type")) {
      headersRespuesta.set("content-type", "application/json");
    }
    headersRespuesta.set("cache-control", "no-store");

    return new Response(body, { status: response.status, headers: headersRespuesta });
  } catch (error) {
    // Solo el inicio de la ruta: la URL completa puede llevar credenciales
    // (p. ej. el login usa /usuarios/listar/<usuario>/<clave>).
    console.warn(`Proxy API ${method} /${path.slice(0, 2).join("/")}/…:`, error.message);
    return Response.json(
      { error: "El servidor de la aplicación no pudo consultar la API." },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}

export const GET = forward;
export const POST = forward;
export const PUT = forward;
export const PATCH = forward;
export const DELETE = forward;
