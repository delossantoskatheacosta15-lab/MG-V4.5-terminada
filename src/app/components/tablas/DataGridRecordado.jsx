"use client";

// DataGrid que recuerda filtros, orden y página mientras la pestaña esté
// abierta (sessionStorage). Así, al entrar a un pedido, factura, etc. y
// volver, la tabla queda como el usuario la dejó.
//
// Se usa igual que DataGrid. La memoria es por pantalla (ruta); si una
// pantalla tiene varias tablas, cada una lleva su `recordarComo`.

import { useCallback, useEffect, useMemo, useRef } from "react";
import { usePathname } from "next/navigation";
import { DataGrid, useGridApiRef } from "@mui/x-data-grid";

const leer = (clave) => {
  try {
    return JSON.parse(sessionStorage.getItem(clave) || "null") || {};
  } catch {
    return {};
  }
};

const guardar = (clave, parte, valor) => {
  try {
    const actual = leer(clave);
    sessionStorage.setItem(clave, JSON.stringify({ ...actual, [parte]: valor }));
  } catch {
    // sin sessionStorage (modo privado lleno, etc.): no se recuerda y ya
  }
};

// Columnas que se ven completas (nada "mocho"). Cada columna toma el ancho de
// su dato o título más largo (lo mide la tabla, ver `ajustarAnchos`); si no
// caben todas, sale la barra para desplazarse a la derecha, y si sobra
// espacio se estiran hasta llenar la pantalla.
// Números, códigos y fechas van siempre en un renglón. Los textos largos
// (nombres, descripciones, observaciones: columnas anchas o flexibles) tienen
// un ancho máximo y pasan a otro renglón.
// Algunas pantallas dan medidas por tamaño de pantalla ({ xs, md, lg }):
// se toma la mayor.
const medida = (valor, elegir) => {
  if (typeof valor === "number") return valor;
  if (valor && typeof valor === "object") {
    const numeros = Object.values(valor).filter((v) => typeof v === "number");
    if (numeros.length) return elegir(...numeros);
  }
  return null;
};

const CLASE_LARGA = "celda-larga";

// Ancho mínimo para que el título se vea completo (letras en negrilla de
// ~9,5 px), con los márgenes, el botón ⋮ del menú (28 px) y la flechita que
// sale al ordenar (16 px, ver MuiDataGrid en src/app/style/style.jsx).
const anchoTitulo = (col) =>
  Math.ceil(
    String(col.headerName ?? "").length * 9.5 +
      12 +
      (col.disableColumnMenu ? 0 : 28) +
      (col.sortable === false ? 0 : 18),
  );

const conClase = (cellClassName, extra) => {
  if (!extra) return cellClassName;
  if (typeof cellClassName === "function") {
    return (params) => [cellClassName(params), extra].filter(Boolean).join(" ");
  }
  return [cellClassName, extra].filter(Boolean).join(" ");
};

export const columnasAjustables = (columnas = []) =>
  columnas.map((col) => {
    const anchoOriginal = medida(col.width, Math.max);
    const esLarga = col.flex != null || (anchoOriginal ?? 0) >= 200;
    const ancho = anchoOriginal ?? (esLarga ? 220 : 100);
    const { flex, ...resto } = col;
    return {
      ...resto,
      width: ancho,
      minWidth: Math.max(esLarga ? 140 : 50, anchoTitulo(col)),
      cellClassName: conClase(col.cellClassName, esLarga ? CLASE_LARGA : ""),
    };
  });

// Ancho máximo al medir los textos largos (después pueden estirarse si
// sobra espacio en la pantalla)
const topesTextosLargos = (columnas = []) => {
  const topes = new Map();
  for (const col of columnas) {
    const ancho = medida(col.width, Math.max);
    if (col.flex != null || (ancho ?? 0) >= 200) {
      topes.set(col.field, medida(col.maxWidth, Math.max) ?? Math.max(ancho ?? 220, 380));
    }
  }
  return topes;
};

// Mide cada columna (datos y título), deja los textos largos en su tope y,
// si sobra espacio, lo reparte para que la tabla llene la pantalla
async function acomodarColumnas(api, topes) {
  await api.autosizeColumns(OPCIONES_ANCHO);
  const visibles = api.getVisibleColumns();
  for (const col of visibles) {
    const tope = topes.get(col.field);
    if (tope && col.computedWidth > tope) api.setColumnWidth(col.field, tope);
  }
  const disponible = api.rootElementRef?.current?.querySelector(".MuiDataGrid-virtualScroller")?.clientWidth;
  if (!disponible) return;
  const anchos = () => api.getVisibleColumns();
  // El espacio que sobra va primero a los textos largos; si no hay (o ya no
  // pueden crecer por su ancho máximo), a las demás columnas
  let reciben = anchos().filter((c) => topes.has(c.field));
  if (!reciben.length) reciben = anchos().filter((c) => !c.field.startsWith("__"));
  for (let vuelta = 0; vuelta < 3 && reciben.length; vuelta++) {
    const columnas = anchos();
    const total = columnas.reduce((suma, c) => suma + (c.computedWidth || 0), 0);
    // margen: la tabla reserva unos píxeles (si se llenan, sale una barra)
    const sobra = disponible - total - 20;
    if (sobra <= 2) return;
    const actual = new Map(columnas.map((c) => [c.field, c.computedWidth || 0]));
    const base = reciben.reduce((suma, c) => suma + (actual.get(c.field) || 0), 0) || 1;
    const pedido = new Map();
    for (const c of reciben) {
      const nuevo = Math.floor(actual.get(c.field) + (sobra * actual.get(c.field)) / base);
      pedido.set(c.field, nuevo);
      api.setColumnWidth(c.field, nuevo);
    }
    // Las que no crecieron todo lo pedido (ancho máximo) salen de la lista
    const despues = new Map(anchos().map((c) => [c.field, c.computedWidth || 0]));
    const siguen = reciben.filter((c) => despues.get(c.field) >= pedido.get(c.field) - 1);
    reciben = siguen.length
      ? siguen
      : anchos().filter(
          (c) => !c.field.startsWith("__") && !reciben.some((r) => r.field === c.field),
        );
  }
}

const estiloAjustable = {
  "& .MuiDataGrid-cell": {
    whiteSpace: "nowrap",
    lineHeight: 1.3,
    py: "6px",
    display: "flex",
    alignItems: "center",
  },
  // Textos largos: pasan a otro renglón (la fila crece) en vez de cortarse
  [`& .MuiDataGrid-cell.${CLASE_LARGA}`]: {
    whiteSpace: "normal",
    overflowWrap: "anywhere",
    "& > *": { minWidth: 0, maxWidth: "100%", whiteSpace: "normal", overflowWrap: "anywhere" },
  },
  "& .MuiDataGrid-columnHeaderTitle": {
    fontWeight: "bold",
    whiteSpace: "nowrap",
  },
  "@media (max-width: 1400px)": {
    fontSize: "0.8rem",
    "& .MuiDataGrid-columnHeaderTitle": { fontSize: "0.75rem" },
    // menos margen a los lados de cada celda: caben más columnas
    "& .MuiDataGrid-cell, & .MuiDataGrid-columnHeader": { px: "5px !important" },
  },
};

const OPCIONES_ANCHO = { includeHeaders: true, includeOutliers: true, expand: false };

export default function DataGridRecordado({
  recordarComo = "",
  apiRef: apiRefExterno,
  onFilterModelChange,
  onSortModelChange,
  onPaginationModelChange,
  // false: dejar los anchos tal cual (sin acomodar a la pantalla)
  ajustarColumnas = true,
  ...props
}) {
  const pathname = usePathname();
  // Con paginación del servidor la pantalla maneja su propia página
  const paginaDelServidor = props.paginationMode === "server";
  const clave = `tabla:${pathname}:${recordarComo}`;
  const apiRefPropio = useGridApiRef();
  const apiRef = apiRefExterno || apiRefPropio;

  // Lo guardado se lee una sola vez al abrir la pantalla; mientras se
  // restaura no se escribe encima (la tabla avisa cambios al montarse).
  const restaurandoRef = useRef(true);
  const paginaPendienteRef = useRef(null);

  useEffect(() => {
    restaurandoRef.current = true;
    const guardado = leer(clave);
    const api = apiRef.current;
    if (api) {
      // Si la tabla no usa filtros de columna, no se restaura uno viejo invisible
      if (
        !props.disableColumnFilter &&
        (guardado.filtro?.items?.length || guardado.filtro?.quickFilterValues?.length)
      ) {
        api.setFilterModel(guardado.filtro);
      }
      if (guardado.orden?.length) api.setSortModel(guardado.orden);
    }
    paginaPendienteRef.current = paginaDelServidor ? null : guardado.pagina || null;
    const t = setTimeout(() => {
      restaurandoRef.current = false;
    }, 0);
    // Si los datos cambiaron y esa página ya no existe, no esperar para siempre
    const tLimite = setTimeout(() => {
      paginaPendienteRef.current = null;
    }, 20000);
    return () => {
      clearTimeout(t);
      clearTimeout(tLimite);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clave]);

  // La página se restaura cuando ya hay filas suficientes para llegar a ella
  const totalFilas = props.rows?.length || 0;
  useEffect(() => {
    const pag = paginaPendienteRef.current;
    if (!pag || !apiRef.current) return;
    if (!pag.page) {
      paginaPendienteRef.current = null;
      if (pag.pageSize) apiRef.current.setPageSize?.(pag.pageSize);
      return;
    }
    if (totalFilas > pag.page * (pag.pageSize || 1)) {
      paginaPendienteRef.current = null;
      apiRef.current.setPaginationModel(pag);
    }
  }, [totalFilas, apiRef]);

  const columnas = useMemo(
    () => (ajustarColumnas ? columnasAjustables(props.columns) : props.columns),
    [ajustarColumnas, props.columns],
  );
  const topes = useMemo(() => topesTextosLargos(props.columns), [props.columns]);

  // Medir y ajustar el ancho de las columnas a su contenido. Se repite
  // cuando llegan filas, cambia la página o cambia el ancho de la tabla
  // (ventana, pestaña que se muestra...).
  const ajusteRef = useRef(null);
  const ajustarAnchos = useCallback(() => {
    if (!ajustarColumnas) return;
    clearTimeout(ajusteRef.current);
    ajusteRef.current = setTimeout(() => {
      const api = apiRef.current;
      if (!api?.autosizeColumns) return;
      // Tabla oculta (pestaña no visible): se ajusta cuando se muestre
      const raiz = api.rootElementRef?.current;
      if (raiz && raiz.offsetWidth === 0) return;
      acomodarColumnas(api, topes).catch(() => {});
    }, 60);
  }, [ajustarColumnas, apiRef, topes]);

  useEffect(() => {
    ajustarAnchos();
  }, [ajustarAnchos, props.rows, columnas, props.loading]);

  useEffect(() => {
    const api = apiRef.current;
    if (!ajustarColumnas || !api?.subscribeEvent) return;
    let anchoAnterior = 0;
    const quitar = api.subscribeEvent("resize", (tamano) => {
      const ancho = Math.round(tamano?.width || 0);
      if (ancho && ancho !== anchoAnterior) {
        anchoAnterior = ancho;
        ajustarAnchos();
      }
    });
    return () => {
      quitar?.();
      clearTimeout(ajusteRef.current);
    };
  }, [ajustarColumnas, ajustarAnchos, apiRef]);

  return (
    <DataGrid
      {...props}
      columns={columnas}
      getRowHeight={
        props.getRowHeight ??
        (ajustarColumnas && props.rowHeight == null ? () => "auto" : undefined)
      }
      sx={
        ajustarColumnas
          ? [estiloAjustable, ...(Array.isArray(props.sx) ? props.sx : [props.sx])]
          : props.sx
      }
      apiRef={apiRef}
      onFilterModelChange={(modelo, detalles) => {
        if (!restaurandoRef.current) guardar(clave, "filtro", modelo);
        onFilterModelChange?.(modelo, detalles);
      }}
      onSortModelChange={(modelo, detalles) => {
        if (!restaurandoRef.current) guardar(clave, "orden", modelo);
        onSortModelChange?.(modelo, detalles);
      }}
      onPaginationModelChange={(modelo, detalles) => {
        // Mientras no se haya llegado a la página guardada, no se pisa
        if (!restaurandoRef.current && !paginaPendienteRef.current && !paginaDelServidor) {
          guardar(clave, "pagina", modelo);
        }
        onPaginationModelChange?.(modelo, detalles);
        ajustarAnchos();
      }}
    />
  );
}
