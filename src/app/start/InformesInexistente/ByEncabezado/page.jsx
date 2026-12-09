"use client";

import { Conexion } from "@/conexion";
import Grid2 from "@mui/material/Grid";
import { GridCloseIcon, GridToolbar } from "@mui/x-data-grid";
import DataGrid from "@/app/components/tablas/DataGridRecordado";
import useEstadoRecordado from "@/app/hooks/useEstadoRecordado";
import { esES } from "@mui/x-data-grid/locales";
import Banner from "@/app/components/banner/Banner";
import { useCallback, useEffect, useMemo, useState, useRef } from "react";
import {
  Alert,
  Box,
  IconButton,
  InputAdornment,
  TextField,
  Typography,
  Button,
  Tooltip,
  NoSsr,
} from "@mui/material";
import { useRouter } from "next/navigation";
import CloseIcon from "@mui/icons-material/Close";
import { ordenarPorFechaDesc } from "@/app/utils/ordenarPorFecha";

const columns = [
  { field: "NUMPED", headerName: "N° PEDIDO", width: 150 },
  {
    field: "FECHA",
    headerName: "FECHA",
    width: 180,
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
  { field: "FKId_clientes", headerName: "CLIENTE", width: 150 },
  {
    field: "EXISTE_EN_SQL",
    headerName: "EXISTE EN SQL",
    width: 150,
    valueFormatter: (value) => (value ? "Sí" : "No"),
    cellClassName: (params) => (params.value ? "existe-si" : "existe-no"),
  },
];

const normalizarTexto = (texto) =>
  String(texto ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

const MensajeSinPedidos = ({ loading, message, error }) => {
  const texto = loading ? "Consultando pedidos…" : message;
  if (!texto) return null;

  return (
    <Box
      role={loading ? "status" : undefined}
      aria-live={loading ? "polite" : undefined}
      sx={{
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      <Typography
        variant="body1"
        color={error ? "error.main" : "text.secondary"}
        sx={{
          fontWeight: loading ? 400 : 600
        }}
      >
        {texto}
      </Typography>
    </Box>
  );
};

const getPedidoRowId = (row) =>
  row.NUMPED || `${row.FECHA}-${row.FKId_clientes}`;

const gridInitialState = {
  pagination: {
    paginationModel: { page: 0, pageSize: 12 },
  },
};

const gridSx = {
  "& .MuiDataGrid-columnHeaderTitle": { fontWeight: "bold" },
  "& .MuiDataGrid-root": { display: "flex", flexDirection: "column" },
  "& .MuiDataGrid-columnHeaders": { backgroundColor: "#f5f7fa" },
  "& .existe-si": { color: "green", fontWeight: "bold" },
  "& .existe-no": { color: "red", fontWeight: "bold" },
};

const gridSlots = {
  toolbar: GridToolbar,
  noRowsOverlay: MensajeSinPedidos,
};

let solicitudPedidosEnCurso = null;

const solicitarPedidosAuditoria = () => {
  if (!solicitudPedidosEnCurso) {
    solicitudPedidosEnCurso = fetch(
      "/internal-api/pedidos/informes/auditoria_pedidos_sin_subir_movil",
      { method: "GET" },
    )
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(`El servidor respondió HTTP ${response.status}.`);
        }
        return response.json();
      })
      .finally(() => {
        solicitudPedidosEnCurso = null;
      });
  }

  return solicitudPedidosEnCurso;
};

const PedidosSinSubirMovil = () => {
  const router = useRouter(); // 👈 NUEVO

  const [busqueda, setBusqueda] = useEstadoRecordado("busqueda", "");
  const [busquedaAplicada, setBusquedaAplicada] = useState("");
  const [pedidos, setPedidos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState(false);
  const [mensajeError, setMensajeError] = useState("");

  const inputRef = useRef(null);
  const montadoRef = useRef(false);
  const idSolicitudRef = useRef(0);

  const obtenerPedidos = useCallback(async () => {
    if (!montadoRef.current) return;
    const idSolicitud = ++idSolicitudRef.current;
    setCargando(true);
    setErrorCarga(false);
    setMensajeError("");
    try {
      const result = await solicitarPedidosAuditoria();
      if (!montadoRef.current || idSolicitud !== idSolicitudRef.current) return;

      let data = [];
      if (Array.isArray(result)) {
        data = result;
      } else if (result?.data && Array.isArray(result.data)) {
        data = result.data;
      } else if (result && typeof result === "object") {
        const possibleArray = Object.values(result).find(Array.isArray);
        data = possibleArray || [];
      } else {
        data = [];
      }

      setPedidos(data);
    } catch (error) {
      if (!montadoRef.current || idSolicitud !== idSolicitudRef.current) return;
      // Evita que el overlay de errores de Next.js trate un fallo HTTP
      // controlado como una excepción de desarrollo no manejada.
      console.warn("No se pudieron cargar los pedidos:", error.message);
      setErrorCarga(true);
      setMensajeError(
        `${error.message} Intente actualizar la tabla; si continúa, informe al equipo de sistemas.`,
      );
    } finally {
      if (montadoRef.current && idSolicitud === idSolicitudRef.current) {
        setCargando(false);
      }
    }
  }, []);

  useEffect(() => {
    montadoRef.current = true;
    obtenerPedidos();

    return () => {
      montadoRef.current = false;
      idSolicitudRef.current += 1;
    };
  }, [obtenerPedidos]);

  useEffect(() => {
    if (!cargando && inputRef.current) {
      inputRef.current.focus();
    }
  }, [cargando]);

  useEffect(() => {
    const timer = setTimeout(() => setBusquedaAplicada(busqueda), 250);
    return () => clearTimeout(timer);
  }, [busqueda]);

  const pedidosFiltrados = useMemo(() => {
    const termino = normalizarTexto(busquedaAplicada.trim());
    if (!termino) return pedidos;

    return pedidos.filter((pedido) =>
      Object.values(pedido).some((valor) =>
        normalizarTexto(valor).includes(termino),
      ),
    );
  }, [busquedaAplicada, pedidos]);

  const handleChange = (e) => {
    setBusqueda(e.target.value);
  };

  const handleClear = () => {
    setBusqueda("");
    inputRef.current?.focus();
  };

  const getOverlayContent = () => {
    if (errorCarga) {
      return { mensaje: mensajeError || "No se pudieron cargar los pedidos." };
    }
    if (pedidos.length === 0) {
      return { mensaje: "No hay pedidos pendientes. Todo está al día." };
    }
    if (pedidosFiltrados.length === 0) {
      return { mensaje: "No se encontraron pedidos para esta búsqueda." };
    }
    return null;
  };

  const overlay = getOverlayContent();
  const gridSlotProps = useMemo(
    () => ({
      noRowsOverlay: {
        loading: cargando && pedidos.length === 0,
        message: overlay?.mensaje,
        error: errorCarga,
      },
    }),
    [cargando, pedidos.length, overlay?.mensaje, errorCarga],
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
              <Grid2 sx={{ flexGrow: 1 }}>
                <h2 style={{ margin: 0, overflow: "hidden" }}>
                  <strong>PEDIDOS SIN SUBIR A MÓVIL</strong>
                </h2>
              </Grid2>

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
                      variant="outlined"
                      fullWidth
                      onClick={obtenerPedidos}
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
                      {cargando ? "CARGANDO..." : "Actualizar"}
                    </Button>
                  </Grid2>

                  {/* 👇 NUEVO BOTÓN DE LA X */}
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

              <Grid2 sx={{ flexGrow: 1 }}>
                <TextField
                  variant="outlined"
                  label="Buscar..."
                  placeholder="Pedido, cliente o estado"
                  value={busqueda}
                  onChange={handleChange}
                  fullWidth
                  autoFocus
                  inputRef={inputRef}
                  size="small"
                  slotProps={{
                    input: {
                      endAdornment: busqueda && (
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
              <Box sx={{ width: "100%", minHeight: "400px" }}>
                {errorCarga && pedidos.length > 0 && (
                  <Alert severity="warning" sx={{ mb: 1 }}>
                    No se pudo actualizar la información. Se conservan los
                    últimos datos cargados. {mensajeError}
                  </Alert>
                )}
                <NoSsr
                  fallback={
                    <Box
                      role="status"
                      aria-live="polite"
                      sx={{
                        minHeight: 400,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <Typography variant="body1" sx={{
                        color: "text.secondary"
                      }}>
                        Consultando pedidos…
                      </Typography>
                    </Box>
                  }
                >
                  <DataGrid
                    rows={ordenarPorFechaDesc(pedidosFiltrados, "FECHA")}
                    columns={columns}
                    getRowId={getPedidoRowId}
                    initialState={gridInitialState}
                    pageSizeOptions={[12, 20, 30]}
                    localeText={esES.components.MuiDataGrid.defaultProps.localeText}
                    sx={gridSx}
                    slots={gridSlots}
                    slotProps={gridSlotProps}
                  />
                </NoSsr>
              </Box>
            </Grid2>
          </Grid2>
        </Box>
      </Box>
    </>
  );
};

export default PedidosSinSubirMovil;
