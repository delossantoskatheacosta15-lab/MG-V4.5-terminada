"use client";

import Swal from "sweetalert2";
import { Conexion } from "@/conexion";
import Grid from "@mui/material/Grid";
import { useRef, useState } from "react";
import { GridClearIcon } from "@mui/x-data-grid";
import DataGrid from "@/app/components/tablas/DataGridRecordado";
import CheckIcon from "@mui/icons-material/Check";
import BannerInvitados from "../bannerInvitados/BannerInvitados";
import {
  Autocomplete,
  Box,
  IconButton,
  TextField,
  useMediaQuery,
  useTheme,
  LinearProgress,
  Typography,
  InputAdornment,
} from "@mui/material";

const columns = [
  { field: "ARTICULO", headerName: "COD", width: 130 },
  { field: "DESCRIPCION", headerName: "REFERENCIA", width: 700 },
  { field: "SUBLINEA", headerName: "SUBLINEA", width: 200 },
  {
    field: "TOTAL_DISP",
    headerName: "DISP-MG",
    width: 130,
    valueFormatter: (value) => {
      const disponible = Number(value).toFixed(0);
      return `${parseFloat(disponible).toLocaleString("es-CO", { useGrouping: "always" })}`;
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
    headerName: "IVA",
    width: 100,
    valueFormatter: (value) => {
      const impuesto = Number(value).toFixed(1);
      return `${parseFloat(impuesto).toLocaleString("es-CO", { useGrouping: "always" })}`;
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
    headerName: "D1",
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
  { field: "UNIDAD_EMPAQUE", headerName: "EMP", width: 110 },
];

const BuscarReferencia = () => {
  const [value, setValue] = useState(0);
  const [criterio, setCriterio] = useState("CODIGO");
  const [productos, setProductos] = useState([]);
  const [cargandoArticulos, setCargandoArticulos] = useState(false);
  const [errorConexionProductos, setErrorConexionProductos] = useState(false);
  const [valorBusqueda, setValorBusqueda] = useState("");
  const [seleccionarArticulo, setSeleccionarArticulo] = useState("");
  const [errorCriterio, setErrorCriterio] = useState(false);
  const [errorBusqueda, setErrorBusqueda] = useState(false);
  const theme = useTheme();
  const isSmallScreen = useMediaQuery(theme.breakpoints.down("sm"));
  const textFieldRef = useRef(null);

  const options = [{ label: "CODIGO" }, { label: "REFERENCIA" }];

  const handleCriterioChange = (event, newValue) => {
    setCriterio(newValue?.label || "");
    if (newValue) {
      textFieldRef.current.focus();
    }
  };

  const handleValorChange = (event) => {
    setValorBusqueda(event.target.value);
  };

  // ESTA FUNCION HACE CONJUNTO CON LA SIGUIENTE DE ABAJO PARA QUE ESA FUNCIONE BIEN
  const quitarTildes = (texto) =>
    texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "");

  const consultarArticulo = async () => {
    if (!criterio) {
      setErrorCriterio(true);
    } else {
      setErrorCriterio(false);
    }

    if (!valorBusqueda.trim()) {
      setErrorBusqueda(true);
      return;
    } else {
      setErrorBusqueda(false);
    }

    setCargandoArticulos(true);
    setErrorConexionProductos(false); // reset antes de la búsqueda

    try {
      // Si es búsqueda por REFERENCIA, traemos todos y filtramos localmente
      if (criterio === "REFERENCIA") {
        const response = await fetch("/api/productos/listar_solo_para_mg", {
          method: "GET",
          headers: { "Content-Type": "application/json" },
        });

        if (!response.ok) throw new Error("Error en la carga de productos");

        const todosLosProductos = await response.json();
        const palabras = quitarTildes(valorBusqueda.toLowerCase())
          .split(" ")
          .filter(Boolean);

        const productosFiltrados = todosLosProductos.filter((producto) => {
          const texto = quitarTildes(
            `${producto.ARTICULO || ""} ${
              producto.DESCRIPCION || ""
            }`.toLowerCase()
          );
          return palabras.every((palabra) => texto.includes(palabra));
        });

        setProductos(productosFiltrados);

        if (productosFiltrados.length > 0) {
          setSeleccionarArticulo(productosFiltrados[0]);
          setValue(0);
          //Evitar dejar console.log() en produccion
          //console.log("Referencia encontrada...");
        } else {
          setSeleccionarArticulo("");
          setValue(0);
          Swal.fire({
            icon: "warning",
            title: "La referencia solicitada no existe.",
            text: "Por favor, intente nuevamente.",
            confirmButtonColor: "#808080",
            focusConfirm: true, // El foco inicial en "Confirmar"
            // Esto asegura que el Swal quede encima de los modales
            customClass: { container: "swal-top" },
          });
        }
      } else {
        // Búsqueda por CÓDIGO (búsqueda directa al backend)
        const endpoint = `/api/productos/${valorBusqueda}`;
        const response = await fetch(endpoint, {
          method: "GET",
          headers: { "Content-Type": "application/json" },
        });

        if (response.status === 404) {
          // caso explícito: producto no existe
          setProductos([]);
          setSeleccionarArticulo("");
          setValue(0);
          Swal.fire({
            icon: "warning",
            title: "El código solicitado no existe.",
            text: "Por favor, intente nuevamente.",
            confirmButtonColor: "#808080",
            focusConfirm: true,
            customClass: { container: "swal-top" },
          });
          return; // evitamos ir al catch
        }

        if (!response.ok) {
          throw new Error(`Error en la búsqueda (${response.status})`);
        }

        const datos = await response.json();
        setProductos(datos);

        if (datos.length > 0) {
          setSeleccionarArticulo(datos[0]);
          setValue(0);
        } else {
          // por si acaso el backend devuelve 200 con []
          setSeleccionarArticulo("");
          Swal.fire({
            icon: "warning",
            title: "El código solicitado no existe.",
            text: "Por favor, intente nuevamente.",
            confirmButtonColor: "#808080",
            focusConfirm: true,
            customClass: { container: "swal-top" },
          });
        }
      }
    } catch (error) {
      setProductos([]);
      setErrorConexionProductos(true);
      Swal.fire({
        icon: "error",
        title: "❌ Error al cargar los artículos",
        text: "Por favor, revise su conexión e intente nuevamente.",
        confirmButtonColor: "#808080",
        focusConfirm: true,
        customClass: { container: "swal-top" },
      });
      setSeleccionarArticulo("");
    } finally {
      setCargandoArticulos(false);
    }
  };

  const handleKeyPress = (event) => {
    if (event.key === "Enter") {
      consultarArticulo();
    }
  };

  const handleRowClick = (params) => {
    setSeleccionarArticulo(params.row);
  };

  return (
    <>
      <BannerInvitados />

      <Box className="container">
        <Box>
          {/* BODY COMPLETO */}
          <Grid
            container
            direction="column"
            sx={{ bgcolor: "#ffffff", padding: 2 }}
          >
            {/* PANEL SUPERIOR DEL TITULO Y CAMPOS DE ENTRADA */}
            <Box
              sx={{
                display: "flex",
                flexDirection: { xs: "column", md: "row" },
                alignItems: "center",
                justifyContent: "flex-start",
                width: "100%",
                gap: 1,
                mb: 2,
              }}
            >
              {/* LADO IZQUIERDO */}
              <Box
                sx={{
                  display: "flex",
                  flexDirection: { xs: "column", md: "row" },
                  alignItems: { xs: "flex-start", md: "center" },
                  justifyContent: "flex-start",
                  gap: 1,
                  width: "100%",
                }}
              >
                {/* TITULO */}
                <Box
                  sx={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "flex-start",
                  }}
                >
                  {/* Título */}
                  <h2 style={{ margin: 0, whiteSpace: "nowrap" }}>
                    <strong>Buscar por</strong>
                  </h2>
                </Box>

                {/* CAMPOS Y BOTON */}
                <Box
                  sx={{
                    display: "flex",
                    flexDirection: { xs: "column", sm: "row", md: "row" },
                    alignItems: "center",
                    gap: 1,
                    width: "100%",
                  }}
                >
                  <Autocomplete
                    id="size-small-outlined"
                    size="small"
                    disablePortal
                    options={options}
                    value={criterio}
                    onChange={handleCriterioChange}
                    fullWidth
                    renderInput={(params) => (
                      <TextField
                        {...params}
                        label="Criterio de Busqueda"
                        variant="outlined"
                        fullWidth
                        error={errorCriterio}
                        helperText={
                          errorCriterio ? "El criterio es requerido" : ""
                        }
                      />
                    )}
                    sx={{
                      minWidth: { xs: "100%", sm: "40%", md: 190 },
                      maxWidth: { xs: "100%", sm: "40%", md: 190 },
                    }}
                  />

                  {/* BUSCADOR Y BOTON */}
                  <Box
                    sx={{
                      display: "flex",
                      flexDirection: { xs: "column", sm: "row", md: "row" },
                      alignItems: "center",
                      width: "100%",
                    }}
                  >
                    <TextField
                      inputRef={textFieldRef}
                      size="small"
                      label="Buscar..."
                      value={valorBusqueda}
                      onChange={handleValorChange}
                      onKeyPress={handleKeyPress}
                      error={errorBusqueda}
                      helperText={
                        errorBusqueda ? "Este valor es requerido" : ""
                      }
                      fullWidth
                      sx={{
                        minWidth: { xs: "100%", sm: "45%", md: 200 },
                        maxWidth: { xs: "100%", sm: "100%", md: 220 },
                      }}
                      slotProps={{
                        input: {
                          endAdornment: (
                            <>
                              {valorBusqueda && (
                                <InputAdornment position="end">
                                  <IconButton
                                    onClick={() => {
                                      setValorBusqueda("");
                                      setProductos([]);
                                      setSeleccionarArticulo("");
                                      setValue(0); // Reiniciar pestaña
                                      textFieldRef.current?.focus(); // Devuelve el foco
                                    }}
                                    size="small"
                                  >
                                    <GridClearIcon />
                                  </IconButton>
                                </InputAdornment>
                              )}
                            </>
                          ),
                        }
                      }}
                    />

                    {/* Botón de búsqueda */}
                    <IconButton
                      title="Buscar artículo"
                      aria-label="Buscar artículo"
                      onClick={consultarArticulo}
                    >
                      <CheckIcon sx={{ fontSize: 45 }} color="success" />
                    </IconButton>
                  </Box>
                </Box>
              </Box>

              {/* LADO DERECHO */}
              <Box
                sx={{
                  display: "flex",
                  flexDirection: { xs: "column", sm: "row", md: "row" },
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 1,
                  width: "100%",
                }}
              >
                <Box
                  sx={{
                    flexGrow: 1,
                    display: "flex",
                    justifyContent: "center",
                  }}
                >
                  <h3 style={{ margin: 0, color: "#db2093" }}>
                    {seleccionarArticulo.ARTICULO} -{" "}
                    {seleccionarArticulo.DESCRIPCION}
                  </h3>
                </Box>
              </Box>
            </Box>

            {/* ---------------------------------------------------------------------------------------------------------------------------------------------- */}
            {/* PARTE DE ABAJO. LA TABLA */}

            <Grid sx={{ width: "100%" }}>
              <Box sx={{ width: "100%" }}>
                <Box
                  value={value}
                  index={0}
                  dir={theme.direction}
                  sx={{ borderBottom: 1, borderColor: "divider" }}
                >
                  {cargandoArticulos ? (
                    <Box sx={{ width: "100%" }}>
                      <LinearProgress />
                    </Box>
                  ) : (
                    <DataGrid
                      rows={productos}
                      columns={columns}
                      pageSizeOptions={[12, 20, 30]}
                      getRowId={(row) => row.ARTICULO}
                      onRowClick={handleRowClick}
                      initialState={{
                        pagination: {
                          paginationModel: { page: 0, pageSize: 12 },
                        },
                      }}
                      sx={{
                        "& .MuiDataGrid-columnHeaderTitle": {
                          fontWeight: "bold",
                        },
                      }}
                      slots={{
                        noRowsOverlay: () =>
                          errorConexionProductos ? (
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
                              Error de conexión. No se cargaron los datos del
                              artículo.
                            </Box>
                          ) : (
                            <Box
                              sx={{
                                height: "100%",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                fontSize: "1rem",
                                color: "#808080",
                              }}
                            >
                              <h2>No hay artículos seleccionados.</h2>
                            </Box>
                          ),
                      }}
                    />
                  )}
                </Box>
              </Box>
            </Grid>
          </Grid>
        </Box>
      </Box>
    </>
  );
};

export default BuscarReferencia;
