"use client";

// DataGrid que recuerda filtros, orden y página mientras la pestaña esté
// abierta (sessionStorage). Así, al entrar a un pedido, factura, etc. y
// volver, la tabla queda como el usuario la dejó.
//
// Se usa igual que DataGrid. La memoria es por pantalla (ruta); si una
// pantalla tiene varias tablas, cada una lleva su `recordarComo`.

import { useEffect, useMemo, useRef } from "react";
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

// Columnas que se acomodan al ancho de la pantalla, para que en computadores
// pequeños se vea toda la tabla sin barra para desplazarse a los lados.
// Cada columna recibe espacio en proporción a su ancho original y nunca baja
// de su mínimo (las angostas se encogen poco; las anchas, como cliente o
// referencia, hasta el 40%). Si un dato no cabe, pasa a un segundo renglón.
// Algunas pantallas dan medidas por tamaño de pantalla ({ xs, md, lg }):
// se toma la mayor (ancho) o la menor (mínimo).
const medida = (valor, elegir) => {
  if (typeof valor === "number") return valor;
  if (valor && typeof valor === "object") {
    const numeros = Object.values(valor).filter((v) => typeof v === "number");
    if (numeros.length) return elegir(...numeros);
  }
  return null;
};

export const columnasAjustables = (columnas = []) =>
  columnas.map((col) => {
    const anchoOriginal = medida(col.width, Math.max);
    // Las columnas que ya eran flexibles se reparten como si midieran 150
    // (o su ancho), multiplicado por su flex
    const ancho =
      col.flex != null ? (anchoOriginal ?? 150) * (Number(col.flex) || 1) : (anchoOriginal ?? 100);
    // Las angostas (códigos, fechas, números) casi no se encogen; las anchas
    // (nombres, observaciones) sí, porque se parten bien entre palabras
    const minimo =
      ancho <= 80
        ? Math.max(45, Math.round(ancho * 0.85))
        : ancho <= 140
          ? Math.max(70, Math.round(ancho * 0.72))
          : Math.max(75, Math.round(ancho * 0.33));
    // Si la pantalla ya traía un mínimo, se usa el menor de los dos
    const minimoPantalla = medida(col.minWidth, Math.min);
    const minWidth = minimoPantalla != null ? Math.min(minimoPantalla, minimo) : minimo;
    return { ...col, width: undefined, flex: ancho, minWidth };
  });

// Títulos en dos renglones si no caben, y letra un poco más pequeña en
// pantallas de menos de 1400px, para que quepan más columnas.
const estiloAjustable = {
  // Si un dato no cabe, pasa a otro renglón (la fila crece) en vez de cortarse
  "& .MuiDataGrid-cell": {
    // Se corta entre palabras; una palabra solo se parte si sola no cabe
    // en la columna (mejor partida que tapada)
    whiteSpace: "normal",
    overflowWrap: "anywhere",
    wordBreak: "normal",
    lineHeight: 1.3,
    py: "6px",
    display: "flex",
    alignItems: "center",
    // lo que dibuja cada pantalla dentro de la celda (enlaces, textos de
    // color...) tampoco se sale: se acomoda igual
    "& > *": { minWidth: 0, maxWidth: "100%", whiteSpace: "normal", overflowWrap: "anywhere" },
  },
  "& .MuiDataGrid-columnHeaderTitle": {
    fontWeight: "bold",
    whiteSpace: "normal",
    lineHeight: 1.15,
    wordBreak: "keep-all",
    overflow: "hidden",
    textOverflow: "ellipsis",
  },
  "@media (max-width: 1400px)": {
    fontSize: "0.8rem",
    "& .MuiDataGrid-columnHeaderTitle": { fontSize: "0.75rem" },
    // menos margen a los lados de cada celda: caben más columnas
    "& .MuiDataGrid-cell, & .MuiDataGrid-columnHeader": { px: "5px !important" },
  },
};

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
      }}
    />
  );
}
