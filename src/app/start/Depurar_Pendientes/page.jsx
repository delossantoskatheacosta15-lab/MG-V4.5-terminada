"use client";

import { useState, useEffect, useMemo, useCallback, useRef, Fragment } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Box,
  Typography,
  TextField,
  Button,
  Grid as Grid2,
  CircularProgress,
  useMediaQuery,
  useTheme,
  Paper,
  Snackbar,
  Alert,
  Checkbox,
  IconButton,
  Table,
  TableHead,
  TableSortLabel,
  TableBody,
  TableRow,
  TableCell,
  TableContainer,
  TablePagination,
  Collapse,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogContentText,
  DialogActions,
  Autocomplete,
  Tabs,
  Tab,
} from "@mui/material";
import { Tooltip } from "@mui/material";
import { ExpandMore, ExpandLess } from "@mui/icons-material";
import RefreshIcon from "@mui/icons-material/Refresh";
import CloseIcon from "@mui/icons-material/Close";
import WarningAmber from "@mui/icons-material/WarningAmber";
import SearchIcon from "@mui/icons-material/Search";
// NUEVO: Import para el PDF
import LocalPrintshopOutlinedIcon from "@mui/icons-material/LocalPrintshopOutlined";
import {
  pdf,
  Document,
  Page,
  Text,
  View,
  StyleSheet,
  PageNumber,
  TotalPages,
} from "@react-pdf/renderer";

import Banner from "@/app/components/banner/Banner";
import { Conexion } from "@/conexion";
import { useAuth } from "@/context/authContext";
import GuiasModal from "@/app/components/modals/GuiasModal";
import ReportePendientesVendedor from "@/app/components/DepurarPendientes/DetallePendientes/Detalle";
import DetalleDigitadosPorFacturar from "@/app/components/DepurarPendientes/DigitadoFactura/factura";
import MenuColumna, { estiloFlechaVisible } from "@/app/components/tablas/MenuColumna";
import VisibilityIcon from "@mui/icons-material/Visibility";
import { abrirPdf, fechaParaArchivo } from "@/app/utils/abrirPdf";
import DeleteIcon from "@mui/icons-material/Delete";

// ------------------------------------------------------------
// FUNCIÓN AUXILIAR PARA FORMATEAR MONEDA
// ------------------------------------------------------------
const formatearMoneda = (valor) => {
  if (typeof valor !== "number" || isNaN(valor)) return "0";
  return new Intl.NumberFormat("es-CO", {
    style: "decimal",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(valor);
};

// ------------------------------------------------------------
// FUNCIÓN PARA CONVERTIR STRING CON SIGNO A NÚMERO (mejorada)
// ------------------------------------------------------------
// Para buscar sin importar mayúsculas ni tildes
const normalizarTexto = (v) =>
  String(v ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();

const parseMonto = (str) => {
  if (typeof str === "number") return str;
  if (!str) return 0;
  const cleaned = str.replace(/[^\d.-]/g, "");
  const num = parseFloat(cleaned);
  return isNaN(num) ? 0 : num;
};

// ------------------------------------------------------------
// Función para codificar parámetros en Base64
// ------------------------------------------------------------
const encodeParams = (params) => {
  const json = JSON.stringify(params);
  return btoa(json);
};

// ------------------------------------------------------------
// Función para decodificar (la usaremos en PedidosC)
// ------------------------------------------------------------
const decodeParams = (encoded) => {
  try {
    const json = decodeURIComponent(atob(encoded));
    return JSON.parse(json);
  } catch (e) {
    console.error("Error decodificando parámetros:", e);
    return null;
  }
};

// ------------------------------------------------------------
// COMPONENTE PARA RENDERIZAR NÚMERO DE PEDIDO CON OJO EN HOVER
// ------------------------------------------------------------
const PedidoCellRenderer = ({ value }) => {
  const [hover, setHover] = useState(false);
  return (
    <Box
      sx={{
        display: "flex",
        alignItems: "center",
        gap: 0.5,
        cursor: "pointer",
        "&:hover": { color: "#d32f2f", textDecoration: "underline" },
      }}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
    >
      <Typography
        variant="body2"
        sx={{ fontSize: "0.7rem" }}
      >
        {value}
      </Typography>
      {/* Contenedor de ancho fijo para el icono */}
      <Box sx={{ width: 16, display: "flex", justifyContent: "center" }}>
        {hover && (
          <VisibilityIcon sx={{ fontSize: "0.8rem", color: "#d32f2f" }} />
        )}
      </Box>
    </Box>
  );
};

// ------------------------------------------------------------
// COMPONENTE AUXILIAR TabPanel
// ------------------------------------------------------------
function TabPanel(props) {
  const { children, value, index, ...other } = props;
  return (
    <div
      role="tabpanel"
      hidden={value !== index}
      id={`tabpanel-${index}`}
      aria-labelledby={`tab-${index}`}
      {...other}
    >
      {value === index && <Box sx={{ pt: 2 }}>{children}</Box>}
    </div>
  );
}

// ------------------------------------------------------------
// COMPONENTE PRINCIPAL
// ------------------------------------------------------------
const DepuracionPendientes = () => {
  const theme = useTheme();
  const router = useRouter();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));
  const [tabValue, setTabValue] = useState(0);

  // Estados
  const [vendedores, setVendedores] = useState([]);
  const [vendedorSeleccionado, setVendedorSeleccionado] = useState("");
  const [clientes, setClientes] = useState([]);
  const [cargandoVendedores, setCargandoVendedores] = useState(false);
  const [cargandoClientes, setCargandoClientes] = useState(false);
  const [cargandoPedidos, setCargandoPedidos] = useState({});
  const [snackbar, setSnackbar] = useState({
    open: false,
    message: "",
    severity: "info",
  });
  const [expandedRows, setExpandedRows] = useState([]);
  // Orden: clientes por DISPONIBLE de mayor a menor; pedidos del cliente por
  // FECHA de la más vieja a la más nueva (para sacar primero los viejos)
  const [ordenClientes, setOrdenClientes] = useState({ campo: "TOTALDISP", dir: "desc" });
  const [ordenPedidos, setOrdenPedidos] = useState({ campo: "FECHA_PEDIDO", dir: "asc" });
  // Filtros de los menús ⋮ de NOMBRE, PEDIDO y FECHA
  const [filtroNombre, setFiltroNombre] = useState("");
  const [filtroPedido, setFiltroPedido] = useState("");
  const [filtroFecha, setFiltroFecha] = useState({ desde: "", hasta: "" });

  // DISPONIBLE en plata. El resumen del backend (pendientes_vendedor y
  // pendientes_cliente) suma mal TOTALDISP: cada línea lo trae como texto con
  // comas ("75,038") y el total sale en unidades sueltas (p. ej. 1.683 en vez
  // de 730.478). Por eso se suma aquí, línea por línea, desde
  // reporte_pendientes_por_vendedor (tarda unos segundos: se carga aparte).
  const [dispPlata, setDispPlata] = useState(null);
  const vendedorDispRef = useRef(null);
  const cargarDisponiblePlata = useCallback(async (vendedor) => {
    if (!vendedor) return;
    vendedorDispRef.current = vendedor;
    setDispPlata(null);
    try {
      const r = await fetch(
        `${Conexion.url}/pedidos/informes/reporte_pendientes_por_vendedor/${vendedor}`,
      );
      if (!r.ok) throw new Error(`Error ${r.status}`);
      const lineas = await r.json();
      const porCliente = {};
      const porPedido = {};
      (Array.isArray(lineas) ? lineas : []).forEach((l) => {
        const valor = parseMonto(l.TOTALDISP);
        porCliente[l.CODCLIENTE] = (porCliente[l.CODCLIENTE] || 0) + valor;
        porPedido[l.NUMPED] = (porPedido[l.NUMPED] || 0) + valor;
      });
      if (vendedorDispRef.current === vendedor) {
        setDispPlata({ vendedor, porCliente, porPedido, error: false });
      }
    } catch (error) {
      console.warn("No se pudo calcular el disponible:", error);
      if (vendedorDispRef.current === vendedor) {
        setDispPlata({ vendedor, porCliente: {}, porPedido: {}, error: true });
      }
    }
  }, []);
  // null mientras carga
  const dispCliente = (c) =>
    dispPlata && !dispPlata.error ? dispPlata.porCliente[c.CLIENTE] || 0 : null;
  const dispPedido = (p) =>
    dispPlata && !dispPlata.error ? dispPlata.porPedido[p.PEDIDO] || 0 : null;
  const mostrarDisp = (valor) =>
    valor === null
      ? dispPlata?.error
        ? "—"
        : "…"
      : formatearMoneda(valor);
  const cambiarOrdenClientes = (campo) =>
    setOrdenClientes((o) =>
      o.campo === campo
        ? { campo, dir: o.dir === "desc" ? "asc" : "desc" }
        : { campo, dir: "desc" },
    );
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(isMobile ? 5 : 10);
  const [confirmDialog, setConfirmDialog] = useState({
    open: false,
    clienteId: null,
    pedido: null,
  });
  const [anulando, setAnulando] = useState(false);
  const [guiasModalOpen, setGuiasModalOpen] = useState(false);
  // NUEVO: estado para controlar la generación del PDF
  const [generandoPDF, setGenerandoPDF] = useState(false);
  const [modalCargandoPDF, setModalCargandoPDF] = useState(false);

  const { auth } = useAuth();
  const usuario = auth?.PER_Usuario || {};
  const searchParams = useSearchParams();

  // --------------------------------------------------------
  // EFECTOS Y FUNCIONES
  // --------------------------------------------------------
  useEffect(() => {
    const cargarVendedores = async () => {
      setCargandoVendedores(true);
      try {
        const response = await fetch(
          `${Conexion.url}/pedidos/informes/vendedores/listar`
        );
        if (!response.ok) throw new Error("Error al cargar vendedores");
        const data = await response.json();
        setVendedores(data);
      } catch (error) {
        setSnackbar({
          open: true,
          message: "No se pudieron cargar los vendedores",
          severity: "error",
        });
      } finally {
        setCargandoVendedores(false);
      }
    };
    cargarVendedores();
  }, []);

  useEffect(() => {
    if (!vendedorSeleccionado) {
      setClientes([]);
      return;
    }

    //---------------------------------------------------------
    // Efecto para seleccionar vendedor desde la URL al cargar
    //---------------------------------------------------------

    const cargarClientes = async () => {
      setCargandoClientes(true);
      setPage(0);
      try {
        const response = await fetch(
          `${Conexion.url}/pedidos/informes/pendientes_vendedor?vendedor=${vendedorSeleccionado}`
        );
        if (!response.ok) throw new Error("Error al cargar clientes");
        const data = await response.json();
        const clientesConFormato = data.map((item) => ({
          ...item,
          id: item.CLIENTE,
          pedidos: [],
          pedidosCargados: false,
        }));
        setClientes(clientesConFormato);
        // El backend atiende una consulta a la vez: el reporte (lento) se pide
        // después de tener la lista, para no hacerla esperar
        cargarDisponiblePlata(vendedorSeleccionado);
      } catch (error) {
        setSnackbar({
          open: true,
          message: "Error al cargar los clientes",
          severity: "error",
        });
      } finally {
        setCargandoClientes(false);
      }
    };

    cargarClientes();
  }, [vendedorSeleccionado]);

  useEffect(() => {
    // Primero intentar leer el parámetro 'data' (nuevo formato)
    const encodedData = searchParams.get("data");
    if (encodedData) {
      const decoded = decodeParams(encodedData);
      if (decoded && decoded.vendedor) {
        setVendedorSeleccionado(decoded.vendedor);
      }
    } else {
      // Compatibilidad con el formato anterior (parámetro 'vendedor' directo)
      const vendedorFromUrl = searchParams.get("vendedor");
      if (vendedorFromUrl) {
        setVendedorSeleccionado(vendedorFromUrl);
      }
    }
  }, [searchParams]);

  const cargarPedidosCliente = useCallback(
    async (clienteId) => {
      const cliente = clientes.find((c) => c.id === clienteId);
      if (cliente?.pedidosCargados) return;

      setCargandoPedidos((prev) => ({ ...prev, [clienteId]: true }));
      try {
        const response = await fetch(
          `${Conexion.url}/pedidos/informes/pendientes_cliente?cliente=${clienteId}`
        );
        if (!response.ok) throw new Error("Error al cargar pedidos");
        const data = await response.json();

        const pedidosArray = Array.isArray(data) ? data : [data];
        const pedidosConAnular = pedidosArray.map((pedido) => ({
          ...pedido,
          anular: false,
          id: `${pedido.CLIENTE}-${pedido.PEDIDO}`,
        }));

        setClientes((prev) =>
          prev.map((c) =>
            c.id === clienteId
              ? { ...c, pedidos: pedidosConAnular, pedidosCargados: true }
              : c
          )
        );
      } catch (error) {
        setSnackbar({
          open: true,
          message: `Error al cargar pedidos del cliente ${clienteId}`,
          severity: "error",
        });
      } finally {
        setCargandoPedidos((prev) => ({ ...prev, [clienteId]: false }));
      }
    },
    [clientes]
  );

  useEffect(() => {
    const abrirModal = searchParams.get("abrirModal");
    if (abrirModal === "guias") {
      setOpenGuiasModal(true);
    }
  }, [searchParams]);

  const actualizarCliente = useCallback(
    async (clienteId) => {
      if (!vendedorSeleccionado) return;

      try {
        const response = await fetch(
          `${Conexion.url}/pedidos/informes/pendientes_vendedor?vendedor=${vendedorSeleccionado}`
        );
        if (!response.ok) throw new Error("Error al obtener datos del cliente");
        const data = await response.json();
        cargarDisponiblePlata(vendedorSeleccionado);

        const clienteActualizado = data.find((c) => c.CLIENTE === clienteId);

        setClientes((prev) => {
          if (clienteActualizado) {
            const nuevoCliente = {
              ...clienteActualizado,
              id: clienteActualizado.CLIENTE,
              pedidos: [],
              pedidosCargados: false,
            };
            const nuevosClientes = prev.map((c) =>
              c.id === clienteId ? nuevoCliente : c
            );

            if (expandedRows.includes(clienteId)) {
              setTimeout(() => cargarPedidosCliente(clienteId), 0);
            }
            return nuevosClientes;
          } else {
            const nuevosClientes = prev.filter((c) => c.id !== clienteId);
            if (expandedRows.includes(clienteId)) {
              setExpandedRows((prevExp) =>
                prevExp.filter((id) => id !== clienteId)
              );
            }
            return nuevosClientes;
          }
        });
      } catch (error) {
        setSnackbar({
          open: true,
          message: `Error al actualizar cliente: ${error.message}`,
          severity: "error",
        });
      }
    },
    [vendedorSeleccionado, expandedRows, cargarPedidosCliente]
  );

  const anularPedido = async (pedidoId, usuario) => {
    try {
      const url = `${
        Conexion.url
      }/pedidos/informes/anular?pedido=${encodeURIComponent(
        pedidoId
      )}&usuario=${encodeURIComponent(usuario)}`;
      const response = await fetch(url, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
      });

      if (!response.ok) {
        let errorMsg = `Error ${response.status}: ${response.statusText}`;
        try {
          const errorData = await response.json();
          errorMsg = errorData.message || errorMsg;
        } catch {}
        throw new Error(errorMsg);
      }

      const result = await response.text();
      return { success: true, message: result };
    } catch (error) {
      return { success: false, message: error.message };
    }
  };

  const handleActualizar = async () => {
    if (!vendedorSeleccionado) {
      setSnackbar({
        open: true,
        message: "Seleccione un vendedor primero",
        severity: "warning",
      });
      return;
    }
    setCargandoClientes(true);
    try {
      const response = await fetch(
        `${Conexion.url}/pedidos/informes/pendientes_vendedor?vendedor=${vendedorSeleccionado}`
      );
      if (!response.ok) throw new Error("Error al actualizar clientes");
      const data = await response.json();
      const clientesConFormato = data.map((item) => ({
        ...item,
        id: item.CLIENTE,
        pedidos: [],
        pedidosCargados: false,
      }));
      setClientes(clientesConFormato);
      setExpandedRows([]);
      cargarDisponiblePlata(vendedorSeleccionado);
      setSnackbar({
        open: true,
        message: "Datos actualizados correctamente",
        severity: "success",
      });
    } catch (error) {
      setSnackbar({
        open: true,
        message: "Error al actualizar los datos",
        severity: "error",
      });
    } finally {
      setCargandoClientes(false);
    }
  };

  // NUEVO: Función para generar el PDF
  const handleGenerarPDF = async () => {
    if (!vendedorSeleccionado) {
      setSnackbar({
        open: true,
        message: "Seleccione un vendedor primero",
        severity: "warning",
      });
      return;
    }

    setModalCargandoPDF(true); // Abrir modal
    setGenerandoPDF(true);

    try {
      const vendor = vendedores.find(
        (v) => v.VENDEDOR === vendedorSeleccionado
      );
      if (!vendor) throw new Error("Vendedor no encontrado");

      const response = await fetch(
        `${Conexion.url}/pedidos/informes/reporte_pendientes_por_vendedor/${vendedorSeleccionado}`
      );
      if (!response.ok) throw new Error("Error al cargar datos para el PDF");
      const lineas = await response.json();

      // Agrupación (igual que antes)
      const clientesMap = new Map();
      lineas.forEach((item) => {
        const clienteId = item.CODCLIENTE;
        if (!clientesMap.has(clienteId)) {
          clientesMap.set(clienteId, {
            CLIENTE: item.CODCLIENTE,
            NOMCLIENTE: item.NOMCLIENTE,
            CIUDAD: item.CIUDAD,
            TELEFONO1: item.TELEFONO1,
            pedidosMap: new Map(),
          });
        }
        const cliente = clientesMap.get(clienteId);
        const pedidoId = item.NUMPED;
        if (!cliente.pedidosMap.has(pedidoId)) {
          cliente.pedidosMap.set(pedidoId, {
            PEDIDO: item.NUMPED,
            FECHA_PEDIDO: item.FECHA_PEDIDO,
            items: [],
            totalPedido: 0,
          });
        }
        const pedido = cliente.pedidosMap.get(pedidoId);
        pedido.items.push({
          CODIGO: item.CODREF,
          DESCRIPCION: item.NOMREF,
          CANTIDAD: item.PEND,
          PRECIO: item.PRECIO,
          TOTAL: item.TOTAL,
        });
        pedido.totalPedido += item.TOTAL;
      });

      const clientesAgrupados = Array.from(clientesMap.values()).map(
        (cliente) => ({
          ...cliente,
          // Igual que en pantalla: los pedidos más viejos primero
          pedidos: Array.from(cliente.pedidosMap.values()).sort(
            (a, b) =>
              new Date(a.FECHA_PEDIDO).getTime() -
              new Date(b.FECHA_PEDIDO).getTime(),
          ),
        })
      )
        // Primero los clientes con más plata (el "Total Cliente" del PDF)
        .sort(
          (a, b) =>
            b.pedidos.reduce((s, p) => s + p.totalPedido, 0) -
            a.pedidos.reduce((s, p) => s + p.totalPedido, 0),
        );

      const totalCantidadPend = lineas.reduce(
        (sum, item) => sum + item.PEND,
        0
      );
      const totalValorPend = lineas.reduce((sum, item) => sum + item.TOTAL, 0);
      const totalDisponible = lineas.reduce(
        (sum, item) => sum + parseMonto(item.TOTALDISP),
        0
      );

      const blob = await pdf(
        <PendientesPDF
          vendor={vendor}
          clientes={clientesAgrupados}
          totalCantidadPend={totalCantidadPend}
          totalValorPend={totalValorPend}
          totalDisponible={totalDisponible}
        />
      ).toBlob();

      await abrirPdf(blob, `Pendientes ${vendor.VENDEDOR} ${vendor.NOMBRE || ""} ${fechaParaArchivo()}`);
    } catch (error) {
      setSnackbar({
        open: true,
        message: `Error al generar PDF: ${error.message}`,
        severity: "error",
      });
    } finally {
      setModalCargandoPDF(false); // Cerrar modal
      setGenerandoPDF(false);
    }
  };

  const handleCloseSnackbar = () => setSnackbar({ ...snackbar, open: false });

  const handleAnularChange = useCallback((clienteId, pedidoId, checked) => {
    setClientes((prev) =>
      prev.map((cliente) =>
        cliente.id === clienteId
          ? {
              ...cliente,
              pedidos: cliente.pedidos.map((p) =>
                p.id === pedidoId ? { ...p, anular: checked } : p
              ),
            }
          : cliente
      )
    );
  }, []);

  const handleCheckboxChange = (clienteId, pedido, event) => {
    const nuevoChecked = event.target.checked;
    const actualChecked = pedido.anular;

    if (nuevoChecked && !actualChecked) {
      setConfirmDialog({
        open: true,
        clienteId,
        pedido,
      });
    } else {
      handleAnularChange(clienteId, pedido.id, nuevoChecked);
    }
  };

  const handleConfirmAnular = async () => {
    const { clienteId, pedido } = confirmDialog;
    if (!clienteId || !pedido) return;

    if (!usuario) {
      setSnackbar({
        open: true,
        message: "No se pudo identificar el usuario",
        severity: "error",
      });
      setConfirmDialog({ ...confirmDialog, open: false });
      return;
    }

    setAnulando(true);
    const result = await anularPedido(pedido.PEDIDO, usuario);
    setAnulando(false);

    if (result.success) {
      setSnackbar({
        open: true,
        message: `Pedido ${pedido.PEDIDO} anulado correctamente`,
        severity: "success",
      });
      await actualizarCliente(clienteId);
    } else {
      setSnackbar({
        open: true,
        message: `Error al anular: ${result.message}`,
        severity: "error",
      });
    }

    setConfirmDialog({ ...confirmDialog, open: false });
  };

  const handleCancelAnular = () => {
    setConfirmDialog({ ...confirmDialog, open: false });
  };

  const toggleRow = useCallback(
    async (id) => {
      if (!expandedRows.includes(id)) {
        const cliente = clientes.find((c) => c.id === id);
        if (cliente && !cliente.pedidosCargados) {
          await cargarPedidosCliente(id);
        }
      }
      setExpandedRows((prev) =>
        prev.includes(id) ? prev.filter((rowId) => rowId !== id) : [...prev, id]
      );
    },
    [expandedRows, clientes, cargarPedidosCliente]
  );

  const handleChangePage = (event, newPage) => setPage(newPage);
  const handleChangeRowsPerPage = (event) => {
    setRowsPerPage(parseInt(event.target.value, 10));
    setPage(0);
  };

  const clientesFiltrados = useMemo(() => {
    const signo = ordenClientes.dir === "desc" ? -1 : 1;
    const buscado = normalizarTexto(filtroNombre);
    const lista = buscado
      ? clientes.filter((c) => normalizarTexto(c.NOMCLIENTE).includes(buscado))
      : clientes;
    if (ordenClientes.campo === "NOMCLIENTE") {
      return [...lista].sort(
        (a, b) =>
          signo *
          String(a.NOMCLIENTE || "").localeCompare(String(b.NOMCLIENTE || ""), "es"),
      );
    }
    const valor = (c) =>
      ordenClientes.campo === "TOTALDISP"
        ? dispPlata && !dispPlata.error
          ? dispPlata.porCliente[c.CLIENTE] || 0
          : parseMonto(c.TOTALDISP)
        : parseMonto(c[ordenClientes.campo]);
    return [...lista].sort((a, b) => signo * (valor(a) - valor(b)));
  }, [clientes, ordenClientes, dispPlata, filtroNombre]);

  // Pedidos del cliente: filtros de PEDIDO y FECHA, y orden elegido
  const pedidosOrdenados = (pedidos) => {
    const signo = ordenPedidos.dir === "desc" ? -1 : 1;
    const buscado = normalizarTexto(filtroPedido);
    const lista = (pedidos || []).filter((p) => {
      if (buscado && !normalizarTexto(p.PEDIDO).includes(buscado)) return false;
      const dia = String(p.FECHA_PEDIDO || "").slice(0, 10);
      if (filtroFecha.desde && dia < filtroFecha.desde) return false;
      if (filtroFecha.hasta && dia > filtroFecha.hasta) return false;
      return true;
    });
    return lista.sort((a, b) =>
      ordenPedidos.campo === "PEDIDO"
        ? signo * String(a.PEDIDO || "").localeCompare(String(b.PEDIDO || ""), "es")
        : signo *
          (new Date(a.FECHA_PEDIDO).getTime() - new Date(b.FECHA_PEDIDO).getTime()),
    );
  };

  const totalPendiente = useMemo(
    () => clientesFiltrados.reduce((sum, c) => sum + parseMonto(c.SUBTOTAL), 0),
    [clientesFiltrados]
  );
  const totalDisponible = useMemo(
    () =>
      clientesFiltrados.reduce((sum, c) => sum + (dispCliente(c) || 0), 0),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [clientesFiltrados, dispPlata]
  );

  const handleTabChange = (event, newValue) => {
    setTabValue(newValue);
  };

  return (
    <>
      <Banner />
      <Box sx={{ p: 2, pt: 3, minHeight: "100vh", bgcolor: "#f4f6f8" }}>
        <Paper
          elevation={3}
          sx={{ borderRadius: 2, overflow: "hidden", mt: 1 }}
        >
          {/* Buscador integrado */}
          <Box
            sx={{
              p: { xs: 2, sm: 2.5 },
              display: "flex",
              alignItems: "center",
              gap: 2,
              flexWrap: "wrap",
              borderBottom: "1px solid",
              borderColor: "divider",
            }}
          >
            <SearchIcon color="primary" />
            <Autocomplete
              options={vendedores}
              loading={cargandoVendedores}
              getOptionLabel={(option) => `${option.VENDEDOR} ${option.NOMBRE}`}
              value={
                vendedores.find((v) => v.VENDEDOR === vendedorSeleccionado) ||
                null
              }
              onChange={(event, newValue) => {
                const nuevoVendedor = newValue ? newValue.VENDEDOR : "";
                setVendedorSeleccionado(nuevoVendedor);

                const params = new URLSearchParams();
                if (nuevoVendedor) {
                  const data = { vendedor: nuevoVendedor };
                  params.set("data", encodeParams(data));
                }
                router.replace(`?${params.toString()}`, { scroll: false });
              }}
              renderInput={(params) => (
                <TextField
                  {...params}
                  label="Seleccione vendedor con pendientes"
                  size="small"
                  sx={{
                    "& .MuiOutlinedInput-root": {
                      height: "40px",
                    },
                  }}
                  slotProps={{
                    ...params.slotProps,

                    input: {
                      ...params.slotProps.input,
                      endAdornment: (
                        <>
                          {cargandoVendedores && (
                            <CircularProgress
                              color="inherit"
                              size={20}
                            />
                          )}
                          {params.slotProps.input.endAdornment}
                        </>
                      ),
                    }
                  }}
                />
              )}
              isOptionEqualToValue={(option, value) =>
                option.VENDEDOR === value.VENDEDOR
              }
              noOptionsText="No hay vendedores"
              sx={{ flex: 1, minWidth: 200 }}
            />

            {/* Botones de acción */}
            <Box sx={{ display: "flex", gap: 1, ml: { xs: 0, sm: "auto" } }}>
              <Tooltip title="Actualizar datos">
                <span>
                  <IconButton
                    onClick={handleActualizar}
                    disabled={cargandoClientes || !vendedorSeleccionado}
                    sx={{
                      bgcolor: "neutro.main",
                      color: "neutro.contrastText",
                      borderRadius: 2,
                      width: 40,
                      height: 40,
                      boxShadow: 2,
                      "&:hover": { bgcolor: "neutro.dark" },
                      "&.Mui-disabled": {
                        bgcolor: "action.disabledBackground",
                      },
                    }}
                  >
                    {cargandoClientes ? (
                      <CircularProgress
                        size={20}
                        color="inherit"
                      />
                    ) : (
                      <RefreshIcon />
                    )}
                  </IconButton>
                </span>
              </Tooltip>

              <Tooltip title="Generar PDF">
                <span>
                  <IconButton
                    onClick={handleGenerarPDF}
                    disabled={
                      cargandoClientes || !vendedorSeleccionado || generandoPDF
                    }
                    sx={{
                      bgcolor: "pdf.main",
                      color: "pdf.contrastText",
                      borderRadius: 2,
                      width: 40,
                      height: 40,
                      boxShadow: 2,
                      "&:hover": { bgcolor: "pdf.dark" },
                      "&.Mui-disabled": {
                        bgcolor: "action.disabledBackground",
                      },
                    }}
                  >
                    {generandoPDF ? (
                      <CircularProgress
                        size={20}
                        color="inherit"
                      />
                    ) : (
                      <LocalPrintshopOutlinedIcon />
                    )}
                  </IconButton>
                </span>
              </Tooltip>

              <Tooltip title="Cerrar guías">
                <IconButton
                  onClick={() => router.push("/start?abrirModal=guias")}
                  sx={{
                    bgcolor: "pdf.main",
                    color: "pdf.contrastText",
                    borderRadius: 2,
                    width: 40,
                    height: 40,
                    boxShadow: 2,
                    "&:hover": { bgcolor: "pdf.dark" },
                  }}
                >
                  <CloseIcon />
                </IconButton>
              </Tooltip>
            </Box>
          </Box>

          {/* Pestañas */}
          <Tabs
            value={tabValue}
            onChange={handleTabChange}
            indicatorColor="primary"
            textColor="primary"
            variant="scrollable"
            scrollButtons="auto"
            sx={{
              borderBottom: "1px solid",
              borderColor: "divider",
              bgcolor: "background.paper",
            }}
          >
            <Tab label="Resumen Clientes" />
            <Tab label="Detalle Pendientes" />
            <Tab label="Detalle Digitado por Facturar" />
          </Tabs>

          {/* Panel de la pestaña "Vendedor" */}
          <TabPanel
            value={tabValue}
            index={0}
          >
            <Box sx={{ p: { xs: 2, sm: 3 } }}>
              {/* Tabla de clientes (sin cambios) */}
              <Paper
                variant="outlined"
                sx={{ width: "100%", overflow: "hidden", mb: 2 }}
              >
                <TableContainer
                  sx={{ maxHeight: { xs: 450, sm: 550, md: 650 } }}
                >
                  <Table
                    stickyHeader
                    size="small"
                  >
                    <TableHead>
                      <TableRow>
                        <TableCell sx={{ width: 50, py: 0.5, px: 1 }} />
                        <TableCell
                          sx={{
                            width: 120,
                            py: 0.5,
                            px: 1,
                            fontWeight: "bold",
                            fontSize: "0.8rem",
                          }}
                        >
                          CODCLIEN
                        </TableCell>
                        <TableCell
                          sx={{
                            minWidth: 250,
                            py: 0.5,
                            px: 1,
                            fontWeight: "bold",
                            fontSize: "0.8rem",
                          }}
                        >
                          <MenuColumna
                            titulo="NOMBRE"
                            orden={ordenClientes.campo === "NOMCLIENTE" ? ordenClientes.dir : null}
                            onOrdenar={(dir) => setOrdenClientes({ campo: "NOMCLIENTE", dir })}
                            filtro={filtroNombre}
                            onFiltrar={(v) => {
                              setFiltroNombre(v);
                              setPage(0);
                            }}
                          />
                        </TableCell>
                        <TableCell
                          sx={{
                            width: 200,
                            py: 0.5,
                            px: 1,
                            fontWeight: "bold",
                            fontSize: "0.8rem",
                          }}
                        >
                          CIUDAD
                        </TableCell>
                        <TableCell
                          sx={{
                            width: 120,
                            py: 0.5,
                            px: 1,
                            fontWeight: "bold",
                            fontSize: "0.8rem",
                          }}
                        >
                          TEL1
                        </TableCell>
                        <TableCell
                          sx={{
                            width: 140,
                            py: 0.5,
                            px: 1,
                            fontWeight: "bold",
                            fontSize: "0.8rem",
                          }}
                          align="right"
                          sortDirection={ordenClientes.campo === "SUBTOTAL" ? ordenClientes.dir : false}
                        >
                          <TableSortLabel
                            active={ordenClientes.campo === "SUBTOTAL"}
                            direction={ordenClientes.campo === "SUBTOTAL" ? ordenClientes.dir : "desc"}
                            onClick={() => cambiarOrdenClientes("SUBTOTAL")}
                            sx={estiloFlechaVisible}
                          >
                            PENDIENTE
                          </TableSortLabel>
                        </TableCell>
                        <TableCell
                          sx={{
                            width: 140,
                            py: 0.5,
                            px: 1,
                            fontWeight: "bold",
                            fontSize: "0.8rem",
                          }}
                          align="right"
                          sortDirection={ordenClientes.campo === "TOTALDISP" ? ordenClientes.dir : false}
                        >
                          <TableSortLabel
                            active={ordenClientes.campo === "TOTALDISP"}
                            direction={ordenClientes.campo === "TOTALDISP" ? ordenClientes.dir : "desc"}
                            onClick={() => cambiarOrdenClientes("TOTALDISP")}
                            sx={estiloFlechaVisible}
                          >
                            DISPONIBLE
                          </TableSortLabel>
                        </TableCell>
                      </TableRow>
                    </TableHead>
                    <TableBody>
                      {!vendedorSeleccionado ? (
                        <TableRow>
                          <TableCell
                            colSpan={7}
                            align="center"
                            sx={{ py: 3 }}
                          >
                            Seleccione un vendedor para ver sus clientes
                          </TableCell>
                        </TableRow>
                      ) : cargandoClientes ? (
                        <TableRow>
                          <TableCell
                            colSpan={7}
                            align="center"
                            sx={{ py: 3 }}
                          >
                            <CircularProgress size={30} />
                          </TableCell>
                        </TableRow>
                      ) : clientesFiltrados.length === 0 ? (
                        <TableRow>
                          <TableCell
                            colSpan={7}
                            align="center"
                            sx={{ py: 3 }}
                          >
                            {filtroNombre
                              ? "Ningún cliente coincide con el filtro de NOMBRE."
                              : "No hay clientes para este vendedor"}
                          </TableCell>
                        </TableRow>
                      ) : (
                        clientesFiltrados
                          .slice(
                            page * rowsPerPage,
                            page * rowsPerPage + rowsPerPage
                          )
                          .map((cliente) => (
                            <Fragment key={cliente.id}>
                              <TableRow
                                sx={{
                                  "&:nth-of-type(odd)": { bgcolor: "#fafafa" },
                                }}
                              >
                                <TableCell sx={{ py: 0.5, px: 1 }}>
                                  <IconButton
                                    size="small"
                                    onClick={() => toggleRow(cliente.id)}
                                    sx={{ p: 0.5 }}
                                    disabled={cargandoPedidos[cliente.id]}
                                  >
                                    {cargandoPedidos[cliente.id] ? (
                                      <CircularProgress size={16} />
                                    ) : expandedRows.includes(cliente.id) ? (
                                      <ExpandLess fontSize="small" />
                                    ) : (
                                      <ExpandMore fontSize="small" />
                                    )}
                                  </IconButton>
                                </TableCell>
                                <TableCell
                                  sx={{ py: 0.5, px: 1, fontSize: "0.75rem" }}
                                >
                                  {cliente.CLIENTE}
                                </TableCell>
                                <TableCell
                                  sx={{ py: 0.5, px: 1, fontSize: "0.75rem" }}
                                >
                                  {cliente.NOMCLIENTE}
                                </TableCell>
                                <TableCell
                                  sx={{ py: 0.5, px: 1, fontSize: "0.75rem" }}
                                >
                                  {cliente.CIUDEPTO}
                                </TableCell>
                                <TableCell
                                  sx={{ py: 0.5, px: 1, fontSize: "0.75rem" }}
                                >
                                  {cliente.TELEFONO1}
                                </TableCell>
                                <TableCell
                                  sx={{ py: 0.5, px: 1, fontSize: "0.75rem" }}
                                  align="right"
                                >
                                  {formatearMoneda(
                                    parseMonto(cliente.SUBTOTAL)
                                  )}
                                </TableCell>
                                <TableCell
                                  sx={{ py: 0.5, px: 1, fontSize: "0.75rem" }}
                                  align="right"
                                >
                                  {mostrarDisp(dispCliente(cliente))}
                                </TableCell>
                              </TableRow>
                              <TableRow>
                                <TableCell
                                  colSpan={7}
                                  sx={{ paddingBottom: 0, paddingTop: 0 }}
                                >
                                  <Collapse
                                    in={expandedRows.includes(cliente.id)}
                                    timeout="auto"
                                    unmountOnExit
                                  >
                                    <Box sx={{ p: 1.5, bgcolor: "#f5f5f5" }}>
                                      {cliente.pedidos &&
                                      cliente.pedidos.length > 0 ? (
                                        <>
                                          <Typography
                                            variant="caption"
                                            sx={{ fontWeight: "bold", ml: 1 }}
                                          >
                                            Pedidos del cliente
                                          </Typography>
                                          <Table size="small">
                                            <TableHead>
                                              <TableRow>
                                                <TableCell
                                                  sx={{
                                                    py: 0.5,
                                                    px: 1,
                                                    fontSize: "0.7rem",
                                                    fontWeight: "bold",
                                                  }}
                                                >
                                                  <MenuColumna
                                                    titulo="PEDIDO"
                                                    orden={ordenPedidos.campo === "PEDIDO" ? ordenPedidos.dir : null}
                                                    onOrdenar={(dir) => setOrdenPedidos({ campo: "PEDIDO", dir })}
                                                    filtro={filtroPedido}
                                                    onFiltrar={setFiltroPedido}
                                                  />
                                                </TableCell>
                                                <TableCell
                                                  sx={{
                                                    py: 0.5,
                                                    px: 1,
                                                    fontSize: "0.7rem",
                                                    fontWeight: "bold",
                                                  }}
                                                >
                                                  ESTADO
                                                </TableCell>
                                                <TableCell
                                                  sx={{
                                                    py: 0.5,
                                                    px: 1,
                                                    fontSize: "0.7rem",
                                                    fontWeight: "bold",
                                                  }}
                                                >
                                                  <MenuColumna
                                                    titulo="FECHA"
                                                    tipo="fecha"
                                                    orden={ordenPedidos.campo === "FECHA_PEDIDO" ? ordenPedidos.dir : null}
                                                    onOrdenar={(dir) => setOrdenPedidos({ campo: "FECHA_PEDIDO", dir })}
                                                    filtro={filtroFecha}
                                                    onFiltrar={setFiltroFecha}
                                                  />
                                                </TableCell>
                                                <TableCell
                                                  sx={{
                                                    py: 0.5,
                                                    px: 1,
                                                    fontSize: "0.7rem",
                                                    fontWeight: "bold",
                                                  }}
                                                  align="right"
                                                >
                                                  TOTAL
                                                </TableCell>
                                                <TableCell
                                                  sx={{
                                                    py: 0.5,
                                                    px: 1,
                                                    fontSize: "0.7rem",
                                                    fontWeight: "bold",
                                                  }}
                                                  align="center"
                                                >
                                                  ANULAR
                                                </TableCell>
                                                <TableCell
                                                  sx={{
                                                    py: 0.5,
                                                    px: 1,
                                                    fontSize: "0.7rem",
                                                    fontWeight: "bold",
                                                  }}
                                                  align="right"
                                                >
                                                  TOTAL DIPO
                                                </TableCell>
                                              </TableRow>
                                            </TableHead>
                                            <TableBody>
                                              {pedidosOrdenados(cliente.pedidos).length === 0 && (
                                                <TableRow>
                                                  <TableCell
                                                    colSpan={6}
                                                    align="center"
                                                    sx={{ py: 1, fontSize: "0.75rem", color: "text.secondary" }}
                                                  >
                                                    Ningún pedido coincide con el filtro.
                                                  </TableCell>
                                                </TableRow>
                                              )}
                                              {pedidosOrdenados(cliente.pedidos).map((pedido) => (
                                                <TableRow
                                                  key={pedido.id}
                                                  onClick={() => {
                                                    const params = {
                                                      pedidoId: pedido.PEDIDO,
                                                      tab: 1,
                                                      from: "pendientes",
                                                    };
                                                    const encoded =
                                                      encodeParams(params);
                                                    router.push(
                                                      `/start/pedidos/pedidosC?data=${encoded}`
                                                    );
                                                  }}
                                                  sx={{
                                                    cursor: "pointer",
                                                    "&:hover": {
                                                      backgroundColor:
                                                        "action.hover",
                                                    },
                                                  }}
                                                >
                                                  <TableCell
                                                    sx={{
                                                      py: 0.5,
                                                      px: 1,
                                                      fontSize: "0.7rem",
                                                    }}
                                                  >
                                                    <PedidoCellRenderer
                                                      value={pedido.PEDIDO}
                                                    />
                                                  </TableCell>
                                                  <TableCell
                                                    sx={{
                                                      py: 0.5,
                                                      px: 1,
                                                      fontSize: "0.7rem",
                                                    }}
                                                  >
                                                    {pedido.ESTADO}
                                                  </TableCell>
                                                  <TableCell
                                                    sx={{
                                                      py: 0.5,
                                                      px: 1,
                                                      fontSize: "0.7rem",
                                                    }}
                                                  >
                                                    {new Date(
                                                      pedido.FECHA_PEDIDO
                                                    ).toLocaleDateString(
                                                      "es-CO"
                                                    )}
                                                  </TableCell>
                                                  <TableCell
                                                    sx={{
                                                      py: 0.5,
                                                      px: 1,
                                                      fontSize: "0.7rem",
                                                    }}
                                                    align="right"
                                                  >
                                                    {formatearMoneda(
                                                      parseMonto(
                                                        pedido.SUBTOTAL
                                                      )
                                                    )}
                                                  </TableCell>
                                                  <TableCell
                                                    sx={{ py: 0.5, px: 1 }}
                                                    align="center"
                                                    onClick={(e) =>
                                                      e.stopPropagation()
                                                    }
                                                  >
                                                    <Checkbox
                                                      checked={
                                                        pedido.anular || false
                                                      }
                                                      onChange={(e) =>
                                                        handleCheckboxChange(
                                                          cliente.id,
                                                          pedido,
                                                          e
                                                        )
                                                      }
                                                      onClick={(e) =>
                                                        e.stopPropagation()
                                                      }
                                                      size="small"
                                                      sx={{ p: 0.5 }}
                                                    />
                                                  </TableCell>
                                                  <TableCell
                                                    sx={{
                                                      py: 0.5,
                                                      px: 1,
                                                      fontSize: "0.7rem",
                                                    }}
                                                    align="right"
                                                  >
                                                    {mostrarDisp(dispPedido(pedido))}
                                                  </TableCell>
                                                </TableRow>
                                              ))}
                                            </TableBody>
                                          </Table>
                                        </>
                                      ) : (
                                        <Typography
                                          variant="body2"
                                          sx={{
                                            color: "text.secondary",
                                            fontSize: "0.75rem"
                                          }}>
                                          {cliente.pedidosCargados
                                            ? "Este cliente no tiene pedidos."
                                            : "Cargando pedidos..."}
                                        </Typography>
                                      )}
                                    </Box>
                                  </Collapse>
                                </TableCell>
                              </TableRow>
                            </Fragment>
                          ))
                      )}
                    </TableBody>
                  </Table>
                </TableContainer>

                {/* Paginación */}
                {vendedorSeleccionado &&
                  clientesFiltrados.length > 0 &&
                  !cargandoClientes && (
                    <TablePagination
                      rowsPerPageOptions={isMobile ? [5, 10] : [10, 20, 50]}
                      component="div"
                      count={clientesFiltrados.length}
                      rowsPerPage={rowsPerPage}
                      page={page}
                      onPageChange={handleChangePage}
                      onRowsPerPageChange={handleChangeRowsPerPage}
                      labelRowsPerPage="Filas por página:"
                      sx={{
                        ".MuiTablePagination-selectLabel, .MuiTablePagination-displayedRows":
                          { fontSize: "0.75rem" },
                      }}
                    />
                  )}
              </Paper>

              {/* Barra de totales */}
              {vendedorSeleccionado && (
                <Paper
                  variant="outlined"
                  sx={{ p: 2, borderRadius: 2, bgcolor: "#fafafa" }}
                >
                  <Box
                    sx={{
                      display: "flex",
                      flexDirection: { xs: "column", sm: "row" },
                      justifyContent: "space-between",
                      alignItems: "center",
                      gap: 2,
                    }}
                  >
                    <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                      <Typography
                        variant="body2"
                        sx={{
                          color: "text.secondary"
                        }}
                      >
                        Registros:
                      </Typography>
                      <Typography
                        variant="body1"
                        sx={{
                          fontWeight: "medium"
                        }}
                      >
                        {clientesFiltrados.length}
                      </Typography>
                    </Box>
                    <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                      <Typography
                        variant="body2"
                        sx={{
                          color: "text.secondary"
                        }}
                      >
                        Total Pendiente:
                      </Typography>
                      <Typography
                        variant="body1"
                        color="primary"
                        sx={{
                          fontWeight: "medium"
                        }}
                      >
                        {formatearMoneda(totalPendiente)}
                      </Typography>
                    </Box>
                    <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                      <Typography
                        variant="body2"
                        sx={{
                          color: "text.secondary"
                        }}
                      >
                        Total Disponible:
                      </Typography>
                      <Typography
                        variant="body1"
                        sx={{
                          fontWeight: "medium",
                          color: "success.main"
                        }}>
                        {formatearMoneda(totalDisponible)}
                      </Typography>
                    </Box>
                  </Box>
                </Paper>
              )}
            </Box>
          </TabPanel>

          {/* Panel de la pestaña "Reporte Pendientes" */}
          <TabPanel
            value={tabValue}
            index={1}
          >
            <Box sx={{ p: { xs: 2, sm: 3 } }}>
              <ReportePendientesVendedor vendedor={vendedorSeleccionado} />
            </Box>
          </TabPanel>
          {/* Panel de la pestaña "Digitados por Facturar" */}
          <TabPanel
            value={tabValue}
            index={2}
          >
            <Box>
              <DetalleDigitadosPorFacturar vendedor={vendedorSeleccionado} />
            </Box>
          </TabPanel>
        </Paper>
      </Box>

      {/* Diálogo de confirmación para anular */}
      <Dialog
        open={confirmDialog.open}
        onClose={handleCancelAnular}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle sx={{ bgcolor: "#ffebee", color: "#c62828" }}>
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              gap: 1
            }}>
            <WarningAmber color="warning" />
            <Typography variant="h6">Confirmar anulación de pedido</Typography>
          </Box>
        </DialogTitle>
        <DialogContent dividers>
          <DialogContentText gutterBottom>
            Está a punto de anular el siguiente pedido. Esta acción no se puede
            deshacer.
          </DialogContentText>
          <Paper
            variant="outlined"
            sx={{ p: 2, mt: 2, bgcolor: "#fafafa", borderRadius: 2 }}
          >
            <Grid2
              container
              spacing={2}
            >
              <Grid2 size={{ xs: 6 }}>
                <Typography
                  variant="caption"
                  sx={{
                    color: "text.secondary"
                  }}
                >
                  Cliente
                </Typography>
                <Typography
                  variant="body1"
                  sx={{
                    fontWeight: "medium"
                  }}
                >
                  {
                    clientes.find((c) => c.id === confirmDialog.clienteId)
                      ?.CLIENTE
                  }{" "}
                  -{" "}
                  {
                    clientes.find((c) => c.id === confirmDialog.clienteId)
                      ?.NOMCLIENTE
                  }
                </Typography>
              </Grid2>
              <Grid2 size={{ xs: 6 }}>
                <Typography
                  variant="caption"
                  sx={{
                    color: "text.secondary"
                  }}
                >
                  Pedido
                </Typography>
                <Typography
                  variant="body1"
                  sx={{
                    fontWeight: "medium"
                  }}
                >
                  {confirmDialog.pedido?.PEDIDO}
                </Typography>
              </Grid2>
              <Grid2 size={{ xs: 6 }}>
                <Typography
                  variant="caption"
                  sx={{
                    color: "text.secondary"
                  }}
                >
                  Fecha
                </Typography>
                <Typography variant="body1">
                  {confirmDialog.pedido?.FECHA_PEDIDO
                    ? new Date(
                        confirmDialog.pedido.FECHA_PEDIDO
                      ).toLocaleDateString("es-CO", {
                        year: "numeric",
                        month: "long",
                        day: "numeric",
                      })
                    : ""}
                </Typography>
              </Grid2>
              <Grid2 size={{ xs: 6 }}>
                <Typography
                  variant="caption"
                  sx={{
                    color: "text.secondary"
                  }}
                >
                  Estado
                </Typography>
                <Typography variant="body1">
                  {confirmDialog.pedido?.ESTADO || "Pendiente"}
                </Typography>
              </Grid2>
              <Grid2 size={{ xs: 6 }}>
                <Typography
                  variant="caption"
                  sx={{
                    color: "text.secondary"
                  }}
                >
                  Total pedido
                </Typography>
                <Typography
                  variant="body1"
                  color="primary"
                  sx={{
                    fontWeight: "bold"
                  }}
                >
                  {formatearMoneda(parseMonto(confirmDialog.pedido?.SUBTOTAL))}
                </Typography>
              </Grid2>
              <Grid2 size={{ xs: 6 }}>
                <Typography
                  variant="caption"
                  sx={{
                    color: "text.secondary"
                  }}
                >
                  Total dipo
                </Typography>
                <Typography variant="body1">
                  {confirmDialog.pedido
                    ? mostrarDisp(dispPedido(confirmDialog.pedido))
                    : ""}
                </Typography>
              </Grid2>
            </Grid2>
          </Paper>
        </DialogContent>
        <DialogActions>
          <Button
            variant="contained"
            startIcon={<CloseIcon />}
            color="neutro"
            onClick={handleCancelAnular}
            disabled={anulando}
            sx={{ borderRadius: 2, textTransform: "none" }}
          >
            Cancelar
          </Button>
          <Button
            onClick={handleConfirmAnular}
            variant="contained"
            startIcon={!anulando && <DeleteIcon />}
            color="error"
            disabled={anulando}
            sx={{ borderRadius: 2, textTransform: "none", boxShadow: 2 }}
          >
            {anulando ? <CircularProgress size={24} /> : "Confirmar anulación"}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Snackbar */}
      <Snackbar
        open={snackbar.open}
        autoHideDuration={4000}
        onClose={handleCloseSnackbar}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
      >
        <Alert
          onClose={handleCloseSnackbar}
          severity={snackbar.severity}
          variant="filled"
        >
          {snackbar.message}
        </Alert>
      </Snackbar>

      <GuiasModal
        open={guiasModalOpen}
        onClose={() => setGuiasModalOpen(false)}
      />

      {/* Modal de carga para PDF */}
      <Dialog
        open={modalCargandoPDF}
        slotProps={{
          paper: {
            style: {
              borderRadius: 16,
              padding: 24,
              minWidth: 300,
              textAlign: "center",
            },
          }
        }}
      >
        <DialogContent>
          <CircularProgress
            size={60}
            thickness={4}
            sx={{ mb: 2 }}
          />
          <Typography
            variant="h6"
            gutterBottom
          >
            Generando PDF
          </Typography>
          <Typography
            variant="body2"
            sx={{
              color: "text.secondary"
            }}
          >
            Por favor espere...
          </Typography>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default DepuracionPendientes;

// ------------------------------------------------------------
// COMPONENTE PDF (definido fuera del componente principal)
// ------------------------------------------------------------
const pdfStyles = StyleSheet.create({
  page: {
    padding: 30,
    paddingBottom: 40, // Espacio para el pie de página
    fontSize: 8,
    fontFamily: "Helvetica",
  },
  header: {
    marginBottom: 10,
    textAlign: "center",
    fontSize: 14,
    fontWeight: "bold",
    textTransform: "uppercase",
  },
  sellerRow: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: "#000",
    marginBottom: 10,
    paddingBottom: 5,
  },
  sellerCell: { flex: 1, fontSize: 8 },
  clientSection: {
    marginTop: 10,
    borderWidth: 1,
    borderColor: "#ccc",
    padding: 5,
  },
  clientHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 5,
  },
  clientInfo: { fontSize: 8 },
  orderTable: { marginTop: 5 },
  tableRow: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: "#aaa",
    minHeight: 15,
    alignItems: "center",
  },
  tableHeader: { backgroundColor: "#f0f0f0", fontWeight: "bold" },
  orderHeaderRow: { backgroundColor: "#e0e0e0", fontWeight: "bold" },
  cell: { flex: 1, padding: 2, fontSize: 7 },
  cellRight: { flex: 1, padding: 2, fontSize: 7, textAlign: "right" },
  footer: {
    position: "absolute",
    bottom: 20,
    left: 0,
    right: 0,
    textAlign: "center",
    fontSize: 8,
    color: "grey",
  },
});

const PendientesPDF = ({
  vendor,
  clientes,
  totalCantidadPend,
  totalValorPend,
  totalDisponible,
}) => {
  const formatNumber = (num) => {
    if (typeof num !== "number" || isNaN(num)) return "0";
    return num.toLocaleString("es-CO", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    });
  };

  return (
    <Document>
      <Page
        size="LETTER"
        style={pdfStyles.page}
      >
        <Text style={pdfStyles.header}>
          PEDIDOS PENDIENTES POR VENDEDOR PARA CONFIRMAR
        </Text>

        {/* Fila de totales del vendedor */}
        <View style={pdfStyles.sellerRow}>
          <Text style={[pdfStyles.sellerCell, { fontWeight: "bold" }]}>
            {vendor.VENDEDOR} {vendor.NOMBRE}
          </Text>
          <Text style={pdfStyles.sellerCell}></Text>
          <Text style={[pdfStyles.sellerCell, { textAlign: "right" }]}>
            {formatNumber(totalCantidadPend)}
          </Text>
          <Text style={[pdfStyles.sellerCell, { textAlign: "right" }]}>
            {formatNumber(totalValorPend)}
          </Text>
          <Text style={pdfStyles.sellerCell}></Text>
          <Text style={[pdfStyles.sellerCell, { textAlign: "right" }]}>
            {formatNumber(totalDisponible)}
          </Text>
        </View>

        {/* Recorrer clientes */}
        {clientes.map((cliente) => (
          <View
            key={cliente.CLIENTE}
            style={pdfStyles.clientSection}
          >
            {/* Cabecera del cliente */}
            <View style={pdfStyles.clientHeader}>
              <View>
                <Text style={pdfStyles.clientInfo}>
                  {cliente.CLIENTE} {cliente.NOMCLIENTE}
                </Text>
                <Text style={pdfStyles.clientInfo}>{cliente.CIUDAD}</Text>
                <Text style={pdfStyles.clientInfo}>
                  TEL: {cliente.TELEFONO1}
                </Text>
              </View>
              <Text style={pdfStyles.clientInfo}>
                Total Cliente:{" "}
                {formatNumber(
                  cliente.pedidos.reduce((sum, p) => sum + p.totalPedido, 0)
                )}
              </Text>
            </View>

            {/* Pedidos del cliente */}
            {cliente.pedidos.map((pedido) => (
              <View
                key={pedido.PEDIDO}
                style={pdfStyles.orderTable}
              >
                {/* Fila de cabecera del pedido */}
                <View style={[pdfStyles.tableRow, pdfStyles.orderHeaderRow]}>
                  <Text style={[pdfStyles.cell, { flex: 2 }]}>
                    Pedido: {pedido.PEDIDO}
                  </Text>
                  <Text style={pdfStyles.cell}>
                    Fecha:{" "}
                    {new Date(pedido.FECHA_PEDIDO).toLocaleDateString("es-CO")}
                  </Text>
                  <Text style={[pdfStyles.cellRight, { flex: 1 }]}>
                    Total: {formatNumber(pedido.totalPedido)}
                  </Text>
                </View>

                {/* Cabecera de la tabla de ítems */}
                <View style={[pdfStyles.tableRow, pdfStyles.tableHeader]}>
                  <Text style={[pdfStyles.cell, { flex: 1.5 }]}>Código</Text>
                  <Text style={[pdfStyles.cell, { flex: 3 }]}>Descripción</Text>
                  <Text style={[pdfStyles.cellRight, { flex: 0.7 }]}>
                    Cant.
                  </Text>
                  <Text style={[pdfStyles.cellRight, { flex: 0.8 }]}>
                    Precio
                  </Text>
                  <Text style={[pdfStyles.cellRight, { flex: 1 }]}>Total</Text>
                </View>

                {/* Ítems del pedido */}
                {pedido.items.map((item, idx) => (
                  <View
                    key={idx}
                    style={pdfStyles.tableRow}
                  >
                    <Text style={[pdfStyles.cell, { flex: 1.5 }]}>
                      {item.CODIGO}
                    </Text>
                    <Text style={[pdfStyles.cell, { flex: 3 }]}>
                      {item.DESCRIPCION}
                    </Text>
                    <Text style={[pdfStyles.cellRight, { flex: 0.7 }]}>
                      {item.CANTIDAD}
                    </Text>
                    <Text style={[pdfStyles.cellRight, { flex: 0.8 }]}>
                      {formatNumber(item.PRECIO)}
                    </Text>
                    <Text style={[pdfStyles.cellRight, { flex: 1 }]}>
                      {formatNumber(item.TOTAL)}
                    </Text>
                  </View>
                ))}
              </View>
            ))}
          </View>
        ))}

        {/* Pie de página con número de página (usando render) */}
        <Text
          style={pdfStyles.footer}
          render={({ pageNumber, totalPages }) =>
            `Página ${pageNumber} de ${totalPages}`
          }
          fixed
        />
      </Page>
    </Document>
  );
};
