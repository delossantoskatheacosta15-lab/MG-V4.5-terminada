"use client";

import Grid2 from "@mui/material/Grid";
import { GridCloseIcon, GridToolbar } from "@mui/x-data-grid";
import DataGrid from "@/app/components/tablas/DataGridRecordado";
import useEstadoRecordado from "@/app/hooks/useEstadoRecordado";
import useInforme from "@/app/hooks/useInforme";
import HoraDatos from "@/app/components/tablas/HoraDatos";
import { esES } from "@mui/x-data-grid/locales";
import Banner from "@/app/components/banner/Banner";
import { useEffect, useMemo, useState, useRef } from "react";
import {
  Box,
  IconButton,
  InputAdornment,
  TextField,
  Typography,
  CircularProgress,
  Button,
  Tooltip,
} from "@mui/material";
import { ordenarPorFechaDesc } from "@/app/utils/ordenarPorFecha";
import { useRouter } from "next/navigation"; // 👈 NUEVO: para navegación
import CloseIcon from "@mui/icons-material/Close";
import RefreshIcon from "@mui/icons-material/Refresh"; // 👈 NUEVO: ícono de la X

const columns = [
  { field: "PEDIDO", headerName: "N° PEDIDO", width: 180 },
  {
    field: "FECHA_PEDIDO",
    headerName: "FECHA",
    width: 200,
    valueFormatter: (value) => {
      if (!value) return "";
      const fecha = new Date(value);
      return fecha.toLocaleDateString("es-CO", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
      });
    },
  },
  { field: "ESTADO", headerName: "ESTADO", width: 130 },
];

const normalizarTexto = (texto) =>
  String(texto ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

const getPedidoRowId = (row) => row.PEDIDO || `${row.FECHA_PEDIDO}`;

const gridInitialState = {
  pagination: { paginationModel: { page: 0, pageSize: 12 } },
};

const gridSx = {
  "& .MuiDataGrid-columnHeaderTitle": { fontWeight: "bold" },
  "& .MuiDataGrid-root": { display: "flex", flexDirection: "column" },
};

function PedidosNoRowsOverlay({ loading, message, error }) {
  if (loading) {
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
        <Typography variant="h6" sx={{ color: "#546e7a" }}>
          Cargando pedidos...
        </Typography>
      </Box>
    );
  }

  if (!message) return null;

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
      <Typography
        variant="h6"
        color={error ? "error.main" : "text.primary"}
        sx={{
          fontWeight: "bold"
        }}
      >
        {message}
      </Typography>
    </Box>
  );
}

const gridSlots = {
  toolbar: GridToolbar,
  noRowsOverlay: PedidosNoRowsOverlay,
};

const PedidosSinArticulosMovil = () => {
  const router = useRouter(); // 👈 NUEVO: hook de navegación

  const [busqueda, setBusqueda] = useEstadoRecordado("busqueda", "");
  const {
    datos: pedidos,
    hora,
    cargando,
    error,
    actualizar: obtenerPedidos,
  } = useInforme("/pedidos/informes/auditoria_pedidos_sin_articulos_movil");
  const errorCarga = Boolean(error);
  const mensajeError = error
    ? `${error.message} Intente actualizar la tabla; si continúa, informe al equipo de sistemas.`
    : "";
  // Primera vez: no hay nada que mostrar mientras responde el servidor
  const sinDatosAun = cargando && !hora;
  const [gridLista, setGridLista] = useState(false);

  const inputRef = useRef(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setGridLista(true);
  }, []);

  // Enfocar el buscador cuando ya hay datos
  useEffect(() => {
    if (!sinDatosAun) inputRef.current?.focus();
  }, [sinDatosAun]);

  const pedidosFiltrados = useMemo(() => {
    const termino = normalizarTexto(busqueda.trim());
    if (!termino) return pedidos;
    return pedidos.filter((pedido) =>
      Object.values(pedido).some((valor) =>
        normalizarTexto(valor).includes(termino),
      ),
    );
  }, [busqueda, pedidos]);

  const handleChange = (e) => {
    setBusqueda(e.target.value);
  };

  const handleClear = () => {
    setBusqueda("");
    inputRef.current?.focus();
  };

  const getOverlayContent = () => {
    if (errorCarga) {
      return mensajeError || "Error de conexión. No se cargaron los datos.";
    }
    if (pedidos.length === 0) {
      return "Actualmente todo está OK";
    }
    if (pedidosFiltrados.length === 0) {
      return "No se encontraron resultados";
    }
    return null;
  };

  const overlayMessage = getOverlayContent();
  const gridSlotProps = useMemo(
    () => ({
      noRowsOverlay: {
        loading: sinDatosAun,
        message: overlayMessage,
        error: errorCarga,
      },
    }),
    [sinDatosAun, overlayMessage, errorCarga],
  );

  return (
    <>
      <Banner />

      <Box className="container">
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
                  <strong>PEDIDOS SIN ARTÍCULOS (MÓVIL)</strong>
                </h2>
                <HoraDatos hora={hora} cargando={cargando} error={error} />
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
                      title="Actualizar tabla"
                      aria-label="Actualizar tabla"
                      variant="contained"
                      startIcon={<RefreshIcon />}
                      color="neutro"
                      fullWidth
                      onClick={obtenerPedidos}
                      disabled={cargando}
                      sx={{
                        whiteSpace: "normal",
                        wordBreak: "break-word",
                      }}
                    >
                      {cargando ? "Cargando..." : "Actualizar"}
                    </Button>
                  </Grid2>

                  {/* 👇 BOTÓN DE LA "X" AGREGADO */}
                  <Grid2 sx={{ display: "flex", justifyContent: "flex-end" }}>
                    <Tooltip title="Informes y procesos">
                      <IconButton
                        onClick={() => router.push("/start?abrirModal=guias")}
                        sx={{
                          color: "#b71c1c",
                          "&:hover": {
                            backgroundColor: "rgba(182, 15, 15, 0.747)",
                            transform: "scale(1.1)",
                          },
                          transition: "all 0.2s ease",
                        }}
                        size="small"
                      >
                        <CloseIcon />
                      </IconButton>
                    </Tooltip>
                  </Grid2>
                </Grid2>
              </Grid2>

              {/* Bloque 3: Buscador */}
              <Grid2 sx={{ flexGrow: 1 }}>
                <TextField
                  variant="outlined"
                  label="Buscar..."
                  value={busqueda}
                  onChange={handleChange}
                  fullWidth
                  autoFocus
                  disabled={sinDatosAun}
                  inputRef={inputRef}
                  size="small"
                  slotProps={{
                    input: {
                      endAdornment: busqueda && !sinDatosAun && (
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

            <Grid2 sx={{ flexGrow: 1, marginBottom: 2, width: "100%" }}>
              {/* Contenedor con altura mínima para garantizar visibilidad del overlay */}
              <Box sx={{ width: "100%", minHeight: "400px" }}>
                {gridLista && (
                  <DataGrid
                    rows={ordenarPorFechaDesc(pedidosFiltrados, "FECHA_PEDIDO")}
                    columns={columns}
                    localeText={esES.components.MuiDataGrid.defaultProps.localeText}
                    getRowId={getPedidoRowId}
                    initialState={gridInitialState}
                    pageSizeOptions={[12, 20, 30]}
                    sx={gridSx}
                    slots={gridSlots}
                    slotProps={gridSlotProps}
                  />
                )}
              </Box>
            </Grid2>
          </Grid2>
        </Box>
      </Box>
    </>
  );
};

export default PedidosSinArticulosMovil;
