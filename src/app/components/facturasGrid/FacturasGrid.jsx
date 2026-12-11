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

const FacturasGrid = ({ facturas, cargando, errorCarga, errorMensaje, onRetry, selectedRows, recordarComo = "facturas" }) => {
  const fDate = (dateString) => {
    const options = {
      year: "numeric",
      month: "short",
      day: "numeric",
    };
    return new Date(dateString).toLocaleDateString("es-ES", options);
  };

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
      width: 140,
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
      width: 110,
      renderCell: (params) => fDate(params.value),
    },
    { field: "ANULADA", headerName: "AN", width: 40, disableColumnMenu: true },
    {
      field: "PRECIO_TOTAL",
      headerName: "V. FACT",
      width: 75,
      type: "number",
      valueFormatter: (value) => {
        const numero = Number(value) || 0;
        const redondeado = Math.round(numero);
        return redondeado.toLocaleString("es-CO", { useGrouping: "always" });
      },
    },
    {
      field: "PEDIDO",
      headerName: "PEDIDO",
      width: 85,
      cellClassName: "pedido-cell",
    },
    { field: "ARTICULO", headerName: "ARTÍCULO", width: 80 },
    { field: "DESCRIPCION", headerName: "DESCRIPCIÓN", width: 200, renderCell: textoCompletoAlPasar },
    {
      field: "CANTIDAD",
      headerName: "CANT",
      width: 50, disableColumnMenu: true,
      type: "number",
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
      headerName: "PRECIO UNI.",
      width: 75,
      type: "number",
      valueFormatter: (value) => {
        const numero = Number(value) || 0;
        const redondeado = Math.round(numero);
        return redondeado.toLocaleString("es-CO", { useGrouping: "always" });
      },
    },
    {
      field: "PORCIVA",
      headerName: "%IVA",
      width: 50, disableColumnMenu: true,
      type: "number",
      valueFormatter: (value) => {
        const numero = Number(value) || 0;
        const redondeado = Math.round(numero);
        return redondeado.toLocaleString("es-CO", { useGrouping: "always" });
      },
    },
    {
      field: "PORDESC",
      headerName: "%DESC",
      width: 55, disableColumnMenu: true,
      type: "number",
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
      headerName: "V DESC",
      width: 50, disableColumnMenu: true,
      type: "number",
    },
    {
      field: "TOTAL_MERCADERIA",
      headerName: "V. TOTAL ",
      width: 75,
      type: "number",
      valueFormatter: (value) => {
        const numero = Number(value) || 0;
        const redondeado = Math.round(numero);
        return redondeado.toLocaleString("es-CO", { useGrouping: "always" });
      },
    },
    { field: "IDRUTERO", headerName: "ID RUTERO", width: 50 },
    { field: "IDGUIA", headerName: "ID GUÍA", width: 50 },
    { field: "OBSERVACIONES", headerName: "OBSERVACIONES", width: 150, renderCell: textoCompletoAlPasar },
    { field: "RUBRO1", headerName: "DOCS 2", width: 50, renderCell: textoCompletoAlPasar },
  ];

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
        columns={columnsF}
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
                    <Button variant="outlined" size="small" onClick={onRetry}>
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
