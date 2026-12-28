// Guía(s) en que salió una factura. El backend no tiene una consulta
// "factura -> guía": hay que mirar las guías del cliente (las 100 más nuevas)
// y preguntar qué facturas lleva cada una. Para que sea rápido:
//
// - Solo se miran las guías del día de la factura en adelante, empezando por
//   las más cercanas (la guía se hace poco después de facturar), y se para
//   apenas aparece.
// - La lista de guías del cliente y las facturas de cada guía se guardan un
//   rato: ver la guía de otra factura del mismo cliente casi no consulta.
//
// Solo se usa cuando alguien hace clic en "Ver guía" (pestaña Adicionales).
import { Conexion } from "@/conexion";
import { conCache } from "@/lib/cacheBackend";

const A_LA_VEZ = 6;
// El backend entrega como mucho 100 guías por consulta (las más nuevas primero)
export const GUIAS_POR_CLIENTE = 100;

const normalizar = (v) => String(v ?? "").trim().toUpperCase();
const texto = (v) => String(v ?? "").trim();
const numero = (v) => Number(v) || 0;

async function pedirLista(ruta) {
  const res = await fetch(`${Conexion.url}${ruta}`, {
    cache: "no-store",
    signal: AbortSignal.timeout(20000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const json = await res.json();
  return Array.isArray(json) ? json : json ? [json] : [];
}

const MINUTO = 60 * 1000;

const guiasDelCliente = (cliente, refrescar) =>
  conCache(
    `guias/cliente/${cliente}`,
    () => pedirLista(`/guias/?cliente_id=${encodeURIComponent(cliente)}&skip=0&limit=${GUIAS_POR_CLIENTE}`),
    { refrescar, frescoMs: MINUTO, maximoMs: 10 * MINUTO },
  );

const facturasDeGuia = (idguia) =>
  conCache(`guias/facturas/${idguia}`, () => pedirLista(`/guias/${encodeURIComponent(idguia)}/facturas/`), {
    frescoMs: 5 * MINUTO,
    maximoMs: 30 * MINUTO,
  });

const empaquesDeGuia = (idguia) =>
  conCache(`guias/detalle/${idguia}`, () => pedirLista(`/guias/detalle/${encodeURIComponent(idguia)}/`), {
    frescoMs: 5 * MINUTO,
    maximoMs: 30 * MINUTO,
  });

const transportador = (codigo) =>
  conCache(
    `guias/transportador/${codigo}`,
    async () => {
      const [t] = await pedirLista(`/guias/transportadores/${encodeURIComponent(codigo)}`).catch(() => []);
      return t || { codtransportador: String(codigo), nombretransp: "" };
    },
    { frescoMs: 60 * MINUTO, maximoMs: 24 * 60 * MINUTO },
  );

async function armarGuia(guia, facturasGuia) {
  const [transp, empaques] = await Promise.all([
    guia.codtransportadorguia != null ? transportador(guia.codtransportadorguia) : null,
    empaquesDeGuia(guia.idguia).catch(() => []),
  ]);
  return {
    GUIA: texto(guia.idguia),
    FECHA: texto(guia.fechaguia),
    // La hora viene como 1899-12-30T15:18:07 (solo vale la parte de la hora)
    HORA: texto(guia.horaguia).split("T")[1] || "",
    TRANSPORTADOR: texto(transp?.nombretransp) || texto(guia.codtransportadorguia),
    DIGITADA_POR: texto(guia.guiadigitadapor),
    DIRECCION: texto(guia.direccionguia),
    NOTAS: texto(guia.notasguia),
    FACTURAS: facturasGuia.map((fg) => texto(fg.idfactguia)).filter(Boolean),
    EMPAQUES: empaques.map((d) => ({
      CANTIDAD: numero(d.cantguiadet),
      DESCRIPCION: texto(d.descempaque),
      KILOS: d.cantkilos == null ? null : numero(d.cantkilos),
    })),
  };
}

/**
 * @param {{ cliente: string, factura: string, desde?: string, refrescar?: boolean }} datos
 *   desde: fecha de la factura (AAAA-MM-DD); las guías anteriores no se miran
 * @returns {Promise<{ guias: object[], revisadas: number, completas: boolean }>}
 *   completas: false si el cliente tiene más guías de las que entrega el
 *   backend y la factura podría estar en una más vieja
 */
export async function buscarGuiasDeFactura({ cliente, factura, desde = "", refrescar = false }) {
  const buscada = normalizar(factura);
  const todas = await guiasDelCliente(cliente, refrescar);
  const candidatas = todas
    .filter((g) => !desde || texto(g.fechaguia).slice(0, 10) >= desde)
    .sort((a, b) => texto(a.fechaguia).localeCompare(texto(b.fechaguia)));
  // Si la factura es más vieja que la guía más vieja que llegó, puede estar
  // en una que el backend no entregó
  const masVieja = todas.map((g) => texto(g.fechaguia).slice(0, 10)).sort()[0] || "";
  const completas = todas.length < GUIAS_POR_CLIENTE || !desde || desde >= masVieja;

  const encontradas = [];
  let revisadas = 0;
  for (let i = 0; i < candidatas.length && !encontradas.length; i += A_LA_VEZ) {
    const tanda = candidatas.slice(i, i + A_LA_VEZ);
    const resultados = await Promise.all(
      tanda.map(async (g) => {
        const facturasGuia = await facturasDeGuia(g.idguia).catch(() => []);
        return facturasGuia.some((fg) => normalizar(fg.idfactguia) === buscada) ? { g, facturasGuia } : null;
      }),
    );
    revisadas += tanda.length;
    encontradas.push(...resultados.filter(Boolean));
  }

  return {
    guias: await Promise.all(encontradas.map(({ g, facturasGuia }) => armarGuia(g, facturasGuia))),
    revisadas,
    completas,
  };
}
