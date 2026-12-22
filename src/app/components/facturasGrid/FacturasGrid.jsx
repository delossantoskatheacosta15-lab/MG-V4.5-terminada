"use client";

import {
  Box,
  Paper,
  CircularProgress,
  Typography,
  Button,
  Link as MuiLink,
} from "@mui/material";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import NextLink from "next/link";
import { useGridApiRef } from "@mui/x-data-grid";
import DataGrid from "@/app/components/tablas/DataGridRecordado";
import { modeloSeleccion, idsSeleccion } from "@/app/utils/seleccionGrid";
import { ordenarPorFechaDesc } from "@/app/utils/ordenarPorFecha";
import RefreshIcon from "@mui/icons-material/Refresh";

// FECHA y FACTURA quedan quietas a la izquierda al correr la tabla de lado.
// La tabla gratuita no fija columnas, pero ya trae los estilos de la versión
// paga para hacerlo (posición fija y fondo al pasar el mouse): se usan esas
// clases y aquí solo se dice a qué distancia de la izquierda va cada una.
const FIJA = "MuiDataGrid-columnHeader--pinnedLeft";
const FIJA_CELDA = "MuiDataGrid-cell--pinnedLeft";
const FIJAS = ["FECHA_DESPACHO", "FACTURA"];

// Orden de las columnas que dejó el usuario (arrastrando los títulos), en
// este computador. Las fijas siempre van primero.
const leerOrden = (clave) => {
  try {
    const orden = JSON.parse(localStorage.getItem(clave) || "null");
    return Array.isArray(orden) ? orden : null;
  } catch {
    return null;
  }
};

const FacturasGrid = ({ facturas, cargando, errorCarga, errorMensaje, onRetry, selectedRows, recordarComo = "facturas" }) => {
  const fDate = (dateString) => {
    const options = {
      year: "numeric",
      month: "short",
      day: "numeric",
    };
    return new Date(dateString).toLocaleDateString("es-ES", options);
  };

  const fechaReal = (celda) =>
    new Date(celda.api.getRow(celda.id)?.FECHA_DESPACHO).getTime() || 0;

  // Valores como se ven en la tabla, para que el filtro "=" los encuentre
  const redondear = (value) => Math.round(Number(value) || 0);
  const unDecimal = (value) => Math.round((Number(value) || 0) * 10) / 10;

  const columnasBase = useMemo(() => [
    {
      field: "FECHA_DESPACHO",
      headerName: "FECHA",
      width: 108,
      headerClassName: `${FIJA} col-fija-1`,
      cellClassName: `${FIJA_CELDA} col-fija-1`,
      // El filtro busca la fecha como se ve ("17 dic 2026"); el orden sí va
      // por la fecha real
      valueGetter: (value) => (value ? fDate(value) : ""),
      sortComparator: (a, b, celdaA, celdaB) =>
        fechaReal(celdaA) - fechaReal(celdaB),
    },
    {
      field: "FACTURA",
      headerName: "FACTURA",
      width: 105,
      headerClassName: `${FIJA} col-fija-2`,
      cellClassName: `${FIJA_CELDA} col-fija-2`,
      renderCell: (params) => {
        const { value } = params;
        if (!value) return null;
        const cliente = params.row?.CLIENTE;
        const href = `/start/facturas/?factura=${encodeURIComponent(value)}&tipo=normal&auto=1${cliente ? `&cliente=${encodeURIComponent(cliente)}` : ""}`;
        return (
          <MuiLink
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            underline="hover"
            title="Abrir PDF de remisión"
            sx={{ fontWeight: 500, whiteSpace: "nowrap" }}
          >
            {value}
          </MuiLink>
        );
      },
    },
    { field: "ANULADA", headerName: "AN", width: 48 },
    {
      field: "PRECIO_TOTAL",
      headerName: "V. FACT",
      width: 82,
      type: "number",
      valueGetter: redondear,
      valueFormatter: (value) => {
        const numero = Number(value) || 0;
        const redondeado = Math.round(numero);
        return redondeado.toLocaleString("es-CO", { useGrouping: "always" });
      },
    },
    {
      field: "PEDIDO",
      headerName: "PEDIDO",
      width: 98,
      cellClassName: "pedido-cell",
      // Abre el pedido (Ctrl + clic: en otra pestaña). Las facturas antiguas
      // sin pedido real traen solo ceros: sin link
      renderCell: (params) => {
        const { value } = params;
        if (!value) return null;
        const numero = String(value).trim();
        if (/^0+$/.test(numero)) return numero;
        return (
          <MuiLink
            component={NextLink}
            href={`/start/pedidos/pedidosC?pedidoId=${encodeURIComponent(numero)}`}
            underline="hover"
            title="Abrir pedido"
            onClick={(e) => e.stopPropagation()}
            sx={{ fontWeight: 500, whiteSpace: "nowrap" }}
          >
            {numero}
          </MuiLink>
        );
      },
    },
    { field: "ARTICULO", headerName: "CÓDIGO", width: 90 },
    { field: "DESCRIPCION", headerName: "DESCRIPCIÓN", width: 142 },
    {
      field: "CANTIDAD",
      headerName: "CANT",
      width: 66,
      type: "number",
      valueGetter: unDecimal,
      valueFormatter: (value) => {
        const numero = Number(value) || 0;
        return numero % 1 === 0
          ? numero.toLocaleString("es-CO", {
              minimumFractionDigits: 0,
              maximumFractionDigits: 0,
            })
          : numero.toLocaleString("es-CO", {
              minimumFractionDigits: 1,
              maximumFractionDigits: 1,
            });
      },
    },
    {
      field: "PRECIO_UNITARIO",
      headerName: "P. UNIT",
      width: 78,
      type: "number",
      valueGetter: redondear,
      valueFormatter: (value) => {
        const numero = Number(value) || 0;
        const redondeado = Math.round(numero);
        return redondeado.toLocaleString("es-CO", { useGrouping: "always" });
      },
    },
    {
      field: "PORCIVA",
      headerName: "IVA %",
      width: 66,
      type: "number",
      valueGetter: redondear,
      valueFormatter: (value) => {
        const numero = Number(value) || 0;
        const redondeado = Math.round(numero);
        return redondeado.toLocaleString("es-CO", { useGrouping: "always" });
      },
    },
    {
      field: "PORDESC",
      headerName: "DTO %",
      width: 70,
      type: "number",
      valueGetter: unDecimal,
      valueFormatter: (value) => {
        const numero = Number(value) || 0;
        return numero % 1 === 0
          ? numero.toLocaleString("es-CO", {
              minimumFractionDigits: 0,
              maximumFractionDigits: 0,
            })
          : numero.toLocaleString("es-CO", {
              minimumFractionDigits: 1,
              maximumFractionDigits: 1,
            });
      },
    },
    {
      field: "VDESC",
      headerName: "V. DTO",
      width: 70,
      type: "number",
    },
    {
      field: "TOTAL_MERCADERIA",
      headerName: "V. TOTAL",
      width: 90,
      type: "number",
      valueGetter: redondear,
      valueFormatter: (value) => {
        const numero = Number(value) || 0;
        const redondeado = Math.round(numero);
        return redondeado.toLocaleString("es-CO", { useGrouping: "always" });
      },
    },
    { field: "IDRUTERO", headerName: "RUTERO", width: 86 },
    { field: "IDGUIA", headerName: "GUÍA", width: 62 },
    { field: "OBSERVACIONES", headerName: "NOTAS", width: 130 },
    { field: "RUBRO1", headerName: "DOCS 2", width: 82 },
  ], []);

  // Columnas en el orden del usuario; las que no estén en lo guardado (nuevas)
  // van al final. Los títulos de las que se mueven se pueden arrastrar.
  const apiRef = useGridApiRef();
  const claveOrden = `columnas:${recordarComo}`;
  const [orden, setOrden] = useState(null);
  useEffect(() => {
    setOrden(leerOrden(claveOrden));
  }, [claveOrden]);
  const arrastradaRef = useRef(null);
  const columnsF = useMemo(() => {
    const porCampo = new Map(columnasBase.map((c) => [c.field, c]));
    const movibles = columnasBase.filter((c) => !FIJAS.includes(c.field));
    const ordenadas = orden
      ? [
          ...orden.map((f) => porCampo.get(f)).filter((c) => c && !FIJAS.includes(c.field)),
          ...movibles.filter((c) => !orden.includes(c.field)),
        ]
      : movibles;
    return [
      ...FIJAS.map((f) => porCampo.get(f)),
      ...ordenadas.map((c) => ({
        ...c,
        renderHeader: () => (
          <span
            draggable
            title="Arrastre para mover la columna"
            onDragStart={(e) => {
              arrastradaRef.current = c.field;
              e.dataTransfer.effectAllowed = "move";
              e.dataTransfer.setData("text/plain", c.field);
            }}
            style={{ cursor: "grab", fontWeight: "bold", whiteSpace: "nowrap" }}
          >
            {c.headerName}
          </span>
        ),
      })),
    ];
  }, [columnasBase, orden]);

  // Al soltar sobre otro título, la columna queda en ese lugar
  const tituloBajo = (e) => {
    const titulo = e.target.closest?.(".MuiDataGrid-columnHeader[data-field]");
    const campo = titulo?.getAttribute("data-field");
    return campo && !FIJAS.includes(campo) ? { titulo, campo } : null;
  };
  const quitarMarca = () =>
    document
      .querySelectorAll(".col-destino")
      .forEach((el) => el.classList.remove("col-destino"));
  const alPasarArrastrando = (e) => {
    if (!arrastradaRef.current) return;
    const bajo = tituloBajo(e);
    if (!bajo) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (!bajo.titulo.classList.contains("col-destino")) {
      quitarMarca();
      if (bajo.campo !== arrastradaRef.current) bajo.titulo.classList.add("col-destino");
    }
  };
  const alSoltar = (e) => {
    const arrastrada = arrastradaRef.current;
    arrastradaRef.current = null;
    quitarMarca();
    const bajo = tituloBajo(e);
    if (!arrastrada || !bajo || bajo.campo === arrastrada) return;
    e.preventDefault();
    const actual = columnsF.map((c) => c.field).filter((f) => !FIJAS.includes(f));
    const desde = actual.indexOf(arrastrada);
    const hasta = actual.indexOf(bajo.campo);
    if (desde < 0 || hasta < 0) return;
    actual.splice(desde, 1);
    actual.splice(hasta, 0, arrastrada);
    setOrden(actual);
    try {
      localStorage.setItem(claveOrden, JSON.stringify(actual));
    } catch {
      // sin localStorage: el orden dura mientras la pantalla esté abierta
    }
  };
  const alTerminarArrastre = () => {
    arrastradaRef.current = null;
    quitarMarca();
  };

  // La segunda columna fija va justo después de la primera
  const papelRef = useRef(null);
  const ubicarFijas = useCallback(() => {
    const ancho = apiRef.current?.getColumn?.(FIJAS[0])?.computedWidth;
    if (ancho && papelRef.current) {
      papelRef.current.style.setProperty("--ancho-fija-1", `${ancho}px`);
    }
  }, [apiRef]);

  // Cada columna del ancho de su contenido y de su título, en un solo
  // renglón: se ve todo. Si sobra espacio se reparte; si no cabe, la tabla se
  // corre de lado. Se vuelve a medir al cambiar las filas o la página.
  const ajustarAnchos = useCallback(() => {
    const api = apiRef.current;
    if (!api?.autosizeColumns) return;
    // Un momento después, cuando ya se dibujaron las filas nuevas
    setTimeout(
      () =>
        Promise.resolve(
          api.autosizeColumns({
            includeHeaders: true,
            includeOutliers: true,
            expand: true,
          }),
        ).then(ubicarFijas),
      50,
    );
  }, [apiRef, ubicarFijas]);
  const filas = cargando || !facturas ? [] : facturas;
  useEffect(() => {
    if (filas.length) ajustarAnchos();
  }, [filas, ajustarAnchos, columnsF]);

  return (
    <Paper
      ref={papelRef}
      onDragOver={alPasarArrastrando}
      onDrop={alSoltar}
      onDragEnd={alTerminarArrastre}
      elevation={3}
      sx={{
        display: "flex",
        flexDirection: "column",
        borderRadius: 1,
        width: "100%",
        boxShadow: 4,
        height: "auto", // Mantener auto
        minHeight: "400px", // ✅ Altura mínima fija para evitar la animación
      }}
    >
      <DataGrid
        recordarComo={recordarComo}
        density="compact"
        apiRef={apiRef}
        rows={cargando || !facturas ? [] : ordenarPorFechaDesc(facturas, "FECHA_DESPACHO")}
        columns={columnsF}
        onPaginationModelChange={ajustarAnchos}
        onColumnWidthChange={ubicarFijas}
        // Se dibujan todas las columnas (son pocas filas por página): así las
        // fijas siguen ahí aunque se corra la tabla hasta el final
        disableVirtualization
        ajustarColumnas={false}
        loading={cargando}
        autoHeight // ✅ Añadir esta prop
        getRowId={(row) => row.ID}
        pageSizeOptions={[10, 20, 30]}
        rowSelectionModel={modeloSeleccion(selectedRows)}
        initialState={{
          pagination: {
            paginationModel: { page: 0, pageSize: 10 },
          },
        }}
        // Un renglón por fila, del mismo alto que la ficha de Pedidos
        getRowHeight={() => 44}
        sx={{
          minHeight: "400px", // ✅ Altura mínima también en el DataGrid
          // Columnas fijas: la primera pegada al borde y la segunda a su lado,
          // con una línea que las separa de las que corren
          "& .col-fija-1": { left: 0 },
          "& .col-fija-2": {
            left: "var(--ancho-fija-1, 108px)",
            borderRight: "1px solid rgba(0,0,0,0.15)",
          },
          // Donde va a quedar la columna que se está arrastrando
          "& .MuiDataGrid-columnHeader.col-destino": {
            boxShadow: "inset 3px 0 0 #00796b",
            backgroundColor: "rgba(0,121,107,0.08)",
          },
          // Títulos en un solo renglón
          "& .MuiDataGrid-columnHeaderTitle": {
            whiteSpace: "nowrap",
            fontWeight: "bold",
          },
          // Son 17 columnas: el menú ⋮ (ordenar, filtrar) sale encima, al pasar
          // el mouse, sin quitarle espacio al título
          "& .MuiDataGrid-columnHeader .MuiDataGrid-menuIcon": {
            position: "absolute",
            right: 0,
            top: "50%",
            transform: "translateY(-50%)",
            zIndex: 1,
            margin: 0,
            backgroundColor: "#fff",
            borderRadius: "50%",
          },
          // En las de números el título va a la derecha: el ⋮ sale a la izquierda
          "& .MuiDataGrid-columnHeader--alignRight .MuiDataGrid-menuIcon": {
            right: "auto",
            left: 0,
          },
          // La flechita gris al pasar el mouse tapaba el título; solo se ve en
          // la columna ordenada o filtrada
          "& .MuiDataGrid-columnHeader:not(.MuiDataGrid-columnHeader--sorted):not(.MuiDataGrid-columnHeader--filtered) .MuiDataGrid-iconButtonContainer": {
            display: "none",
          },
          // Misma letra que la ficha de Pedidos (más pequeña en pantallas de
          // menos de 1400px). En pantallas medianas se reduce el margen de las
          // celdas para que quepan más columnas a la vista
          "@media (max-width: 1800px)": {
            "& .MuiDataGrid-cell, & .MuiDataGrid-columnHeader": { px: "5px !important" },
          },
          "@media (max-width: 1400px)": {
            fontSize: "0.8rem",
            "& .MuiDataGrid-columnHeaderTitle": { fontSize: "0.75rem" },
          },
          "& .MuiDataGrid-cell, & .MuiDataGrid-cell > *": {
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
          },
        }}
        slots={{
          noRowsOverlay: () => {
            const sinFacturas = !facturas || facturas.length === 0;
            if (cargando) {
              return (
                <Box
                  sx={{
                    height: "400px", // ✅ Altura fija para el loading
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexDirection: "column",
                    gap: 2,
                  }}
                >
                  <CircularProgress size={40} />
                  <Typography variant="h6" sx={{ color: "#1976d2" }}>
                    Cargando facturas...
                  </Typography>
                </Box>
              );
            }
            if (errorCarga) {
              return (
                <Box
                  sx={{
                    height: "400px", // ✅ Altura fija para el error
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexDirection: "column",
                    gap: 1.5,
                    fontSize: "1rem",
                    color: "#d32f2f",
                  }}
                >
                  <Typography color="error" sx={{
                    textAlign: "center"
                  }}>
                    {errorMensaje || "No se pudieron cargar las facturas."}
                    <br />
                    El servicio de facturas respondió con un error.
                  </Typography>
                  {onRetry && (
                    <Button variant="contained" startIcon={<RefreshIcon />} color="neutro" size="small" onClick={onRetry}>
                      Reintentar
                    </Button>
                  )}
                </Box>
              );
            }
            return (
              <Box
                sx={{
                  height: "400px", // ✅ Altura fija para vacío
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "1rem",
                  color: sinFacturas ? "#666" : "#d32f2f",
                  fontWeight: "bold",
                }}
              >
                {sinFacturas
                  ? "Este cliente no tiene facturas"
                  : "No se encontraron resultados"}
              </Box>
            );
            // VERIFICACIÓN EXPLÍCITA DE DATOS
            if (!facturas || facturas.length === 0) {
              return (
                <Box
                  sx={{
                    height: "100%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: "1rem",
                    color: "#d32f2f",
                    fontWeight: "bold",
                  }}
                >
                  No se encontraron resultados
                </Box>
              );
            }
            // Caso por defecto - no debería ocurrir normalmente
            return null;
          },
        }}
      />
    </Paper>
  );
};

export default FacturasGrid;
