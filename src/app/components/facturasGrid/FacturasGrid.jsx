"use client";

import {
  Box,
  Paper,
  CircularProgress,
  Typography,
  Button,
  Link as MuiLink,
} from "@mui/material";
import DataGrid from "@/app/components/tablas/DataGridRecordado";
import { modeloSeleccion, idsSeleccion } from "@/app/utils/seleccionGrid";
import { ordenarPorFechaDesc } from "@/app/utils/ordenarPorFecha";
import RefreshIcon from "@mui/icons-material/Refresh";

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

  // Texto largo en un solo renglón: se corta con "…" y se ve completo al
  // pasar el mouse
  const textoCompletoAlPasar = (params) =>
    params.value ? (
      <span
        title={String(params.value)}
        style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
      >
        {params.value}
      </span>
    ) : null;

  const columnsF = [
    {
      field: "FACTURA",
      headerName: "FACTURA",
      width: 105,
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
    {
      field: "FECHA_DESPACHO",
      headerName: "FECHA",
      width: 108,
      // El filtro busca la fecha como se ve ("17 dic 2026"); el orden sí va
      // por la fecha real
      valueGetter: (value) => (value ? fDate(value) : ""),
      sortComparator: (a, b, celdaA, celdaB) =>
        fechaReal(celdaA) - fechaReal(celdaB),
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
    },
    { field: "ARTICULO", headerName: "CÓDIGO", width: 90 },
    { field: "DESCRIPCION", headerName: "DESCRIPCIÓN", width: 142, renderCell: textoCompletoAlPasar },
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
    { field: "OBSERVACIONES", headerName: "NOTAS", width: 130, renderCell: textoCompletoAlPasar },
    { field: "RUBRO1", headerName: "DOCS 2", width: 82, renderCell: textoCompletoAlPasar },
  ];

  // En pantallas pequeñas cada columna puede bajar hasta el 70% de su ancho,
  // así caben las 17 sin correr a la derecha. Factura y fecha siempre se ven
  // completas; descripción y notas ceden más (se ven completas al pasar el mouse).
  const MINIMOS = { FACTURA: 92, FECHA_DESPACHO: 98, PEDIDO: 88, DESCRIPCION: 100, OBSERVACIONES: 52 };
  // Se reparten aquí (y no con el ajuste general de las tablas) para poder
  // fijar esos mínimos
  const columnas = columnsF.map((c) => ({
    ...c,
    width: undefined,
    flex: c.width,
    minWidth: MINIMOS[c.field] ?? Math.round(c.width * 0.7),
  }));

  return (
    <Paper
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
        rows={cargando || !facturas ? [] : ordenarPorFechaDesc(facturas, "FECHA_DESPACHO")}
        columns={columnas}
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
          // menos de 1400px). En pantallas medianas solo se reduce el margen
          // de las celdas para que quepan las 17 columnas
          "@media (max-width: 1800px)": {
            "& .MuiDataGrid-cell, & .MuiDataGrid-columnHeader": { px: "5px !important" },
            // si un título no cabe, pasa a dos renglones (como en Pedidos)
            "& .MuiDataGrid-columnHeaderTitle": { whiteSpace: "normal", lineHeight: 1.15 },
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
