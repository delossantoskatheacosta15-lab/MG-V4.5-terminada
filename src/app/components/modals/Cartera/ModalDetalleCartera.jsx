"use client";

import {
  Box,
  Typography,
  Modal,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TableSortLabel,
  Paper,
  Divider,
  Grid as Grid2,
  Button,
  IconButton,
  useTheme,
  useMediaQuery,
  CircularProgress,
  Alert,
  Tooltip,
  TextField,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import PersonIcon from "@mui/icons-material/Person";
import SearchIcon from "@mui/icons-material/Search";
import ReceiptIcon from "@mui/icons-material/Receipt"; // Nuevo ícono para el título
import { useEffect, useState, useMemo } from "react";

import ConfirmarAutorizacionModal from "./ConfirmarAutorizacionModal";

// Funciones de formateo (sin cambios)
const formatearMoneda = (valor) => {
  if (valor == null || typeof valor !== "number" || isNaN(valor)) {
    return "-";
  }
  return new Intl.NumberFormat("es-CO", {
    style: "decimal",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(valor);
};

const formatDateImagen = (dateString) => {
  if (!dateString) return "-";
  try {
    if (/^\d{2}-[A-Z][a-z]{2}-\d{2}$/.test(dateString)) {
      return dateString;
    }
    let date;
    if (
      typeof dateString === "string" &&
      /^\d{4}-\d{2}-\d{2}$/.test(dateString)
    ) {
      const [year, month, day] = dateString.split("-").map(Number);
      date = new Date(year, month - 1, day);
    } else {
      date = new Date(dateString);
    }
    if (isNaN(date.getTime())) {
      return "-";
    }
    const formatter = new Intl.DateTimeFormat("en-GB", {
      day: "2-digit",
      month: "short",
      year: "2-digit",
    });
    const formatted = formatter.format(date);
    const [day, month, year] = formatted.split(" ");
    return `${day}-${month}-${year}`;
  } catch (error) {
    console.error("Error formateando fecha:", error);
    return "-";
  }
};

const formatDateTabla = (dateString) => {
  if (!dateString) return "-";
  try {
    const date = new Date(dateString);
    if (isNaN(date.getTime())) {
      return "-";
    }
    return date.toLocaleDateString("es-CO", {
      day: "2-digit",
      month: "short",
      year: "2-digit",
    });
  } catch (error) {
    return "-";
  }
};

const ModalDetalleCartera = ({
  open,
  onClose,
  clienteData,
  cargando,
  usuario,
  onAutorizacionExitosa,
  onAutorizacionError,
}) => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));
  const isTablet = useMediaQuery(theme.breakpoints.between("sm", "md"));

  const [apiData, setApiData] = useState(null);
  const [loadingApi, setLoadingApi] = useState(false);
  const [errorApi, setErrorApi] = useState(null);

  const [confirmModalOpen, setConfirmModalOpen] = useState(false);
  const [autorizando, setAutorizando] = useState(false);

  // Estados para ordenamiento de la tabla
  const [orderBy, setOrderBy] = useState("vencimiento");
  const [orderDirection, setOrderDirection] = useState("desc");

  // Estado para búsqueda en la tabla
  const [searchTerm, setSearchTerm] = useState("");

  // Resetear estado cuando cambia el cliente
  useEffect(() => {
    if (open) {
      setApiData(null);
      setErrorApi(null);
      setOrderBy("vencimiento");
      setOrderDirection("desc");
      setSearchTerm("");
    }
  }, [open, clienteData?.cliente]);

  // Llamar a la API solo para datos demográficos
  useEffect(() => {
    const fetchDatosCliente = async () => {
      if (!open || !clienteData?.cliente) return;
      setLoadingApi(true);
      setErrorApi(null);
      try {
        const response = await fetch(
          `/api/clientes/listar/${clienteData.cliente}`
        );
        if (!response.ok) {
          throw new Error(`Error HTTP: ${response.status}`);
        }
        const data = await response.json();
        setApiData(data);
      } catch (error) {
        console.error("❌ [MODAL] Error fetching cliente data:", error);
        setErrorApi("Error al cargar datos del cliente");
      } finally {
        setLoadingApi(false);
      }
    };
    fetchDatosCliente();
  }, [open, clienteData?.cliente]);

  // Documentos de cartera
  const documentosCartera = clienteData?.datosCartera?.documentos || [];

  const documentos = useMemo(() => {
    if (documentosCartera.length > 0) {
      return documentosCartera;
    }
    if (apiData && Array.isArray(apiData)) {
      return apiData.map((doc, index) => ({
        id: index + 1,
        tipo: doc.DOC || "",
        fecha: doc.FECHADOC ? formatDateTabla(doc.FECHADOC) : "",
        numero: doc.NUMDOC || "",
        vencimiento: doc.DIASVENC,
        monto: doc.MONTO || "",
        saldo: doc.SALDO || "",
        venc30: doc.SMenorA30,
        venc60: doc.SMenorA60,
        venc90: null,
        venc120: null,
        vencMas120: doc.SMayorA60,
      }));
    }
    return [];
  }, [documentosCartera, apiData]);

  // Info del cliente (combinada)
  const infoCliente = useMemo(() => {
    const baseInfo = {
      cliente: clienteData?.cliente || "",
      nit: clienteData?.cliente || "",
      vendedor: clienteData?.pedidoInfo?.vendedor || "",
      pedidoActual: clienteData?.pedidoActual || "",
      observaciones: clienteData?.pedidoInfo?.observaciones || "",
    };
    if (apiData && apiData.length > 0) {
      const data = apiData[0];
      return {
        ...baseInfo,
        cliente: data.NOMBREALIAS || baseInfo.cliente,
        vendedor: data.NOMVENDEDOR || data.VENDEDOR || baseInfo.vendedor,
        observaciones: data.NOTAS || baseInfo.observaciones,
      };
    }
    return baseInfo;
  }, [clienteData, apiData]);

  // Resumen de cartera
  const resumenCartera = useMemo(() => {
    const resumenBase = {
      saldoTotal: 0,
      cupd: 0,
      porFactura: 0,
      saldoMayor60: "",
      activo: "",
      moroso: "",
      fechaIngreso: "",
      pedidoAutorizar: clienteData?.pedidoActual || "",
    };
    if (apiData && apiData.length > 0) {
      const data = apiData[0];
      return {
        saldoTotal: data.SALDO ?? 0,
        cupd: data.CUPO ?? 0,
        porFactura: data.TotalPorFacturar ?? 0,
        saldoMayor60: "",
        activo: data.ACTIVO ?? "",
        moroso: data.MOROSO ?? "",
        fechaIngreso: data.FECHA_INGRESO
          ? formatDateImagen(data.FECHA_INGRESO)
          : "",
        pedidoAutorizar: clienteData?.pedidoActual || "",
      };
    }
    return resumenBase;
  }, [apiData, clienteData?.pedidoActual]);

  const { cliente, vendedor, pedidoActual, observaciones } = infoCliente;

  // Funciones de estilo responsivo - AJUSTADAS
  const getFontSize = (tipo) => {
    switch (tipo) {
      case "titulo":
        return isMobile ? "1rem" : isTablet ? "1.25rem" : "1.5rem";
      case "subtitulo":
        return isMobile ? "0.8rem" : isTablet ? "0.9rem" : "1rem";
      case "cuerpo":
        return isMobile ? "0.75rem" : isTablet ? "0.8rem" : "0.875rem";
      case "tabla":
        // Aumentamos ligeramente el tamaño en desktop
        return isMobile ? "0.65rem" : isTablet ? "0.7rem" : "0.8rem";
      case "resumen":
        return isMobile ? "0.6rem" : isTablet ? "0.7rem" : "0.8rem";
      default:
        return "0.875rem";
    }
  };

  const getPadding = (tipo) => {
    switch (tipo) {
      case "modal":
        return isMobile ? 1.5 : isTablet ? 2 : 3;
      case "celda":
        return isMobile ? "2px 4px" : isTablet ? "4px 8px" : "6px 12px"; // Aumentamos padding horizontal
      case "tarjeta":
        return isMobile ? 0.3 : isTablet ? 0.5 : 0.7;
      default:
        return 2;
    }
  };

  // Definición de columnas para ordenamiento
  const columns = [
    { key: "tipo", label: "DOC", minWidth: 40, align: "left" },
    { key: "fecha", label: "FECHADO", minWidth: 60, align: "left" },
    { key: "numero", label: "NUMDOC", minWidth: 70, align: "left" },
    { key: "vencimiento", label: "VENC", minWidth: 40, align: "left" },
    { key: "monto", label: "MONTO", minWidth: 70, align: "right" },
    { key: "saldo", label: "SALDO", minWidth: 70, align: "right" },
    { key: "venc30", label: "Venc < 30", minWidth: 60, align: "right" },
    { key: "venc60", label: "Venc < 60", minWidth: 60, align: "right" },
    { key: "venc90", label: "Venc < 90", minWidth: 60, align: "right" },
    { key: "venc120", label: "Venc < 120", minWidth: 60, align: "right" },
    { key: "vencMas120", label: "Venc > 120", minWidth: 60, align: "right" },
  ];

  const handleSort = (columnKey) => {
    if (orderBy === columnKey) {
      setOrderDirection((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setOrderBy(columnKey);
      setOrderDirection("desc");
    }
  };

  const sortedDocumentos = useMemo(() => {
    if (!documentos.length) return [];

    const sorted = [...documentos].sort((a, b) => {
      let aVal = a[orderBy];
      let bVal = b[orderBy];

      if (aVal == null) aVal = "";
      if (bVal == null) bVal = "";

      const numericFields = [
        "vencimiento",
        "monto",
        "saldo",
        "venc30",
        "venc60",
        "venc90",
        "venc120",
        "vencMas120",
      ];
      const isNumeric = numericFields.includes(orderBy);

      if (isNumeric) {
        const aNum = Number(aVal) || 0;
        const bNum = Number(bVal) || 0;
        return orderDirection === "asc" ? aNum - bNum : bNum - aNum;
      } else {
        const aStr = String(aVal).toLowerCase();
        const bStr = String(bVal).toLowerCase();
        return orderDirection === "asc"
          ? aStr.localeCompare(bStr)
          : bStr.localeCompare(aStr);
      }
    });
    return sorted;
  }, [documentos, orderBy, orderDirection]);

  // Filtrar documentos según búsqueda
  const filteredDocumentos = useMemo(() => {
    if (!searchTerm) return sortedDocumentos;
    const term = searchTerm.toLowerCase();
    return sortedDocumentos.filter((doc) =>
      Object.values(doc).some((val) => String(val).toLowerCase().includes(term))
    );
  }, [sortedDocumentos, searchTerm]);

  const handleAbrirConfirmacion = () => {
    if (usuario?.PERAUTOPED !== 1) {
      if (onAutorizacionError) {
        onAutorizacionError("No tienes permiso para autorizar pedidos");
      }
      return;
    }
    setConfirmModalOpen(true);
  };

  const handleAutorizarPedido = async (comentario) => {
    if (usuario?.PERAUTOPED !== 1) {
      if (onAutorizacionError) {
        onAutorizacionError("No tienes permiso para autorizar pedidos");
      }
      return;
    }
    setAutorizando(true);
    try {
      const params = new URLSearchParams();
      params.append("pedido", resumenCartera.pedidoAutorizar);
      params.append("usuario", usuario?.PER_Usuario || "");
      params.append("sw", "S");
      if (comentario && comentario.trim()) {
        params.append("comentario", comentario);
      }
      const url = `/api/pedidos/autorizar_cartera?${params.toString()}`;
      const response = await fetch(url, { method: "POST" });
      if (!response.ok) {
        throw new Error(`Error ${response.status}: ${response.statusText}`);
      }
      setConfirmModalOpen(false);
      onClose();
      if (onAutorizacionExitosa) {
        onAutorizacionExitosa("Pedido autorizado exitosamente");
      }
    } catch (error) {
      console.error("Error al autorizar:", error);
      if (onAutorizacionError) {
        onAutorizacionError("Error al autorizar el pedido");
      }
    } finally {
      setAutorizando(false);
    }
  };

  const handleCancelarAutorizacion = () => {
    setConfirmModalOpen(false);
  };

  if (!clienteData) {
    return (
      <Modal
        open={open}
        onClose={onClose}
      >
        <Box
          sx={{
            position: "absolute",
            top: "50%",
            left: "50%",
            transform: "translate(-50%, -50%)",
            width: 400,
            bgcolor: "background.paper",
            borderRadius: 2,
            boxShadow: 24,
            p: 4,
          }}
        >
          <Alert severity="error">No hay datos del cliente disponibles</Alert>
          <Box sx={{ mt: 2, display: "flex", justifyContent: "flex-end" }}>
            <Button
              onClick={onClose}
              variant="contained"
            >
              Cerrar
            </Button>
          </Box>
        </Box>
      </Modal>
    );
  }

  const tienePermisoAutorizar = usuario?.PERAUTOPED === 1;

  return (
    <Modal
      open={open}
      onClose={onClose}
      aria-labelledby="modal-cartera-title"
      aria-describedby="modal-cartera-description"
    >
      <Box
        sx={{
          position: "absolute",
          top: "50%",
          left: "50%",
          transform: "translate(-50%, -50%)",
          width: { xs: "95%", sm: "90%", md: "85%", lg: "80%" },
          maxWidth: 1200,
          maxHeight: { xs: "85vh", sm: "90vh" },
          bgcolor: "background.paper",
          borderRadius: 2,
          boxShadow: 24,
          overflow: "auto",
        }}
      >
        {/* Header del Modal */}
        <Paper
          sx={{
            p: getPadding("modal"),
            backgroundColor: "#525252",
            color: "white",
            borderRadius: "8px 8px 0 0",
            position: "sticky",
            top: 0,
            zIndex: 10,
          }}
        >
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              gap: isMobile ? 1 : 2,
            }}
          >
            <Box
              sx={{
                bgcolor: "white",
                color: "#212121",
                width: isMobile ? 36 : isTablet ? 40 : 44,
                height: isMobile ? 36 : isTablet ? 40 : 44,
                borderRadius: "50%",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <PersonIcon />
            </Box>
            <Box sx={{ flex: 1 }}>
              <Typography
                id="modal-cartera-title"
                variant={isMobile ? "h6" : "h5"}
                component="h2"
                sx={{ fontWeight: "bold", fontSize: getFontSize("titulo") }}
              >
                DETALLE CARTERA CLIENTE
              </Typography>
              <Typography
                variant={isMobile ? "body2" : "subtitle1"}
                sx={{ fontSize: getFontSize("subtitulo") }}
              >
                {cliente || "Cliente no disponible"}
              </Typography>
              <Typography
                variant={isMobile ? "caption" : "body2"}
                sx={{ fontSize: getFontSize("cuerpo") }}
              >
                {cliente
                  ? `NIT: ${clienteData?.cliente || cliente} | `
                  : "NIT: No disponible | "}
                {vendedor
                  ? `Vendedor: ${vendedor} | `
                  : "Vendedor: No disponible | "}
                {pedidoActual
                  ? `Pedido: ${pedidoActual}`
                  : "Pedido: No disponible"}
              </Typography>
            </Box>
            <IconButton
              onClick={onClose}
              sx={{ color: "white", ml: "auto", p: isMobile ? 0.5 : 1 }}
            >
              <CloseIcon />
            </IconButton>
          </Box>
        </Paper>

        {/* Contenido del Modal */}
        <Box sx={{ p: getPadding("modal") }}>
          {cargando || loadingApi ? (
            <Box sx={{ display: "flex", justifyContent: "center", p: 4 }}>
              <CircularProgress />
              <Typography sx={{ ml: 2 }}>
                Cargando datos de cartera...
              </Typography>
            </Box>
          ) : errorApi ? (
            <Alert
              severity="error"
              sx={{ mb: 3 }}
            >
              {errorApi}
            </Alert>
          ) : (
            <>
              {/* Título de la sección de cartera - ahora más llamativo */}
              <Box
                sx={{
                  display: "flex",
                  alignItems: "center",
                  gap: 1,
                  mb: 2,
                  borderBottom: "2px solid #000",
                  pb: 1,
                }}
              >
                <ReceiptIcon sx={{ color: "#000", fontSize: 28 }} />
                <Typography
                  variant={isMobile ? "subtitle1" : "h6"}
                  sx={{
                    fontWeight: "bold",
                    color: "#000",
                    fontSize: getFontSize("subtitulo"),
                  }}
                >
                  Detalle Cartera:
                </Typography>
              </Box>

              {/* Barra de búsqueda compacta y contador */}
              <Box
                sx={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  mb: 2,
                }}
              >
                <TextField
                  size="small"
                  placeholder="Buscar en toda la tabla..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  sx={{ width: { xs: "60%", sm: "280px" } }}
                  slotProps={{
                    input: {
                      startAdornment: (
                        <SearchIcon
                          fontSize="small"
                          sx={{ mr: 0.5, color: "text.secondary" }}
                        />
                      ),
                    }
                  }}
                />
                <Typography
                  variant="body2"
                  sx={{
                    color: "text.secondary",
                    fontWeight: 500
                  }}>
                  {filteredDocumentos.length} documento(s)
                </Typography>
              </Box>

              {/* Tabla de documentos - ahora con más estilo */}
              {filteredDocumentos.length > 0 ? (
                <TableContainer
                  component={Paper}
                  sx={{
                    mb: 3,
                    overflowX: "auto",
                    maxHeight: isMobile ? 450 : isTablet ? 550 : 650, // Altura aumentada
                    boxShadow: 5, // Sombra más pronunciada
                    border: "1px solid #e0e0e0", // Borde sutil
                    borderRadius: 2,
                  }}
                >
                  <Table
                    size={isMobile ? "small" : "medium"}
                    stickyHeader
                    sx={{
                      "& .MuiTableRow-root": {
                        // Efecto zebra stripes
                        "&:nth-of-type(odd)": {
                          backgroundColor: "#fafafa",
                        },
                        "&:hover": {
                          backgroundColor: "#e3f2fd !important", // Azul muy claro al hacer hover
                          transition: "background-color 0.2s",
                        },
                      },
                    }}
                  >
                    <TableHead>
                      <TableRow>
                        {columns.map((col) => (
                          <TableCell
                            key={col.key}
                            sx={{
                              minWidth: col.minWidth,
                              textAlign: col.align,
                              fontSize: getFontSize("tabla"),
                              py: isMobile ? 0.5 : 0.75,
                              px: isMobile ? 0.5 : 1,
                              whiteSpace: "nowrap",
                              color: "white",
                              backgroundColor: "#525252", // Azul oscuro / gris muy oscuro
                              fontWeight: "bold",
                              borderBottom: "2px solid #1a252f",
                            }}
                          >
                            <TableSortLabel
                              active={orderBy === col.key}
                              direction={orderDirection}
                              onClick={() => handleSort(col.key)}
                              sx={{
                                color: "white !important",
                                "& .MuiTableSortLabel-icon": {
                                  color: "white !important",
                                  fontSize: getFontSize("tabla"),
                                },
                              }}
                            >
                              {col.label}
                            </TableSortLabel>
                          </TableCell>
                        ))}
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {filteredDocumentos.map((doc, index) => (
                        <TableRow
                          key={index}
                          hover
                        >
                          {columns.map((col) => {
                            const value = doc[col.key];
                            let displayValue;

                            if (
                              [
                                "monto",
                                "saldo",
                                "venc30",
                                "venc60",
                                "venc90",
                                "venc120",
                                "vencMas120",
                              ].includes(col.key)
                            ) {
                              displayValue = formatearMoneda(value);
                            } else if (col.key === "vencimiento") {
                              displayValue = value != null ? value : "-";
                            } else {
                              displayValue = value || "-";
                            }

                            const colorSx =
                              col.key === "vencimiento" && value != null
                                ? {
                                    color:
                                      value < 0
                                        ? "#00796b"
                                        : value > 30
                                        ? "#d32f2f"
                                        : "inherit",
                                    fontWeight: value > 30 ? "bold" : "normal",
                                  }
                                : {};

                            return (
                              <TableCell
                                key={col.key}
                                sx={{
                                  textAlign: col.align,
                                  fontSize: getFontSize("tabla"),
                                  p: getPadding("celda"),
                                  whiteSpace: "nowrap",
                                  ...colorSx,
                                }}
                              >
                                {displayValue}
                              </TableCell>
                            );
                          })}
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </TableContainer>
              ) : (
                <Alert
                  severity="info"
                  sx={{ mb: 3 }}
                >
                  {searchTerm
                    ? "No se encontraron documentos que coincidan con la búsqueda."
                    : "No hay documentos de cartera disponibles para este cliente."}
                </Alert>
              )}

              <Divider sx={{ my: 2 }} />

              {/* Resumen Cartera - aún más compacto y discreto */}
              <Box sx={{ mb: 3 }}>
                <Typography
                  variant={isMobile ? "subtitle2" : "subtitle1"}
                  sx={{
                    fontWeight: "normal",
                    mb: 1,
                    color: "#757575",
                    pb: 0.5,
                    fontSize: getFontSize("subtitulo"),
                  }}
                >
                  Resumen Cartera:
                </Typography>

                <Grid2
                  container
                  spacing={1}
                  columns={{ xs: 2, sm: 3, md: 4 }}
                >
                  {[
                    { key: "saldoTotal", label: "SALDO TOTAL", color: "#000" },
                    { key: "cupd", label: "CUPO", color: "#000" },
                    { key: "porFactura", label: "POR FACTURA", color: "#000" },
                    {
                      key: "saldoMayor60",
                      label: "SALDO > 60",
                      color: "#757575",
                    },
                    {
                      key: "activo",
                      label: "ACTIVO",
                      color: (val) => (val === "S" ? "#00796b" : "#757575"),
                    },
                    {
                      key: "moroso",
                      label: "MOROSO",
                      color: (val) => (val === "S" ? "#d32f2f" : "#757575"),
                    },
                    { key: "fechaIngreso", label: "F INGRESO", color: "#000" },
                  ].map((item) => {
                    const value = resumenCartera[item.key];
                    const color =
                      typeof item.color === "function"
                        ? item.color(value)
                        : item.color;
                    return (
                      <Grid2
                        key={item.key}
                        size={{ xs: 1, sm: 1, md: 1 }}
                      >
                        <Paper
                          sx={{
                            p: isMobile ? 0.2 : 0.4,
                            backgroundColor: "#fafafa",
                            borderRadius: 0.5,
                            border: "1px solid #eee",
                            height: "100%",
                            display: "flex",
                            flexDirection: "column",
                            justifyContent: "center",
                            alignItems: "center",
                          }}
                        >
                          <Typography
                            variant="subtitle2"
                            sx={{
                              fontWeight: "normal",
                              color: "#666",
                              fontSize: isMobile ? "0.55rem" : "0.65rem",
                              textAlign: "center",
                              mb: 0,
                              whiteSpace: "nowrap",
                            }}
                          >
                            {item.label}
                          </Typography>
                          <Typography
                            variant="h6"
                            sx={{
                              fontWeight: "bold",
                              color,
                              fontSize: isMobile ? "0.7rem" : "0.8rem",
                            }}
                          >
                            {item.key === "fechaIngreso"
                              ? value || "-"
                              : typeof value === "number"
                              ? formatearMoneda(value)
                              : value || "-"}
                          </Typography>
                        </Paper>
                      </Grid2>
                    );
                  })}

                  {/* Item de autorizar */}
                  <Grid2 size={{ xs: 1, sm: 1, md: 1 }}>
                    <Tooltip
                      title={
                        tienePermisoAutorizar
                          ? "Haz clic para autorizar el pedido"
                          : "No tienes permiso para autorizar pedidos"
                      }
                      arrow
                    >
                      <Paper
                        onClick={
                          tienePermisoAutorizar
                            ? handleAbrirConfirmacion
                            : undefined
                        }
                        sx={{
                          p: 0, // Eliminamos padding interno para que los hijos lo controlen
                          backgroundColor: "transparent",
                          borderRadius: 0.5,
                          border: "1px solid #ffcdd2",
                          height: "100%",
                          display: "flex",
                          flexDirection: "column",
                          cursor: tienePermisoAutorizar
                            ? "pointer"
                            : "not-allowed",
                          opacity: tienePermisoAutorizar ? 1 : 0.6,
                          transition: "transform 0.2s, box-shadow 0.2s",
                          overflow: "hidden", // Mantiene los bordes redondeados
                          "&:hover": tienePermisoAutorizar
                            ? { transform: "scale(1.02)", boxShadow: 2 }
                            : {},
                        }}
                      >
                        {/* Fondo gris para el título */}
                        <Box
                          sx={{
                            backgroundColor: "#525252", // Mismo gris que el header
                            color: "white",
                            py: isMobile ? 0.5 : 0.8,
                            px: 1,
                            textAlign: "center",
                            fontWeight: "bold",
                            fontSize: isMobile ? "0.6rem" : "0.7rem",
                            letterSpacing: "0.5px",
                          }}
                        >
                          AUTORIZAR PED
                        </Box>

                        {/* Fondo blanco para el valor del pedido */}
                        <Box
                          sx={{
                            backgroundColor: "white",
                            color: "#b71c1c",
                            py: isMobile ? 0.5 : 0.8,
                            px: 1,
                            textAlign: "center",
                            fontWeight: "bold",
                            fontSize: isMobile ? "0.75rem" : "0.85rem",
                            flex: 1,
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          {resumenCartera.pedidoAutorizar || "-"}
                        </Box>
                      </Paper>
                    </Tooltip>
                  </Grid2>
                </Grid2>
              </Box>

              {/* Observaciones */}
              {observaciones && (
                <Paper
                  sx={{
                    p: 1.5,
                    mt: 2,
                    backgroundColor: "#fcf6ec",
                    borderLeft: "4px solid #ffffff",
                    borderRadius: "4px",
                    fontFamily: "'Courier New', monospace",
                  }}
                >
                  <Typography
                    variant="body2"
                    sx={{
                      color: "#424242",
                      fontSize: getFontSize("cuerpo"),
                      lineHeight: 1.5,
                    }}
                  >
                    {observaciones}
                  </Typography>
                </Paper>
              )}

              {/* Botón de cerrar */}
              <Box sx={{ display: "flex", justifyContent: "center", mt: 2 }}>
                <Button
                  variant="outlined"
                  onClick={onClose}
                  size="small"
                  sx={{
                    borderColor: "#757575",
                    color: "#424242",
                    "&:hover": {
                      borderColor: "#212121",
                      backgroundColor: "rgba(0,0,0,0.04)",
                    },
                  }}
                >
                  Cerrar
                </Button>
              </Box>
            </>
          )}
        </Box>

        {/* Modal de confirmación para autorizar pedido */}
        <ConfirmarAutorizacionModal
          open={confirmModalOpen}
          onClose={handleCancelarAutorizacion}
          onConfirm={handleAutorizarPedido}
          pedido={resumenCartera.pedidoAutorizar}
          loading={autorizando}
        />
      </Box>
    </Modal>
  );
};

export default ModalDetalleCartera;
