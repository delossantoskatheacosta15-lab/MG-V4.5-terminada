"use client";

import {
  Box,
  Button,
  CircularProgress,
  Paper,
  Typography,
} from "@mui/material";
import DataGrid from "@/app/components/tablas/DataGridRecordado";
import { useState } from "react";
import { modeloSeleccion, idsSeleccion } from "@/app/utils/seleccionGrid";
import { ordenarPorFechaDesc } from "@/app/utils/ordenarPorFecha";

const PedidosGrid = ({
  recordarComo = "pedidos",
  pedidos,
  cargando,
  errorCarga,
  errorMensaje,
  selectedRows,
  onOpenPedido = () => {},
}) => {
  const [paginationModel, setPaginationModel] = useState({
    page: 0,
    pageSize: 10,
  });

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

  const columnsP = [
    {
      field: "FECHA_PEDIDO",
      headerName: "FECHA",
      width: 150,
      renderCell: (params) => fDate(params.value),
    },
    {
      field: "PEDIDO",
      headerName: "PEDIDO",
      width: 130,
      cellClassName: "pedido-cell",
      renderCell: (params) => (
        <Button
          variant="text"
          size="small"
          color="success"
          aria-label={`Buscar pedido ${params.value} en Pedidos`}
          onClick={(event) => {
            event.stopPropagation();
            onOpenPedido(params.row);
          }}
          sx={{ minWidth: 0, px: 0.5, textTransform: "none", fontWeight: 500 }}
        >
          {params.value}
        </Button>
      ),
    },
    {
      field: "ESTADO",
      headerName: "ESTADO",
      width: 140,
      // Nombre completo; los facturados y cancelados en rojo para que no se
      // confundan con los pendientes
      renderCell: (params) => {
        const codigo = String(params.value ?? "").trim().toUpperCase();
        const nombre =
          params.row.ESTADONOMBRE ||
          { N: "NORMAL", B: "BACKORDER", F: "FACTURADO", C: "CANCELADO" }[codigo] ||
          params.value;
        if (codigo !== "F" && codigo !== "C") return nombre;
        return (
          <Box
            component="span"
            sx={{
              px: 0.5,
              py: 0.25,
              borderRadius: 1,
              bgcolor: "#fdecea",
              color: "#c62828",
              fontWeight: "bold",
              fontSize: "0.72rem",
              whiteSpace: "nowrap",
              display: "inline-block",
            }}
          >
            {nombre}
          </Box>
        );
      },
    },
    { field: "FACTURAS", headerName: "FACTURAS", width: 150, renderCell: textoCompletoAlPasar },
    {
      field: "AUTORIZADONOM",
      headerName: "AUTORIZADO",
      width: 150,
      cellClassName: "autor-cell",
    },
    {
      field: "TOTAL_A_FACTURAR",
      headerName: "TOTAL A FACTURAR",
      width: 200,
      type: "number",
      valueFormatter: (value) => {
        // Facturados viejos sin encabezado: no se sabe el total
        if (value === null || value === undefined || value === "") return "";
        const numero = Number(value) || 0;
        const redondeado = Math.round(numero);
        return redondeado.toLocaleString("es-CO", { useGrouping: "always" });
      },
    },
    { field: "CreatedBy", headerName: "CREADO POR", width: 150 },
    { field: "U_EDITADOPOR", headerName: "EDITADO POR ", width: 150 },
    { field: "OBSERVACIONES", headerName: "NOTAS", width: 440, renderCell: textoCompletoAlPasar },
    { field: "COMENTARIO_CXC", headerName: "COMENTARIOS CL", width: 300, renderCell: textoCompletoAlPasar },
  ];

  return (
    <Paper
      elevation={3}
      sx={{
        width: "100%",
        boxShadow: 4,
        height: "auto", // Cambiado de 400 a auto
        display: "flex",
        minHeight: 400, // Altura mínima
      }}
    >
      <DataGrid
        recordarComo={recordarComo}
        density="compact"
        rows={cargando ? [] : ordenarPorFechaDesc(pedidos, "FECHA_PEDIDO")}
        columns={columnsP}
        loading={cargando}
        getRowId={(row) => row.PEDIDO}
        pagination
        paginationMode="client"
        pageSizeOptions={[10, 20, 30]}
        paginationModel={paginationModel}
        onPaginationModelChange={setPaginationModel}
        rowSelectionModel={modeloSeleccion(selectedRows)}
        onRowDoubleClick={(params) => onOpenPedido(params.row)}
        // Un renglón por fila (las notas largas se ven al pasar el mouse)
        getRowHeight={() => 44}
        sx={{
          "& .MuiDataGrid-cell, & .MuiDataGrid-cell > *": {
            whiteSpace: "nowrap",
            overflow: "hidden",
            textOverflow: "ellipsis",
          },
          height: "auto", // Cambiado de 100% a auto
          width: "100%",
          minHeight: 400,
          "& .MuiDataGrid-main": {
            height: "auto",
          },
        }}
        slots={{
          noRowsOverlay: () => {
            if (cargando) {
              return (
                <Box
                  sx={{
                    height: "100%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    flexDirection: "column",
                    gap: 2,
                    minHeight: 400,
                  }}
                >
                  <CircularProgress size={40} />
                  <Typography variant="h6" sx={{ color: "#1976d2" }}>
                    Cargando pedidos...
                  </Typography>
                </Box>
              );
            }
            if (errorCarga) {
              return (
                <Box
                  sx={{
                    height: "100%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontSize: "1rem",
                    color: "#d32f2f",
                    minHeight: 400,
                  }}
                >
                  {errorMensaje || "Error de conexión. No se cargaron los datos"}
                </Box>
              );
            }
            return (
              <Box
                sx={{
                  height: "100%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexDirection: "column",
                  gap: 1,
                  minHeight: 400,
                }}
              >
                <Typography variant="h6" sx={{ color: "#666" }}>
                  No se encontraron pedidos
                </Typography>
                <Typography variant="body2" sx={{ color: "#999" }}>
                  No hay pedidos disponibles para mostrar
                </Typography>
              </Box>
            );
          },
        }}
      />
    </Paper>
  );
};

export default PedidosGrid;
