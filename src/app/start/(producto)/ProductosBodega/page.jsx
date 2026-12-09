"use client";

import { Conexion } from "@/conexion";
import Grid2 from "@mui/material/Grid";
import { GridCloseIcon, GridToolbar } from "@mui/x-data-grid";
import DataGrid from "@/app/components/tablas/DataGridRecordado";
import { esES } from "@mui/x-data-grid/locales";
import Banner from "@/app/components/banner/Banner";
import { useEffect, useState, useRef } from "react";
import {
  Box,
  IconButton,
  InputAdornment,
  TextField,
  Typography,
  CircularProgress,
  Button,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
} from "@mui/material";
import Swal from "sweetalert2";

const columns = [
  { field: "ARTICULO", headerName: "CÓDIGO", width: 130 },
  { field: "DESCRIPCION", headerName: "REFERENCIA", width: 700 },
  { field: "SUBLINEA", headerName: "SUBLINEA", width: 200 },
  {
    field: "TOTAL_DISP",
    headerName: "DISPONIBLE",
    width: 130,
    valueFormatter: (value) => {
      const dispo = Number(value).toFixed(0);
      return `${parseFloat(dispo).toLocaleString("es-CO", { useGrouping: "always" })}`;
    },
    type: "number",
  },
  {
    field: "EXIST_REAL",
    headerName: "EXISTENCIAS",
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
      const iva = Number(value).toFixed(1);
      return `${parseFloat(iva).toLocaleString("es-CO", { useGrouping: "always" })}`;
    },
    type: "number",
  },
  {
    field: "PRECIOMASIVA",
    headerName: "PRECIO MAYORISTA",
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

const ProductosPorBodega = () => {
  const [bodega, setBodega] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [terminoBusqueda, setTerminoBusqueda] = useState("");
  const [productos, setProductos] = useState([]);
  const [cargando, setCargando] = useState(false);
  const [errorCarga, setErrorCarga] = useState(false);
  const [totalProductos, setTotalProductos] = useState(0);
  const [paginationModel, setPaginationModel] = useState({
    page: 0,
    pageSize: 12,
  });

  const inputRef = useRef(null);
  const requestRef = useRef(null);

  const obtenerProductosPaginados = async (page = 0, search = "") => {
    if (!bodega) return;
    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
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
        `${Conexion.url}/productos/listar_paginacion/${bodega}?${params}`,
        {
          method: "GET",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
        }
      );

      if (!response.ok) throw new Error(`Error HTTP: ${response.status}`);

      const result = await response.json();

      let data = [];
      if (Array.isArray(result)) {
        data = result;
      } else if (result?.data && Array.isArray(result.data)) {
        data = result.data;
      } else if (result && typeof result === "object") {
        data = result.data || result;
        if (!Array.isArray(data)) data = [];
      }

      setProductos(data);

      if (data.length < paginationModel.pageSize) {
        setTotalProductos(skip + data.length);
      } else {
        setTotalProductos(skip + data.length + 1);
      }
    } catch (error) {
      if (error.name === "AbortError") return;
      console.error("❌ Error al cargar datos:", error);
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
      if (requestRef.current === controller) {
        requestRef.current = null;
        setCargando(false);
      }
    }
  };

  useEffect(() => () => requestRef.current?.abort(), []);

  useEffect(() => {
    if (!bodega) {
      return;
    }
    setPaginationModel((prev) =>
      prev.page === 0 ? prev : { ...prev, page: 0 }
    );
    setTerminoBusqueda("");
    setBusqueda("");
    obtenerProductosPaginados(0, "");
  }, [bodega]);

  useEffect(() => {
    if (paginationModel.page !== 0 || paginationModel.pageSize !== 12) {
      obtenerProductosPaginados(paginationModel.page, terminoBusqueda);
    }
  }, [paginationModel.page, paginationModel.pageSize]);

  useEffect(() => {
    if (!cargando && inputRef.current) {
      inputRef.current.focus();
    }
  }, [cargando]);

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

  const handlePaginationModelChange = (newModel) => {
    if (
      newModel.page === paginationModel.page &&
      newModel.pageSize === paginationModel.pageSize
    ) {
      return;
    }
    setPaginationModel(newModel);
  };

  const handleBodegaChange = (event) => {
    setBodega(event.target.value);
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
            {/* Primera fila: selector de bodega, botones y buscador */}
            <Grid2
              container
              spacing={2}
              sx={{
                alignItems: "center",
                justifyContent: "space-between",
                mb: 1,
                width: "100%"
              }}>
              {/* Selector de bodega (izquierda) */}
              <Grid2 sx={{ flexGrow: 1 }}>
                <FormControl
                  fullWidth
                  variant="outlined"
                  size="small"
                >
                  <InputLabel id="bodega-select-label" shrink>
                    Bodega
                  </InputLabel>
                  <Select
                    labelId="bodega-select-label"
                    value={bodega}
                    onChange={handleBodegaChange}
                    label="Bodega"
                    disabled={cargando}
                    displayEmpty
                    renderValue={(valorSeleccionado) =>
                      valorSeleccionado
                        ? `Bodega ${valorSeleccionado}`
                        : "Selecciona una bodega"
                    }
                  >
                    {[1, 2].map((num) => (
                      <MenuItem
                        key={num}
                        value={num.toString()}
                      >
                        Bodega {num}
                      </MenuItem>
                    ))}
                  </Select>
                </FormControl>
              </Grid2>

              {/* Botones (centro-derecha) */}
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
                  <Grid2></Grid2>
                </Grid2>
              </Grid2>

              {/* Buscador (derecha) */}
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
                  size="small"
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

            {/* Segunda fila: título debajo del selector */}
            <Grid2 sx={{ mb: 2 }}>
              <Typography
                variant="h5"
                component="h2"
                sx={{ fontWeight: "bold" }}
              >
                {bodega
                  ? `Productos de la bodega ${bodega}`
                  : "Productos por bodega"}
              </Typography>
            </Grid2>

            {/* Tabla */}
            <Grid2 sx={{ flexGrow: 1, marginBottom: 2, width: "100%" }}>
              <Box sx={{ width: "100%" }}>
                {!bodega ? (
                  <Box
                    sx={{
                      minHeight: 220,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      color: "text.secondary",
                      border: "1px solid",
                      borderColor: "divider",
                      borderRadius: 1,
                    }}
                  >
                    Selecciona una bodega para ver sus productos
                  </Box>
                ) : (
                  <DataGrid
                    rows={cargando ? [] : productos}
                    columns={columns}
                    localeText={esES.components.MuiDataGrid.defaultProps.localeText}
                    loading={cargando}
                    getRowId={(row) => row.ARTICULO}
                    paginationMode="server"
                    rowCount={totalProductos}
                    paginationModel={paginationModel}
                    onPaginationModelChange={handlePaginationModelChange}
                    pageSizeOptions={[12, 20, 30]}
                    disableRowSelectionOnClick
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
                )}
              </Box>
            </Grid2>
          </Grid2>
        </Box>
      </Box>
    </>
  );
};

export default ProductosPorBodega;
