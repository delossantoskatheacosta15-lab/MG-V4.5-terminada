"use client";

import {
  DataGrid,
  GridActionsCellItem,
  GridEditInputCell,
  GridRowModes,
} from "@mui/x-data-grid";
import DeleteIcon from "@mui/icons-material/Delete";
import { useCallback } from "react";
import Swal from "sweetalert2";
import { Box, CircularProgress, Typography } from "@mui/material";

const ProductosGrid = ({
  selectedArticles = [],
  setSelectedArticles = () => {},
  rowModesModel = {},
  setRowModesModel = () => {},
  processRowUpdate = () => {},
  calculateTotals = () => {},
  cargando = false,
  errorCarga = false,
  onProductDeleted,
}) => {
  // Función para eliminar producto
  const handleDeleteClick = useCallback(
    (articuloId) => () => {
      Swal.fire({
        title: "¿Eliminar producto?",
        icon: "question",
        showCancelButton: true,
        confirmButtonColor: "#d32f2f",
        cancelButtonColor: "#1976d2",
        confirmButtonText: "Sí, eliminar",
        cancelButtonText: "Cancelar",
      }).then((result) => {
        if (result.isConfirmed) {
          setSelectedArticles((prevArticles) => {
            const updated = prevArticles.filter((row) => row.id !== articuloId);
            calculateTotals(updated);

            if (onProductDeleted) {
              onProductDeleted();
            }
            return updated;
          });
        }
      });
    },
    [setSelectedArticles, calculateTotals, onProductDeleted],
  );

  // Función para que al dar Enter se desplace de forma vertical
  const handleCellKeyDown = useCallback(
    (params, event) => {
      if (event.key === "Enter") {
        event.defaultMuiPrevented = true;

        const { id, field } = params;
        const currentRowIndex = selectedArticles.findIndex(
          (row) => row.id === id,
        );

        if (currentRowIndex === -1) return;

        if (currentRowIndex < selectedArticles.length - 1) {
          const nextRowId = selectedArticles[currentRowIndex + 1].id;

          setRowModesModel((prev) => ({
            ...prev,
            [id]: { mode: GridRowModes.View },
          }));

          setTimeout(() => {
            setRowModesModel((prev) => ({
              ...prev,
              [nextRowId]: { mode: GridRowModes.Edit, fieldToFocus: field },
            }));

            setTimeout(() => {
              const input = document.querySelector(
                `[data-id="${nextRowId}"] [data-field="${field}"] input`,
              );
              if (input) {
                input.select();
              }
            }, 100);
          }, 0);
        } else {
          setRowModesModel((prev) => ({
            ...prev,
            [id]: { mode: GridRowModes.View },
          }));
        }
      }
    },
    [selectedArticles, setRowModesModel],
  );

  const handleRowModesModelChange = useCallback(
    (newRowModesModel) => {
      setRowModesModel(newRowModesModel);
    },
    [setRowModesModel],
  );

  const handleRowEditStop = (params, event) => {
    if (params.reason === "rowFocusOut") {
      event.defaultMuiPrevented = true;
    }
  };

  // COLUMNAS
  const orderColumns = [
    {
      field: "ARTICULO",
      headerName: "CÓDIGO",
      width: 80,
    },
    {
      field: "DESCRIPCION",
      headerName: "REFERENCIA",
      width: 200,
    },
    {
      field: "SUBLINEA",
      headerName: "SUBLÍNEA",
      width: 100,
    },
    {
      field: "cantped",
      headerName: "CANT",
      width: 80,
      editable: true,
      type: "number",
      renderEditCell: (params) => (
        <GridEditInputCell
          {...params}
          inputProps={{
            min: 0,
            step: 0.1,
            inputMode: "decimal",
          }}
        />
      ),
    },
    {
      field: "PRECIO",
      headerName: "PRECIO",
      width: 100,
      editable: true,
      type: "number",
      renderEditCell: (params) => (
        <GridEditInputCell
          {...params}
          inputProps={{
            min: 0,
            step: 0.1,
            inputMode: "decimal",
          }}
        />
      ),
    },
    {
      field: "PORC_DCTO",
      headerName: "%DESC",
      width: 80,
      editable: true,
      type: "number",
      renderEditCell: (params) => (
        <GridEditInputCell
          {...params}
          inputProps={{ min: 0, max: 100, step: 0.1, inputMode: "decimal" }}
        />
      ),
    },
    {
      field: "PORC_IMPUESTO",
      headerName: "%IVA",
      width: 70,
      type: "number",
    },
    {
      field: "UNIDAD_EMPAQUE",
      headerName: "EMP",
      width: 60,
    },
    {
      field: "TOTAL_DISP",
      headerName: "DISP",
      width: 60,
      type: "number",
    },
    {
      field: "EXIST_REAL",
      headerName: "EXIST_REAL",
      width: 60,
      type: "number",
    },
    {
      field: "PRECIOMASIVA",
      headerName: "MASIVA",
      width: 100,
      type: "number",
      valueFormatter: (value) => {
        const precio = Number(value).toFixed(0);
        return `${parseFloat(precio).toLocaleString("es-CO", { useGrouping: "always" })}`;
      },
    },
    {
      field: "actions",
      type: "actions",
      headerName: "ACCIONES",
      width: 100,
      getActions: ({ id }) => [
        <GridActionsCellItem
          key={`delete-${id}`}
          icon={<DeleteIcon style={{ color: "#36454F" }} />}
          label="Eliminar"
          onClick={handleDeleteClick(id)}
          sx={{ color: "#36454F" }}
        />,
      ],
    },
  ];

  return (
    <Box sx={{ width: "100%", height: "auto" }}>
      <DataGrid
        density="compact"
        rows={cargando ? [] : selectedArticles}
        columns={orderColumns}
        loading={cargando}
        editMode="cell"
        autoHeight
        sx={{
          "& .MuiDataGrid-cell": {
            fontSize: "0.8rem",
            py: 0.5,
          },
          "& .MuiDataGrid-columnHeaderTitle": {
            fontWeight: "bold",
          },
          width: "100%",
          "& .MuiDataGrid-cell:focus-within input": {
            backgroundColor: "#e3f2fd",
          },
        }}
        getRowId={(row) => row.id || row.ARTICULO}
        initialState={{
          pagination: {
            paginationModel: { pageSize: 10 },
          },
        }}
        pageSizeOptions={[10, 20, 30]}
        rowModesModel={rowModesModel}
        onRowModesModelChange={handleRowModesModelChange}
        onRowEditStop={handleRowEditStop}
        processRowUpdate={processRowUpdate}
        onProcessRowUpdateError={(error) => {
          Swal.fire({
            icon: "error",
            title: "Error de validación",
            text: error.message,
          });
        }}
        getRowHeight={() => "auto"}
        onCellKeyDown={handleCellKeyDown}
        onCellDoubleClick={(params) => {
          if (params.field !== "actions") {
            setRowModesModel((prev) => ({
              ...prev,
              [params.id]: { mode: GridRowModes.Edit },
            }));
          }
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
                  }}
                >
                  <CircularProgress size={40} />
                  <Typography variant="h6" sx={{ color: "#1976d2" }}>
                    Cargando productos...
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
          },
        }}
      />
    </Box>
  );
};

export default ProductosGrid;
