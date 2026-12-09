"use client";

import { Conexion } from "@/conexion";
import Grid2 from "@mui/material/Grid";
import { GridCloseIcon, GridToolbar } from "@mui/x-data-grid";
import DataGrid from "@/app/components/tablas/DataGridRecordado";
import { esES } from "@mui/x-data-grid/locales";
import BotonExcel from "@/app/hooks/useExportoExcel";
import Banner from "../../../components/banner/Banner";
import { useCallback, useEffect, useState, useRef } from "react";
import {
  Box,
  IconButton,
  InputAdornment,
  TextField,
  Typography,
  CircularProgress,
  Button,
} from "@mui/material";
import Swal from "sweetalert2";
import { modeloSeleccion, idsSeleccion } from "@/app/utils/seleccionGrid";

const columns = [
  { field: "ARTICULO", headerName: "CÓDIGO", width: 130 },
  { field: "DESCRIPCION", headerName: "REFERENCIA", width: 700 },
  { field: "SUBLINEA", headerName: "SUBLÍNEA", width: 200 },
  {
    field: "TOTAL_DISP",
    headerName: "DISP",
    width: 130,
    valueFormatter: (value) => {
      const dispo = Number(value).toFixed(0);
      return `${parseFloat(dispo).toLocaleString("es-CO", { useGrouping: "always" })}`;
    },
    type: "number",
  },
  {
    field: "EXIST_REAL",
    headerName: "EXIST-REAL",
    width: 130,
    valueFormatter: (value) => {
      const existe = Number(value).toFixed(0);
      return `${parseFloat(existe).toLocaleString("es-CO", { useGrouping: "always" })}`;
    },
    type: "number",
  },
  {
    field: "PRECIO",
    headerName: "PRECIO",
    width: 130,
    valueFormatter: (value) => {
      const precio = Number(value).toFixed(0);
      return `${parseFloat(precio).toLocaleString("es-CO", { useGrouping: "always" })}`;
    },
    type: "number",
  },
  {
    field: "PORC_IMPUESTO",
    headerName: "%IVA",
    width: 100,
    valueFormatter: (value) => {
      const precio = Number(value).toFixed(1);
      return `${parseFloat(precio).toLocaleString("es-CO", { useGrouping: "always" })}`;
    },
    type: "number",
  },
  {
    field: "PRECIOMASIVA",
    headerName: "MASIVA",
    width: 130,
    valueFormatter: (value) => {
      const precio = Number(value).toFixed(0);
      return `${parseFloat(precio).toLocaleString("es-CO", { useGrouping: "always" })}`;
    },
    type: "number",
  },
  {
    field: "PORC_DCTO",
    headerName: "%DESC",
    width: 100,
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
    field: "UNIDAD_EMPAQUE",
    headerName: "UNIDAD",
    width: 120,
    valueFormatter: (value) => {
      const unidad = String(value ?? "").trim();
      const codigo = unidad.toUpperCase().replace(/[\s._-]/g, "");
      return ["UNUND", "UND", "UN", "UNIDAD", "UNIDADES"].includes(codigo)
        ? "Unidad"
        : unidad;
    },
  },
];

const ProductosMG = () => {
  const [busqueda, setBusqueda] = useState("");
  const [terminoBusqueda, setTerminoBusqueda] = useState("");
  const [productos, setProductos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState(false);
  const [selectedRows, setSelectedRows] = useState([]);
  const [totalProductos, setTotalProductos] = useState(0);
  const [paginationModel, setPaginationModel] = useState({
    page: 0,
    pageSize: 12,
  });

  const inputRef = useRef(null);

  // Función para obtener datos paginados desde el servidor
  const obtenerProductosPaginados = async (page = 0, search = "") => {
    setCargando(true);
    setErrorCarga(false);
    try {
      const skip = page * paginationModel.pageSize;
      const params = new URLSearchParams({
        skip: String(skip),
        limit: String(paginationModel.pageSize),
      });
      if (search.trim() !== "") {
        params.append("search", search);
      }

      const response = await fetch(
        `${Conexion.url}/productos/listar_solo_para_mg/paginacion?${params}`,
        {
          method: "GET",
          headers: { "Content-Type": "application/json" },
        }
      );

      if (!response.ok) throw new Error(`Error HTTP: ${response.status}`);

      const result = await response.json();

      // Normalizar la respuesta (puede ser array directamente)
      let data;
      if (Array.isArray(result)) {
        data = result;
      } else if (result.data && Array.isArray(result.data)) {
        data = result.data;
      } else {
        data = result.data || result;
      }

      setProductos(data || []);

      // Calcular total estimado para la paginación
      if (data.length < paginationModel.pageSize) {
        setTotalProductos(skip + data.length);
      } else {
        // +1 para que el grid muestre el botón "siguiente" habilitado
        setTotalProductos(skip + data.length + 1);
      }
    } catch (error) {
      console.warn("No se pudieron cargar los productos:", error);
      setErrorCarga(true);
      Swal.fire({
        title: "❌ Error al cargar los datos",
        text: "Por favor, revise su conexión e intente nuevamente.",
        icon: "error",
        confirmButtonColor: "#808080",
        focusConfirm: true,
        customClass: {
          container: "swal-top",
        },
      });
    } finally {
      setCargando(false);
    }
  };

  // Carga inicial
  useEffect(() => {
    obtenerProductosPaginados(0, "");
  }, []);

  // Efecto para cambios de página o tamaño
  useEffect(() => {
    // Evitar doble carga en la primera ejecución
    if (paginationModel.page !== 0 || paginationModel.pageSize !== 12) {
      obtenerProductosPaginados(paginationModel.page, terminoBusqueda);
    }
  }, [paginationModel.page, paginationModel.pageSize]);

  // Enfocar input después de cargar
  useEffect(() => {
    if (!cargando && inputRef.current) {
      inputRef.current.focus();
    }
  }, [cargando]);

  // Manejadores de búsqueda (solo al presionar Enter)
  const handleChange = (e) => {
    setBusqueda(e.target.value);
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      realizarBusqueda();
    }
  };

  const realizarBusqueda = () => {
    setTerminoBusqueda(busqueda);
    setPaginationModel((prev) => ({ ...prev, page: 0 }));
    obtenerProductosPaginados(0, busqueda);
  };

  const handleClear = () => {
    setBusqueda("");
    setTerminoBusqueda("");
    setPaginationModel((prev) => ({ ...prev, page: 0 }));
    obtenerProductosPaginados(0, "");
    inputRef.current.focus();
  };

  // Selección de fila (opcional, puedes adaptarla según necesidad)
  const handleSelection = useCallback((selectionModel) => {
    setSelectedRows(selectionModel);
    // Aquí puedes agregar lógica si necesitas hacer algo al seleccionar
  }, []);

  const handlePaginationModelChange = (newModel) => {
    setPaginationModel(newModel);
  };

  return (
    <>
      <Banner />

      <Box className="container notranslate" translate="no">
        <Box>
          <Grid2
            container
            direction="column"
            sx={{ backgroundColor: "#ffffff", padding: 2 }}
          >
            <Grid2
              container
              spacing={2}
              sx={{
                alignItems: "center",
                justifyContent: "space-between",
                mb: 2,
                width: "100%"
              }}>
              {/* Bloque 1: Título */}
              <Grid2 sx={{ flexGrow: 1 }}>
                <h2 style={{ margin: 0, overflow: "hidden" }}>
                  <strong>PRODUCTOS MG</strong>
                </h2>
              </Grid2>

              {/* Bloque 2: Botones */}
              <Grid2 sx={{ flexGrow: 1 }}>
                <Grid2
                  container
                  spacing={2}
                  sx={{
                    justifyContent: "flex-end"
                  }}
                >
                  <Grid2>
                    <Button
                      title="Actualizar tabla productos"
                      aria-label="Actualizar tabla productos"
                      variant="outlined"
                      fullWidth
                      onClick={() =>
                        obtenerProductosPaginados(
                          paginationModel.page,
                          terminoBusqueda
                        )
                      }
                      disabled={cargando}
                      sx={{
                        color: "#1976d2",
                        borderColor: "#1976d2",
                        "&:hover": {
                          bgcolor: "#1976d222",
                          borderColor: "#115293",
                          color: "#115293",
                        },
                        whiteSpace: "normal",
                        wordBreak: "break-word",
                      }}
                    >
                      {cargando ? "Cargando..." : "Actualizar"}
                    </Button>
                  </Grid2>
                  <Grid2>
                    <BotonExcel
                      datos={productos}
                      disabled={cargando}
                    />
                  </Grid2>
                </Grid2>
              </Grid2>

              {/* Bloque 3: Buscador */}
              <Grid2 sx={{ flexGrow: 1 }}>
                <TextField
                  variant="outlined"
                  label="Buscar... (Enter para buscar)"
                  value={busqueda}
                  onChange={handleChange}
                  onKeyDown={handleKeyDown}
                  fullWidth
                  autoFocus
                  disabled={cargando}
                  inputRef={inputRef}
                  slotProps={{
                    input: {
                      endAdornment: busqueda && !cargando && (
                        <InputAdornment position="end">
                          <IconButton
                            aria-label="Limpiar búsqueda"
                            onClick={handleClear}
                            edge="end"
                          >
                            <GridCloseIcon />
                          </IconButton>
                        </InputAdornment>
                      ),
                    }
                  }}
                />
              </Grid2>
            </Grid2>

            <Grid2 sx={{ flexGrow: 1, marginBottom: 2, width: "100%", minWidth: 0 }}>
              <Box sx={{ width: "100%", minWidth: 0 }}>
                <DataGrid
                  rows={cargando ? [] : productos || []}
                  columns={columns}
                  localeText={esES.components.MuiDataGrid.defaultProps.localeText}
                  loading={cargando}
                  getRowId={(row) => row.ARTICULO}
                  paginationMode="server"
                  rowCount={totalProductos}
                  paginationModel={paginationModel}
                  onPaginationModelChange={handlePaginationModelChange}
                  pageSizeOptions={[12, 20, 30]}
                  onRowSelectionModelChange={(modelo, detalles) => handleSelection(idsSeleccion(modelo, detalles))}
                  rowSelectionModel={modeloSeleccion(selectedRows)}
                  sx={{
                    "& .MuiDataGrid-columnHeaderTitle": {
                      fontWeight: "bold",
                    },
                    "& .MuiDataGrid-root": {
                      display: "flex",
                      flexDirection: "column",
                    },
                  }}
                  slots={{
                    toolbar: GridToolbar,
                    noRowsOverlay: () => {
                      if (cargando) {
                        return (
                          <Box
                            sx={{
                              height: "400px",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              flexDirection: "column",
                              gap: 2,
                            }}
                          >
                            <CircularProgress size={40} />
                            <Typography
                              variant="h6"
                              sx={{ color: "#1976d2" }}
                            >
                              Cargando productos...
                            </Typography>
                          </Box>
                        );
                      }
                      if (errorCarga) {
                        return (
                          <Box
                            sx={{
                              height: "400px",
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
                            height: "400px",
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
                  autoHeight
                  disableVirtualization={true}
                  showToolbar />
              </Box>
            </Grid2>
          </Grid2>
        </Box>
      </Box>
    </>
  );
};

export default ProductosMG;
