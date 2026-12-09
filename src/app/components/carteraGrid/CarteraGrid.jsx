"use client";

import {
  Box,
  Paper,
  CircularProgress,
  Typography,
  Link as MuiLink,
} from "@mui/material";
import DataGrid from "@/app/components/tablas/DataGridRecordado";
import { modeloSeleccion, idsSeleccion } from "@/app/utils/seleccionGrid";

const CarteraGrid = ({ cartera, cargando, errorCarga, sinSaldo, selectedRows, recordarComo = "cartera" }) => {
  const fDate = (dateString) => {
    const options = {
      year: "numeric",
      month: "short",
      day: "numeric",
    };
    return new Date(dateString).toLocaleDateString("es-ES", options);
  };

  const columnsC = [
    { field: "DOC", headerName: "DOC", width: 130 },
    {
      field: "FECHADOC",
      headerName: "FECHA DOC",
      width: 190,
      renderCell: (params) => fDate(params.value),
    },
    {
      field: "FECHAVENC",
      headerName: "FECHA VENC",
      width: 190,
      renderCell: (params) => fDate(params.value),
    },
    {
      field: "NUMDOC",
      headerName: "NUM DOC",
      width: 150,
      cellClassName: "autor-cell",
      renderCell: (params) => {
        const numeroDocumento = params.value?.toString().trim();
        const tipoDocumento = params.row?.DOC?.toString().trim().toUpperCase();
        const cliente = params.row?.CLIENTE;

        if (!numeroDocumento || tipoDocumento !== "FAC") {
          return numeroDocumento || "";
        }

        const query = new URLSearchParams({
          factura: numeroDocumento,
          tipo: "normal",
          auto: "1",
        });
        if (cliente) query.set("cliente", String(cliente));

        return (
          <MuiLink
            href={`/start/facturas/?${query.toString()}`}
            target="_blank"
            rel="noopener noreferrer"
            underline="hover"
            title="Abrir PDF de remisión"
            sx={{ fontWeight: 500 }}
          >
            {numeroDocumento}
          </MuiLink>
        );
      },
    },
    {
      field: "DIASVENC",
      headerName: "VENC",
      width: 130,
      type: "number",
    },
    {
      field: "MONTO",
      headerName: "MONTO",
      width: 140,
      type: "number",
      valueFormatter: (value) => {
        const numero = Number(value) || 0;
        const redondeado = Math.round(numero);
        return redondeado.toLocaleString();
      },
    },
    {
      field: "SALDO",
      headerName: "SALDO",
      width: 130,
      type: "number",
      valueFormatter: (value) => {
        const numero = Number(value) || 0;
        const redondeado = Math.round(numero);
        return redondeado.toLocaleString();
      },
      cellClassName: "plazo-cell",
    },
    {
      field: "SMenorA30",
      headerName: "VENC < 30",
      width: 150,
      type: "number",
      valueFormatter: (value) => {
        const numero = Number(value) || 0;
        const redondeado = Math.round(numero);
        return redondeado.toLocaleString();
      },
    },
    {
      field: "SMayorA60",
      headerName: "VENC < 60",
      width: 150,
      type: "number",
      valueFormatter: (value) => {
        const numero = Number(value) || 0;
        const redondeado = Math.round(numero);
        return redondeado.toLocaleString();
      },
    },
    {
      field: "SMenorA60",
      headerName: "VENC > 60",
      width: 150,
      type: "number",
      valueFormatter: (value) => {
        const numero = Number(value) || 0;
        const redondeado = Math.round(numero);
        return redondeado.toLocaleString();
      },
    },
    {
      field: "PLAZO",
      headerName: "PLAZO",
      width: 130,
      type: "number",
      cellClassName: "plazo-cell",
    },
    { field: "VENDEDOR", headerName: "VENDEDOR", width: 160 },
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
        height: "100%",
        minHeight: "auto",
      }}
    >
      <DataGrid
        recordarComo={recordarComo}
        density="compact"
        rows={cargando ? [] : cartera || []}
        columns={columnsC}
        loading={cargando}
        getRowId={(row) => row.NUMDOC}
        pageSizeOptions={[10, 20, 30]}
        rowSelectionModel={modeloSeleccion(selectedRows)}
        initialState={{
          pagination: {
            paginationModel: { page: 0, pageSize: 10 },
          },
        }}
        slots={{
          noRowsOverlay: () => {
            if (cargando) {
              return (
                <Box
                  sx={{
                    height: "100%",
                    minHeight: "auto",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexDirection: "column",
                    gap: 2,
                  }}
                >
                  <CircularProgress size={40} />
                  <Typography variant="h6" sx={{ color: "#1976d2" }}>
                    Cargando cartera...
                  </Typography>
                </Box>
              );
            }
            if (errorCarga) {
              return (
                <Box
                  sx={{
                    height: "100%",
                    minHeight: "auto",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: "1rem",
                    color: "#d32f2f",
                  }}
                >
                  Error de conexión. No se cargaron los datos
                </Box>
              );
            }
            return (
              <Box
                sx={{
                  height: "100%",
                  minHeight: "auto",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  fontSize: "1rem",
                  color: sinSaldo ? "#666" : "#d32f2f",
                  fontWeight: sinSaldo ? "normal" : "bold",
                }}
              >
                {sinSaldo
                  ? "Este cliente no tiene saldo pendiente."
                  : "No se encontraron resultados"}
              </Box>
            );
          },
        }}
      />
    </Paper>
  );
};

export default CarteraGrid;
