"use client";

import { netoLinea } from "@/app/utils/descuentoFinanciero";
import {
  DataGrid,
  GridActionsCellItem,
  GridEditInputCell,
  useGridApiRef,
} from "@mui/x-data-grid";
import DeleteIcon from "@mui/icons-material/Delete";
import { useCallback, useEffect, useRef } from "react";
import Swal from "sweetalert2";
import { Box, CircularProgress, Typography } from "@mui/material";

const ProductosGrid = ({
  selectedArticles = [],
  setSelectedArticles = () => {},
  processRowUpdate = () => {},
  calculateTotals = () => {},
  cargando = false,
  errorCarga = false,
  onProductDeleted,
  // Solo Crear Cotización: columna DESC. FINANCIERO (de cada línea), al
  // lado de %DESC
  mostrarDescuentoFinanciero = false,
  // Solo Crear Cotización: columna SUBTOTAL por línea, al lado de EXIST_REAL
  mostrarSubtotal = false,
  // Solo Crear Cotización con el panel de productos al lado: menos columnas,
  // y al agregar un producto se pasa a la página donde quedó
  compacta = false,
}) => {
  const formatoMiles = (valor) =>
    Math.round(Number(valor) || 0).toLocaleString("es-CO", {
      useGrouping: "always",
    });
  // Precio × cantidad, menos el descuento de la línea y el financiero
  const subtotalLinea = (row) => netoLinea(row);

  // Función para eliminar producto
  const handleDeleteClick = useCallback(
    (articuloId) => () => {
      Swal.fire({
        title: "¿Eliminar producto?",
        icon: "question",
        showCancelButton: true,
        confirmButtonColor: "#d32f2f",
        cancelButtonColor: "#37474f",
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

  // Mientras se edita CANT, PRECIO o %DESC, las flechas ↑ ↓ (y Enter, hacia
  // abajo) guardan la casilla y pasan a la misma casilla de la fila de arriba
  // o de abajo, ya lista para escribir (en vez de sumar/restar al número)
  const apiRef = useGridApiRef();
  const handleCellKeyDown = useCallback(
    (params, event) => {
      const editando = params.cellMode === "edit";
      const esEnter = event.key === "Enter";
      if (event.key !== "ArrowDown" && event.key !== "ArrowUp" && !esEnter)
        return;
      // Enter solo se cambia mientras se escribe; las flechas también con la
      // casilla solo seleccionada, pero únicamente en las columnas editables
      if (esEnter ? !editando : !editando && !params.isEditable) return;
      const api = apiRef.current;
      if (!api) return;
      event.preventDefault();
      event.defaultMuiPrevented = true;
      const ids = api.getSortedRowIds();
      const destino =
        ids.indexOf(params.id) + (event.key === "ArrowUp" ? -1 : 1);
      if (destino < 0 || destino >= ids.length) {
        // Enter en la última fila: solo guarda la casilla
        if (esEnter) api.stopCellEditMode({ id: params.id, field: params.field });
        return;
      }
      const idDestino = ids[destino];
      if (editando) api.stopCellEditMode({ id: params.id, field: params.field });
      const { page, pageSize } = api.state.pagination.paginationModel;
      const paginaDestino = Math.floor(destino / pageSize);
      if (paginaDestino !== page) api.setPage(paginaDestino);
      setTimeout(() => {
        api.scrollToIndexes({ rowIndex: destino % pageSize });
        api.setCellFocus(idDestino, params.field);
        if (api.isCellEditable(api.getCellParams(idDestino, params.field))) {
          api.startCellEditMode({ id: idDestino, field: params.field });
          // El número queda seleccionado: lo que se escriba lo reemplaza
          const seleccionar = (intento = 0) => {
            const raiz = api.rootElementRef?.current || document;
            const input = raiz.querySelector(
              ".MuiDataGrid-cell--editing input",
            );
            if (input) input.select();
            else if (intento < 10)
              requestAnimationFrame(() => seleccionar(intento + 1));
          };
          requestAnimationFrame(() => seleccionar());
        }
      }, 0);
    },
    [apiRef],
  );

  const cantidadAnteriorRef = useRef(selectedArticles.length);
  useEffect(() => {
    const aumento = selectedArticles.length > cantidadAnteriorRef.current;
    cantidadAnteriorRef.current = selectedArticles.length;
    if (!compacta || !aumento) return;
    const api = apiRef.current;
    const pageSize = api?.state?.pagination?.paginationModel?.pageSize;
    if (pageSize) {
      api.setPage(Math.floor((selectedArticles.length - 1) / pageSize));
    }
  }, [selectedArticles.length, compacta, apiRef]);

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
    ...(mostrarDescuentoFinanciero
      ? [
          {
            field: "DESC_FINANCIERO",
            headerName: "DESC. FIN",
            headerClassName: "columna-resaltada",
            cellClassName: "columna-resaltada",
            description: "Descuento financiero (%) de esta línea",
            width: 95,
            editable: true,
            type: "number",
            valueGetter: (value) => Number(value) || 0,
            renderEditCell: (params) => (
              <GridEditInputCell
                {...params}
                inputProps={{ min: 0, max: 100, step: 0.1, inputMode: "decimal" }}
              />
            ),
          },
        ]
      : []),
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
    ...(mostrarSubtotal
      ? [
          {
            field: "SUBTOTAL_LINEA",
            headerName: "SUBTOTAL",
            headerClassName: "columna-resaltada",
            cellClassName: "columna-resaltada",
            description: "Precio × cantidad, menos %DESC y descuento financiero, sin IVA",
            width: 100,
            type: "number",
            sortable: false,
            valueGetter: (value, row) => subtotalLinea(row),
            valueFormatter: (value) => formatoMiles(value),
          },
        ]
      : []),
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

  const columnasCompactas = {
    ARTICULO: { width: 78 },
    DESCRIPCION: { flex: 1, minWidth: 120 },
    cantped: { width: 58 },
    PRECIO: { width: 80 },
    PORC_DCTO: { width: 70 },
    DESC_FINANCIERO: { width: 86 },
    SUBTOTAL_LINEA: { width: 94 },
    actions: { width: 44, headerName: "" },
  };
  const columnas = compacta
    ? orderColumns
        .filter((col) => columnasCompactas[col.field])
        .map((col) => ({
          ...col,
          ...columnasCompactas[col.field],
          disableColumnMenu: true,
        }))
    : orderColumns;

  return (
    <Box sx={{ width: "100%", height: "auto" }}>
      <DataGrid
        apiRef={apiRef}
        density="compact"
        rows={cargando ? [] : selectedArticles}
        columns={columnas}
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
          ...(compacta && {
            "& .MuiDataGrid-columnHeaderTitle": {
              fontWeight: "bold",
              fontSize: "0.76rem",
            },
            "& .MuiDataGrid-cell, & .MuiDataGrid-columnHeader": {
              px: "6px !important",
            },
          }),
          width: "100%",
          "& .MuiDataGrid-cell:focus-within input": {
            backgroundColor: "#e3f2fd",
          },
          // DESC. FIN y SUBTOTAL: verde clarito, del tono de la app
          "& .columna-resaltada": {
            backgroundColor: "#e6f4f1",
          },
          // Sin flechitas para subir/bajar el número al editar
          "& .MuiDataGrid-cell--editing input": {
            textAlign: "right",
            MozAppearance: "textfield",
          },
          "& .MuiDataGrid-cell--editing input::-webkit-outer-spin-button, & .MuiDataGrid-cell--editing input::-webkit-inner-spin-button":
            { WebkitAppearance: "none", margin: 0 },
        }}
        getRowId={(row) => row.id || row.ARTICULO}
        initialState={{
          pagination: {
            paginationModel: { pageSize: 10 },
          },
        }}
        pageSizeOptions={[10, 20, 30]}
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
