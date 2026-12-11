"use client";

import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  Box,
  Typography,
  TextField,
  IconButton,
  InputAdornment,
  Button,
  Grid as Grid2,
  Chip,
  CircularProgress,
  useMediaQuery,
  useTheme,
  Paper,
  Divider,
  Tooltip,
  Snackbar,
  Alert,
  Popover,
  MenuList,
  MenuItem,
  Skeleton,
} from "@mui/material";
import DataGrid from "@/app/components/tablas/DataGridRecordado";
import useEstadoRecordado from "@/app/hooks/useEstadoRecordado";
import CheckIcon from "@mui/icons-material/Check";
import CachedIcon from "@mui/icons-material/Cached";

import HighlightOffIcon from "@mui/icons-material/HighlightOff";
import FilterAltIcon from "@mui/icons-material/FilterAlt";
import ArrowDropDownIcon from "@mui/icons-material/ArrowDropDown";
import ClearIcon from "@mui/icons-material/Clear";
import CloseIcon from "@mui/icons-material/Close";
import AttachMoneyIcon from "@mui/icons-material/AttachMoney";
import InfoIcon from "@mui/icons-material/Info";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import ErrorIcon from "@mui/icons-material/Error";
import VisibilityIcon from "@mui/icons-material/Visibility";
import Banner from "@/app/components/banner/Banner";
import ModalDetalleCartera from "@/app/components/modals/Cartera/ModalDetalleCartera";
import ConfirmarAutorizacionModal from "@/app/components/modals/Cartera/ConfirmarAutorizacionModal";
import PedidosModal from "@/app/components/modals/Cartera/PedidosModal";
import { useAuth } from "@/context/authContext";

// ------------------------------------------------------------
// CONSTANTES DE COLORES
// ------------------------------------------------------------
const COLORS = {
  primary: "#d32f2f",
  primaryDark: "#b71c1c",
  success: "#00796b",
  error: "#d32f2f",
  warning: "#ed6c02",
  info: "#0288d1",
  grey: "#9e9e9e",
  lightGrey: "#f5f5f5",
  borderGrey: "#e0e0e0",
  textDark: "#000",
  textLight: "#424242",
};

// ------------------------------------------------------------
// FUNCIONES AUXILIARES
// ------------------------------------------------------------
const formatearMoneda = (valor) => {
  if (typeof valor !== "number" || isNaN(valor)) return "0";
  return new Intl.NumberFormat("es-CO", {
    style: "decimal",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(valor);
};

const formatDate = (dateString) => {
  if (!dateString) return "";
  try {
    const date = new Date(dateString);
    const day = String(date.getDate()).padStart(2, "0");
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const year = String(date.getFullYear()).slice(-2);
    return `${day}/${month}/${year}`;
  } catch {
    return dateString;
  }
};

const formatDateTime = (dateString) => {
  if (!dateString) return "";
  try {
    const date = new Date(dateString);
    return date.toLocaleDateString("es-CO", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
  } catch {
    return dateString;
  }
};

const quitarTildes = (texto) =>
  texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "");

// ------------------------------------------------------------
// RENDERIZADORES DE CELDAS
// ------------------------------------------------------------
function ChipRenderer(params) {
  const { value, field } = params;
  const esMoroso = field === "M" && value === "S";
  const esInactivo = field === "A" && value === "N";
  const esAutorizado = field === "AUT" && value === "S";

  let color = "";
  let icon = null;

  if (esAutorizado) {
    color = COLORS.success;
    icon = <CheckIcon sx={{ fontSize: "0.8rem", mr: 0.3 }} />;
  } else if (esMoroso || esInactivo) {
    color = COLORS.error;
  }

  return (
    <Chip
      label={value}
      size="small"
      icon={icon}
      sx={{
        backgroundColor: color ? `${color}22` : undefined,
        color: color || "inherit",
        fontWeight: "bold",
        minWidth: 30,
        height: 24,
        fontSize: { xs: "0.7rem", sm: "0.75rem", md: "0.8rem" },
        "& .MuiChip-label": {
          padding: { xs: "0 4px", sm: "0 6px", md: "0 8px" },
        },
      }}
    />
  );
}

function ObservacionesRenderer(params) {
  const contenido = (
    <Typography
      variant="body2"
      sx={{
        fontSize: { xs: "0.7rem", sm: "0.75rem", md: "0.8rem" },
        whiteSpace: "normal",
        wordBreak: "break-word",
        color: params.value === "RETENIDO" ? COLORS.error : "inherit",
        fontWeight: params.value === "RETENIDO" ? "bold" : "normal",
      }}
    >
      {params.value}
    </Typography>
  );
  if (params.value?.length > 15) {
    return (
      <Tooltip
        title={params.value}
        arrow
      >
        <Box sx={{ width: "100%" }}>{contenido}</Box>
      </Tooltip>
    );
  }
  return contenido;
}

function AutorizaRenderer(params) {
  const nombre = params.value || "Pendiente";

  return (
    <Tooltip title={nombre} arrow enterDelay={500} placement="top">
      <Typography
        variant="body2"
        noWrap
        sx={{
          width: "100%",
          fontSize: { xs: "0.7rem", sm: "0.75rem", md: "0.8rem" },
          fontWeight: params.value ? "bold" : "normal",
          color: params.value ? COLORS.success : COLORS.grey,
          fontStyle: params.value ? "normal" : "italic",
        }}
      >
        {nombre}
      </Typography>
    </Tooltip>
  );
}

function ClienteRenderer(params) {
  return (
    <Box
      sx={{
        display: "flex",
        alignItems: "center",
        gap: 0.5,
        cursor: "pointer",
        "&:hover": { color: COLORS.error, textDecoration: "underline" },
        "&:hover .cliente-visibility-icon": { opacity: 1 },
      }}
    >
      <Typography
        variant="body2"
        sx={{ fontSize: "inherit" }}
      >
        {params.value}
      </Typography>
      <VisibilityIcon
        className="cliente-visibility-icon"
        sx={{
          fontSize: "0.9rem",
          color: COLORS.error,
          opacity: 0,
          transition: "opacity 0.15s ease",
        }}
      />
    </Box>
  );
}

const createAutorizacionCellRenderer = (usuario) => {
  function AutorizacionCellRenderer(params) {
  const { value } = params;
  const tienePermiso = usuario?.PERAUTOPED === 1;
  const estaAutorizado = value === "S";

  let chipColor = "";
  let tooltip = "";
  let cursor = "pointer";
  let icon = null;

  if (estaAutorizado) {
    chipColor = COLORS.success;
    tooltip = tienePermiso
      ? "Pedido autorizado (haz clic para desautorizar)"
      : "Pedido autorizado";
    cursor = tienePermiso ? "pointer" : "not-allowed";
    icon = <CheckIcon sx={{ fontSize: "0.8rem", mr: 0.3 }} />;
  } else {
    if (tienePermiso) {
      chipColor = COLORS.error;
      tooltip = "Haz clic para autorizar o rechazar";
      cursor = "pointer";
    } else {
      chipColor = COLORS.grey;
      tooltip = "No tienes permiso para autorizar";
      cursor = "not-allowed";
    }
  }

  return (
    <Tooltip
      title={tooltip}
      arrow
    >
      <Chip
        label={value}
        size="small"
        icon={icon}
        sx={{
          backgroundColor: `${chipColor}22`,
          color: chipColor,
          fontWeight: "bold",
          minWidth: 30,
          height: 24,
          cursor: cursor,
          "&:hover": {
            backgroundColor: tienePermiso ? `${chipColor}44` : `${chipColor}22`,
          },
        }}
      />
    </Tooltip>
  );
  }

  return AutorizacionCellRenderer;
};

// ------------------------------------------------------------
// CONFIGURACIÓN DE COLUMNAS (base)
// ------------------------------------------------------------
const baseColumnsConfig = [
  {
    field: "FECHA",
    headerName: "FECHA",
    width: { xs: 80, sm: 90, md: 100, lg: 110 },
    minWidth: { xs: 70, sm: 80, md: 90, lg: 100 },
    hideable: false,
  },
  {
    field: "NUMPED",
    headerName: "NUMPED",
    width: { xs: 100, sm: 110, md: 140, lg: 140 },
    minWidth: { xs: 90, sm: 100, md: 110, lg: 120 },
    hideable: true,
    renderCell: ClienteRenderer,
  },
  {
    field: "CLIENTE",
    headerName: "CLIENTE",
    width: { xs: 110, sm: 130, md: 140, lg: 140 },
    minWidth: { xs: 120, sm: 150, md: 180, lg: 200 },
    hideable: false,
    renderCell: ClienteRenderer,
  },
  {
    field: "NOMCLIENTE",
    headerName: "NOMBRE CLIENTE",
    width: { xs: 120, sm: 150, md: 200, lg: 220 },
    minWidth: { xs: 100, sm: 130, md: 160, lg: 180 },
    hideable: true,
  },
  {
    field: "VEND",
    headerName: "VEND.",
    width: { xs: 55, sm: 60, md: 65, lg: 65 },
    minWidth: { xs: 50, sm: 55, md: 60, lg: 60 },
    hideable: true,
  },
  {
    field: "VALORPD",
    headerName: "VALORPD",
    width: { xs: 100, sm: 110, md: 120, lg: 130 },
    minWidth: { xs: 90, sm: 100, md: 110, lg: 120 },
    align: "right",
    hideable: false,
    valueFormatter: (value) => formatearMoneda(value),
  },
  {
    field: "AUT",
    headerName: "AUT.",
    width: { xs: 50, sm: 55, md: 60, lg: 65 },
    minWidth: { xs: 45, sm: 50, md: 50, lg: 55 },
    hideable: false,
  },
  {
    field: "LC",
    headerName: "LC",
    width: { xs: 40, sm: 45, md: 50, lg: 55 },
    minWidth: { xs: 35, sm: 40, md: 45, lg: 50 },
    renderCell: ChipRenderer,
    hideable: true,
  },
  {
    field: "DV",
    headerName: "DV",
    width: { xs: 40, sm: 45, md: 50, lg: 55 },
    minWidth: { xs: 35, sm: 40, md: 45, lg: 50 },
    renderCell: ChipRenderer,
    hideable: true,
  },
  {
    field: "M",
    headerName: "M",
    width: { xs: 40, sm: 45, md: 50, lg: 55 },
    minWidth: { xs: 35, sm: 40, md: 45, lg: 50 },
    renderCell: ChipRenderer,
    hideable: true,
  },
  {
    field: "A",
    headerName: "A",
    width: { xs: 40, sm: 45, md: 50, lg: 55 },
    minWidth: { xs: 35, sm: 40, md: 45, lg: 50 },
    renderCell: ChipRenderer,
    hideable: true,
  },
  {
    field: "ENVIADO_POR",
    headerName: "ENVIADO POR",
    width: { xs: 90, sm: 100, md: 110, lg: 120 },
    minWidth: { xs: 80, sm: 90, md: 100, lg: 110 },
    hideable: true,
  },
  {
    field: "OBSERVACIONES",
    headerName: "OBSERVACIONES",
    width: { xs: 110, sm: 130, md: 150, lg: 170 },
    minWidth: { xs: 100, sm: 130, md: 160, lg: 180 },
    renderCell: ObservacionesRenderer,
    hideable: false,
  },
  {
    field: "FECHA_HORA_SOLICITUD",
    headerName: "FECHA HORA SOLICITUD",
    width: { xs: 120, sm: 130, md: 140, lg: 150 },
    minWidth: { xs: 120, sm: 140, md: 160, lg: 180 },
    valueFormatter: (value) => value || "",
    hideable: true,
  },
  {
    field: "FECHA_HORA_AUTORIZA",
    headerName: "FECHA HORA AUTORIZA",
    width: { xs: 120, sm: 130, md: 140, lg: 150 },
    minWidth: { xs: 120, sm: 140, md: 160, lg: 180 },
    valueFormatter: (value) => value || "",
    hideable: true,
  },
  {
    field: "AUTORIZA",
    headerName: "AUTORIZA",
    width: { xs: 130, sm: 160, md: 180, lg: 200 },
    minWidth: { xs: 120, sm: 160, md: 210, lg: 230 },
    renderCell: AutorizaRenderer,
    hideable: false,
  },
];

const columnHeaderTooltips = {
  LC: "Límite de Crédito",
  DV: "Documentos Vencidos",
  M: "Moroso",
  A: "Activo",
  AUT: "Autorización",
};

const USUARIO_VACIO = Object.freeze({});

// ------------------------------------------------------------
// HOOK PERSONALIZADO PARA MANEJO DE PEDIDOS
// ------------------------------------------------------------
const usePedidos = () => {
  const [pedidos, setPedidos] = useState([]);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState(null);
  const requestRef = useRef(null);

  const cargarPedidos = useCallback(async () => {
    requestRef.current?.abort();
    const controller = new AbortController();
    requestRef.current = controller;
    setCargando(true);
    setError(null);
    try {
      // La ruta interna de Next.js consulta la API desde el servidor de la app.
      // El navegador no intenta conectarse directamente a la IP privada del backend.
      const response = await fetch(
        "/internal-api/cartera/pedidos",
        { signal: controller.signal }
      );
      if (!response.ok) {
        const detail = await response.text();
        throw new Error(
          `Error ${response.status}: ${detail || response.statusText}`
        );
      }
      const data = await response.json();

      const transformados = data.map((item) => ({
        id: item.PEDIDO,
        FECHA: formatDate(item.FECHA_PEDIDO),
        FECHA_RAW: item.FECHA_PEDIDO,
        NUMPED: item.PEDIDO,
        CLIENTE: item.CLIENTE,
        NOMCLIENTE: item.ALIAS_NOMBRE || item.NOMBRE || "",
        VEND: item.VENDEDOR,
        VALORPD: item.TOTAL_A_FACTURAR,
        AUT: item.APROBADA_CREDITO,
        LC: item.LIM_CREDITO,
        DV: item.DOC_VENCIDO,
        M: item.MOROSO,
        A: item.ACTIVO,
        ENVIADO_POR: item.ENVIADOPOR,
        OBSERVACIONES: item.COMENTARIO || "N/A",
        FECHA_HORA_SOLICITUD: formatDateTime(item.FECHA_HORA),
        FECHA_HORA_AUTORIZA:
          formatDateTime(item.FECHA_HORA_CREDITO) || "No Autorizado",
        AUTORIZA: item.USUARIO_CREDITO || "",
      }));

      setPedidos(transformados);
    } catch (err) {
      if (err.name === "AbortError") return;
      console.warn("No se pudieron cargar los pedidos de Cartera:", err);
      setError(
        err instanceof TypeError
          ? "No se pudo conectar con el servidor. Verifica que la API esté disponible."
          : err.message
      );
    } finally {
      if (requestRef.current === controller) {
        requestRef.current = null;
        setCargando(false);
      }
    }
  }, []);

  useEffect(() => {
    cargarPedidos();
    return () => requestRef.current?.abort();
  }, [cargarPedidos]);

  return { pedidos, cargando, error, cargarPedidos };
};

// ------------------------------------------------------------
// COMPONENTES INTERNOS (Toolbar y FooterBar ajustados)
// ------------------------------------------------------------

// Lo que se muestra en el botón "Buscar por:" de Cartera
const NOMBRE_FILTRO_ESTADO = {
  todos: "Todos",
  retenidos: "Retenidos",
  autorizado: "Autorizado",
};

const Toolbar = ({
  busqueda,
  setBusqueda,
  filtroEstado,
  setFiltroEstado,
  cargando,
  onActualizar,
  onCerrar,
  totalPendiente,
  isMobile,
  theme,
}) => {
  const inputRef = useRef(null);
  const [filterAnchorEl, setFilterAnchorEl] = useState(null);

  const handleFilterClick = (event) => setFilterAnchorEl(event.currentTarget);
  const handleFilterClose = (estado) => {
    if (estado !== undefined) setFiltroEstado(estado);
    setFilterAnchorEl(null);
  };
  const handleClear = () => {
    setBusqueda("");
    inputRef.current?.focus();
  };

  return (
    <Paper
      elevation={2}
      sx={{
        mb: 3,
        p: { xs: 1.5, sm: 2 },
        backgroundColor: "#ffffff",
        borderRadius: 2,
        boxShadow: theme.shadows[1],
      }}
    >
      <Grid2
        container
        spacing={2}
        sx={{
          alignItems: "center",
          gap: { xs: 1.5, sm: 2 }
        }}>
        {/* Búsqueda con filtro */}
        <Grid2 size={{ xs: 12, sm: 6, md: 5 }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <TextField
              placeholder={isMobile ? "Buscar..." : "Buscar pedido, cliente..."}
              variant="outlined"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              size="small"
              autoFocus
              inputRef={inputRef}
              fullWidth
              slotProps={{
                input: {
                  sx: {
                    fontSize: { xs: "0.875rem", sm: "1rem" },
                    pr: busqueda ? "30px" : "14px",
                    borderRadius: 2,
                    "&:focus-within": {
                      boxShadow: `0 0 0 2px ${COLORS.primary}33`,
                      borderColor: COLORS.primary,
                    },
                  },
                  startAdornment: (
                    <InputAdornment
                      position="start"
                      sx={{ mr: 0.5 }}
                    >
                      {/* Botón con texto, igual que en Pedidos */}
                      <Button
                        onClick={handleFilterClick}
                        size="small"
                        title="Escoger qué pedidos mostrar"
                        aria-label="Escoger qué pedidos mostrar"
                        startIcon={<FilterAltIcon fontSize="small" />}
                        endIcon={<ArrowDropDownIcon />}
                        sx={{
                          ml: -1,
                          mr: 0.5,
                          textTransform: "none",
                          fontWeight: 600,
                          whiteSpace: "nowrap",
                          color: "#d32f2f",
                          borderRight: "1px solid rgba(0,0,0,0.15)",
                          borderRadius: 0,
                        }}
                      >
                        {isMobile
                          ? NOMBRE_FILTRO_ESTADO[filtroEstado]
                          : `Buscar por: ${NOMBRE_FILTRO_ESTADO[filtroEstado] || "Todos"}`}
                      </Button>
                    </InputAdornment>
                  ),
                  endAdornment: busqueda && (
                    <InputAdornment position="end">
                      <IconButton
                        onClick={handleClear}
                        edge="end"
                        size="small"
                        sx={{ p: 0.5 }}
                      >
                        <ClearIcon sx={{ fontSize: "1.1rem" }} />
                      </IconButton>
                    </InputAdornment>
                  ),
                }
              }}
            />
          </Box>
          {/* Cuadro de filtros (mismo estilo que el de Pedidos) */}
          <Popover
            anchorEl={filterAnchorEl}
            open={Boolean(filterAnchorEl)}
            onClose={() => handleFilterClose()}
            anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
            transformOrigin={{ vertical: "top", horizontal: "left" }}
            slotProps={{
              paper: {
                sx: {
                  width: 320,
                  maxWidth: "95vw",
                  mt: 0.75,
                  borderRadius: 2,
                  overflow: "hidden",
                  boxShadow: "0 12px 32px rgba(0,0,0,0.18)",
                },
              },
            }}
          >
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                gap: 1,
                px: 2,
                py: 1.25,
                bgcolor: "primary.main",
                color: "primary.contrastText",
              }}
            >
              <FilterAltIcon fontSize="small" />
              <Typography sx={{ fontWeight: 700, fontSize: 15, flex: 1 }}>
                Filtros
              </Typography>
              <IconButton
                size="small"
                aria-label="Cerrar filtros"
                title="Cerrar"
                onClick={() => handleFilterClose()}
                sx={{
                  color: "inherit",
                  bgcolor: "rgba(255,255,255,0.15)",
                  transition: "background-color .15s, transform .15s",
                  "&:hover": {
                    bgcolor: "rgba(255,255,255,0.3)",
                    transform: "rotate(90deg)",
                  },
                }}
              >
                <CloseIcon fontSize="small" />
              </IconButton>
            </Box>
            <Typography
              variant="body2"
              sx={{ fontWeight: 600, px: 2, pt: 1.5, pb: 0.5 }}
            >
              Mostrar pedidos:
            </Typography>
            <MenuList autoFocusItem dense sx={{ px: 1, pb: 1.5 }}>
              {["todos", "retenidos", "autorizado"].map((estado) => {
                const activo = filtroEstado === estado;
                return (
                  <MenuItem
                    key={estado}
                    onClick={() => handleFilterClose(estado)}
                    selected={activo}
                    sx={{
                      fontSize: "0.9rem",
                      borderRadius: 1.5,
                      my: 0.25,
                      py: 1,
                      border: "1px solid",
                      borderColor: activo ? "primary.main" : "divider",
                      fontWeight: activo ? 700 : 400,
                      color: activo ? "primary.main" : "text.primary",
                      "&.Mui-selected, &.Mui-selected:hover": {
                        bgcolor: "rgba(0,121,107,0.08)",
                      },
                    }}
                  >
                    <Box sx={{ flex: 1 }}>
                      {estado === "todos"
                        ? "Todos"
                        : estado === "retenidos"
                        ? "Por autorizar - Retenidos"
                        : "Autorizado"}
                    </Box>
                    {activo && <CheckIcon fontSize="small" />}
                  </MenuItem>
                );
              })}
            </MenuList>
          </Popover>
        </Grid2>

        {/* Leyenda con tooltips (solo escritorio) */}
        {!isMobile && (
          <Grid2 size={{ xs: 0, md: 2 }}>
            <Box sx={{ display: "flex", gap: 1.5 }}>
              <Tooltip
                title="Límite de Crédito"
                arrow
              >
                <Chip
                  label="LC"
                  size="small"
                  sx={{ fontSize: "0.875rem" }}
                />
              </Tooltip>
              <Tooltip
                title="Documentos Vencidos"
                arrow
              >
                <Chip
                  label="DV"
                  size="small"
                  sx={{ fontSize: "0.875rem" }}
                />
              </Tooltip>
              <Tooltip
                title="Moroso"
                arrow
              >
                <Chip
                  label="M"
                  size="small"
                  sx={{ fontSize: "0.875rem" }}
                />
              </Tooltip>
              <Tooltip
                title="Activo"
                arrow
              >
                <Chip
                  label="A"
                  size="small"
                  sx={{ fontSize: "0.875rem" }}
                />
              </Tooltip>
            </Box>
          </Grid2>
        )}

        {/* Total por autorizar */}
        <Grid2 size={{ xs: 6, sm: 3, md: 2.5 }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <Typography
              variant="body2"
              sx={{
                fontWeight: "bold",
                color: COLORS.textDark,
                fontSize: { xs: "0.875rem", sm: "1rem" },
                whiteSpace: "nowrap",
              }}
            >
              Total:
            </Typography>
            <Chip
              icon={<AttachMoneyIcon sx={{ fontSize: "1rem" }} />}
              label={formatearMoneda(totalPendiente)}
              size="small"
              sx={{
                fontWeight: "bold",
                backgroundColor: "#ffebee",
                color: COLORS.primary,
                border: "1px solid #ffcdd2",
                fontSize: { xs: "0.875rem", sm: "1rem" },
                height: { xs: 28, sm: 32 },
              }}
            />
          </Box>
        </Grid2>

        {/* Botones de acción */}
        <Grid2 size={{ xs: 6, sm: 3, md: 2.5 }}>
          <Box
            sx={{
              display: "flex",
              gap: 1.5,
              justifyContent: "flex-end",
            }}
          >
            {isMobile ? (
              <IconButton
                onClick={onActualizar}
                size="small"
                sx={{
                  backgroundColor: COLORS.primary,
                  color: "#fff",
                  "&:hover": { backgroundColor: COLORS.primaryDark },
                  width: 36,
                  height: 36,
                }}
              >
                <CachedIcon fontSize="small" />
              </IconButton>
            ) : (
              <Button
                variant="contained"
                size="medium"
                onClick={onActualizar}
                startIcon={<CachedIcon />}
                disabled={cargando}
                sx={{
                  backgroundColor: COLORS.primary,
                  color: "#fff",
                  px: 2,
                  fontSize: "0.875rem",
                  "&:hover": { backgroundColor: COLORS.primaryDark },
                }}
              >
                {cargando ? (
                  <CircularProgress
                    size={20}
                    color="inherit"
                  />
                ) : (
                  "Actualizar"
                )}
              </Button>
            )}

            <IconButton
              onClick={onCerrar}
              size={isMobile ? "small" : "medium"}
              sx={{
                backgroundColor: COLORS.lightGrey,
                color: COLORS.textDark,
                width: isMobile ? 36 : 40,
                height: isMobile ? 36 : 40,
                "&:hover": { backgroundColor: "#e0e0e0" },
              }}
            >
              <HighlightOffIcon fontSize={isMobile ? "small" : "medium"} />
            </IconButton>
          </Box>
        </Grid2>
      </Grid2>
    </Paper>
  );
};

const FooterBar = ({
  totalFiltrado,
  totalRegistros,
  filtradosCount,
  isMobile,
}) => (
  <Paper
    elevation={0}
    sx={{
      display: "flex",
      flexDirection: { xs: "column", sm: "row" },
      justifyContent: "space-between",
      alignItems: "center",
      p: { xs: 1, sm: 1.5 },
      backgroundColor: "#ffffff",
      borderRadius: 2,
      border: `1px solid ${COLORS.borderGrey}`,
      gap: { xs: 1, sm: 1.5 },
    }}
  >
    <Box
      sx={{ display: "flex", alignItems: "center", gap: 2, flexWrap: "wrap" }}
    >
      <Typography
        variant="body2"
        sx={{
          fontSize: { xs: "0.875rem", sm: "1rem" },
          fontWeight: "bold",
        }}
      >
        Registros: {filtradosCount}
      </Typography>
      <Divider
        orientation="vertical"
        flexItem
      />
      <Typography
        variant="body2"
        sx={{
          fontSize: { xs: "0.875rem", sm: "1rem" },
          color: COLORS.textLight,
        }}
      >
        {filtradosCount} de {totalRegistros} pedidos
      </Typography>
    </Box>
    <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
      <Typography
        variant="body2"
        sx={{
          fontSize: { xs: "0.875rem", sm: "1rem" },
          fontWeight: "bold",
        }}
      >
        Total filtro:
      </Typography>
      <Chip
        icon={<AttachMoneyIcon sx={{ fontSize: "1rem" }} />}
        label={formatearMoneda(totalFiltrado)}
        size="small"
        sx={{
          fontWeight: "bold",
          backgroundColor: "#ffebee",
          color: COLORS.primary,
          border: "1px solid #ffcdd2",
          fontSize: { xs: "0.875rem", sm: "1rem" },
          height: { xs: 28, sm: 32 },
        }}
      />
    </Box>
  </Paper>
);

// ------------------------------------------------------------
// COMPONENTE PRINCIPAL
// ------------------------------------------------------------
const PedidosPendientesCartera = () => {
  const theme = useTheme();
  const router = useRouter();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));
  const isTablet = useMediaQuery(theme.breakpoints.between("sm", "md"));
  const isDesktop = useMediaQuery(theme.breakpoints.up("md"));

  // Estados locales
  const [busqueda, setBusqueda] = useEstadoRecordado("busqueda", "");
  const [filtroEstado, setFiltroEstado] = useEstadoRecordado("mostrarPedidos", "todos"); // por defecto: Todos
  const [columnVisibilityModel, setColumnVisibilityModel] = useState({});
  const [cargandoModal, setCargandoModal] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [clienteSeleccionado, setClienteSeleccionado] = useState(null);
  const [autorizarModalOpen, setAutorizarModalOpen] = useState(false);
  const [pedidoParaAutorizar, setPedidoParaAutorizar] = useState(null);
  const [cargandoAutorizacion, setCargandoAutorizacion] = useState(false);
  const [pedidoModalOpen, setPedidoModalOpen] = useState(false);
  const [pedidoSeleccionadoId, setPedidoSeleccionadoId] = useState(null);
  const [snackbar, setSnackbar] = useState({
    open: false,
    message: "",
    severity: "info",
  });

  const { auth } = useAuth();
  const usuario = auth ?? USUARIO_VACIO;

  const { pedidos, cargando, error, cargarPedidos } = usePedidos();

  const [columns, setColumns] = useState([]);

  const autorizacionCellRenderer = useMemo(
    () =>
      createAutorizacionCellRenderer({
        PERAUTOPED: usuario?.PERAUTOPED,
      }),
    [usuario?.PERAUTOPED]
  );

  useEffect(() => {
    const deviceType = isMobile ? "xs" : isTablet ? "sm" : "md";
    const responsiveColumns = baseColumnsConfig.map((col) => {
      const width =
        typeof col.width === "object"
          ? col.width[deviceType] || col.width.md
          : col.width;
      const minWidth =
        typeof col.minWidth === "object"
          ? col.minWidth[deviceType] || col.minWidth.md
          : col.minWidth;
      const renderHeader = columnHeaderTooltips[col.field]
        ? () => (
            <Tooltip
              title={columnHeaderTooltips[col.field]}
              arrow
            >
              <span>{col.headerName}</span>
            </Tooltip>
          )
        : undefined;
      if (col.field === "AUT") {
        return {
          ...col,
          width,
          minWidth,
          renderHeader,
          renderCell: autorizacionCellRenderer,
        };
      }
      return { ...col, width, minWidth, renderHeader };
    });
    setColumns(responsiveColumns);

    if (isMobile) {
      setColumnVisibilityModel({
        VEND: false,
        NUMPED: false,
        LC: false,
        DV: false,
        M: false,
        A: false,
        ENVIADO_POR: false,
        FECHA_HORA_SOLICITUD: false,
        FECHA_HORA_AUTORIZA: false,
      });
    } else if (isTablet) {
      setColumnVisibilityModel({
        DV: false,
        M: false,
        A: false,
        ENVIADO_POR: false,
        FECHA_HORA_SOLICITUD: false,
      });
    } else {
      setColumnVisibilityModel({});
    }
  }, [isMobile, isTablet, isDesktop, autorizacionCellRenderer]);

  const datosFiltrados = useMemo(() => {
    let resultados = pedidos;
    if (filtroEstado === "retenidos") {
      resultados = resultados.filter(
        (p) => p.AUT === "N" && (p.LC === "S" || p.DV === "S")
      );
    } else if (filtroEstado === "autorizado") {
      resultados = resultados.filter((p) => p.AUT === "S");
    }
    if (busqueda.trim() !== "") {
      const palabras = quitarTildes(busqueda.toLowerCase())
        .split(" ")
        .filter(Boolean);
      resultados = resultados.filter((pedido) => {
        const texto = quitarTildes(
          Object.values(pedido)
            .filter((v) => v != null)
            .map((v) => v.toString().toLowerCase())
            .join(" ")
        );
        return palabras.every((palabra) => texto.includes(palabra));
      });
    }
    return resultados;
  }, [pedidos, busqueda, filtroEstado]);

  const totalPendiente = useMemo(
    () =>
      pedidos
        .filter((p) => p.AUT === "N" && (p.LC === "S" || p.DV === "S"))
        .reduce((sum, p) => sum + p.VALORPD, 0),
    [pedidos]
  );
  const totalFiltrado = useMemo(
    () => datosFiltrados.reduce((sum, p) => sum + p.VALORPD, 0),
    [datosFiltrados]
  );

  const handleActualizar = () => {
    cargarPedidos();
    setBusqueda("");
  };

  const handleCerrar = () => router.push("/start");
  const handleMostrarTodasColumnas = () => {
    const allCols = baseColumnsConfig.map((col) => {
      if (col.field === "AUT") {
        return { ...col, renderCell: autorizacionCellRenderer };
      }
      return col;
    });
    setColumns(allCols);
    setColumnVisibilityModel({});
  };

  const handleAutorizacionExitosa = (mensaje) => {
    cargarPedidos();
    setSnackbar({
      open: true,
      message: mensaje || "Pedido autorizado exitosamente",
      severity: "success",
    });
  };
  const handleAutorizacionError = (mensaje) => {
    setSnackbar({
      open: true,
      message: mensaje || "Error al autorizar el pedido",
      severity: "error",
    });
  };

  const handleCellClick = async (params) => {
    if (params.field === "NUMPED") {
      setPedidoSeleccionadoId(params.row.NUMPED);
      setPedidoModalOpen(true);
      return;
    }
    if (params.field === "CLIENTE") {
      try {
        setCargandoModal(true);
        const response = await fetch(
          `/api/clientes/cartera/${params.row.CLIENTE}`,
          {
            method: "GET",
            headers: { "Content-Type": "application/json" },
          }
        );

        const buildClienteData = (
          datosCartera = [],
          tieneDatos = false,
          errorMsg = null
        ) => ({
          cliente: params.row.CLIENTE,
          clienteCodigo: params.row.CLIENTE,
          pedidoActual: params.row.NUMPED,
          datosCartera: {
            documentos: Array.isArray(datosCartera) ? datosCartera : [],
            cliente: params.row.CLIENTE,
            nit: params.row.NUMPED || "Sin NIT",
            vendedor: params.row.VEND || "Sin vendedor",
            observaciones: params.row.OBSERVACIONES || "Sin observaciones",
            totalCartera: Array.isArray(datosCartera)
              ? datosCartera.reduce((sum, doc) => sum + (doc.saldo || 0), 0)
              : 0,
          },
          pedidoInfo: {
            fecha: params.row.FECHA,
            valor: params.row.VALORPD,
            autorizado: params.row.AUT,
            lc: params.row.LC,
            dv: params.row.DV,
            m: params.row.M,
            a: params.row.A,
            enviadoPor: params.row.ENVIADO_POR,
            fechaSolicitud: params.row.FECHA_HORA_SOLICITUD,
            fechaAutoriza: params.row.FECHA_HORA_AUTORIZA,
            autoriza: params.row.AUTORIZA,
          },
          usandoDatosReales: tieneDatos,
          tieneDatosCartera: tieneDatos,
          ...(errorMsg && { error: errorMsg }),
        });

        if (!response.ok) {
          if (response.status === 404) {
            setClienteSeleccionado(buildClienteData([], false));
            setModalOpen(true);
            return;
          }
          throw new Error(`Error ${response.status}: ${response.statusText}`);
        }

        const datosApi = await response.json();
        const documentosTransformados = Array.isArray(datosApi)
          ? datosApi.map((doc, index) => ({
              id: index + 1,
              tipo: doc.DOC || doc.tipo || "",
              fecha: doc.FECHADOC ? formatDate(doc.FECHADOC) : doc.fecha || "",
              numero: doc.NUMDOC || doc.numero || "",
              vencimiento: doc.DIASVENC || doc.vencimiento || 0,
              monto: doc.MONTO || doc.monto || 0,
              saldo: doc.SALDO || doc.saldo || 0,
              venc30: doc.SMenorA30 || doc.venc30 || null,
              venc60: doc.SMenorA60 || doc.venc60 || null,
              venc90: null,
              venc120: null,
              vencMas120: doc.SMayorA60 || doc.vencMas120 || null,
            }))
          : [];

        setClienteSeleccionado(
          buildClienteData(
            documentosTransformados,
            documentosTransformados.length > 0
          )
        );
        setModalOpen(true);
      } catch (error) {
        // El backend responde 500 con clientes sin documentos de cartera; la
        // pantalla ya lo maneja (detalle vacío + aviso). warn en vez de error
        // para no abrir el overlay de errores del modo desarrollo.
        console.warn("Error al cargar cartera:", error);
        setClienteSeleccionado({
          cliente: params.row.CLIENTE,
          clienteCodigo: params.row.CLIENTE,
          pedidoActual: params.row.NUMPED,
          datosCartera: {
            documentos: [],
            cliente: params.row.CLIENTE,
            nit: params.row.NUMPED || "Sin NIT",
            vendedor: params.row.VEND || "Sin vendedor",
            observaciones: params.row.OBSERVACIONES || "Sin observaciones",
            totalCartera: 0,
          },
          pedidoInfo: {
            fecha: params.row.FECHA,
            valor: params.row.VALORPD,
            autorizado: params.row.AUT,
            lc: params.row.LC,
            dv: params.row.DV,
            m: params.row.M,
            a: params.row.A,
            enviadoPor: params.row.ENVIADO_POR,
            fechaSolicitud: params.row.FECHA_HORA_SOLICITUD,
            fechaAutoriza: params.row.FECHA_HORA_AUTORIZA,
            autoriza: params.row.AUTORIZA,
          },
          usandoDatosReales: false,
          tieneDatosCartera: false,
          error: error.message,
        });
        setModalOpen(true);
        setSnackbar({
          open: true,
          message: "No hay resultados de Detalle Cartera.",
          severity: "error",
        });
      } finally {
        setCargandoModal(false);
      }
      return;
    }
    if (params.field === "AUT") {
      if (usuario?.PERAUTOPED === 1) {
        setPedidoParaAutorizar(params.row);
        setAutorizarModalOpen(true);
      } else {
        setSnackbar({
          open: true,
          message: "No tienes permiso para autorizar pedidos",
          severity: "error",
        });
      }
      return;
    }
  };

  const handleConfirmarAutorizacion = async (comentario, accion) => {
    if (!pedidoParaAutorizar) return;
    if (usuario?.PERAUTOPED !== 1) {
      setSnackbar({
        open: true,
        message: "No tienes permiso para autorizar pedidos",
        severity: "error",
      });
      return;
    }
    setCargandoAutorizacion(true);
    try {
      const params = new URLSearchParams({
        pedido: pedidoParaAutorizar.NUMPED,
        usuario: usuario?.PER_Usuario || "",
        sw: accion,
      });
      if (comentario?.trim()) params.append("comentario", comentario);
      const response = await fetch(
        `/internal-api/cartera/pedidos?${params.toString()}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
        }
      );
      if (!response.ok)
        throw new Error(`Error ${response.status}: ${response.statusText}`);
      await cargarPedidos();
      setSnackbar({
        open: true,
        message: `Pedido ${
          accion === "S" ? "autorizado" : "rechazado"
        } exitosamente`,
        severity: "success",
      });
      setAutorizarModalOpen(false);
      setPedidoParaAutorizar(null);
    } catch (error) {
      console.error("Error al autorizar:", error);
      setSnackbar({
        open: true,
        message: `Error al autorizar: ${error.message}`,
        severity: "error",
      });
    } finally {
      setCargandoAutorizacion(false);
    }
  };

  const handleCloseModal = () => {
    setModalOpen(false);
    setClienteSeleccionado(null);
  };
  const handleCloseAutorizarModal = () => {
    setAutorizarModalOpen(false);
    setPedidoParaAutorizar(null);
  };
  const handleClosePedidoModal = () => {
    setPedidoModalOpen(false);
    setPedidoSeleccionadoId(null);
  };
  const handleCloseSnackbar = () =>
    setSnackbar((prev) => ({ ...prev, open: false }));

  useEffect(() => {
    if (error) {
      setSnackbar({
        open: true,
        message: `Error al cargar pedidos: ${error}`,
        severity: "error",
      });
    }
  }, [error]);

  return (
    <>
      <Banner />
      {usuario?.PERAUTOPED !== 1 && (
        <Box sx={{ px: 2, mt: 2 }}>
          <Alert
            severity="warning"
            sx={{ borderRadius: 2 }}
          >
            <strong>Modo solo lectura:</strong> No tienes permisos para
            autorizar pedidos. Puedes visualizar la información, pero no
            realizar autorizaciones.
          </Alert>
        </Box>
      )}
      <Box className="container">
        <Box>
          <Paper
            elevation={3}
            sx={{
              backgroundColor: "#ffffff",
              padding: { xs: 1.5, sm: 2.5 },
              borderRadius: 2,
              marginTop: 2,
              overflow: "hidden",
              boxShadow: theme.shadows[2],
            }}
          >
            <Toolbar
              busqueda={busqueda}
              setBusqueda={setBusqueda}
              filtroEstado={filtroEstado}
              setFiltroEstado={setFiltroEstado}
              cargando={cargando}
              onActualizar={handleActualizar}
              onCerrar={handleCerrar}
              totalPendiente={totalPendiente}
              isMobile={isMobile}
              theme={theme}
            />

            <Typography
              variant={isMobile ? "subtitle1" : "h6"}
              gutterBottom
              sx={{
                fontWeight: "bold",
                color: COLORS.primary,
                marginBottom: 1.5,
                paddingBottom: 0.5,
                borderBottom: `2px solid ${COLORS.borderGrey}`,
                fontSize: { xs: "0.7rem", sm: "0.8rem", md: "1.05rem" },
              }}
            >
              {isMobile
                ? "PEDIDOS PENDIENTES"
                : "LISTADO DE PEDIDOS PENDIENTES POR AUTORIZAR"}
            </Typography>

            {(isMobile || isTablet) && (
              <Box sx={{ mb: 2, display: "flex", justifyContent: "flex-end" }}>
                <Button
                  size="small"
                  variant="outlined"
                  onClick={handleMostrarTodasColumnas}
                  sx={{
                    fontSize: "0.75rem",
                    py: 0.5,
                    px: 1.5,
                    borderRadius: 2,
                    borderColor: COLORS.textDark,
                    color: COLORS.textDark,
                  }}
                >
                  Mostrar todas las columnas
                </Button>
              </Box>
            )}

            <Box
              sx={{
                height: { xs: 450, sm: 550, md: 650 },
                width: "100%",
                mb: 2,
                overflow: "auto",
              }}
            >
              <DataGrid
                rows={cargando ? [] : datosFiltrados}
                columns={columns}
                loading={cargando}
                columnVisibilityModel={columnVisibilityModel}
                onColumnVisibilityModelChange={setColumnVisibilityModel}
                onCellClick={handleCellClick}
                initialState={{
                  pagination: {
                    paginationModel: {
                      page: 0,
                      pageSize: isMobile ? 8 : isTablet ? 10 : 12,
                    },
                  },
                  sorting: { sortModel: [{ field: "FECHA", sort: "desc" }] },
                }}
                pageSizeOptions={
                  isMobile
                    ? [8, 12, 20]
                    : isTablet
                    ? [10, 15, 25]
                    : [12, 20, 30]
                }
                getRowId={(row) => row.id}
                sx={{
                  "& .MuiDataGrid-columnHeaderTitle": {
                    fontWeight: "bold",
                    fontSize: {
                      xs: "0.7rem",
                      sm: "0.75rem",
                      md: "0.8rem",
                      lg: "0.875rem",
                    },
                    whiteSpace: "normal",
                    lineHeight: 1.2,
                  },
                  "& .MuiDataGrid-columnHeaders": {
                    backgroundColor: COLORS.lightGrey,
                    minHeight: {
                      xs: "36px !important",
                      sm: "42px !important",
                      md: "48px !important",
                    },
                    borderBottom: `2px solid ${COLORS.borderGrey}`,
                  },
                  "& .MuiDataGrid-cell": {
                    fontSize: {
                      xs: "0.7rem",
                      sm: "0.75rem",
                      md: "0.8rem",
                      xl: "0.875rem",
                    },
                    padding: { xs: "2px 4px", sm: "4px 6px", md: "6px 8px" },
                    "&[data-field='CLIENTE'], &[data-field='NUMPED']": {
                      cursor: "pointer",
                      "&:hover": {
                        textDecoration: "underline",
                        color: COLORS.primary,
                      },
                    },
                  },
                  "& .MuiDataGrid-row": {
                    minHeight: {
                      xs: "36px !important",
                      sm: "42px !important",
                      md: "48px !important",
                    },
                    transition: "background-color 0.2s ease",
                    "&:hover": {
                      backgroundColor: COLORS.lightGrey,
                      cursor: "pointer",
                      borderLeft: `3px solid ${COLORS.primary}`,
                    },
                  },
                  "& .MuiDataGrid-row:nth-of-type(odd)": {
                    backgroundColor: "#fafafa",
                  },
                  border: `1px solid ${COLORS.borderGrey}`,
                  borderRadius: 2,
                  "& .MuiDataGrid-cellContent": {
                    whiteSpace: "normal",
                    wordBreak: "break-word",
                  },
                  "& .MuiDataGrid-footerContainer": {
                    borderTop: `1px solid ${COLORS.borderGrey}`,
                  },
                }}
                density={isMobile ? "compact" : "standard"}
                disableColumnMenu={false}
                disableRowSelectionOnClick
                slots={{
                  noRowsOverlay: () => (
                    <Box
                      sx={{
                        display: "flex",
                        flexDirection: "column",
                        alignItems: "center",
                        justifyContent: "center",
                        height: "100%",
                        gap: 2,
                      }}
                    >
                      {cargando ? (
                        <>
                          <Skeleton
                            variant="rectangular"
                            width="90%"
                            height={40}
                          />
                          <Skeleton
                            variant="rectangular"
                            width="90%"
                            height={40}
                          />
                          <Skeleton
                            variant="rectangular"
                            width="90%"
                            height={40}
                          />
                        </>
                      ) : (
                        <Typography
                          variant="body2"
                          sx={{ fontSize: { xs: "0.75rem", sm: "0.875rem" } }}
                        >
                          No se encontraron resultados
                        </Typography>
                      )}
                    </Box>
                  ),
                }}
              />
            </Box>

            <FooterBar
              totalFiltrado={totalFiltrado}
              totalRegistros={pedidos.length}
              filtradosCount={datosFiltrados.length}
              isMobile={isMobile}
            />

            <Box sx={{ mt: 2, display: "flex", justifyContent: "center" }}>
              <Typography
                variant="caption"
                sx={{
                  color: "#757575",
                  fontSize: { xs: "0.65rem", sm: "0.7rem", md: "0.75rem" },
                  textAlign: "center",
                }}
              >
                {isMobile
                  ? "Usa el botón 'Mostrar todas las columnas' para ver todos los campos"
                  : isTablet
                  ? "Algunas columnas están ocultas por espacio. Usa el botón para mostrar todas."
                  : "Todas las columnas visibles"}
              </Typography>
            </Box>
            <Box sx={{ height: 24 }} />
          </Paper>
        </Box>
      </Box>

      {/* Modales */}
      {modalOpen && (
        <ModalDetalleCartera
          open={modalOpen}
          onClose={handleCloseModal}
          clienteData={clienteSeleccionado}
          cargando={cargandoModal}
          usuario={usuario}
          onAutorizacionExitosa={handleAutorizacionExitosa}
          onAutorizacionError={handleAutorizacionError}
        />
      )}
      <ConfirmarAutorizacionModal
        open={autorizarModalOpen}
        onClose={handleCloseAutorizarModal}
        onConfirm={handleConfirmarAutorizacion}
        loading={cargandoAutorizacion}
      />
      {pedidoModalOpen && (
        <PedidosModal
          open={pedidoModalOpen}
          onClose={handleClosePedidoModal}
          pedidoId={pedidoSeleccionadoId}
        />
      )}

      <Snackbar
        open={snackbar.open}
        autoHideDuration={6000}
        onClose={handleCloseSnackbar}
        anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
      >
        <Alert
          onClose={handleCloseSnackbar}
          severity={snackbar.severity}
          variant="filled"
          iconMapping={{
            success: <CheckCircleIcon fontSize="inherit" />,
            error: <ErrorIcon fontSize="inherit" />,
            info: <InfoIcon fontSize="inherit" />,
          }}
          sx={{ width: "100%", borderRadius: 2, boxShadow: theme.shadows[3] }}
        >
          {snackbar.message}
        </Alert>
      </Snackbar>
    </>
  );
};

export default PedidosPendientesCartera;
