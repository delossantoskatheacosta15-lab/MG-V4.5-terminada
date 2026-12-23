"use client";

import React from "react";
import Link from "next/link";
import PropTypes from "prop-types";
import { Conexion } from "@/conexion";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import Grid from "@mui/material/Grid";
import {
  DataGrid,
  gridFilteredSortedRowEntriesSelector,
  useGridApiRef,
} from "@mui/x-data-grid";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuth } from "@/context/authContext";
import PrintIcon from "@mui/icons-material/Print";
import DeleteIcon from "@mui/icons-material/Delete";
import EditIcon from "@mui/icons-material/Edit";
import SaveIcon from "@mui/icons-material/Save";
import CancelIcon from "@mui/icons-material/Cancel";
import PersonIcon from "@mui/icons-material/Person";
import { useEffect, useRef, useState, useCallback, useMemo } from "react";
import Banner from "@/app/components/banner/Banner";
import PanelProductos from "@/app/components/cotizaciones/PanelProductos";
import ClientesModal from "@/app/components/modals/ClientesModal";
import useGenerarPDF from "@/app/hooks/useGenerarPDF";
import AddIcon from "@mui/icons-material/Add";
import AddToPhotosOutlinedIcon from "@mui/icons-material/AddToPhotosOutlined";
import CloseIcon from "@mui/icons-material/Close";
import useCalculoSumaSaldo from "@/app/hooks/useCalculoSumaSaldo";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import UseImportoExcel from "@/app/hooks/useImportoExcel";
import BotonExcel from "@/app/hooks/useExportoExcel";
import SepararPedido from "@/app/components/pedidos/separarPedido";
import Pendientes from "@/app/components/pedidos/pendiente";
import AdicionalesPedido from "@/app/components/pedidos/AdicionalesPedido";
import Disp from "@/app/components/pedidos/Disp";
import Especial from "@/app/components/pedidos/Especial";
import TablaPed from "@/app/components/pedidos/tablaPed";
import CancelarPedido from "@/app/components/pedidos/cancelarped";
import SelectorDireccionEmbarque from "@/app/components/pedidos/SelectorDireccionEmbarque";
import {
  Box,
  Tabs,
  Tab,
  Button,
  IconButton,
  Typography,
  Paper,
  TextField,
  useMediaQuery,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  InputAdornment,
  Tooltip,
} from "@mui/material";
import Swal from "sweetalert2";
import { width } from "@mui/system";
import { sub } from "date-fns";
import { AddToPhotosOutlined } from "@mui/icons-material";
import { SearchIcon } from "lucide-react";
import { esc } from "@/app/utils/escaparHtml";
import { ordenarLineas } from "@/app/utils/ordenarLineas";
import RefreshIcon from "@mui/icons-material/Refresh";

const encodeParams = (obj) => {
  try {
    const jsonString = JSON.stringify(obj);
    return btoa(jsonString).replace(/=/g, "");
  } catch (error) {
    console.error("Error encoding params:", error);
    return "";
  }
};

const decodeParams = (encoded) => {
  try {
    const jsonString = atob(encoded);
    return JSON.parse(jsonString);
  } catch (error) {
    console.error("Error decoding params:", error);
    return null;
  }
};

// Número de pedido que pide la URL (?pedidoId=… o ?data=… codificado).
const pedidoIdDeUrl = (searchParams) => {
  const data = searchParams.get("data");
  if (data) return decodeParams(data)?.pedidoId ?? null;
  return searchParams.get("pedidoId");
};

const mismoPedido = (a, b) =>
  a != null && b != null && String(a).trim() === String(b).trim();

// Borrador de edición del pedido (cambios sin guardar), en el navegador
const claveBorradorEdicion = (pedidoId) => `pedidoEdicion:${String(pedidoId).trim()}`;
const BORRADOR_MAXIMO_MS = 7 * 24 * 60 * 60 * 1000; // una semana

function leerBorradorEdicion(pedidoId) {
  try {
    const texto = localStorage.getItem(claveBorradorEdicion(pedidoId));
    if (!texto) return null;
    const borrador = JSON.parse(texto);
    if (!borrador?.fecha || Date.now() - new Date(borrador.fecha).getTime() > BORRADOR_MAXIMO_MS) {
      localStorage.removeItem(claveBorradorEdicion(pedidoId));
      return null;
    }
    return borrador;
  } catch {
    return null;
  }
}

function borrarBorradorEdicion(pedidoId) {
  try {
    localStorage.removeItem(claveBorradorEdicion(pedidoId));
  } catch {
    // sin acceso al almacenamiento: nada que borrar
  }
}

// Ped. Origen / Pendiente: en modo ver, si tienen número se ven como enlace
const estiloEnlacePedido = (esEnlace) => ({
  width: "100%",
  ...(esEnlace && {
    "& .MuiInputBase-root, & input": { cursor: "pointer" },
    "& input": {
      color: "#00796b",
      fontWeight: 600,
      textDecoration: "underline",
    },
  }),
});

// Total a facturar de las líneas (igual que useCalculoSumaSaldo): AFACT con
// descuento e IVA
function totalAFacturarDeLineas(lineas) {
  return (Array.isArray(lineas) ? lineas : []).reduce((suma, l) => {
    const cantidad =
      parseFloat(l.AFACT || l.CANTIDAD_A_FACTURA || l.cantafact || 0) || 0;
    const precio = parseFloat(l.PRECIO) || 0;
    if (cantidad <= 0 || precio <= 0) return suma;
    const base = precio * cantidad * (1 - (parseFloat(l.PORC_DCTO) || 0) / 100);
    return suma + base * (1 + (parseFloat(l.PORC_IMPUESTO) || 0) / 100);
  }, 0);
}

// Líneas del pedido desde el servidor. Al abrir un pedido varias partes de
// la pantalla las piden casi al mismo tiempo: si ya hay una consulta en
// camino para ese pedido, las demás usan esa misma respuesta en vez de
// pedirla otra vez (antes salían 4 consultas iguales). Solo se comparte
// mientras la consulta está en camino, así que nunca se usan datos viejos.
const lineasEnCamino = new Map();
function traerLineasPedido(pedidoId) {
  const clave = String(pedidoId ?? "").trim().toUpperCase();
  let promesa = lineasEnCamino.get(clave);
  if (!promesa) {
    promesa = fetch(
      `/internal-api/pedidos/detalle_lineas/${encodeURIComponent(String(pedidoId).trim())}?t=${Date.now()}`,
      { cache: "no-store" },
    );
    lineasEnCamino.set(clave, promesa);
    const soltar = () => {
      if (lineasEnCamino.get(clave) === promesa) lineasEnCamino.delete(clave);
    };
    promesa.then(soltar, soltar);
  }
  // Cada uno lee su propia copia de la respuesta
  return promesa.then((respuesta) => respuesta.clone());
}

// Consulta las líneas guardadas del pedido y devuelve su total a facturar
// (0 si no tiene líneas; null si no se pudo consultar)
async function consultarTotalAFacturar(pedidoId) {
  try {
    const r = await traerLineasPedido(pedidoId);
    // El backend responde 500 cuando el pedido no tiene líneas
    if (r.status === 404 || r.status === 500) return 0;
    if (!r.ok) return null;
    return totalAFacturarDeLineas(await r.json());
  } catch {
    return null;
  }
}

// Primera dirección de embarque del cliente (vacía si no tiene)
async function primeraDireccionEmbarque(clienteId) {
  try {
    const r = await fetch(
      `${Conexion.url}/clientes/direcciones_embarque/${encodeURIComponent(String(clienteId).trim())}`,
    );
    if (!r.ok) return { DIREC_EMBARQUE: "", DESC_DIREC_EMBARQUE: "" };
    const lista = await r.json();
    const d = (Array.isArray(lista) ? lista : []).find(
      (x) => x?.DIRECCION && String(x.DIRECCION).trim() !== "",
    );
    return {
      DIREC_EMBARQUE: d?.DIRECCION || "",
      DESC_DIREC_EMBARQUE: d?.DESCRIPCION || "",
    };
  } catch {
    return { DIREC_EMBARQUE: "", DESC_DIREC_EMBARQUE: "" };
  }
}

// Espera a que no haya otro aviso (Swal) abierto, p. ej. el de cliente
// moroso, para no taparlo. Máximo ~10 s.
async function esperarSinAvisos() {
  for (let i = 0; i < 40 && Swal.isVisible(); i++) {
    await new Promise((r) => setTimeout(r, 250));
  }
}

function CustomTabPanel(props) {
  const { children, value, index, ...other } = props;
  return (
    <div
      role="tabpanel"
      hidden={value !== index}
      id={`simple-tabpanel-${index}`}
      aria-labelledby={`simple-tab-${index}`}
      {...other}
    >
      {value === index && <Box>{children}</Box>}
    </div>
  );
}

CustomTabPanel.propTypes = {
  children: PropTypes.node,
  index: PropTypes.number.isRequired,
  value: PropTypes.number.isRequired,
};

function a11yProps(index) {
  return {
    id: `simple-tab-${index}`,
    "aria-controls": `simple-tabpanel-${index}`,
  };
}

export const PedidosC = () => {
  const { auth } = useAuth();
  const inputRef = useRef();
  const router = useRouter();

  const [fecha, setFecha] = useState("");
  const { pedido, setPedido } = useAuth();
  const [busqueda, setBusqueda] = useState("");
  const [productos, setProductos] = useState([]);
  const [productosP, setProductosP] = useState([]);
  const [cantidades, setCantidades] = useState({});
  const searchParams = useSearchParams();
  // El pedido guardado en memoria es el último que se abrió. Si el link pide
  // otro pedido, se empieza vacío (aviso "Cargando Pedido") en vez de mostrar
  // el anterior mientras llega el nuevo.
  const [clienteP, setClienteP] = useState(() => {
    const guardado = pedido?.[0];
    const pedidoDelLink = pedidoIdDeUrl(searchParams);
    if (!guardado?.PEDIDO) return undefined;
    if (pedidoDelLink && !mismoPedido(guardado.PEDIDO, pedidoDelLink)) return undefined;
    return guardado;
  });
  const [selectedRows, setSelectedRows] = useState([]);
  const [loadingProd, setLoadingProd] = useState(false);
  const [gestiones, setGestiones] = useState([]);
  const [loadingGestiones, setLoadingGestiones] = useState(false);
  const [errorCarga, setErrorCarga] = useState(false);
  const [cargandoBusqueda, setCargandoBusqueda] = useState(false);
  const [actualizando, setActualizando] = useState(false);
  const [editandoEncabezado, setEditandoEncabezado] = useState(false);
  const [openClienteModal, setOpenClienteModal] = useState(false);
  const [clienteOriginal, setClienteOriginal] = useState(null);
  const [rowsEditados, setRowsEditados] = useState({});
  const [rowModesModel, setRowModesModel] = useState({});
  const isSmallScreen = useMediaQuery("(max-width: 600px)");
  const [openM, setOpenM] = useState(false);
  const [value, setValue] = useState(0);
  const [excelDeshabilitado, setExcelDeshabilitado] = useState(false);
  const [seUsoExcelEnEstaEdicion, setSeUsoExcelEnEstaEdicion] = useState(false);
  const [cambiosPendientesGuardar, setCambiosPendientesGuardar] =
    useState(false);
  const [datosGuardadosPendientes, setDatosGuardadosPendientes] =
    useState(null);
  //agregar productos
  const [openAgregarProductos, setOpenAgregarProductos] = useState(false);

  // Los pedidos facturados, cancelados o anulados se consultan, pero no se
  // modifican. NORMAL (N) es editable; BACKORDER (B) tiene reglas aparte.
  // Se revisan ambos campos porque el API puede entregar el nombre o el código.
  const estadosPedido = [
    clienteP?.ESTADONOMBRE,
    clienteP?.ESTADO,
  ].map((estado) => String(estado || "").trim().toUpperCase());
  const pedidoSoloConsulta = estadosPedido.some((estado) =>
    [
      "FACTURADO",
      "FACTURADA",
      "F",
      "CANCELADO",
      "CANCELADA",
      "ANULADO",
      "ANULADA",
      "C",
    ].includes(estado),
  );

  // BACKORDER (B): no se edita el pedido, pero sí se permite DISP,
  // imprimir/PDF, cancelar y cerrar.
  const esBackorder = estadosPedido.some((estado) =>
    ["BACKORDER", "B"].includes(estado),
  );
  const pedidoSinEdicion = pedidoSoloConsulta || esBackorder;

  //redireccion
  const [esRedireccionDesdeCrear, setEsRedireccionDesdeCrear] = useState(false);
  const [pedidoRecienCreado, setPedidoRecienCreado] = useState(null);
  const [buscandoAuto, setBuscandoAuto] = useState(false);

  //datos impresion
  const [datosImpresion, setDatosImpresion] = useState([]);
  const [cargandoImpresion, setCargandoImpresion] = useState(false);

  //recuperar los datos
  const [fuenteDatos, setFuenteDatos] = useState("pendiente");
  const [cargandoDesdeMultiplesFuentes, setCargandoDesdeMultiplesFuentes] =
    useState(false);
  const [mostrarIndicadorDebug, setMostrarIndicadorDebug] = useState(false);
  const [pedidoNoEncontrado, setPedidoNoEncontrado] = useState("");
  // Sube en 1 cada vez que DISP termina: la pestaña Artículos Pendientes se recarga
  const [versionDisp, setVersionDisp] = useState(0);
  // Pedido cuyas líneas ya terminaron de cargar (para recuperar el borrador
  // sin que la carga lo pise después)
  const [lineasCargadasDe, setLineasCargadasDe] = useState(null);
  // Ya se revisó si hay borrador de edición para este pedido
  const [borradorRevisadoDe, setBorradorRevisadoDe] = useState(null);
  const [detallesAbiertos, setDetallesAbiertos] = useState(false);

  const [
    CargandoBusquedaDesdeMultiplesFuentes,
    setCargandoBusquedaDesdeMultiplesFuentes,
  ] = useState(false);

  const [MostrarIndicadorDebug, SetMostrarIndicadorDebug] = useState(false);

  const argumentoPDF = productosP;
  const {
    sumaSaldoTotal,
    sumaSaldoTotalDESC,
    subTotalAFacturar,
    totalAFacturar,
    iva19,
    iva5,
    numericSumaSaldoTotalDESC,
    numericTotalAFacturar,
    numericIva19,
    numericIva5,
  } = useCalculoSumaSaldo(productosP, value);

  const enviarTotalesAlBackend = async (totalesPersonalizados = null) => {
    if (!clienteP?.PEDIDO) return false;

    try {
      // Si se pasan totales personalizados, usarlos; si no, usar los del hook
      const totalAFacturar =
        totalesPersonalizados?.TOTAL_A_FACTURAR ?? numericTotalAFacturar;
      const totalMercaderia =
        totalesPersonalizados?.TOTAL_MERCADERIA ?? numericSumaSaldoTotalDESC;
      const totalImpuesto1 =
        totalesPersonalizados?.TOTAL_IMPUESTO1 ?? numericIva19 + numericIva5;
      const baseImpuesto1 =
        totalesPersonalizados?.BASE_IMPUESTO1 ?? numericSumaSaldoTotalDESC;

      const datosTotales = {
        ...clienteP,
        // Quien guarda queda como editor: es el usuario que Cartera muestra
        // en "Enviado por". (clienteP puede traer todavía el editor anterior
        // o vacío, y con eso se borraba el usuario recién guardado.)
        U_EDITADOPOR: String(
          auth?.PER_Usuario || auth?.USUARIO || clienteP.U_EDITADOPOR || "",
        ).trim(),
        TOTAL_A_FACTURAR: totalAFacturar,
        TOTAL_MERCADERIA: totalMercaderia,
        TOTAL_IMPUESTO1: totalImpuesto1,
        BASE_IMPUESTO1: baseImpuesto1,
      };

      const response = await fetch(
        `${Conexion.url}/pedidos/actualizar_encabezado/${clienteP.PEDIDO}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(datosTotales),
        },
      );

      return response.ok;
    } catch (error) {
      console.error("Error enviando totales:", error);
      return false;
    }
  };

  const encodedData = searchParams.get("data");

  let pedidoIdFromUrl = null;
  let tabFromUrl = null;
  let from = null;
  let filtroFromUrl = null;
  let busquedaFromUrl = null;

  if (encodedData) {
    const decoded = decodeParams(encodedData);
    if (decoded) {
      pedidoIdFromUrl = decoded.pedidoId;
      tabFromUrl = decoded.tab;
      from = decoded.from;
      filtroFromUrl = decoded.filtro;
      busquedaFromUrl = decoded.busqueda;
    }
  } else {
    const directPedidoId = searchParams.get("pedidoId");
    if (directPedidoId) {
      pedidoIdFromUrl = directPedidoId;
    }
    const directTab = searchParams.get("tab");
    if (directTab) tabFromUrl = directTab;
    const directFrom = searchParams.get("from");
    if (directFrom) from = directFrom;

    const directFiltro = searchParams.get("filtro");
    const directBusqueda = searchParams.get("busqueda");

    if (directFiltro) filtroFromUrl = directFiltro;
    if (directBusqueda) busquedaFromUrl = directBusqueda;

    console.log("Filtro recibido:", filtroFromUrl);
    console.log("Búsqueda recibida:", busquedaFromUrl);
  }

  console.log("Decoded/parsed data:", { pedidoIdFromUrl, tabFromUrl, from });

  const [cambiandoPestaña, setCambiandoPestaña] = useState(false);
  const [cargandoContenidoPestaña, setCargandoContenidoPestaña] = useState({
    0: false,
    1: false,
    2: false,
    3: false,
  });

  const [esEspecial, setEsEspecial] = useState(false);

  useEffect(() => {
    if (clienteP?.PEDIDO) {
      const esComprometido = clienteP.U_COMPESPECIAL === "SI";
      setEsEspecial(esComprometido);
    }
  }, [clienteP]);
  useEffect(() => {}, [esEspecial]);

  useEffect(() => {
    if (clienteP?.PEDIDO) {
      const pedidosConExcelUsado = JSON.parse(
        localStorage.getItem("pedidosConExcelUsado") || "[]",
      );
      if (pedidosConExcelUsado.includes(clienteP.PEDIDO)) {
        setExcelDeshabilitado(true);
      } else {
        setExcelDeshabilitado(false);
      }
    }
  }, [clienteP?.PEDIDO]);

  useEffect(() => {
    console.log(
      "rowsEditados actualizado:",
      Object.keys(rowsEditados).length,
      rowsEditados,
    );
  }, [rowsEditados]);

  useEffect(() => {
    console.log("productosP actualizado:", productosP.length, productosP);
  }, [productosP]);

  useEffect(() => {
    if (clienteP?.PEDIDO) {
      if (clienteP.IMPRESO === "S" && clienteP.IMPRESONOM !== "SI") {
        setClienteP((prev) => ({
          ...prev,
          IMPRESONOM: "SI",
        }));
      } else if (clienteP.IMPRESO === "N" && clienteP.IMPRESONOM !== "NO") {
        setClienteP((prev) => ({
          ...prev,
          IMPRESONOM: "NO",
        }));
      }
    }
  }, [clienteP?.PEDIDO, clienteP?.IMPRESO]);

  const preguntarAccionImportacion = (datosExcel) => {
    const productosExistentes = productosP.filter((p) => !p.TEMPORAL);

    if (productosExistentes.length === 0) {
      importarProductosComoAdiciones(datosExcel, "add");
      return;
    }

    Swal.fire({
      title: "Productos existentes detectados",
      html: `
      <div style="text-align: center">
        <p>Hay <strong>${productosExistentes.length}</strong> productos en el pedido.</p>
        <p>El archivo tiene <strong>${datosExcel.length}</strong> productos.</p>
        <p><strong>¿Qué deseas hacer?</strong></p>
      </div>
    `,
      icon: "question",
      showDenyButton: true,
      showCancelButton: true,
      confirmButtonText: "Reemplazar todo",
      denyButtonText: "Agregar nuevos",
      cancelButtonText: "Cancelar",
      confirmButtonColor: "#d32f2f",
      denyButtonColor: "#00796b",
      cancelButtonColor: "#37474f",
      reverseButtons: true,
    }).then((result) => {
      if (result.isConfirmed) {
        prepararReemplazoCompleto(datosExcel);
      } else if (result.isDenied) {
        importarProductosComoAdiciones(datosExcel, "add");
      }
    });
  };

  const handleCancelarExitoso = (data) => {
    if (clienteP?.PEDIDO === data.pedidoId) {
      const pedidoActualizado = {
        ...clienteP,
        ESTADONOMBRE: "CANCELADO",
        ESTADO: "C",
      };

      setClienteP(pedidoActualizado);
      setPedido([pedidoActualizado]);
    }
    if (clienteP?.PEDIDO) {
      lineasEnCamino.clear();
      conseguirProductosP();
    }
  };
  const prepararReemplazoCompleto = (datosExcel) => {
    const productosExistentes = productosP.filter((p) => !p.TEMPORAL);

    const codigosExcel = datosExcel
      .map((row) => (row["CODIGO"] ? String(row["CODIGO"]).trim() : null))
      .filter((codigo) => codigo !== null);

    const productosQueYaExisten = productosExistentes.filter((p) =>
      codigosExcel.includes(p.ARTICULO),
    );

    const productosParaEliminar = productosExistentes.filter(
      (p) => !codigosExcel.includes(p.ARTICULO),
    );

    const productosNuevos = datosExcel.filter((row) => {
      const codigo = row["CODIGO"] ? String(row["CODIGO"]).trim() : null;
      return codigo && !productosExistentes.some((p) => p.ARTICULO === codigo);
    });

    const productosParaModificar = datosExcel.filter((row) => {
      const codigo = row["CODIGO"] ? String(row["CODIGO"]).trim() : null;
      return codigo && productosExistentes.some((p) => p.ARTICULO === codigo);
    });

    Swal.fire({
      title: "Resumen del reemplazo",
      html: `
      <div style="text-align: center">
        <p>Productos existentes: <strong>${productosExistentes.length}</strong></p>
        <p>Productos en Excel: <strong>${datosExcel.length}</strong></p>
        <p><strong>Verifique los productos antes de guardar</strong></p>
      </div>
    `,
      icon: "info",
      showCancelButton: true,
      confirmButtonText: "Continuar",
      cancelButtonText: "Cancelar",
      confirmButtonColor: "#00796b",
      cancelButtonColor: "#37474f",
      width: "500px",
    }).then((result) => {
      if (result.isConfirmed) {
        ejecutarReemplazoInteligente(
          datosExcel,
          productosParaEliminar,
          productosParaModificar,
          productosNuevos,
        );
      }
    });
  };

  const ejecutarReemplazoInteligente = (
    datosExcel,
    productosParaEliminar,
    productosParaModificar,
    productosNuevos,
  ) => {
    const nuevasEliminaciones = {};
    productosParaEliminar.forEach((producto) => {
      nuevasEliminaciones[producto.ARTICULO] = {
        tipo: "ELIMINAR",
        datos: producto,
        productoOriginal: producto,
      };
    });

    const nuevasModificaciones = {};
    productosParaModificar.forEach((row, index) => {
      const codigo = row["CODIGO"] ? String(row["CODIGO"]).trim() : null;
      if (!codigo) return;

      const productoExistente = productosP.find(
        (p) => p.ARTICULO === codigo && !p.TEMPORAL,
      );
      if (!productoExistente) return;

      const nuevaCantidad = parseFloat(row["CANT"]) || productoExistente.CPed;
      const nuevoPrecio = parseFloat(row["PRECIO"]) || productoExistente.PRECIO;

      nuevasModificaciones[codigo] = {
        tipo: "MODIFICAR",
        datos: {
          CANTIDAD_PEDIDA: nuevaCantidad,
          CPed: nuevaCantidad,
          PRECIO_UNITARIO: nuevoPrecio,
          PRECIO: nuevoPrecio,
          PORC_DESCUENTO:
            parseFloat(row["DESC"]) || productoExistente.PORC_DCTO,
          PORC_DCTO: parseFloat(row["DESC"]) || productoExistente.PORC_DCTO,
        },
        productoOriginal: productoExistente,
      };
    });

    const nuevasAdiciones = {};
    const productosParaAgregar = [];

    productosNuevos.forEach((row, index) => {
      const codigo = row["CODIGO"] ? String(row["CODIGO"]).trim() : null;
      if (!codigo) return;

      const producto = {
        ARTICULO: codigo,
        DESCRIPCION: row["REFERENCIA"] || "",
        CPed: parseFloat(row["CANT"]) || 1,
        PRECIO: parseFloat(row["PRECIO"]) || 1000,
        PORC_DCTO: parseFloat(row["DESC"]) || 0,
        PORC_IMPUESTO: parseFloat(row["IVA"]),
        Em: row["EMP"] || row["UNIDAD_EMPAQUE"] || "",
        BODEGA: "1",
        AFACT: 0,
        CDesp: 0,
        DIF: 0,
        DISP: 0,
        PActual: parseFloat(row["PRECIO"]) || 1000,
        TEMPORAL: true,
        PEDIDO: clienteP?.PEDIDO,
        id_temp: `excel_${Date.now()}_${index}`,
        CANTIDAD_PEDIDA: parseFloat(row["CANT"]) || 1,
        PRECIO_UNITARIO: parseFloat(row["PRECIO"]) || 1000,
        PORC_DESCUENTO: parseFloat(row["DESC"]) || 0,
        PORC_IMPUESTO1: parseFloat(row["IVA"]),
        U_VALOR_IVA: parseFloat(row["IVA"]),
        FECHA_ENTREGA: new Date().toISOString().split("T")[0],
        FECHA_PROMETIDA: new Date().toISOString().split("T")[0],
      };

      nuevasAdiciones[codigo] = {
        tipo: "AGREGAR",
        datos: {
          ARTICULO: codigo,
          DESCRIPCION: producto.DESCRIPCION,
          CANTIDAD_PEDIDA: producto.CANTIDAD_PEDIDA,
          PRECIO_UNITARIO: producto.PRECIO_UNITARIO,
          PORC_DESCUENTO: producto.PORC_DESCUENTO,
          PORC_IMPUESTO1: producto.PORC_IMPUESTO1,
          U_VALOR_IVA: producto.PORC_IMPUESTO1,
          BODEGA: "1",
          FECHA_ENTREGA: producto.FECHA_ENTREGA,
          FECHA_PROMETIDA: producto.FECHA_PROMETIDA,
        },
        productoOriginal: null,
      };

      productosParaAgregar.push(producto);
    });

    const todosLosCambios = {
      ...nuevasEliminaciones,
      ...nuevasModificaciones,
      ...nuevasAdiciones,
    };
    setRowsEditados((prev) => ({
      ...prev,
      ...todosLosCambios,
    }));

    const productosAMantener = productosP.filter((p) => {
      if (p.TEMPORAL && !p.id_temp?.startsWith("excel_")) return true;

      const codigo = p.ARTICULO;
      return !nuevasEliminaciones[codigo];
    });

    const productosModificados = productosAMantener.map((p) => {
      const modificacion = nuevasModificaciones[p.ARTICULO];
      if (modificacion) {
        return {
          ...p,
          CPed: modificacion.datos.CPed || p.CPed,
          PRECIO: modificacion.datos.PRECIO || p.PRECIO,
          PORC_DCTO: modificacion.datos.PORC_DCTO || p.PORC_DCTO,
          CANTIDAD_PEDIDA:
            modificacion.datos.CANTIDAD_PEDIDA || p.CANTIDAD_PEDIDA,
          PRECIO_UNITARIO:
            modificacion.datos.PRECIO_UNITARIO || p.PRECIO_UNITARIO,
          PORC_DESCUENTO: modificacion.datos.PORC_DESCUENTO || p.PORC_DESCUENTO,
        };
      }
      return p;
    });

    const nuevaTabla = [...productosModificados, ...productosParaAgregar];
    setProductosP(nuevaTabla);
  };

  const importarProductosComoAdiciones = (datosExcel, mode = "add") => {
    const nuevosProductos = datosExcel
      .map((row, index) => {
        const codigo = row["CODIGO"] ? String(row["CODIGO"]).trim() : null;
        if (!codigo) return null;

        const yaExiste = productosP.some((p) => p.ARTICULO === codigo);
        if (yaExiste && mode === "add") {
          Swal.fire({
            icon: "question",
            title: `Artículo ${codigo} ya existe`,
            text: "¿Deseas actualizar la cantidad o mantener como está?",
            showCancelButton: true,
            confirmButtonText: "Actualizar",
            cancelButtonText: "Saltar",
          }).then((result) => {
            if (result.isConfirmed) {
              handleModificacionExistente(codigo, parseFloat(row["CANT"]) || 1);
            }
          });
          return null;
        }

        return {
          ARTICULO: codigo,
          DESCRIPCION: row["REFERENCIA"] || "",
          CPed: parseFloat(row["CANT"]) || 1,
          PRECIO: parseFloat(row["PRECIO"]) || 1000,
          PORC_DCTO: parseFloat(row["DESC"]) || 0,
          PORC_IMPUESTO: parseFloat(row["IVA"]),
          Em: row["EMP"] || row["UNIDAD_EMPAQUE"] || "",
          BODEGA: "1",
          AFACT: 0,
          CDesp: 0,
          DIF: 0,
          DISP: 0,
          PActual: parseFloat(row["PRECIO"]) || 1000,
          TEMPORAL: true,
          PEDIDO: clienteP?.PEDIDO,
          id_temp: `excel_add_${Date.now()}_${index}`,
          CANTIDAD_PEDIDA: parseFloat(row["CANT"]) || 1,
          PRECIO_UNITARIO: parseFloat(row["PRECIO"]) || 1000,
          PORC_DESCUENTO: parseFloat(row["DESC"]) || 0,
          PORC_IMPUESTO1: parseFloat(row["IVA"]),
          U_VALOR_IVA: parseFloat(row["IVA"]),
          FECHA_ENTREGA: new Date().toISOString().split("T")[0],
          FECHA_PROMETIDA: new Date().toISOString().split("T")[0],
        };
      })
      .filter((p) => p !== null);

    if (nuevosProductos.length === 0) {
      Swal.fire({
        icon: "info",
        title: "No hay productos nuevos para agregar",
        text: "Todos los productos del Excel ya existen en el pedido",
        timer: 2000,
      });
      return;
    }

    const nuevasAdiciones = {};
    nuevosProductos.forEach((producto) => {
      nuevasAdiciones[producto.ARTICULO] = {
        tipo: "AGREGAR",
        datos: {
          ARTICULO: producto.ARTICULO,
          DESCRIPCION: producto.DESCRIPCION,
          CANTIDAD_PEDIDA: producto.CANTIDAD_PEDIDA,
          PRECIO_UNITARIO: producto.PRECIO_UNITARIO,
          PORC_DESCUENTO: producto.PORC_DESCUENTO,
          PORC_IMPUESTO1: producto.PORC_IMPUESTO1,
          U_VALOR_IVA: producto.PORC_IMPUESTO1,
          BODEGA: "1",
          FECHA_ENTREGA: producto.FECHA_ENTREGA,
          FECHA_PROMETIDA: producto.FECHA_PROMETIDA,
        },
        productoOriginal: null,
      };
    });

    setRowsEditados((prev) => ({
      ...prev,
      ...nuevasAdiciones,
    }));

    setProductosP((prev) => [...prev, ...nuevosProductos]);

    Swal.fire({
      icon: "success",
      title: "¡Productos agregados!",
      html: `
      <div style="text-align: center">
        <p>Se agregaron <strong>${nuevosProductos.length}</strong> productos nuevos</p>
        <p>Los cambios se aplicarán cuando hagas clic en "Guardar"</p>
      </div>
    `,
      timer: 3000,
      showConfirmButton: false,
    });
  };

  const handleModificacionExistente = (articulo, nuevaCantidad) => {
    const productoExistente = productosP.find(
      (p) => p.ARTICULO === articulo && !p.TEMPORAL,
    );
    if (!productoExistente) return;

    setRowsEditados((prev) => ({
      ...prev,
      [articulo]: {
        tipo: "MODIFICAR",
        datos: {
          CANTIDAD_PEDIDA: nuevaCantidad,
          CPed: nuevaCantidad,
        },
        productoOriginal: productoExistente,
      },
    }));

    setProductosP((prev) =>
      prev.map((p) =>
        p.ARTICULO === articulo
          ? { ...p, CPed: nuevaCantidad, CANTIDAD_PEDIDA: nuevaCantidad }
          : p,
      ),
    );
  };

  const handleImportData = useCallback(
    (data, desdeExcel = false, importacionExitosa = true) => {
      if (desdeExcel && importacionExitosa && data && data.length > 0) {
        setSeUsoExcelEnEstaEdicion(true);
      } else if (desdeExcel && !importacionExitosa) {
        setSeUsoExcelEnEstaEdicion(false);
      }

      if (!data || data.length === 0) {
        Swal.fire({
          icon: "warning",
          title: "Sin datos",
          text: "No se recibieron datos para importar",
          timer: 2000,
        });
        return;
      }

      if (!editandoEncabezado) {
        Swal.fire({
          icon: "warning",
          title: "Modo edición requerido",
          text: "Activa el modo edición para importar productos",
          timer: 2000,
        });
        return;
      }

      if (desdeExcel) {
        setSeUsoExcelEnEstaEdicion(true);
      }

      const productosNuevos = data.map((producto, index) => {
        const articulo = producto.ARTICULO || producto.CODIGO || `ART_${index}`;
        const descripcion = producto.DESCRIPCION || producto.REFERENCIA || "";
        const cantidad = parseFloat(
          producto.CANTIDAD_PEDIDA || producto.CPed || producto.CANT || 1,
        );
        const precio = parseFloat(
          producto.PRECIO_UNITARIO || producto.PRECIO || 1000,
        );
        const descuento = parseFloat(
          producto.PORC_DESCUENTO || producto.PORC_DCTO || producto.DESC || 0,
        );

        return {
          ARTICULO: String(articulo).trim(),
          DESCRIPCION: String(descripcion).trim(),
          CPed: cantidad,
          PRECIO: precio,
          PORC_DCTO: descuento,
          PORC_IMPUESTO: parseFloat(
            producto.PORC_IMPUESTO || producto.PORC_IMPUESTO1,
          ),
          Em: producto.Em || producto.UNIDAD_EMPAQUE || producto.EMP || "",
          BODEGA: producto.BODEGA || "1",
          AFACT: 0,
          CDesp: 0,
          DIF: 0,
          DISP: 0,
          PActual: precio,
          TEMPORAL: true,
          PEDIDO: clienteP?.PEDIDO,
          id_temp: `excel_${Date.now()}_${index}`,
          CANTIDAD_PEDIDA: cantidad,
          PRECIO_UNITARIO: precio,
          PORC_DESCUENTO: descuento,
          PORC_IMPUESTO1: parseFloat(
            producto.PORC_IMPUESTO || producto.PORC_IMPUESTO1,
          ),
          U_VALOR_IVA: parseFloat(
            producto.PORC_IMPUESTO || producto.PORC_IMPUESTO1,
          ),
          FECHA_ENTREGA: new Date().toISOString().split("T")[0],
          FECHA_PROMETIDA: new Date().toISOString().split("T")[0],
        };
      });

      const productosExistentes = productosP.filter((p) => !p.TEMPORAL);

      if (productosExistentes.length > 0) {
        Swal.fire({
          title: "¿Qué deseas hacer?",
          html: `
        <div style="text-align: center">
          <p>Hay <strong>${productosExistentes.length}</strong> productos en el pedido.</p>
          <p>El Excel tiene <strong>${productosNuevos.length}</strong> productos.</p>
          <p><strong>Selecciona una opción:</strong></p>
        </div>
      `,
          icon: "question",
          showDenyButton: true,
          showCancelButton: true,
          confirmButtonText: "Reemplazar todo",
          denyButtonText: "Agregar nuevos",
          cancelButtonText: "Cancelar",
          confirmButtonColor: "#d32f2f",
          denyButtonColor: "#00796b",
          cancelButtonColor: "#37474f",
          reverseButtons: true,
        }).then((result) => {
          if (result.isConfirmed) {
            reemplazarTodoInteligente(productosNuevos, productosExistentes);
          } else if (result.isDenied) {
            agregarNuevosSolo(productosNuevos);
          }
        });
      } else {
        agregarNuevosSolo(productosNuevos);
      }
    },
    [clienteP?.PEDIDO, productosP, editandoEncabezado],
  );

  const reemplazarTodoInteligente = (productosNuevos, productosExistentes) => {
    const nuevosRowsEditados = {};
    const codigosNuevos = productosNuevos.map((p) => p.ARTICULO);
    const codigosExistentes = productosExistentes.map((p) => p.ARTICULO);
    const productosAEliminar = productosExistentes.filter(
      (p) => !codigosNuevos.includes(p.ARTICULO),
    );

    const productosAAgregar = productosNuevos.filter(
      (p) => !codigosExistentes.includes(p.ARTICULO),
    );

    const productosAModificar = productosNuevos.filter((p) =>
      codigosExistentes.includes(p.ARTICULO),
    );

    productosAEliminar.forEach((producto) => {
      nuevosRowsEditados[producto.ARTICULO] = {
        tipo: "ELIMINAR",
        datos: producto,
        productoOriginal: producto,
      };
    });

    productosAModificar.forEach((productoNuevo) => {
      const productoExistente = productosExistentes.find(
        (p) => p.ARTICULO === productoNuevo.ARTICULO,
      );

      if (productoExistente) {
        const hayCambios =
          productoNuevo.CPed !== productoExistente.CPed ||
          productoNuevo.PRECIO !== productoExistente.PRECIO ||
          productoNuevo.PORC_DCTO !== productoExistente.PORC_DCTO;

        if (hayCambios) {
          nuevosRowsEditados[productoNuevo.ARTICULO] = {
            tipo: "MODIFICAR",
            datos: {
              CANTIDAD_PEDIDA: productoNuevo.CANTIDAD_PEDIDA,
              CPed: productoNuevo.CPed,
              PRECIO_UNITARIO: productoNuevo.PRECIO_UNITARIO,
              PRECIO: productoNuevo.PRECIO,
              PORC_DESCUENTO: productoNuevo.PORC_DESCUENTO,
              PORC_DCTO: productoNuevo.PORC_DCTO,
            },
            productoOriginal: productoExistente,
          };
        }
      }
    });

    productosAAgregar.forEach((producto) => {
      nuevosRowsEditados[producto.ARTICULO] = {
        tipo: "AGREGAR",
        datos: {
          ARTICULO: producto.ARTICULO,
          DESCRIPCION: producto.DESCRIPCION,
          CANTIDAD_PEDIDA: producto.CANTIDAD_PEDIDA,
          PRECIO_UNITARIO: producto.PRECIO_UNITARIO,
          PORC_DESCUENTO: producto.PORC_DESCUENTO,
          PORC_IMPUESTO1: producto.PORC_IMPUESTO1,
          U_VALOR_IVA: producto.PORC_IMPUESTO1,
          BODEGA: "1",
          FECHA_ENTREGA: producto.FECHA_ENTREGA,
          FECHA_PROMETIDA: producto.FECHA_PROMETIDA,
        },
        productoOriginal: null,
      };
    });

    setRowsEditados((prev) => ({
      ...prev,
      ...nuevosRowsEditados,
    }));

    // Los agregados a mano que también vienen en el Excel se quitan: queda
    // la fila del Excel (sin repetir el producto)
    const productosTemporalesNoExcel = productosP.filter(
      (p) =>
        p.TEMPORAL &&
        !p.id_temp?.startsWith("excel_") &&
        !codigosNuevos.includes(p.ARTICULO),
    );

    const nuevaTabla = [...productosTemporalesNoExcel, ...productosNuevos];

    setProductosP(nuevaTabla);
  };

  const agregarNuevosSolo = (productosNuevos) => {
    // Se compara también con los agregados que aún no se han guardado: si
    // se importa el mismo Excel dos veces, no se repiten los productos
    const codigosExistentes = new Set(
      productosP.map((p) => String(p.ARTICULO ?? "").trim().toUpperCase()),
    );
    const productosParaAgregar = productosNuevos.filter(
      (nuevo) =>
        !codigosExistentes.has(String(nuevo.ARTICULO ?? "").trim().toUpperCase()),
    );
    const yaEstaban = productosNuevos.length - productosParaAgregar.length;

    if (productosParaAgregar.length === 0) {
      Swal.fire({
        icon: "info",
        title: "No hay productos nuevos",
        text: "Todos los productos del Excel ya existen en el pedido",
        timer: 2000,
      });
      return;
    }

    const nuevasAdiciones = {};
    productosParaAgregar.forEach((producto) => {
      nuevasAdiciones[producto.ARTICULO] = {
        tipo: "AGREGAR",
        datos: {
          ARTICULO: producto.ARTICULO,
          DESCRIPCION: producto.DESCRIPCION,
          CANTIDAD_PEDIDA: producto.CANTIDAD_PEDIDA,
          PRECIO_UNITARIO: producto.PRECIO_UNITARIO,
          PORC_DESCUENTO: producto.PORC_DESCUENTO,
          PORC_IMPUESTO1: producto.PORC_IMPUESTO1,
          U_VALOR_IVA: producto.PORC_IMPUESTO1,
          BODEGA: "1",
          FECHA_ENTREGA: producto.FECHA_ENTREGA,
          FECHA_PROMETIDA: producto.FECHA_PROMETIDA,
        },
        productoOriginal: null,
      };
    });

    setRowsEditados((prev) => ({
      ...prev,
      ...nuevasAdiciones,
    }));

    setProductosP((prev) => [...prev, ...productosParaAgregar]);

    Swal.fire({
      icon: "success",
      title: "¡Productos agregados!",
      html: `
    <div style="text-align: center">
      <p>Se agregaron <strong>${productosParaAgregar.length}</strong> productos nuevos</p>
      ${yaEstaban > 0 ? `<p><strong>${yaEstaban}</strong> ya estaban en el pedido y no se repitieron</p>` : ""}
      <p>Los cambios se aplicarán al guardar.</p>
    </div>
  `,
      timer: 3000,
      showConfirmButton: false,
    });
  };

  //datosImpreson a generarPDF
  const { generarPDF } = useGenerarPDF(
    clienteP,
    argumentoPDF,
    sumaSaldoTotalDESC,
    datosImpresion,
  );

  const depurarLineasPedido = () => {
    productosP.forEach((prod, index) => {
      const camposId = [
        "LINEA",
        "LINEA_ID",
        "ID_LINEA",
        "ID",
        "NUM_LINEA",
        "LINE_NUM",
      ];
      camposId.forEach((campo) => {
        if (prod[campo] !== undefined) {
          console.log(`  ${campo}: ${prod[campo]}`);
        }
      });
    });
  };

  const obtenerIdLineaReal = (producto) => {
    const camposPosibles = [
      "LINEA",
      "LINEA_ID",
      "ID_LINEA",
      "LINE_NUM",
      "LINE_NUMBER",
      "PEDIDO_LINEA",
      "NUM_LINEA",
      "NUMERO_LINEA",
      "ID",
    ];

    for (const campo of camposPosibles) {
      if (producto[campo] !== undefined && producto[campo] !== null) {
        const valor = producto[campo];

        if (
          campo === "ID" &&
          typeof valor === "string" &&
          valor.includes("-")
        ) {
          try {
            const partes = valor.split("-");
            if (partes.length >= 2) {
              const numeroStr = partes[partes.length - 1];
              const numero = parseInt(numeroStr, 10);
              if (!isNaN(numero) && Number.isInteger(numero)) {
                return numero;
              }
            }
          } catch (error) {
            console.warn(`Error al parsear ID con formato: ${valor}`, error);
          }
        }

        const numero = Number(valor);
        if (!isNaN(numero) && Number.isInteger(numero)) {
          return numero;
        }

        if (typeof valor === "string" && /^\d+$/.test(valor.trim())) {
          const num = parseInt(valor.trim(), 10);
          return num;
        }
      }
    }

    if (productosP.length > 0) {
      const index = productosP.findIndex(
        (p) => p.ARTICULO === producto.ARTICULO,
      );
      if (index >= 0) {
        const idPorIndice = index + 1;
        console.warn(
          `No se encontró ID de línea para ${producto.ARTICULO}, usando índice + 1: ${idPorIndice}`,
        );
        return idPorIndice;
      }
    }

    console.error(`No se pudo encontrar ID de línea para ${producto.ARTICULO}`);
    return null;
  };

  const extraerNumeroLineaDeID = (idValue) => {
    if (!idValue) return null;

    if (typeof idValue === "number") {
      return idValue;
    }

    if (typeof idValue === "string") {
      if (idValue.includes("-")) {
        const partes = idValue.split("-");
        const ultimoSegmento = partes[partes.length - 1];
        const numero = parseInt(ultimoSegmento, 10);
        if (!isNaN(numero)) {
          return numero;
        }
      }

      const numero = parseInt(idValue, 10);
      if (!isNaN(numero)) {
        return numero;
      }
    }

    return null;
  };

  // Al abrir un pedido, varias partes de la pantalla piden los datos de
  // impresión a la vez: si ya hay una consulta en curso para ese pedido, se
  // espera esa misma respuesta en vez de volver a pedirla
  const impresionEnCursoRef = useRef(null);
  const cargarDatosImpresion = (numeroPedido) => {
    if (!numeroPedido) return Promise.resolve();
    const enCurso = impresionEnCursoRef.current;
    if (enCurso?.pedido === numeroPedido) return enCurso.promesa;
    const promesa = consultarDatosImpresion(numeroPedido).finally(() => {
      if (impresionEnCursoRef.current?.promesa === promesa)
        impresionEnCursoRef.current = null;
    });
    impresionEnCursoRef.current = { pedido: numeroPedido, promesa };
    return promesa;
  };

  const consultarDatosImpresion = async (numeroPedido) => {
    if (!numeroPedido) return;

    try {
      setCargandoImpresion(true);
      const response = await fetch(
        `${Conexion.url}/pedidos/imprimir/${numeroPedido}`,
        {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
          },
        },
      );

      if (!response.ok) {
        console.warn(
          `No se pudieron cargar los datos de impresión del pedido ${numeroPedido} (HTTP ${response.status}).`,
        );
        setDatosImpresion([]);
        return null;
      }

      const datos = ordenarLineas(await response.json());

      if (datos && Array.isArray(datos)) {
        setDatosImpresion(datos);
      } else {
        setDatosImpresion([datos]);
      }

      return datos;
    } catch (error) {
      console.warn("No se pudieron cargar los datos de impresión:", error);
      setDatosImpresion([]);
      return null;
    } finally {
      setCargandoImpresion(false);
    }
  };

  const cargarPedidoPorIdBackup = async (pedidoId) => {
    try {
      setCargandoDesdeMultiplesFuentes(true);

      const response = await fetch(`/api/pedidos?pedidoId=${encodeURIComponent(String(pedidoId).trim())}`);
      if (!response.ok) throw new Error(`Error HTTP: ${response.status}`);

      const todosLosPedidos = await response.json();
      const pedidoEncontrado = todosLosPedidos.find(
        (p) => p.PEDIDO && p.PEDIDO.toString() === pedidoId.toString(),
      );

      if (pedidoEncontrado) {
        const encabezadoCompleto = await obtenerEncabezadoPedido(pedidoId);

        const pedidoCompleto = {
          ...pedidoEncontrado,
          ...(encabezadoCompleto || {}),
          // Asegurar que estos campos existan
          CONDICION_PAGO:
            encabezadoCompleto?.CONDICION_PAGO ||
            pedidoEncontrado.CONDICION_PAGO,
          DIVISION_GEOGRAFICA:
            encabezadoCompleto?.DIVISION_GEOGRAFICA1 ||
            pedidoEncontrado.DIVISION_GEOGRAFICA,
          DIVISION_GEOGRAFICA2:
            encabezadoCompleto?.DIVISION_GEOGRAFICA2 ||
            pedidoEncontrado.DIVISION_GEOGRAFICA2,
          U_CREADOPOR:
            encabezadoCompleto?.U_CREADOPOR || pedidoEncontrado.U_CREADOPOR,
          RUBRO: encabezadoCompleto?.RUBRO1 || pedidoEncontrado.RUBRO,
          RUBRO1: encabezadoCompleto?.RUBRO1 || pedidoEncontrado.RUBRO1 || "",
          RUBRO2: encabezadoCompleto?.RUBRO2 || pedidoEncontrado.RUBRO2 || "",
          RUBRO3: encabezadoCompleto?.RUBRO3 || pedidoEncontrado.RUBRO3 || "",
          RUBRO4: encabezadoCompleto?.RUBRO4 || pedidoEncontrado.RUBRO4 || "",
          RUBRO5: encabezadoCompleto?.RUBRO5 || pedidoEncontrado.RUBRO5 || "",
          OBSERVACIONES:
            encabezadoCompleto?.OBSERVACIONES ||
            pedidoEncontrado.OBSERVACIONES ||
            "",
          DIREC_EMBARQUE:
            encabezadoCompleto?.DIREC_EMBARQUE ||
            pedidoEncontrado.DIREC_EMBARQUE ||
            "",
          DESC_DIREC_EMBARQUE:
            encabezadoCompleto?.DESC_DIREC_EMBARQUE ||
            pedidoEncontrado.DESC_DIREC_EMBARQUE ||
            "",
        };

        setClienteP(pedidoCompleto);
        setPedido([pedidoCompleto]);

        if (typeof window !== "undefined") {
          sessionStorage.setItem(
            "pedidoBackup",
            JSON.stringify(pedidoCompleto),
          );
          localStorage.setItem("pedidoTemp", JSON.stringify([pedidoCompleto]));
        }

        await cargarDatosImpresion(pedidoId);
        await cargarProductosConValidacion(pedidoId);

        setCargandoDesdeMultiplesFuentes(false);
        return true;
      } else {
        console.warn(`Pedido ${pedidoId} no encontrado en API`);
        setCargandoDesdeMultiplesFuentes(false);
        setMostrarIndicadorDebug(false);
        setPedidoNoEncontrado(`No se encontró el pedido ${pedidoId}.`);
        return false;
      }
    } catch (error) {
      console.error(`Error cargando pedido ${pedidoId}:`, error);
      setCargandoDesdeMultiplesFuentes(false);
      setMostrarIndicadorDebug(false);
      setPedidoNoEncontrado(`No se pudo cargar el pedido ${pedidoId}. Intente de nuevo.`);
      return false;
    }
  };
  const asegurarDatosCargados = async () => {
    if (
      clienteP?.PEDIDO &&
      productosP.length > 0 &&
      datosImpresion.length > 0
    ) {
      return {
        success: true,
        message: "Datos ya cargados",
        pedidoId: clienteP.PEDIDO,
      };
    }

    const fuentes = [
      { nombre: "contexto", dato: pedido?.[0] },
      {
        nombre: "localStorage_temp",
        getter: () => {
          const temp = localStorage.getItem("pedidoTemp");
          return temp ? JSON.parse(temp)?.[0] : null;
        },
      },
      {
        nombre: "sessionStorage",
        getter: () => {
          const backup = sessionStorage.getItem("pedidoBackup");
          return backup ? JSON.parse(backup) : null;
        },
      },
      {
        nombre: "URL_params",
        getter: () => {
          if (typeof window === "undefined") return null;
          const params = new URLSearchParams(window.location.search);
          const pedidoId = params.get("pedidoId");
          return pedidoId ? { PEDIDO: pedidoId } : null;
        },
      },
    ];

    for (const fuente of fuentes) {
      try {
        let datos = fuente.dato || (fuente.getter ? fuente.getter() : null);

        if (datos?.PEDIDO) {
          if (!clienteP || clienteP.PEDIDO !== datos.PEDIDO) {
            setClienteP(datos);
            if (fuente.nombre === "contexto") {
              setPedido([datos]);
            }
            await cargarProductosConValidacion(datos.PEDIDO);
            if (
              datosImpresion.length === 0 ||
              datosImpresion[0]?.PEDIDO !== datos.PEDIDO
            ) {
              await cargarDatosImpresion(datos.PEDIDO);
            }
          }

          return {
            success: true,
            message: `Datos recuperados desde ${fuente.nombre}`,
            pedidoId: datos.PEDIDO,
            fuente: fuente.nombre,
          };
        }
      } catch (error) {
        console.warn(`Error verificando fuente ${fuente.nombre}:`, error);
      }
    }

    return {
      success: false,
      message: "No se pudieron recuperar los datos del pedido",
      sugerencia: "Por favor, vuelve a seleccionar el pedido desde la lista",
    };
  };

  const cargarProductosConValidacion = async (pedidoIdEsperado) => {
    let seCargo = true;
    try {
      if (clienteP?.PEDIDO !== pedidoIdEsperado) {
        seCargo = false;
        console.warn(
          `Pedido cambiado durante la carga: esperado ${pedidoIdEsperado}, actual ${clienteP?.PEDIDO}`,
        );
        setLoadingProd(false);
        return;
      }

      let tieneCache = false;
      try {
        const cache = localStorage.getItem(`pedidoLineas:${pedidoIdEsperado}`);
        const lineasGuardadas = cache ? JSON.parse(cache) : null;
        if (Array.isArray(lineasGuardadas)) {
          setProductosP(ordenarLineas(lineasGuardadas));
          tieneCache = true;
        }
      } catch (error) {
        console.warn("No se pudo recuperar el detalle guardado del pedido", error);
      }

      setErrorCarga(false);
      if (!tieneCache) setLoadingProd(true);

      const response = await traerLineasPedido(pedidoIdEsperado);

      if (!response.ok) {
        if (response.status === 404) {
          console.warn(
            `Pedido ${pedidoIdEsperado} no encontrado o sin productos`,
          );
          setProductosP([]);
          setErrorCarga(false);
          return;
        }
        throw new Error(`Error HTTP: ${response.status}`);
      }

      const datos = await response.json();

      if (datos && Array.isArray(datos)) {
        const productosReales = ordenarLineas(
          datos.filter((p) => !p.TEMPORAL && !p.id_temp),
        );

        if (clienteP?.PEDIDO === pedidoIdEsperado) {
          setProductosP(productosReales);
          localStorage.setItem(
            `pedidoLineas:${pedidoIdEsperado}`,
            JSON.stringify(productosReales),
          );
        } else {
          console.warn("Pedido cambió durante la carga, productos descartados");
        }
      } else {
        if (clienteP?.PEDIDO === pedidoIdEsperado) {
          setProductosP([]);
        }
      }

      setErrorCarga(false);
    } catch (error) {
      // El backend responde 500 cuando el pedido no tiene líneas (en vez de []).
      // Aviso suave: la tabla muestra "No hay productos para este pedido".
      console.warn("No se pudieron cargar las líneas del pedido:", error.message);
      if (!error.message.includes("404")) {
        setErrorCarga(true);

        if (!esRedireccionDesdeCrear) {
          console.warn(
            "Sin líneas para el pedido:",
            clienteP?.PEDIDO,
            error.message,
          );
        }
      } else {
        setErrorCarga(false);
        setProductosP([]);
      }
    } finally {
      setLoadingProd(false);
      if (seCargo) setLineasCargadasDe(pedidoIdEsperado);
    }
  };
  const recargarProductosDespuesDeGuardar = async (pedidoId) => {
    if (!pedidoId) return false;
    // Recién guardado: no usar una consulta que salió antes de guardar
    lineasEnCamino.clear();

    try {
      setProductosP((prev) => prev.filter((p) => !p.TEMPORAL && !p.id_temp));

      let intentos = 0;
      const maxIntentos = 3;
      let exito = false;

      while (intentos < maxIntentos && !exito) {
        intentos++;
        try {
          await cargarProductosConValidacion(pedidoId);
          exito = true;
        } catch (error) {
          console.warn(`Intento ${intentos} fallado:`, error.message);
          if (intentos < maxIntentos) {
            await new Promise((resolve) =>
              setTimeout(resolve, 1000 * intentos),
            );
          }
        }
      }

      if (!exito) {
        console.warn(
          "No se pudieron recargar los productos después de guardar",
        );
        return false;
      }

      return true;
    } catch (error) {
      console.error("Error recargando productos:", error);
      return false;
    }
  };

  // Solo se imprime un pedido APROBADO (AUTORIZADO = "S") o autorizado por el
  // sistema (Aut. sistema = "AUTORIZADO SISTEMA", si no está RETENIDO) que
  // tenga algo a facturar. Devuelve el motivo por el que no se puede (o "").
  const motivoNoImprimir = (pedido, totalAFacturar) => {
    if (!pedido?.PEDIDO) return "No hay un pedido cargado.";
    const retenido =
      pedido.AUTORIZADO === "F" || pedido.AUTORIZADONOM === "RETENIDO";
    const autorizado =
      pedido.AUTORIZADO === "S" ||
      pedido.AUTORIZADONOM === "APROBADO" ||
      (!retenido &&
        // "AUTORIZADO SISTEMA" o "AUTORIZADO SISTEMA WEB"
        String(pedido.COMENTARIO_CXC || "")
          .trim()
          .toUpperCase()
          .startsWith("AUTORIZADO SISTEMA"));
    if (!autorizado) {
      const nombre =
        pedido.AUTORIZADONOM ||
        { F: "RETENIDO", N: "NO TIENE" }[pedido.AUTORIZADO] ||
        "sin autorización";
      return `El pedido no está autorizado (Autorización: ${nombre}). Solo se pueden imprimir pedidos aprobados o autorizados por el sistema.`;
    }
    if (!(totalAFacturar > 0)) {
      return "El pedido no tiene nada a facturar (el total a facturar es 0).";
    }
    return "";
  };
  const motivoBloqueoImpresion = motivoNoImprimir(
    clienteP,
    numericTotalAFacturar,
  );

  const handleGenerarPDF = async () => {
    try {
      // Se vuelve a revisar con los datos del servidor (otro usuario pudo
      // cambiar la autorización o las cantidades mientras tanto)
      if (clienteP?.PEDIDO) {
        const [datosEncabezado, totalServidor] = await Promise.all([
          obtenerEncabezadoPedido(clienteP.PEDIDO),
          consultarTotalAFacturar(clienteP.PEDIDO),
        ]);
        const encabezado = Array.isArray(datosEncabezado)
          ? datosEncabezado[0]
          : datosEncabezado;
        if (!encabezado || totalServidor === null) {
          Swal.fire({
            icon: "error",
            title: "No se pudo imprimir",
            text: "No se pudo revisar la autorización y el total a facturar del pedido. Intenta de nuevo.",
            confirmButtonText: "Entendido",
          });
          return;
        }
        const motivo = motivoNoImprimir(
          {
            ...encabezado,
            PEDIDO: clienteP.PEDIDO,
            AUTORIZADONOM: null,
            // El encabezado no trae "Aut. sistema": se usa el del pedido
            COMENTARIO_CXC:
              encabezado.COMENTARIO_CXC ?? clienteP.COMENTARIO_CXC,
          },
          totalServidor,
        );
        if (motivo) {
          // Se muestra en pantalla la autorización al día
          setClienteP((prev) => ({
            ...prev,
            AUTORIZADO: encabezado.AUTORIZADO,
            AUTORIZADONOM:
              { S: "APROBADO", F: "RETENIDO", N: "NO TIENE" }[
                encabezado.AUTORIZADO
              ] ||
              encabezado.AUTORIZADO ||
              prev.AUTORIZADONOM,
          }));
          Swal.fire({
            icon: "warning",
            title: "No se puede imprimir",
            text: motivo,
            confirmButtonText: "Entendido",
          });
          return;
        }
      }

      let datosParaImprimir =
        datosImpresion[0]?.PEDIDO === clienteP?.PEDIDO ? datosImpresion : [];

      if (
        clienteP?.PEDIDO &&
        datosParaImprimir.length === 0
      ) {
        setCargandoImpresion(true);
        datosParaImprimir = await cargarDatosImpresion(clienteP.PEDIDO);
        setCargandoImpresion(false);
      }

      if (!clienteP?.PEDIDO) {
        Swal.fire({
          icon: "warning",
          title: "Pedido no cargado",
          text: "No hay un pedido cargado para generar el PDF",
          timer: 2000,
        });
        return;
      }

      if (!Array.isArray(datosParaImprimir) || datosParaImprimir.length === 0) {
        datosParaImprimir = (productosP || []).map((producto) => ({
          PEDIDO: clienteP.PEDIDO,
          articulo: producto.ARTICULO || "",
          referencia: producto.DESCRIPCION || "",
          u_ubicacion: producto.UB || producto.U_UBICACION || "",
          linea: producto.LINEA || producto.LIN || "",
          cantdesp: producto.CDesp ?? 0,
          cantped: producto.CPed ?? 0,
          wEmpa: producto.Em || "",
          Em: producto.Em || "",
          precio_unitario: producto.PRECIO ?? 0,
          telefono1: clienteP.TELEFONO1 || clienteP.TELEFONO || "",
          nomvende: clienteP.NOMVENDEDOR || "",
          rubro1: clienteP.RUBRO1 || "",
          rubro2: clienteP.RUBRO2 || "",
          direcembarque:
            clienteP.DESC_DIREC_EMBARQUE || clienteP.DIREC_EMBARQUE || "",
        }));
        if (datosParaImprimir.length > 0) {
          setDatosImpresion(datosParaImprimir);
        }
      }

      if (datosParaImprimir.length === 0) {
        Swal.fire({
          icon: "error",
          title: "PDF no disponible",
          text: "No hay líneas cargadas para preparar la impresión.",
          confirmButtonText: "Entendido",
        });
        return;
      }

      if (productosP.length === 0) {
        await cargarProductosConValidacion(clienteP.PEDIDO);
      }
      try {
        const responseImpreso = await fetch(
          `${Conexion.url}/pedidos/actualizacion_puntual/${
            clienteP.PEDIDO
          }?sw=2&usuario=${(auth?.PER_Usuario || auth?.USUARIO) || "sistema"}`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
          },
        );

        if (responseImpreso.ok) {
          console.log("Pedido marcado como impreso correctamente");

          setClienteP((prev) => {
            return {
              ...prev,
              IMPRESONOM: "SI",
              IMPRESO: "S",
            };
          });
          setPedido((prev) => {
            if (!prev || prev.length === 0) return prev;
            const nuevoPedido = [...prev];
            if (nuevoPedido[0]?.PEDIDO === clienteP.PEDIDO) {
              nuevoPedido[0] = {
                ...nuevoPedido[0],
                IMPRESONOM: "SI",
                IMPRESO: "S",
              };
            }
            return nuevoPedido;
          });
        } else {
          throw new Error(`HTTP ${responseImpreso.status}`);
        }
      } catch (error) {
        // Si no queda marcado como impreso, no se imprime
        console.error("Error al marcar como impreso:", error);
        Swal.fire({
          icon: "error",
          title: "No se pudo imprimir",
          text: "No se pudo marcar el pedido como impreso. Intenta de nuevo.",
          confirmButtonText: "Entendido",
        });
        return;
      }

      await generarPDF(datosParaImprimir);
    } catch (error) {
      console.error("Error al preparar PDF:", error);
      Swal.fire({
        icon: "error",
        title: "Error",
        text: "No se pudo preparar el documento para impresión",
        confirmButtonText: "Entendido",
      });
    }
  };

  useEffect(() => {
    if (tabFromUrl) {
      const tabIndex = parseInt(tabFromUrl, 10);
      if ([0, 1, 2, 3].includes(tabIndex)) {
        setValue(tabIndex);
      }
    }

    if (!pedidoIdFromUrl) return;

    if (clienteP?.PEDIDO === pedidoIdFromUrl) {
      const pedidoActual = clienteP;
      if (!pedidoActual.RUBRO1 && !pedidoActual.RUBRO2) {
        obtenerEncabezadoPedido(pedidoIdFromUrl).then((encabezado) => {
          if (encabezado && clienteP?.PEDIDO === pedidoIdFromUrl) {
            const pedidoCompleto = { ...pedidoActual, ...encabezado };
            setClienteP(pedidoCompleto);
            setPedido([pedidoCompleto]);
            localStorage.setItem("pedidoTemp", JSON.stringify([pedidoCompleto]));
          }
        });
      }
      return;
    }

    const cargarPedidoDesdeUrl = async () => {
      setCargandoDesdeMultiplesFuentes(true);
      setMostrarIndicadorDebug(true);
      try {
        const pedidoCompletoGuardado = localStorage.getItem("pedidoCompleto");
        if (pedidoCompletoGuardado) {
          const pedidoCompleto = JSON.parse(pedidoCompletoGuardado);
          if (pedidoCompleto.PEDIDO === pedidoIdFromUrl) {
            console.log(
              "Usando pedido completo guardado en URL effect:",
              pedidoCompleto,
            );
            setClienteP(pedidoCompleto);
            setPedido([pedidoCompleto]);
            await Promise.allSettled([
              cargarDatosImpresion(pedidoIdFromUrl),
              cargarProductosConValidacion(pedidoIdFromUrl),
            ]);
            localStorage.removeItem("pedidoCompleto");
            setCargandoDesdeMultiplesFuentes(false);
            return;
          }
        }
        const pedidoTemp = localStorage.getItem("pedidoTemp");
        if (pedidoTemp) {
          try {
            const parsed = JSON.parse(pedidoTemp);
            if (
              parsed &&
              parsed.length > 0 &&
              parsed[0]?.PEDIDO === pedidoIdFromUrl
            ) {
              const pedidoGuardado = parsed[0];

              if (pedidoGuardado.RUBRO3) {
                console.log(
                  "Usando pedidoTemp con RUBRO3:",
                  pedidoGuardado.RUBRO3,
                );
                setClienteP(pedidoGuardado);
                setPedido([pedidoGuardado]);
                await Promise.allSettled([
                  cargarDatosImpresion(pedidoIdFromUrl),
                  cargarProductosConValidacion(pedidoIdFromUrl),
                ]);
                setCargandoDesdeMultiplesFuentes(false);
                return;
              }

              const encabezadoCompleto =
                await obtenerEncabezadoPedido(pedidoIdFromUrl);
              if (encabezadoCompleto) {
                const pedidoCompleto = {
                  ...pedidoGuardado,
                  ...encabezadoCompleto,
                  RUBRO3:
                    encabezadoCompleto.RUBRO3 || pedidoGuardado.RUBRO3 || "",
                  RUBRO4:
                    encabezadoCompleto.RUBRO4 || pedidoGuardado.RUBRO4 || "",
                  DIRECCION_FACTURA:
                    encabezadoCompleto.DIRECCION_FACTURA ||
                    pedidoGuardado.DIRECCION_FACTURA ||
                    "",
                };
                setClienteP(pedidoCompleto);
                setPedido([pedidoCompleto]);
              } else {
                setClienteP(pedidoGuardado);
                setPedido([pedidoGuardado]);
              }
              await Promise.allSettled([
                cargarDatosImpresion(pedidoIdFromUrl),
                cargarProductosConValidacion(pedidoIdFromUrl),
              ]);
              setCargandoDesdeMultiplesFuentes(false);
              return;
            }
          } catch (e) {
            console.warn("Error parsing pedidoTemp:", e);
          }
        }

        console.log("No hay datos en localStorage, usando backup");
        await cargarPedidoPorIdBackup(pedidoIdFromUrl);
      } catch (error) {
        console.error("Error cargando pedido desde URL:", error);
      } finally {
        setCargandoDesdeMultiplesFuentes(false);
      }
    };

    cargarPedidoDesdeUrl();
  }, [searchParams, pedidoIdFromUrl, tabFromUrl]);

  useEffect(() => {
    if (clienteP?.PEDIDO || pedidoIdFromUrl) return;

    const cargarPedidoRespaldo = async () => {
      setCargandoDesdeMultiplesFuentes(true);
      try {
        if (pedido && pedido.length > 0 && pedido[0]?.PEDIDO) {
          if (!pedido[0].RUBRO1 && !pedido[0].RUBRO2) {
            const encabezadoCompleto = await obtenerEncabezadoPedido(
              pedido[0].PEDIDO,
            );
            if (encabezadoCompleto) {
              const pedidoCompleto = {
                ...pedido[0],
                ...encabezadoCompleto,
                RUBRO1: encabezadoCompleto.RUBRO1 || "",
                RUBRO2: encabezadoCompleto.RUBRO2 || "",
                RUBRO3: encabezadoCompleto.RUBRO3 || "",
                RUBRO4: encabezadoCompleto.RUBRO4 || "",
                RUBRO5: encabezadoCompleto.RUBRO5 || "",
                OBSERVACIONES: encabezadoCompleto.OBSERVACIONES || "",
              };
              setClienteP(pedidoCompleto);
              setPedido([pedidoCompleto]);
            } else {
              setClienteP(pedido[0]);
            }
          } else {
            setClienteP(pedido[0]);
          }
          await cargarDatosImpresion(pedido[0].PEDIDO);
          setCargandoDesdeMultiplesFuentes(false);
          return;
        }

        const pedidoTemp = localStorage.getItem("pedidoTemp");
        if (pedidoTemp) {
          const parsed = JSON.parse(pedidoTemp);
          if (parsed && parsed.length > 0 && parsed[0]?.PEDIDO) {
            if (!parsed[0].RUBRO1 && !parsed[0].RUBRO2) {
              const encabezadoCompleto = await obtenerEncabezadoPedido(
                parsed[0].PEDIDO,
              );
              if (encabezadoCompleto) {
                const pedidoCompleto = {
                  ...parsed[0],
                  ...encabezadoCompleto,
                  RUBRO1: encabezadoCompleto.RUBRO1 || "",
                  RUBRO2: encabezadoCompleto.RUBRO2 || "",
                  RUBRO3: encabezadoCompleto.RUBRO3 || "",
                  RUBRO4: encabezadoCompleto.RUBRO4 || "",
                  RUBRO5: encabezadoCompleto.RUBRO5 || "",
                  OBSERVACIONES: encabezadoCompleto.OBSERVACIONES || "",
                };
                setClienteP(pedidoCompleto);
                setPedido([pedidoCompleto]);
              } else {
                setClienteP(parsed[0]);
                setPedido([parsed[0]]);
              }
            } else {
              setClienteP(parsed[0]);
              setPedido([parsed[0]]);
            }
            await cargarDatosImpresion(parsed[0].PEDIDO);
          }
        }
      } catch (error) {
        console.error("Error en carga de respaldo:", error);
      } finally {
        setCargandoDesdeMultiplesFuentes(false);
      }
    };

    cargarPedidoRespaldo();
  }, []);

  useEffect(() => {
    let pedidoActual = clienteP?.PEDIDO;
    let montado = true;

    return () => {
      montado = false;
    };
  }, [clienteP?.PEDIDO]);

  // Busca este useEffect y modifícalo:
  useEffect(() => {
    if (!clienteP?.PEDIDO || esRedireccionDesdeCrear) return;
    const tieneDatosActuales =
      datosImpresion.length > 0 &&
      datosImpresion[0]?.PEDIDO === clienteP.PEDIDO;
    if (!tieneDatosActuales) void cargarDatosImpresion(clienteP.PEDIDO);
  }, [clienteP?.PEDIDO, esRedireccionDesdeCrear]);

  const puedeMostrarErrores = () => {
    return !esRedireccionDesdeCrear && !buscandoAuto;
  };
  useEffect(() => {
    if (clienteP?.PEDIDO && !esRedireccionDesdeCrear) {
      const primerProducto = productosP[0];
      const productosCorresponden = primerProducto?.PEDIDO === clienteP.PEDIDO;

      if (!productosCorresponden) {
        conseguirProductosP();
      } else {
      }
    }
  }, [clienteP?.PEDIDO, esRedireccionDesdeCrear]);
  useEffect(() => {
    const buscarPedidoRecienCreado = async () => {
      try {
        const pedidoId = localStorage.getItem("pedidoRecienCreado");

        if (!pedidoId || pedidoId.trim() === "") {
          return;
        }
        setEsRedireccionDesdeCrear(true);
        setPedidoRecienCreado(pedidoId);
        setBuscandoAuto(true);
        setBusqueda(pedidoId);
        localStorage.removeItem("pedidoRecienCreado");
        setTimeout(async () => {
          try {
            setCargandoBusqueda(true);
            let intento = 0;
            const maxIntentos = 3;
            let pedidoEncontrado = null;

            while (intento < maxIntentos && !pedidoEncontrado) {
              intento++;
              try {
                const response = await fetch(`/api/pedidos?pedidoId=${encodeURIComponent(pedidoId.trim())}`);

                if (!response.ok) {
                  throw new Error(`Error HTTP: ${response.status}`);
                }

                const todosLosPedidos = await response.json();

                if (!Array.isArray(todosLosPedidos)) {
                  console.error("La respuesta no es un array", todosLosPedidos);
                  continue;
                }

                pedidoEncontrado = todosLosPedidos.find(
                  (p) => p.PEDIDO === pedidoId.trim().toUpperCase(),
                );

                if (!pedidoEncontrado) {
                  await new Promise((resolve) =>
                    setTimeout(resolve, 1000 * intento),
                  );
                }
              } catch (error) {
                console.error(`Error en intento ${intento}:`, error);
              }
            }

            if (pedidoEncontrado) {
              const encabezadoCompleto =
                await obtenerEncabezadoPedido(pedidoId);

              const pedidoCompleto = {
                ...pedidoEncontrado,
                ...(encabezadoCompleto || {}),
                RUBRO3:
                  encabezadoCompleto?.RUBRO3 || pedidoEncontrado.RUBRO3 || "",
                RUBRO4:
                  encabezadoCompleto?.RUBRO4 || pedidoEncontrado.RUBRO4 || "",
                DIRECCION_FACTURA:
                  encabezadoCompleto?.DIRECCION_FACTURA ||
                  pedidoEncontrado.DIRECCION_FACTURA ||
                  "",
                ESTADONOMBRE:
                  pedidoEncontrado.ESTADONOMBRE ||
                  {
                    N: "NORMAL",
                    B: "BACKORDER",
                    F: "FACTURADO",
                    C: "CANCELADO",
                  }[pedidoEncontrado.ESTADO] ||
                  pedidoEncontrado.ESTADO ||
                  "",
                AUTORIZADONOM:
                  pedidoEncontrado.AUTORIZADONOM ||
                  // Códigos reales: S = APROBADO, F = RETENIDO, N = NO TIENE
                  // (antes "F" se mostraba como APROBADO por error)
                  { S: "APROBADO", F: "RETENIDO", N: "NO TIENE" }[
                    pedidoEncontrado.AUTORIZADO
                  ] ||
                  pedidoEncontrado.AUTORIZADO ||
                  "",
                IMPRESONOM:
                  pedidoEncontrado.IMPRESO === "S"
                    ? "SI"
                    : pedidoEncontrado.IMPRESO === "N"
                      ? "NO"
                      : pedidoEncontrado.IMPRESO || "",
              };
              localStorage.setItem(
                "pedidoCompleto",
                JSON.stringify(pedidoCompleto),
              );

              setClienteP(pedidoCompleto);
              setPedido([pedidoCompleto]);
              setBusqueda("");
              setValue(0);

              //datos de impresion
              await cargarDatosImpresion(pedidoId);

              setTimeout(async () => {
                await verificarClienteMorosoInactivo(
                  pedidoEncontrado.CLIENTE,
                  pedidoEncontrado.PEDIDO,
                );
              }, 1000);

              await cargarProductosConValidacion(pedidoId);

              Swal.fire({
                title: "Pedido cargado",
                text: `Pedido ${pedidoId} cargado automáticamente`,
                icon: "success",
                timer: 2000,
                showConfirmButton: false,
              });
            } else {
              Swal.fire({
                title: "Pedido en proceso",
                html: `
                  <div style="text-align: center">
                    <p>El pedido <strong>${esc(pedidoId)}</strong> aún no está disponible.</p>
                    <p>Puedes:</p>
                    <ol style="text-align: left; margin-left: 20px;">
                      <li>Esperar unos segundos y volver a intentar</li>
                      <li>Buscar el pedido manualmente más tarde</li>
                    </ol>
                  </div>
                `,
                icon: "info",
                confirmButtonText: "Entendido",
                timer: 4000,
              });
            }
          } catch (error) {
            console.error("Error en búsqueda automática:", error);

            Swal.fire({
              title: "Búsqueda incompleta",
              text: `No se pudo cargar automáticamente el pedido ${pedidoId}. Puedes buscarlo manualmente.`,
              icon: "warning",
              timer: 3000,
            });
          } finally {
            setCargandoBusqueda(false);
            setPedidoRecienCreado(null);
            setBuscandoAuto(false);
            setEsRedireccionDesdeCrear(false);
          }
        }, 1500);
      } catch (error) {
        console.error("Error en buscarPedidoRecienCreado:", error);
        setEsRedireccionDesdeCrear(false);
        setPedidoRecienCreado(null);
        setBuscandoAuto(false);
      }
    };

    buscarPedidoRecienCreado();
  }, []);

  const handleChanges = (event, newValue) => {
    if (esRedireccionDesdeCrear) {
      event.preventDefault();
      return;
    }
    if (cambiandoPestaña || cargandoContenidoPestaña[value]) {
      event.preventDefault();
      return;
    }
    if (cargandoContenidoPestaña[newValue]) {
      event.preventDefault();
      return;
    }

    setCambiandoPestaña(true);
    setValue(newValue);
    setTimeout(() => {
      setCambiandoPestaña(false);
    }, 300);
  };

  const handleOpenClienteModal = () => {
    if (esRedireccionDesdeCrear || !puedeMostrarErrores()) {
      return;
    }

    if (!editandoEncabezado) {
      Swal.fire({
        icon: "warning",
        title: "Modo edición requerido",
        text: "Debes activar el modo edición para cambiar el cliente",
        timer: 2000,
      });
      return;
    }
    setOpenClienteModal(true);
  };

  const handleCloseClienteModal = () => {
    setOpenClienteModal(false);
  };

  const handleSelectCliente = async (clienteSeleccionado) => {
    if (!editandoEncabezado) {
      Swal.fire({
        icon: "warning",
        title: "Modo edición requerido",
        text: "Debes activar el modo edición para cambiar el cliente",
        timer: 2000,
      });
      return;
    }

    try {
      Swal.fire({
        title: "Cargando datos del cliente...",
        allowOutsideClick: false,
        didOpen: () => {
          Swal.showLoading();
        },
      });

      const clienteId =
        clienteSeleccionado.CLIENTE ||
        clienteSeleccionado.CODIGO ||
        clienteSeleccionado.CODIGO_CLIENTE ||
        clienteSeleccionado.NIT ||
        clienteSeleccionado.CEDULA ||
        clienteSeleccionado.id;

      if (!clienteId) {
        throw new Error("No se pudo identificar el código del cliente");
      }

      let clienteCompleto = clienteSeleccionado;

      try {
        const response = await fetch(`/api/clientes/${clienteId}`);

        if (response.ok) {
          const data = await response.json();
          clienteCompleto = data;
        } else {
          console.warn(
            "No se pudo obtener datos completos, usando datos del modal",
          );
        }
      } catch (apiError) {
        console.warn(
          "Error en petición API, usando datos del modal:",
          apiError,
        );
      }

      const direccionNueva = await primeraDireccionEmbarque(clienteId);
      Swal.close();

      // Obtener todos los campos necesarios del cliente
      const codigoCliente =
        clienteCompleto.CLIENTE ||
        clienteCompleto.CODIGO ||
        clienteCompleto.CODIGO_CLIENTE ||
        clienteId;

      const nombreCliente =
        clienteCompleto.NOMBRE_RAZON ||
        clienteCompleto.NOMBRE ||
        clienteCompleto.NOMBRE_CLIENTE ||
        clienteCompleto.RAZON_SOCIAL ||
        clienteCompleto.NOMBREALIAS ||
        "Nombre no disponible";

      const direccionCliente =
        clienteCompleto.DIRECCION ||
        clienteCompleto.DIRECCION_FACTURA ||
        clienteCompleto.DIRECCION_ENVIO ||
        clienteCompleto.DIRECCION_PRINCIPAL ||
        "";

      const ciudadCliente =
        clienteCompleto.CIUDAD || clienteCompleto.MUNICIPIO || "";
      const deptoCliente =
        clienteCompleto.DEPARTAMENTO || clienteCompleto.DEPTO || "";

      const clienteActualizado = {
        ...clienteP,
        CLIENTE: codigoCliente,
        NOMBRE_CLIENTE: nombreCliente,
        NOMBRE_RAZON: nombreCliente,
        DIRECCION: direccionCliente,
        DIRECCION_FACTURA: direccionCliente,
        CIUDAD: ciudadCliente,
        DEPTO: deptoCliente,
        VENDEDOR: clienteCompleto.VENDEDOR || clienteP.VENDEDOR || "",
        CONDICION_PAGO:
          parseFloat(clienteCompleto.CONDICION_PAGO) ||
          clienteP.CONDICION_PAGO ||
          0,
        DIVISION_GEOGRAFICA:
          clienteCompleto.DIVISION_GEOGRAFICA ||
          clienteP.DIVISION_GEOGRAFICA ||
          "",
        DIVISION_GEOGRAFICA1:
          clienteCompleto.DIVISION_GEOGRAFICA ||
          clienteP.DIVISION_GEOGRAFICA ||
          "",
        DIVISION_GEOGRAFICA2:
          clienteCompleto.DIVISION_GEOGRAFICA2 ||
          clienteP.DIVISION_GEOGRAFICA2 ||
          "",
        RUBRO: clienteCompleto.RUBRO || clienteP.RUBRO || "",
        RUBRO1: clienteCompleto.RUBRO || clienteP.RUBRO || "",
        RUBRO2: clienteCompleto.RUBRO2 || clienteP.RUBRO2 || "",
        RUBRO3: clienteCompleto.RUBRO3 || clienteP.RUBRO3 || "",
        RUBRO4: clienteCompleto.RUBRO4 || clienteP.RUBRO4 || "",
        RUBRO5: clienteCompleto.RUBRO5 || clienteP.RUBRO5 || "",
        U_CREADOPOR: clienteCompleto.U_CREADOPOR || clienteP.U_CREADOPOR || "",
        // La dirección de envío es la del cliente nuevo, no la del anterior
        DIREC_EMBARQUE: direccionNueva.DIREC_EMBARQUE,
        DESC_DIREC_EMBARQUE: direccionNueva.DESC_DIREC_EMBARQUE,
      };

      setClienteP(clienteActualizado);
      setOpenClienteModal(false);
      setDetallesAbiertos(true);

      setPedido([clienteActualizado]);

      // Si hay productos, recargarlos para el nuevo cliente
      if (clienteP?.PEDIDO) {
        await conseguirProductosP();
      }
    } catch (error) {
      console.error("Error en handleSelectCliente:", error);
      Swal.close();

      // Fallback: usar solo datos básicos del modal
      const codigoCliente =
        clienteSeleccionado.CLIENTE ||
        clienteSeleccionado.CODIGO ||
        clienteSeleccionado.CODIGO_CLIENTE ||
        clienteSeleccionado.NIT ||
        clienteSeleccionado.CEDULA ||
        clienteSeleccionado.id;

      const nombreCliente =
        clienteSeleccionado.NOMBRE_RAZON ||
        clienteSeleccionado.NOMBRE ||
        clienteSeleccionado.NOMBRE_CLIENTE ||
        clienteSeleccionado.RAZON_SOCIAL ||
        clienteSeleccionado.NOMBREALIAS ||
        "Nombre no disponible";

      const clienteActualizado = {
        ...clienteP,
        CLIENTE: codigoCliente,
        NOMBRE_RAZON: nombreCliente,
        NOMBRE_CLIENTE: nombreCliente,
        DIREC_EMBARQUE: "",
        DESC_DIREC_EMBARQUE: "",
      };

      setClienteP(clienteActualizado);
      setOpenClienteModal(false);
      setDetallesAbiertos(true);

      Swal.fire({
        icon: "warning",
        title: "Cliente actualizado parcialmente",
        text: "Se actualizó el cliente pero algunos datos pueden faltar. Por favor, verifica los campos.",
        timer: 3000,
      });
    }
  };
  const toggleEditarEncabezado = async () => {
    if (pedidoSinEdicion) {
      Swal.fire({
        icon: "info",
        title: "Pedido de solo consulta",
        text: esBackorder
          ? "Los pedidos en BACKORDER no se pueden editar. Solo se permite DISP, imprimir y cancelar."
          : "Los pedidos facturados o cancelados no se pueden modificar.",
        confirmButtonText: "Entendido",
      });
      return;
    }

    const resultado = await asegurarDatosCargados();
    if (!resultado.success) {
      Swal.fire({
        icon: "error",
        title: "Datos no disponibles",
        html: `
        <div style="text-align: center">
          <p><strong>${esc(resultado.message)}</strong></p>
          ${resultado.sugerencia ? `<p>${esc(resultado.sugerencia)}</p>` : ""}
        </div>
      `,
        confirmButtonText: "Entendido",
      });
      return;
    }

    if (esRedireccionDesdeCrear || !puedeMostrarErrores()) {
      return;
    }

    if (!clienteP?.PEDIDO) {
      Swal.fire({
        icon: "warning",
        title: "No hay pedido cargado",
        text: "Por favor, carga un pedido primero",
        timer: 2000,
      });
      return;
    }

    const estadoActual = String(clienteP?.ESTADONOMBRE || "").toUpperCase();
    if (!editandoEncabezado && estadoActual && estadoActual !== "NORMAL") {
      const confirmacion = await Swal.fire({
        icon: "warning",
        title: `Pedido ${estadoActual.toLowerCase()}`,
        text: "Puedes editarlo, pero los cambios podrían no modificar documentos ya emitidos. ¿Deseas continuar?",
        showCancelButton: true,
        confirmButtonText: "Continuar edición",
        cancelButtonText: "Volver",
        confirmButtonColor: "#00796b",
      });
      if (!confirmacion.isConfirmed) return;
    }

    if (!editandoEncabezado) {
      setClienteOriginal({ ...clienteP });
      Swal.fire({
        icon: "info",
        title: "Modo edición activado",
        timer: 1000,
        showConfirmButton: false,
      });
    } else {
      Swal.fire({
        icon: "info",
        title: "Modo edición desactivado",
        text: "Ya no puedes modificar el pedido",
        timer: 1500,
        showConfirmButton: false,
      });
    }

    setEditandoEncabezado(!editandoEncabezado);
  };

  const cancelarEdicion = () => {
    if (esRedireccionDesdeCrear || !puedeMostrarErrores()) {
      return;
    }

    if (clienteOriginal) {
      setClienteP(clienteOriginal);
    }

    const productosTemporales = productosP.filter(
      (p) => p.TEMPORAL || p.id_temp,
    );
    const productosReales = productosP.filter((p) => !p.TEMPORAL && !p.id_temp);

    setProductosP(productosReales);

    if (clienteP?.PEDIDO) {
      cargarProductosConValidacion(clienteP.PEDIDO);
    }

    setSeUsoExcelEnEstaEdicion(false);
    setExcelDeshabilitado(false);

    if (
      Object.keys(rowsEditados).length > 0 ||
      productosTemporales.length > 0
    ) {
      const productosNuevos = Object.values(rowsEditados).filter(
        (cambio) => cambio.pendienteConfirmacionAlGuardar,
      ).length;

      Swal.fire({
        icon: "info",
        title: "Edición cancelada",
        timer: 1500,
        showConfirmButton: false,
      });
    } else {
      Swal.fire({
        icon: "info",
        title: "Edición cancelada",
        text: "Se restauraron los valores originales",
        timer: 1500,
        showConfirmButton: false,
      });
    }

    setEditandoEncabezado(false);
    setClienteOriginal(null);
    setRowsEditados({});
    setRowModesModel({});
  };
  const agregarProductosAlPedido = async (productosParaAgregar) => {
    if (!clienteP?.PEDIDO) {
      console.error("No hay pedido cargado");
      return {
        success: false,
        error: "No hay pedido cargado",
        exitosos: 0,
        fallidos: productosParaAgregar.length,
        resultados: [],
      };
    }

    try {
      const pedidoId = clienteP.PEDIDO;
      const fechaSolo = new Date().toISOString().split("T")[0];

      // Preparar todas las líneas en un solo array
      const lineasPedido = productosParaAgregar.map((producto) => ({
        ARTICULO: producto.ARTICULO,
        PRECIO_UNITARIO: parseFloat(
          producto.PRECIO || producto.precioUnitario || 1000,
        ),
        CANTIDAD_PEDIDA: parseFloat(producto.cantped || producto.cantidad || 1),
        PORC_DESCUENTO: parseFloat(
          producto.PORC_DCTO || producto.descuento || 0,
        ),
        PORC_IMPUESTO1: parseFloat(producto.PORC_IMPUESTO),
        U_VALOR_IVA: parseFloat(producto.PORC_IMPUESTO),
        BODEGA: producto.BODEGA || "1",
        FECHA_ENTREGA: fechaSolo,
        FECHA_PROMETIDA: fechaSolo,
      }));

      // Enviar TODAS las líneas en una sola petición
      const response = await fetch(
        `${Conexion.url}/pedidos/${pedidoId}/lineas-masivas/`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify(lineasPedido),
        },
      );

      if (response.ok) {
        return {
          success: true,
          exitosos: productosParaAgregar.length,
          fallidos: 0,
          resultados: productosParaAgregar.map((p) => ({
            articulo: p.ARTICULO,
            success: true,
          })),
        };
      } else {
        const errorText = await response.text();
        console.error("Error en creación masiva:", errorText);

        let errorMessage = `Error ${response.status}: ${response.statusText}`;
        try {
          const errorData = JSON.parse(errorText);
          if (errorData.detail) {
            errorMessage = errorData.detail;
          }
        } catch {
          if (errorText) errorMessage = errorText.substring(0, 200);
        }

        return {
          success: false,
          error: errorMessage,
          exitosos: 0,
          fallidos: productosParaAgregar.length,
          resultados: [],
        };
      }
    } catch (error) {
      console.error("Error en agregarProductosAlPedido:", error);
      return {
        success: false,
        error: error.message,
        exitosos: 0,
        fallidos: productosParaAgregar.length,
        resultados: [],
      };
    }
  };

  const actualizarLineaPedido = async (
    pedidoId,
    producto,
    datosActualizados,
  ) => {
    try {
      let lineaId = obtenerIdLineaReal(producto);

      if (!lineaId && producto.ID) {
        lineaId = extraerNumeroLineaDeID(producto.ID);
      }

      if (!lineaId || lineaId <= 0) {
        console.error(
          `ID de línea no válido para artículo ${producto.ARTICULO}`,
          {
            ID: producto.ID,
            LINEA: producto.LINEA,
            lineaIdExtraida: lineaId,
          },
        );
        return {
          success: false,
          error: `ID de línea no válido para artículo ${producto.ARTICULO}`,
        };
      }

      const datosParaEnviar = {
        ARTICULO: producto.ARTICULO,
        PRECIO_UNITARIO:
          parseFloat(datosActualizados.PRECIO || producto.PRECIO) || 0,
        CANTIDAD_PEDIDA:
          parseFloat(datosActualizados.CPed || producto.CPed) || 0,
        CANTIDAD_DESPACHADA:
          parseFloat(datosActualizados.CDesp || producto.CDesp) || 0,
        CANTIDAD_A_FACTURA:
          parseFloat(datosActualizados.AFACT || producto.AFACT) || 0,
        PORC_DESCUENTO:
          parseFloat(datosActualizados.PORC_DCTO || producto.PORC_DCTO) || 0,
        PORC_IMPUESTO1: parseFloat(
          datosActualizados.PORC_IMPUESTO || producto.PORC_IMPUESTO,
        ),
        U_VALOR_IVA: parseFloat(
          datosActualizados.PORC_IMPUESTO || datosActualizados.PORC_IMPUESTO,
        ),
        BODEGA: producto.BODEGA || "1",
        FECHA_ENTREGA: new Date().toISOString(),
        FECHA_PROMETIDA: new Date().toISOString(),
      };

      const response = await fetch(
        `${Conexion.url}/pedidos/${pedidoId}/lineas/${lineaId}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify(datosParaEnviar),
        },
      );

      if (!response.ok) {
        const errorText = await response.text();
        console.error(`Error ${response.status} en PUT:`, errorText);

        let errorMessage = `Error ${response.status}: ${response.statusText}`;
        try {
          const errorData = JSON.parse(errorText);
          if (errorData.detail) {
            errorMessage = errorData.detail;
          }
        } catch {
          if (errorText) errorMessage = errorText;
        }

        return {
          success: false,
          error: errorMessage,
        };
      }

      const responseData = await response.json();

      return {
        success: true,
        message: "Línea actualizada exitosamente",
        data: responseData,
      };
    } catch (error) {
      console.error(
        `Error actualizando línea para ${producto.ARTICULO}:`,
        error,
      );
      return {
        success: false,
        error: error.message,
      };
    }
  };

  const eliminarLineaPedidoAPI = async (pedidoId, lineaId) => {
    try {
      const response = await fetch(
        `${Conexion.url}/pedidos/${pedidoId}/lineas/${lineaId}`,
        {
          method: "DELETE",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
        },
      );

      if (!response.ok) {
        const errorText = await response.text();
        console.error(`Error ${response.status} en DELETE:`, errorText);

        let errorMessage = `Error ${response.status}: ${response.statusText}`;
        try {
          const errorData = JSON.parse(errorText);
          if (errorData.detail) {
            if (Array.isArray(errorData.detail)) {
              errorMessage = errorData.detail
                .map(
                  (err) =>
                    `${err.loc ? err.loc.join(".") + ": " : ""}${err.msg}`,
                )
                .join(", ");
            } else {
              errorMessage = errorData.detail;
            }
          }
        } catch {
          if (errorText) errorMessage = errorText.substring(0, 200);
        }
        throw new Error(errorMessage);
      }
      return {
        success: true,
        message: "Linea eliminada exitosamente",
      };
    } catch (error) {
      console.error(`Error eliminando linea ${lineaId}:`, error);
      return {
        success: false,
        error: error.message,
      };
    }
  };

  // Los productos nuevos, en el orden en que se eligieron (el de la tabla):
  // rowsEditados no sirve para eso, pone primero los códigos que son números
  const enOrdenDeLaTabla = (cambios) => {
    const posicion = new Map(
      (productosP || []).map((p, i) => [String(p.ARTICULO), i]),
    );
    const lugar = ([articulo]) => posicion.get(articulo) ?? posicion.size;
    return [...cambios].sort((a, b) => lugar(a) - lugar(b));
  };

  const aplicarTodosLosCambios = async () => {
    try {
      const cambiosParaAplicar = Object.entries(rowsEditados);
      if (cambiosParaAplicar.length === 0) {
        return {
          success: true,
          message: "No hay cambios para aplicar",
          exitosos: 0,
          fallidos: 0,
          resultados: [],
        };
      }

      const resultados = [];

      const adiciones = enOrdenDeLaTabla(
        cambiosParaAplicar.filter(([_, cambio]) => cambio.tipo === "AGREGAR"),
      );

      const eliminaciones = cambiosParaAplicar.filter(
        ([_, cambio]) => cambio.tipo === "ELIMINAR",
      );

      const modificaciones = cambiosParaAplicar.filter(
        ([_, cambio]) => cambio.tipo === "MODIFICAR",
      );

      if (eliminaciones.length > 0) {
        try {
          const pedidoId = clienteP.PEDIDO;

          // Obtener los IDs de línea de los productos a eliminar
          const idsLineas = [];
          const eliminacionesConError = [];

          for (const [articulo, cambio] of eliminaciones) {
            const productoOriginal = cambio.productoOriginal;
            let lineaId = obtenerIdLineaReal(productoOriginal);

            if (!lineaId && productoOriginal.ID) {
              lineaId = extraerNumeroLineaDeID(productoOriginal.ID);
            }

            if (!lineaId && productoOriginal.LINEA) {
              lineaId = extraerNumeroLineaDeID(productoOriginal.LINEA);
            }

            if (lineaId && lineaId > 0) {
              idsLineas.push(lineaId);
            } else {
              eliminacionesConError.push({
                articulo,
                error: `ID de línea no encontrado. Campos disponibles: ID=${productoOriginal.ID}, LINEA=${productoOriginal.LINEA}`,
              });
            }
          }

          // Si hay IDs válidos, enviar la solicitud masiva
          if (idsLineas.length > 0) {
            console.log(
              `Eliminando ${idsLineas.length} líneas del pedido ${pedidoId}:`,
              idsLineas,
            );

            const response = await fetch(
              `${Conexion.url}/pedidos/${pedidoId}/lineas-masivas/`,
              {
                method: "DELETE",
                headers: {
                  "Content-Type": "application/json",
                  Accept: "application/json",
                },
                body: JSON.stringify(idsLineas),
              },
            );

            if (response.ok) {
              const responseData = await response.json();
              console.log("Eliminaciones masivas exitosas:", responseData);

              // Todas las eliminaciones válidas fueron exitosas
              eliminaciones.forEach(([articulo, cambio]) => {
                const productoOriginal = cambio.productoOriginal;
                let lineaId = obtenerIdLineaReal(productoOriginal);
                if (!lineaId && productoOriginal.ID)
                  lineaId = extraerNumeroLineaDeID(productoOriginal.ID);
                if (!lineaId && productoOriginal.LINEA)
                  lineaId = extraerNumeroLineaDeID(productoOriginal.LINEA);

                if (lineaId && lineaId > 0) {
                  resultados.push({
                    articulo,
                    tipo: "ELIMINAR",
                    success: true,
                    data: responseData,
                  });
                }
              });
            } else {
              const errorText = await response.text();
              console.error(
                `Error en eliminación masiva (${response.status}):`,
                errorText,
              );

              let errorMessage = `Error ${response.status}: ${response.statusText}`;
              try {
                const errorData = JSON.parse(errorText);
                if (errorData.detail) {
                  if (Array.isArray(errorData.detail)) {
                    errorMessage = errorData.detail
                      .map(
                        (err) =>
                          `${err.loc ? err.loc.join(".") + ": " : ""}${err.msg}`,
                      )
                      .join(", ");
                  } else {
                    errorMessage = errorData.detail;
                  }
                }
              } catch {
                if (errorText)
                  errorMessage = `${errorText.substring(0, 200)}...`;
              }

              // Todas las eliminaciones válidas fallaron
              eliminaciones.forEach(([articulo, cambio]) => {
                const productoOriginal = cambio.productoOriginal;
                let lineaId = obtenerIdLineaReal(productoOriginal);
                if (!lineaId && productoOriginal.ID)
                  lineaId = extraerNumeroLineaDeID(productoOriginal.ID);
                if (!lineaId && productoOriginal.LINEA)
                  lineaId = extraerNumeroLineaDeID(productoOriginal.LINEA);

                if (lineaId && lineaId > 0) {
                  resultados.push({
                    articulo,
                    tipo: "ELIMINAR",
                    success: false,
                    error: errorMessage,
                  });
                }
              });
            }
          }

          // Procesar las eliminaciones que no tenían ID válido
          eliminacionesConError.forEach(({ articulo, error }) => {
            resultados.push({
              articulo,
              tipo: "ELIMINAR",
              success: false,
              error,
            });
          });
        } catch (error) {
          console.error("Error en eliminaciones masivas:", error);
          eliminaciones.forEach(([articulo, cambio]) => {
            resultados.push({
              articulo,
              tipo: "ELIMINAR",
              success: false,
              error: error.message,
            });
          });
        }
      }

      // Procesar adiciones - USANDO ENDPOINT MASIVO
      if (adiciones.length > 0) {
        try {
          const pedidoId = clienteP.PEDIDO;
          const fechaSolo = new Date().toISOString().split("T")[0];

          console.log(
            `Preparando ${adiciones.length} productos para agregar masivamente al pedido ${pedidoId}`,
          );

          // Preparar todas las líneas en un solo array
          const lineasParaAgregar = adiciones.map(([articulo, cambio]) => ({
            ARTICULO: articulo,
            PRECIO_UNITARIO: parseFloat(
              cambio.datos.PRECIO_UNITARIO || cambio.datos.PRECIO || 1000,
            ),
            CANTIDAD_PEDIDA: parseFloat(
              cambio.datos.CANTIDAD_PEDIDA ||
                cambio.datos.CPed ||
                cambio.datos.cantped ||
                1,
            ),
            PORC_DESCUENTO: parseFloat(
              cambio.datos.PORC_DESCUENTO || cambio.datos.PORC_DCTO || 0,
            ),
            PORC_IMPUESTO1: parseFloat(
              cambio.datos.PORC_IMPUESTO1 || cambio.datos.PORC_IMPUESTO || 0,
            ),
            U_VALOR_IVA: parseFloat(
              cambio.datos.U_VALOR_IVA || cambio.datos.PORC_IMPUESTO || 0,
            ),
            BODEGA: cambio.datos.BODEGA || "1",
            FECHA_ENTREGA: fechaSolo,
            FECHA_PROMETIDA: fechaSolo,
          }));

          // Enviar TODAS las líneas en una sola petición al endpoint masivo
          const response = await fetch(
            `${Conexion.url}/pedidos/${pedidoId}/lineas-masivas/`,
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Accept: "application/json",
              },
              body: JSON.stringify(lineasParaAgregar),
            },
          );

          if (response.ok) {
            const responseData = await response.json();
            console.log("Adiciones masivas exitosas:", responseData);

            // Todas las adiciones fueron exitosas
            adiciones.forEach(([articulo, cambio]) => {
              resultados.push({
                articulo,
                tipo: "AGREGAR",
                success: true,
                data: responseData,
              });
            });
          } else {
            const errorText = await response.text();
            console.error(
              `Error en creación masiva (${response.status}):`,
              errorText,
            );

            let errorMessage = `Error ${response.status}: ${response.statusText}`;

            try {
              const errorData = JSON.parse(errorText);
              if (errorData.detail) {
                if (Array.isArray(errorData.detail)) {
                  errorMessage = errorData.detail
                    .map(
                      (err) =>
                        `${err.loc ? err.loc.join(".") + ": " : ""}${err.msg}`,
                    )
                    .join(", ");
                } else {
                  errorMessage = errorData.detail;
                }
              }
            } catch {
              if (errorText) errorMessage = `${errorText.substring(0, 200)}...`;
            }

            // Si falla, todas las adiciones fallaron
            adiciones.forEach(([articulo, cambio]) => {
              resultados.push({
                articulo,
                tipo: "AGREGAR",
                success: false,
                error: errorMessage,
              });
            });
          }
        } catch (error) {
          console.error("Error en adiciones masivas:", error);

          // Si hay error, todas las adiciones fallaron
          adiciones.forEach(([articulo, cambio]) => {
            resultados.push({
              articulo,
              tipo: "AGREGAR",
              success: false,
              error: error.message,
            });
          });
        }
      }

      // 3. PROCESAR MODIFICACIONES - USANDO ENDPOINT MASIVO PUT
      if (modificaciones.length > 0) {
        try {
          const pedidoId = clienteP.PEDIDO;
          const fechaSolo = new Date().toISOString().split("T")[0];

          console.log(
            `Preparando ${modificaciones.length} productos para modificar masivamente`,
          );

          // Preparar todas las líneas para modificar
          const lineasParaModificar = [];
          const modificacionesConError = [];

          for (const [articulo, cambio] of modificaciones) {
            const productoOriginal = cambio.productoOriginal;
            let lineaId = obtenerIdLineaReal(productoOriginal);

            if (!lineaId && productoOriginal.ID) {
              lineaId = extraerNumeroLineaDeID(productoOriginal.ID);
            }

            if (!lineaId && productoOriginal.LINEA) {
              lineaId = extraerNumeroLineaDeID(productoOriginal.LINEA);
            }

            if (!lineaId && productoOriginal.PEDIDO_LINEA) {
              lineaId = parseInt(productoOriginal.PEDIDO_LINEA);
            }

            if (lineaId && lineaId > 0) {
              lineasParaModificar.push({
                PEDIDO_LINEA: lineaId,
                ARTICULO: articulo,
                PRECIO_UNITARIO: parseFloat(
                  cambio.datos.PRECIO_UNITARIO ||
                    cambio.datos.PRECIO ||
                    productoOriginal.PRECIO ||
                    0,
                ),
                CANTIDAD_PEDIDA: parseFloat(
                  cambio.datos.CANTIDAD_PEDIDA ||
                    cambio.datos.CPed ||
                    productoOriginal.CPed ||
                    0,
                ),
                PORC_DESCUENTO: parseFloat(
                  cambio.datos.PORC_DESCUENTO ||
                    cambio.datos.PORC_DCTO ||
                    productoOriginal.PORC_DCTO ||
                    0,
                ),
                PORC_IMPUESTO1: parseFloat(
                  cambio.datos.PORC_IMPUESTO1 ||
                    cambio.datos.PORC_IMPUESTO ||
                    productoOriginal.PORC_IMPUESTO ||
                    0,
                ),
                CANTIDAD_A_FACTURA: parseFloat(
                  cambio.datos.AFACT || productoOriginal.AFACT || 0,
                ),
                U_VALOR_IVA: parseFloat(
                  cambio.datos.PORC_IMPUESTO1 ||
                    cambio.datos.PORC_IMPUESTO ||
                    productoOriginal.PORC_IMPUESTO ||
                    0,
                ),
                BODEGA: productoOriginal.BODEGA || "1",
                FECHA_ENTREGA: fechaSolo,
                FECHA_PROMETIDA: fechaSolo,
              });
            } else {
              modificacionesConError.push({
                articulo,
                error: `ID de línea no encontrado para modificar. Campos disponibles: ID=${productoOriginal.ID}, LINEA=${productoOriginal.LINEA}, PEDIDO_LINEA=${productoOriginal.PEDIDO_LINEA}`,
              });
            }
          }

          // Si hay líneas válidas para modificar
          if (lineasParaModificar.length > 0) {
            const response = await fetch(
              `${Conexion.url}/pedidos/${pedidoId}/lineas-masivas/`,
              {
                method: "PUT",
                headers: {
                  "Content-Type": "application/json",
                  Accept: "application/json",
                },
                body: JSON.stringify(lineasParaModificar),
              },
            );

            if (response.ok) {
              const responseData = await response.json();
              console.log("Modificaciones masivas exitosas:", responseData);

              // Todas las modificaciones válidas fueron exitosas
              modificaciones.forEach(([articulo, cambio]) => {
                const productoOriginal = cambio.productoOriginal;
                let lineaId = obtenerIdLineaReal(productoOriginal);
                if (!lineaId && productoOriginal.ID)
                  lineaId = extraerNumeroLineaDeID(productoOriginal.ID);
                if (!lineaId && productoOriginal.LINEA)
                  lineaId = extraerNumeroLineaDeID(productoOriginal.LINEA);
                if (!lineaId && productoOriginal.PEDIDO_LINEA)
                  lineaId = parseInt(productoOriginal.PEDIDO_LINEA);

                if (lineaId && lineaId > 0) {
                  resultados.push({
                    articulo,
                    tipo: "MODIFICAR",
                    success: true,
                    data: responseData,
                  });
                }
              });
            } else {
              const errorText = await response.text();
              console.error(
                `Error en modificación masiva (${response.status}):`,
                errorText,
              );

              let errorMessage = `Error ${response.status}: ${response.statusText}`;
              try {
                const errorData = JSON.parse(errorText);
                if (errorData.detail) {
                  if (Array.isArray(errorData.detail)) {
                    errorMessage = errorData.detail
                      .map(
                        (err) =>
                          `${err.loc ? err.loc.join(".") + ": " : ""}${err.msg}`,
                      )
                      .join(", ");
                  } else {
                    errorMessage = errorData.detail;
                  }
                }
              } catch {
                if (errorText)
                  errorMessage = `${errorText.substring(0, 200)}...`;
              }

              // Todas las modificaciones válidas fallaron
              modificaciones.forEach(([articulo, cambio]) => {
                const productoOriginal = cambio.productoOriginal;
                let lineaId = obtenerIdLineaReal(productoOriginal);
                if (!lineaId && productoOriginal.ID)
                  lineaId = extraerNumeroLineaDeID(productoOriginal.ID);
                if (!lineaId && productoOriginal.LINEA)
                  lineaId = extraerNumeroLineaDeID(productoOriginal.LINEA);
                if (!lineaId && productoOriginal.PEDIDO_LINEA)
                  lineaId = parseInt(productoOriginal.PEDIDO_LINEA);

                if (lineaId && lineaId > 0) {
                  resultados.push({
                    articulo,
                    tipo: "MODIFICAR",
                    success: false,
                    error: errorMessage,
                  });
                }
              });
            }
          }

          // Procesar las modificaciones que no tenían ID válido
          modificacionesConError.forEach(({ articulo, error }) => {
            resultados.push({
              articulo,
              tipo: "MODIFICAR",
              success: false,
              error,
            });
          });
        } catch (error) {
          console.error("Error en modificaciones masivas:", error);
          modificaciones.forEach(([articulo, cambio]) => {
            resultados.push({
              articulo,
              tipo: "MODIFICAR",
              success: false,
              error: error.message,
            });
          });
        }
      }

      // Calcular resultados
      const exitosos = resultados.filter((r) => r.success).length;
      const fallidos = resultados.length - exitosos;

      // Limpiar rowsEditados de los cambios exitosos
      if (exitosos > 0) {
        const nuevosRowsEditados = { ...rowsEditados };
        resultados.forEach((r) => {
          if (r.success && nuevosRowsEditados[r.articulo]) {
            delete nuevosRowsEditados[r.articulo];
          }
        });
        setRowsEditados(nuevosRowsEditados);
      }

      return {
        success: fallidos === 0,
        exitosos,
        fallidos,
        resultados,
      };
    } catch (error) {
      console.error("Error en aplicarTodosLosCambios:", error);
      return {
        success: false,
        error: error.message,
        exitosos: 0,
        fallidos: 0,
        resultados: [],
      };
    }
  };

  const obtenerEncabezadoPedido = async (pedidoId) => {
    if (!pedidoId) return null;

    try {
      const response = await fetch(
        `${Conexion.url}/pedidos/encabezado/${pedidoId}`,
        {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
          },
        },
      );

      if (!response.ok) {
        throw new Error(`Error HTTP: ${response.status}`);
      }

      const datos = await response.json();
      return datos;
    } catch (error) {
      console.error("Error al obtener encabezado del pedido:", error);
      return null;
    }
  };

  // Después de DISP: recargar líneas, artículos pendientes y encabezado
  // (estado y totales) para que se vea el cambio sin recargar la página.
  const NOMBRES_ESTADO = {
    ESTADO: ["ESTADONOMBRE", { N: "NORMAL", B: "BACKORDER", F: "FACTURADO", C: "CANCELADO" }],
    AUTORIZADO: ["AUTORIZADONOM", { S: "APROBADO", F: "RETENIDO", N: "NO TIENE" }],
    IMPRESO: ["IMPRESONOM", { S: "SI", N: "NO" }],
  };
  // DISP mientras se edita: primero se guarda lo editado (para que no se
  // pierdan los productos agregados), luego se actualiza la disponibilidad y
  // se vuelve a modo editar para seguir trabajando.
  const editabaAntesDeDispRef = useRef(false);
  const guardarAntesDeDisp = async () => {
    editabaAntesDeDispRef.current = false;
    if (!editandoEncabezado || pedidoSinEdicion) return true;
    // Se guarda por debajo, sin avisos (solo se avisa si hay error)
    const guardado = await guardarEncabezadoPedido({ sinPreguntas: true });
    if (!guardado?.success) return false;
    editabaAntesDeDispRef.current = true;
    return true;
  };

  const despuesDeDisp = async () => {
    const volverAEditar = editabaAntesDeDispRef.current;
    editabaAntesDeDispRef.current = false;
    const pedidoActual = clienteP?.PEDIDO;
    setVersionDisp((v) => v + 1);
    lineasEnCamino.clear();
    const [, datos] = await Promise.all([
      conseguirProductosP(),
      obtenerEncabezadoPedido(pedidoActual),
    ]);
    const encabezado = Array.isArray(datos) ? datos[0] : datos;
    if (!encabezado || !mismoPedido(encabezado.PEDIDO ?? pedidoActual, pedidoActual)) return;
    const actualizado = { ...clienteP, ...encabezado };
    for (const [codigo, [nombre, mapa]] of Object.entries(NOMBRES_ESTADO)) {
      const valor = String(actualizado[codigo] ?? "").trim().toUpperCase();
      if (mapa[valor]) actualizado[nombre] = mapa[valor];
    }
    setClienteP(actualizado);
    setPedido([actualizado]);
    if (volverAEditar) {
      setClienteOriginal({ ...actualizado });
      setEditandoEncabezado(true);
    }
  };

  // auto = true: se agregan los productos nuevos sin preguntar (al cerrar con ✖)
  const confirmarProductosAlGuardar = async (auto = false) => {
    const productosNuevosPendientes = enOrdenDeLaTabla(
      Object.entries(rowsEditados).filter(
        ([_, cambio]) =>
          cambio.tipo === "AGREGAR" &&
          cambio.pendienteConfirmacionAlGuardar === true,
      ),
    );

    if (productosNuevosPendientes.length === 0) {
      return { confirmado: true, productosConfirmados: [] };
    }

    const confirmacion = auto ? { isConfirmed: true } : await Swal.fire({
      title: `¿Agregar ${productosNuevosPendientes.length} producto(s) al pedido?`,
      html: `
      <div style="text-align: center; font-size: 12px;">
        <p>Hay <strong>${
          productosNuevosPendientes.length
        } producto(s)</strong> nuevos que se agregarán al pedido:</p>
        <p><strong>${esc(clienteP.PEDIDO)}</strong></p>
        <div style="text-align: left; margin: 15px 0; padding: 10px; background: #f5f5f5; border-radius: 5px; max-height: 200px; overflow-y: auto;">
          ${productosNuevosPendientes
            .map(
              ([articulo, cambio]) =>
                `<p>• ${esc(articulo)} - ${esc(
                  cambio.productoInfo?.descripcion || "Sin descripción",
                )}: ${esc(cambio.productoInfo?.cantidad || 1)} unidad(es)</p>`,
            )
            .join("")}
        </div>
      </div>
    `,
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Agregar",
      cancelButtonText: "Descartar",
      confirmButtonColor: "#00796b",
      cancelButtonColor: "#37474f",
      width: "600px",
      didOpen: () => {
        const popup = Swal.getPopup();
        popup.style.border = "2px solid #000000";
        popup.style.borderRadius = "10px";
      },
    });

    if (!confirmacion.isConfirmed) {
      // Limpiar productos del estado
      const nuevosRowsEditados = { ...rowsEditados };
      const articulosParaEliminar = [];

      productosNuevosPendientes.forEach(([articulo]) => {
        if (nuevosRowsEditados[articulo]) {
          delete nuevosRowsEditados[articulo];
          articulosParaEliminar.push(articulo);
        }
      });

      // Filtrar productosP para eliminar los que fueron descartados
      const nuevosProductosP = productosP.filter(
        (p) => !articulosParaEliminar.includes(p.ARTICULO),
      );

      // Actualizar ambos estados
      setRowsEditados(nuevosRowsEditados);
      setProductosP(nuevosProductosP);

      Swal.fire({
        icon: "info",
        title: "Productos descartados",
        text: `Se eliminaron ${productosNuevosPendientes.length} productos nuevos`,
        timer: 1500,
        showConfirmButton: false,
      });

      return {
        confirmado: false,
        mensaje: "Productos descartados correctamente",
      };
    }

    const nuevosRowsEditados = { ...rowsEditados };
    productosNuevosPendientes.forEach(([articulo, cambio]) => {
      if (nuevosRowsEditados[articulo]) {
        nuevosRowsEditados[articulo] = {
          ...cambio,
          pendienteConfirmacionAlGuardar: false,
        };
      }
    });

    setRowsEditados(nuevosRowsEditados);

    return {
      confirmado: true,
      productosConfirmados: productosNuevosPendientes,
    };
  };

  // opciones.sinPreguntas = true: guarda sin preguntar nada (antes de DISP).
  // opciones.preguntarCartera = true (al cerrar con ✖): de todo lo anterior
  // solo pregunta "¿Enviar a cartera?"; si dice Sí, actualiza la
  // disponibilidad y lo envía.
  // Ojo: onClick pasa el evento como primer argumento, por eso se revisa === true.
  const guardarEncabezadoPedido = async (opciones) => {
    const sinPreguntas = opciones?.sinPreguntas === true;
    if (pedidoSinEdicion) {
      Swal.fire({
        icon: "info",
        title: "Pedido de solo consulta",
        text: esBackorder
          ? "Los pedidos en BACKORDER no se pueden editar. Solo se permite DISP, imprimir y cancelar."
          : "Los pedidos facturados o cancelados no se pueden modificar.",
        confirmButtonText: "Entendido",
      });
      return;
    }

    try {
      const resultadoConfirmacion = await confirmarProductosAlGuardar(sinPreguntas);

      if (!resultadoConfirmacion.confirmado) {
        Swal.fire({
          icon: "info",
          title: "Guardado cancelado",
          text: "Los productos nuevos fueron descartados. No se guardaron cambios.",
          timer: 2000,
          showConfirmButton: false,
        });
        return;
      }

      if (!clienteP?.PEDIDO) {
        throw new Error("No hay un pedido cargado para actualizar");
      }

      if (!clienteP.CLIENTE) {
        throw new Error("El código del cliente es requerido");
      }

      const totalCambios = Object.keys(rowsEditados).length;

      if (totalCambios === 0 && !editandoEncabezado) {
        Swal.fire({
          icon: "info",
          title: "Sin cambios",
          text: "No hay cambios para guardar en este pedido",
          timer: 1500,
          showConfirmButton: false,
        });
        return;
      }

      const fechaActual = new Date().toISOString();

      let fechaPedido = fechaActual;
      if (clienteP.FECHA_PEDIDO) {
        try {
          const fechaTest = new Date(clienteP.FECHA_PEDIDO);
          if (!isNaN(fechaTest.getTime())) {
            fechaPedido = fechaTest.toISOString();
          }
        } catch (e) {
          console.warn("Fecha inválida, usando fecha actual");
        }
      }

      const datosActualizados = {
        FECHA: fechaPedido,
        CLIENTE: (clienteP.CLIENTE || "").toString().trim(),
        NOMBRE_CLIENTE: (clienteP.NOMBRE_RAZON || clienteP.NOMBRE_CLIENTE || "")
          .toString()
          .trim(),
        DIRECCION_FACTURA: (
          clienteP.DIRECCION_FACTURA ||
          clienteP.DIRECCION ||
          ""
        )
          .toString()
          .trim(),
        DIREC_EMBARQUE: clienteP.DIREC_EMBARQUE.toString().trim() || "",
        DESC_DIREC_EMBARQUE: (clienteP.DESC_DIREC_EMBARQUE || "")
          .toString()
          .trim(),
        CONDICION_PAGO: parseFloat(clienteP.CONDICION_PAGO) || 0,
        VENDEDOR: (clienteP.VENDEDOR || "").toString().trim(),
        DIVISION_GEOGRAFICA1: (
          clienteP.DIVISION_GEOGRAFICA1 ||
          clienteP.DIVISION_GEOGRAFICA ||
          ""
        )
          .toString()
          .trim(),
        DIVISION_GEOGRAFICA2: (clienteP.DIVISION_GEOGRAFICA2 || "")
          .toString()
          .trim(),
        U_EDITADOPOR: (auth?.PER_Usuario || "").toString().trim(),
        U_COMPESPECIAL: clienteP.U_COMPESPECIAL || "NO".toString().trim(),
        RUBRO1: (clienteP.RUBRO || clienteP.RUBRO1 || "").toString().trim(),
        RUBRO2: (clienteP.RUBRO2 || "").toString().trim(),
        RUBRO3: (clienteP.RUBRO3 || "").toString().trim(),
        RUBRO4: (clienteP.RUBRO4 || "").toString().trim(),
        RUBRO5: (clienteP.RUBRO5 || "").toString().trim(),
        OBSERVACIONES: (clienteP.OBSERVACIONES || "").toString().trim(),
        IMPRESO: clienteP.IMPRESO,
      };

      const response = await fetch(
        `${Conexion.url}/pedidos/actualizar_encabezado/${clienteP.PEDIDO}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify(datosActualizados),
        },
      );

      if (!response.ok) {
        const errorText = await response.text();
        let errorMessage = `Error ${response.status}: ${response.statusText}`;

        try {
          const errorData = JSON.parse(errorText);
          if (errorData.detail) {
            if (Array.isArray(errorData.detail)) {
              errorMessage = errorData.detail
                .map((err) => {
                  if (err.loc && err.msg) {
                    return `${err.loc.join(".")}: ${err.msg}`;
                  }
                  return err.msg || JSON.stringify(err);
                })
                .join(", ");
            } else {
              errorMessage = errorData.detail;
            }
          } else if (errorData.message) {
            errorMessage = errorData.message;
          }
        } catch {
          if (errorText) errorMessage = errorText.substring(0, 200);
        }

        throw new Error(errorMessage);
      }

      const responseData = await response.json();

      setClienteP((prev) => ({
        ...prev,
        U_EDITADOPOR: auth?.PER_Usuario,
      }));

      let resultadoLineas = {
        success: true,
        exitosos: 0,
        fallidos: 0,
        resultados: [],
      };

      if (totalCambios > 0) {
        await new Promise((resolve) => setTimeout(resolve, 100));
        const resultadoAplicar = await aplicarTodosLosCambios();

        if (resultadoAplicar) {
          resultadoLineas = {
            success: resultadoAplicar.success || false,
            exitosos: resultadoAplicar.exitosos || 0,
            fallidos: resultadoAplicar.fallidos || 0,
            resultados: resultadoAplicar.resultados || [],
          };
        }
      }

      if (seUsoExcelEnEstaEdicion) {
        setExcelDeshabilitado(true);

        // Guardar en localStorage para recordar
        if (clienteP?.PEDIDO) {
          const pedidosConExcelUsado = JSON.parse(
            localStorage.getItem("pedidosConExcelUsado") || "[]",
          );
          if (!pedidosConExcelUsado.includes(clienteP.PEDIDO)) {
            pedidosConExcelUsado.push(clienteP.PEDIDO);
            localStorage.setItem(
              "pedidosConExcelUsado",
              JSON.stringify(pedidosConExcelUsado),
            );
          }
        }
      }

      Swal.close();

      const exitosos = resultadoLineas.exitosos || 0;
      const fallidos = resultadoLineas.fallidos || 0;

      if (exitosos > 0 && clienteP?.PEDIDO) {
        try {
          await new Promise((resolve) => setTimeout(resolve, 500));
          await recargarProductosDespuesDeGuardar(clienteP.PEDIDO);
        } catch (recargaError) {
          console.warn("Error en recarga de productos:", recargaError);
        }
      }

      setClienteOriginal(null);
      setRowsEditados({});
      setRowModesModel({});
      setEditandoEncabezado(false);
      setPedido([clienteP]);

      setDatosGuardadosPendientes({
        pedidoId: clienteP.PEDIDO,
        nitcliente: clienteP.CLIENTE,
        exitosos,
        fallidos,
      });

      setCambiosPendientesGuardar(true);

      const { isConfirmed: actualizarDisp } = sinPreguntas ? { isConfirmed: false } : await Swal.fire({
        title: "¿Actualizar disponibilidad?",
        text: "¿Deseas actualizar la disponibilidad de los productos ahora?",
        icon: "question",
        showCancelButton: true,
        confirmButtonText: "Sí",
        cancelButtonText: "No",
        confirmButtonColor: "#00796b",
        cancelButtonColor: "#37474f",
        didOpen: () => {
          const popup = Swal.getPopup();
          popup.style.border = "2px solid #000000";
          popup.style.borderRadius = "10px";
        },
      });

      const recalcularTotales = () => {
        let subtotal = 0;
        let subtotalConDescuento = 0;
        let iva19 = 0;
        let iva5 = 0;

        productosP.forEach((producto) => {
          const precio = parseFloat(producto.PRECIO) || 0;
          const cantidad = parseFloat(producto.CPed) || 0;
          const descuento = parseFloat(producto.PORC_DCTO) || 0;
          const ivaPorc = parseFloat(producto.PORC_IMPUESTO) || 0;

          const totalLinea = precio * cantidad;
          const descuentoValor = totalLinea * (descuento / 100);
          const totalConDesc = totalLinea - descuentoValor;

          subtotal += totalLinea;
          subtotalConDescuento += totalConDesc;

          if (ivaPorc === 19) {
            iva19 += totalConDesc * 0.19;
          } else if (ivaPorc === 5) {
            iva5 += totalConDesc * 0.05;
          }
        });

        const totalAFacturar = subtotalConDescuento + iva19 + iva5;

        return {
          TOTAL_A_FACTURAR: totalAFacturar,
          TOTAL_MERCADERIA: subtotalConDescuento,
          TOTAL_IMPUESTO1: iva19 + iva5,
          BASE_IMPUESTO1: subtotalConDescuento,
        };
      };

      // Mensaje final del guardado (después de disponibilidad y cartera)
      const avisoFinal = async (extra = null) => {
        if (sinPreguntas && !extra) return; // al cerrar no hace falta el aviso
        await Swal.fire(
          extra || {
            icon: fallidos > 0 ? "warning" : "success",
            title:
              fallidos > 0
                ? "Pedido actualizado con advertencias"
                : "Pedido actualizado",
            timer: 2000,
            showConfirmButton: false,
          },
        );
      };

      // Actualiza la disponibilidad (se usa con "Sí" y también antes de
      // enviar a cartera si no se había actualizado). Devuelve true si quedó.
      // Si ya se vio que el cliente está moroso/inactivo, no se repite el aviso
      let clienteConRestriccion = false;
      const actualizarDisponibilidadAhora = async () => {
        let ok = false;
        if (clienteConRestriccion) return false;
        // Verificar cliente moroso/inactivo
        // (igual que el botón DISP: si está moroso o inactivo no se actualiza
        // la disponibilidad; el aviso ya lo explica y se espera a que lo cierren)
        const tieneProblema = await verificarClienteMorosoInactivo(
          clienteP.CLIENTE,
          clienteP.PEDIDO,
          { esperar: true },
        );

        if (tieneProblema) {
          clienteConRestriccion = true;
          // Cliente con problemas → solo actualizar totales (usando los valores manuales)
          const totalesRecalculados = recalcularTotales();
          await enviarTotalesAlBackend(totalesRecalculados);
        } else {
          Swal.fire({
            title: "Actualizando disponibilidad...",
            text: "Por favor espere",
            allowOutsideClick: false,
            didOpen: () => {
              Swal.showLoading();
            },
          });

          try {
            // 1. Actualizar totales en el encabezado con los valores recién calculados
            const okTotales = await enviarTotalesAlBackend(recalcularTotales());
            if (!okTotales) {
              throw new Error(
                "Error al actualizar los totales en el encabezado",
              );
            }

            // 2. Llamar al endpoint de disponibilidad
            const responseDisp = await fetch(
              `${Conexion.url}/pedidos/actualizar_disponible/${clienteP.PEDIDO}`,
              {
                method: "POST",
                headers: { "Content-Type": "application/json" },
              },
            );

            Swal.close();

            if (responseDisp.ok) {
              ok = true;
              // Recargar productos para mostrar los nuevos valores de disponibilidad
              await recargarProductosDespuesDeGuardar(clienteP.PEDIDO);
            } else {
              const errorText = await responseDisp.text();
              console.warn("Error en actualizar_disponible:", errorText);
              await Swal.fire({
                icon: "error",
                title: "Error al actualizar disponibilidad",
                text: "Los cambios del pedido se guardaron, pero no se pudo actualizar la disponibilidad.",
                confirmButtonText: "Entendido",
              });
            }
          } catch (error) {
            console.warn("Error en actualización de disponibilidad:", error);
            Swal.close();
            await Swal.fire({
              icon: "error",
              title: "Error",
              text: error.message || "Ocurrió un error inesperado",
              confirmButtonText: "Entendido",
            });
          }
        }
        return ok;
      };

      let dispActualizada = false;
      if (actualizarDisp) {
        dispActualizada = await actualizarDisponibilidadAhora();
      } else {
        // "No" → solo actualizar totales
        await enviarTotalesAlBackend(recalcularTotales());
      }

      // ¿Enviar a cartera? Solo si hay algo para facturar (total a facturar > 0)
      // Al cerrar con ✖ también se pregunta (opciones.preguntarCartera).
      const preguntarCartera = !sinPreguntas || opciones?.preguntarCartera === true;
      const { isConfirmed: enviarCartera } = !preguntarCartera ? { isConfirmed: false } : await Swal.fire({
        title: "¿Enviar a cartera?",
        text: dispActualizada
          ? "¿Deseas enviar este pedido a cartera?"
          : "¿Deseas enviar este pedido a cartera? Antes se actualizará la disponibilidad.",
        icon: "question",
        showCancelButton: true,
        confirmButtonText: "Sí",
        cancelButtonText: "No",
        confirmButtonColor: "#00796b",
        cancelButtonColor: "#37474f",
        didOpen: () => {
          const popup = Swal.getPopup();
          popup.style.border = "2px solid #000000";
          popup.style.borderRadius = "10px";
        },
      });

      if (!enviarCartera) {
        await avisoFinal();
      } else {
        // Si no se actualizó la disponibilidad, se actualiza ahora para que
        // cartera reciba el pedido con el total correcto.
        if (!dispActualizada) {
          dispActualizada = await actualizarDisponibilidadAhora();
        }
        Swal.fire({
          title: "Enviando a cartera...",
          allowOutsideClick: false,
          didOpen: () => Swal.showLoading(),
        });
        const total = await consultarTotalAFacturar(clienteP.PEDIDO);
        if (total === null) {
          Swal.close();
          await avisoFinal({
            icon: "warning",
            title: "No se envió a cartera",
            text: "No se pudo revisar el total a facturar. El pedido quedó guardado. Para enviarlo, edítalo y dale Guardar de nuevo.",
            confirmButtonText: "Entendido",
          });
        } else if (total <= 0) {
          Swal.close();
          await avisoFinal({
            icon: "warning",
            title: "No se envió a cartera",
            text: "El total a facturar es 0. El pedido quedó guardado, pero solo se puede enviar a cartera si tiene algo para facturar.",
            confirmButtonText: "Entendido",
          });
        } else {
          try {
            const respuestaCartera = await fetch(
              `${Conexion.url}/pedidos/validar_estado_cartera?pedido=${encodeURIComponent(clienteP.PEDIDO)}&nitcliente=${encodeURIComponent(clienteP.CLIENTE)}`,
              { method: "POST", headers: { "Content-Type": "application/json" } },
            );
            if (!respuestaCartera.ok) {
              throw new Error(`Error ${respuestaCartera.status}`);
            }
            // Mostrar de una vez lo que decidió cartera (autorización y
            // comentario), sin recargar la página
            try {
              const datosEnc = await obtenerEncabezadoPedido(clienteP.PEDIDO);
              const enc = Array.isArray(datosEnc) ? datosEnc[0] : datosEnc;
              if (enc) {
                setClienteP((prev) => ({
                  ...prev,
                  AUTORIZADO: enc.AUTORIZADO ?? prev.AUTORIZADO,
                  AUTORIZADONOM:
                    { S: "APROBADO", F: "RETENIDO", N: "NO TIENE" }[
                      enc.AUTORIZADO
                    ] || prev.AUTORIZADONOM,
                  COMENTARIO_CXC: enc.COMENTARIO_CXC ?? prev.COMENTARIO_CXC,
                }));
              }
            } catch {
              // si no se pudo consultar, se verá al recargar
            }
            Swal.close();
            await avisoFinal({
              icon: "success",
              title: "Pedido guardado y enviado a cartera",
              timer: 2000,
              showConfirmButton: false,
            });
          } catch (errorCartera) {
            console.warn("Error enviando a cartera:", errorCartera);
            Swal.close();
            await avisoFinal({
              icon: "error",
              title: "No se pudo enviar a cartera",
              text: "El pedido quedó guardado, pero no se pudo enviar a cartera. Para intentarlo de nuevo, edítalo y dale Guardar.",
              confirmButtonText: "Entendido",
            });
          }
        }
      }
      setCambiosPendientesGuardar(false);
      setDatosGuardadosPendientes(null);
      setSeUsoExcelEnEstaEdicion(false);

      return {
        success: true,
        encabezado: true,
        lineas: resultadoLineas,
      };
    } catch (error) {
      console.error("Error al guardar pedido:", error);

      Swal.close();

      Swal.fire({
        icon: "error",
        title: "Error al guardar",
        html: `
    <div style="text-align: center">
      <p><strong>No se pudo guardar el pedido</strong></p>
      <p>${esc(error.message || "Error desconocido")}</p>
      <p><small>Verifica los datos e intenta nuevamente</small></p>
    </div>
  `,
        confirmButtonText: "Entendido",
      });

      return {
        success: false,
        error: error.message,
      };
    }
  };
  const handleProductosSeleccionados = (productos) => {
    if (!clienteP?.PEDIDO) {
      console.error("No hay pedido cargado");
      Swal.fire({
        icon: "error",
        title: "Error",
        text: "No hay un pedido cargado",
      });
      return;
    }

    const productosValidos = productos.filter((p) => {
      const cantidad = parseFloat(p.cantped || p.cantidad || 0);
      return !isNaN(cantidad) && cantidad > 0;
    });

    if (productosValidos.length === 0) {
      Swal.fire({
        icon: "warning",
        title: "Sin productos válidos",
        text: "No hay productos con cantidad válida para agregar",
      });
      return;
    }

    const nuevasAdiciones = {};
    const productosTemporales = [];

    productosValidos.forEach((producto, index) => {
      const articulo = producto.ARTICULO;

      const datosAdicion = {
        ARTICULO: articulo,
        DESCRIPCION: producto.DESCRIPCION || producto.NOMBRE || "",
        CPed: parseFloat(producto.cantped || producto.cantidad || 1),
        PRECIO: parseFloat(producto.PRECIO || producto.precioUnitario || 1000),
        PORC_DCTO: parseFloat(producto.PORC_DCTO || producto.descuento || 0),
        PORC_IMPUESTO: parseFloat(producto.PORC_IMPUESTO),
        BODEGA: producto.BODEGA || "1",
        Em: producto.Em || producto.UNIDAD_EMPAQUE || producto.EMP || "",
        AFACT: 0,
        CDesp: 0,
        DIF: 0,
        DISP: 0,
        PActual: parseFloat(producto.PRECIO || producto.precioUnitario || 1000),
        CANTIDAD_PEDIDA: parseFloat(producto.cantped || producto.cantidad || 1),
        PRECIO_UNITARIO: parseFloat(
          producto.PRECIO || producto.precioUnitario || 1000,
        ),
        PORC_DESCUENTO: parseFloat(
          producto.PORC_DCTO || producto.descuento || 0,
        ),
        PORC_IMPUESTO1: parseFloat(producto.PORC_IMPUESTO),
        U_VALOR_IVA: parseFloat(producto.PORC_IMPUESTO),
        FECHA_ENTREGA: new Date().toISOString().split("T")[0],
        FECHA_PROMETIDA: new Date().toISOString().split("T")[0],
      };

      nuevasAdiciones[articulo] = {
        tipo: "AGREGAR",
        datos: datosAdicion,
        productoOriginal: null,
        pendienteConfirmacionAlGuardar: true,
        productoInfo: {
          articulo: articulo,
          descripcion: producto.DESCRIPCION || producto.NOMBRE || "",
          cantidad: parseFloat(producto.cantped || producto.cantidad || 1),
        },
      };

      const productoParaMostrar = {
        ...datosAdicion,
        TEMPORAL: true,
        PEDIDO: clienteP.PEDIDO,
        id_temp: `temp_${Date.now()}_${index}`,
      };

      productosTemporales.push(productoParaMostrar);
    });

    setRowsEditados((prev) => ({
      ...prev,
      ...nuevasAdiciones,
    }));

    setProductosP((prev) => [...prev, ...productosTemporales]);
  };

  const handleCampoChange = (campo, valor) => {
    if (!editandoEncabezado) {
      Swal.fire({
        icon: "warning",
        title: "Modo edición requerido",
        text: "Debes activar el modo edición para modificar los datos",
        timer: 2000,
      });
      return;
    }
    setClienteP({
      ...clienteP,
      [campo]: valor,
    });
  };

  const handleEliminarLinea = async (row) => {
    try {
      if (!editandoEncabezado) {
        Swal.fire({
          icon: "warning",
          title: "Modo edición requerido",
          text: "Debes activar el modo edición para eliminar artículos del pedido",
          timer: 2000,
        });
        return;
      }

      if (!clienteP || !clienteP.PEDIDO) {
        Swal.fire({
          icon: "error",
          title: "Error",
          text: "No hay un pedido cargado",
          timer: 2000,
        });
        return;
      }

      if (row.TEMPORAL) {
        setProductosP((prev) =>
          prev.filter((p) => p.ARTICULO !== row.ARTICULO),
        );

        setRowsEditados((prev) => {
          const nuevos = { ...prev };
          delete nuevos[row.ARTICULO];
          return nuevos;
        });
        return;
      }

      const confirmacion = await Swal.fire({
        title: "¿Eliminar artículo?",
        text: `¿Estás seguro de eliminar el artículo ${row.ARTICULO} del pedido?`,
        icon: "warning",
        showCancelButton: true,
        confirmButtonColor: "#d32f2f",
        cancelButtonColor: "#37474f",
        confirmButtonText: "Eliminar",
        cancelButtonText: "Cancelar",
        focusCancel: true,
      });

      if (!confirmacion.isConfirmed) {
        return;
      }

      setRowsEditados((prev) => ({
        ...prev,
        [row.ARTICULO]: {
          tipo: "ELIMINAR",
          datos: row,
          productoOriginal: row,
        },
      }));

      setProductosP((prev) => prev.filter((p) => p.ARTICULO !== row.ARTICULO));
    } catch (error) {
      console.error("Error en handleEliminarLinea:", error);
      Swal.fire({
        icon: "error",
        title: "Error",
        text: error.message || "Error al eliminar el artículo",
        timer: 2000,
      });
    }
  };

  const handleRowEditStart = (params) => {
    if (!editandoEncabezado) {
      Swal.fire({
        icon: "warning",
        title: "Modo edición requerido",
        text: "Debe activar el modo edición para modificar líneas",
        timer: 2000,
      });
      return;
    }
  };

  const handleRowEditStop = () => {};

  const processRowUpdate = async (newRow, oldRow) => {
    try {
      if (!editandoEncabezado) {
        return oldRow;
      }

      const camposCambiados = {};
      const camposEditables = [
        "PRECIO",
        "CPed",
        "CDesp",
        "AFACT",
        "PORC_DCTO",
        "PORC_IMPUESTO",
      ];

      for (const campo of camposEditables) {
        const oldValue = oldRow[campo];
        const newValue = newRow[campo];
        if (newValue !== oldValue) {
          camposCambiados[campo] = newValue;
        }
      }

      if (Object.keys(camposCambiados).length === 0) {
        return newRow;
      }

      const productosActualizados = productosP.map((producto) => {
        if (producto.ARTICULO === newRow.ARTICULO) {
          return {
            ...producto,
            ...camposCambiados,
          };
        }
        return producto;
      });

      setProductosP(productosActualizados);

      setRowsEditados((prev) => {
        const existing = prev[newRow.ARTICULO];

        if (existing && existing.tipo === "AGREGAR") {
          return {
            ...prev,
            [newRow.ARTICULO]: {
              ...existing,
              datos: {
                ...existing.datos,
                ...camposCambiados,
              },
            },
          };
        } else if (existing && existing.tipo === "ELIMINAR") {
          return {
            ...prev,
            [newRow.ARTICULO]: {
              tipo: "MODIFICAR",
              datos: camposCambiados,
              productoOriginal: oldRow,
            },
          };
        } else {
          return {
            ...prev,
            [newRow.ARTICULO]: {
              tipo: "MODIFICAR",
              datos: camposCambiados,
              productoOriginal: oldRow,
            },
          };
        }
      });

      return {
        ...newRow,
        ...camposCambiados,
      };
    } catch (error) {
      console.error("Error en processRowUpdate:", error);
      Swal.fire({
        icon: "error",
        title: "Error",
        text: error.message || "Error al procesar la actualización",
        timer: 2000,
      });
      return oldRow;
    }
  };

  const buscarPedido = async () => {
    if (!busqueda.trim()) {
      Swal.fire({
        icon: "warning",
        title: "El campo de búsqueda está vacío",
        text: "Volviendo ",
        confirmButtonText: "Entendido",
      }).then(() => {
        // Redirigir al listado con los parámetros originales
        const params = new URLSearchParams();
        if (filtroFromUrl) params.set("filtro", filtroFromUrl);
        if (busquedaFromUrl) params.set("busqueda", busquedaFromUrl);
        const query = params.toString();
        const targetUrl = query ? `/start/pedidos?${query}` : "/start/pedidos";
        router.replace(targetUrl);
      });
      return;
    }

    try {
      setCargandoBusqueda(true);
      setEditandoEncabezado(false);
      setClienteOriginal(null);
      setRowsEditados({});
      setSeUsoExcelEnEstaEdicion(false);
      setProductosP([]);
      setGestiones([]);
      setDatosImpresion([]);

      const response = await fetch(`/api/pedidos?pedidoId=${encodeURIComponent(busqueda.trim())}`);

      if (!response.ok) {
        throw new Error(`Error HTTP: ${response.status}`);
      }
      const todosLosPedidos = await response.json();

      if (!Array.isArray(todosLosPedidos)) {
        console.error("La respuesta no es un array", todosLosPedidos);
        Swal.fire({
          title: "Error en el formato de datos",
          text: "Los datos recibidos no tienen el formato esperado",
          icon: "error",
        });
        return;
      }

      const pedidoEncontrado = todosLosPedidos.filter(
        (p) => p.PEDIDO === busqueda.trim().toUpperCase(),
      );

      if (pedidoEncontrado && pedidoEncontrado.length > 0) {
        const nuevoPedido = pedidoEncontrado[0];
        const encabezadoCompleto =
          (await obtenerEncabezadoPedido(nuevoPedido.PEDIDO)) || {};

        const pedidoCompleto = {
          ...nuevoPedido,
          ...(encabezadoCompleto
            ? {
                CONDICION_PAGO:
                  encabezadoCompleto.CONDICION_PAGO ||
                  nuevoPedido.CONDICION_PAGO,
                DIVISION_GEOGRAFICA:
                  encabezadoCompleto.DIVISION_GEOGRAFICA1 ||
                  nuevoPedido.DIVISION_GEOGRAFICA,
                DIVISION_GEOGRAFICA2:
                  encabezadoCompleto.DIVISION_GEOGRAFICA2 ||
                  nuevoPedido.DIVISION_GEOGRAFICA2,
                U_CREADOPOR:
                  encabezadoCompleto.U_CREADOPOR || nuevoPedido.U_CREADOPOR,
                RUBRO: encabezadoCompleto.RUBRO1 || nuevoPedido.RUBRO,
                RUBRO1: encabezadoCompleto.RUBRO1 || nuevoPedido.RUBRO1 || "",
                RUBRO2: encabezadoCompleto.RUBRO2 || nuevoPedido.RUBRO2 || "",
                RUBRO3: encabezadoCompleto.RUBRO3 || nuevoPedido.RUBRO3 || "",
                RUBRO4: encabezadoCompleto.RUBRO4 || nuevoPedido.RUBRO4 || "",
                RUBRO5: encabezadoCompleto.RUBRO5 || nuevoPedido.RUBRO5 || "",
                OBSERVACIONES:
                  encabezadoCompleto.OBSERVACIONES || nuevoPedido.OBSERVACIONES,
                DIREC_EMBARQUE:
                  encabezadoCompleto.DIREC_EMBARQUE ||
                  nuevoPedido.DIREC_EMBARQUE ||
                  "",
                DESC_DIREC_EMBARQUE:
                  encabezadoCompleto.DESC_DIREC_EMBARQUE ||
                  nuevoPedido.DESC_DIREC_EMBARQUE ||
                  "",
                DIRECCION_FACTURA:
                  encabezadoCompleto.DIRECCION_FACTURA ||
                  nuevoPedido.DIRECCION_FACTURA,
              }
            : {}),
        };

        setClienteP(pedidoCompleto);
        setPedido([pedidoCompleto]);
        setBusqueda("");
        setValue(0);
        await new Promise((resolve) => {
          setTimeout(resolve, 0);
        });

        const pedidosConExcelUsado = JSON.parse(
          localStorage.getItem("pedidosConExcelUsado") || "[]",
        );
        if (pedidosConExcelUsado.includes(nuevoPedido.PEDIDO)) {
          setExcelDeshabilitado(true);
        } else {
          setExcelDeshabilitado(false);
        }

        await cargarDatosImpresion(nuevoPedido.PEDIDO);

        await verificarClienteMorosoInactivo(
          nuevoPedido.CLIENTE,
          nuevoPedido.PEDIDO,
        );

        await cargarProductosConValidacion(nuevoPedido.PEDIDO);

        sessionStorage.setItem("pedidoBackup", JSON.stringify(pedidoCompleto));

        Swal.fire({
          title: "Pedido encontrado",
          text: `Pedido ${nuevoPedido.PEDIDO} cargado correctamente`,
          icon: "success",
          timer: 2000,
          showConfirmButton: false,
        });

        return;
      }

      Swal.fire(
        "Pedido no encontrado",
        "Verifica el código del pedido e intenta nuevamente.",
        "error",
      ).then(() => {
        router.push("../");
      });
    } catch (error) {
      console.error("Error al buscar pedido:", error);
      Swal.fire({
        title: "Error",
        text: "No se pudo buscar el pedido",
        icon: "error",
      });
    } finally {
      setCargandoBusqueda(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter") {
      buscarPedido();
    }
  };

  // El panel de productos (a la derecha) solo se ve mientras se edita
  const panelProductos = openM && editandoEncabezado;
  const anchoContenido = { xs: "100%", xl: panelProductos ? "100%" : "80%" };
  // Anchos del encabezado: con el panel al lado queda menos espacio
  const conPanel = (normal, alLado) =>
    panelProductos ? { ...normal, ...alLado } : normal;
  // Cada clic en "Ingresar productos" abre el panel y trae de la API la lista
  // de productos actualizada (agregar productos ya no llama a la API)
  const [pedirLista, setPedirLista] = useState(0);
  const abrirPanelProductos = () => {
    setOpenM(true);
    setPedirLista((n) => n + 1);
    if (value !== 0) setValue(0); // Detalle Líneas, para ver lo que se agrega
  };
  // Lo que ya tiene el pedido, para marcarlo en el panel
  const articulosDelPedido = useMemo(
    () =>
      (productosP || []).map((p) => ({
        ARTICULO: String(p.ARTICULO || "").trim(),
        cantped: p.CPed ?? p.CANTIDAD_PEDIDA,
        PORC_DCTO: p.PORC_DCTO,
      })),
    [productosP],
  );

  useEffect(() => {
    const cargarDatosPestaña = () => {
      setCargandoContenidoPestaña((prev) => ({ ...prev, [value]: true }));

      switch (value) {
        case 0:
          // En modo editar no se recargan: se perderían los cambios sin guardar
          if (!esRedireccionDesdeCrear && clienteP?.PEDIDO && !editandoEncabezado) {
            conseguirProductosP().finally(() => {
              setCargandoContenidoPestaña((prev) => ({
                ...prev,
                [value]: false,
              }));
            });
          } else {
            setCargandoContenidoPestaña((prev) => ({
              ...prev,
              [value]: false,
            }));
          }
          break;
        case 2:
          conseguirGestiones().finally(() => {
            setCargandoContenidoPestaña((prev) => ({
              ...prev,
              [value]: false,
            }));
          });
          break;
        default:
          setCargandoContenidoPestaña((prev) => ({ ...prev, [value]: false }));
          break;
      }
    };

    if (!cambiandoPestaña && !esRedireccionDesdeCrear) {
      cargarDatosPestaña();
    }
  }, [value]);

  useEffect(() => {
    if (clienteP?.FECHA_PEDIDO) {
      const obtenerFecha = () => {
        const fechaPedido = new Date(clienteP?.FECHA_PEDIDO);
        const dias = fechaPedido.getDate();
        const mes = fechaPedido.toLocaleString("es-CO", { month: "short" });
        const mesCapitalizado = mes.charAt(0).toUpperCase() + mes.slice(1);
        const anio = fechaPedido.getFullYear();

        const fechaFormateada = `${mesCapitalizado} ${dias}, ${anio}`;
        setFecha(fechaFormateada);
      };
      obtenerFecha();
    }
  }, [clienteP]);

  useEffect(() => {
    const verificarClienteAlCargar = async () => {
      if (
        clienteP?.CLIENTE &&
        !esRedireccionDesdeCrear &&
        !buscandoAuto &&
        !cargandoBusqueda
      ) {
        await verificarClienteMorosoInactivo(clienteP.CLIENTE, clienteP.PEDIDO);
      }
    };

    const timer = setTimeout(() => {
      verificarClienteAlCargar();
    }, 300);
    return () => clearTimeout(timer);
  }, [
    clienteP?.CLIENTE,
    esRedireccionDesdeCrear,
    buscandoAuto,
    cargandoBusqueda,
  ]);

  const conseguirProductosP = async () => {
    if (!clienteP?.PEDIDO) {
      return;
    }

    try {
      setLoadingProd(true);
      setErrorCarga(false);
      setCargandoContenidoPestaña((prev) => ({ ...prev, 0: true }));

      const response = await traerLineasPedido(clienteP.PEDIDO);

      if (!response.ok) {
        throw new Error(`Error HTTP: ${response.status}`);
      }

      const datos = await response.json();

      if (datos && Array.isArray(datos)) {
        const primerProducto = datos[0];
        if (
          primerProducto &&
          primerProducto.PEDIDO &&
          primerProducto.PEDIDO !== clienteP.PEDIDO
        ) {
          console.warn(
            `Discrepancia: productos de ${primerProducto.PEDIDO} pero pedido actual es ${clienteP.PEDIDO}`,
          );
        }

        setProductosP(ordenarLineas(datos));
        setTimeout(() => {
          depurarLineasPedido();
        }, 100);

        if (esRedireccionDesdeCrear && datos.length > 0) {
          setEsRedireccionDesdeCrear(false);
        }
      } else {
        setProductosP([]);
      }

      setErrorCarga(false);
    } catch (error) {
      // El backend responde 500 cuando el pedido no tiene líneas (en vez de []).
      // Aviso suave: la tabla muestra "No hay productos para este pedido".
      console.warn("No se pudieron cargar las líneas del pedido:", error.message);
      setErrorCarga(true);

      if (!esRedireccionDesdeCrear) {
        console.warn(
          "No se pudieron cargar productos para el pedido:",
          clienteP?.PEDIDO,
        );
      }
    } finally {
      setLoadingProd(false);
      setCargandoContenidoPestaña((prev) => ({ ...prev, 0: false }));
      setLineasCargadasDe(clienteP?.PEDIDO ?? null);
    }
  };

  const conseguirGestiones = async () => {
    try {
      setLoadingGestiones(true);
      setCargandoContenidoPestaña((prev) => ({ ...prev, 2: true }));

      const response = await fetch(`${Conexion.url}/pedidos_gestion/listar`, {
        method: "GET",
        headers: { "Content-Type": "application/json" },
      });
      const datos = await response.json();

      if (Array.isArray(datos)) {
        const gestionesPedido = datos.filter(
          (g) => g.PEDIDO === clienteP.PEDIDO,
        );

        const empacador = gestionesPedido.find((g) => g.ID_TIPO_GESTION === 4);
        const chequeador = gestionesPedido.find((g) => g.ID_TIPO_GESTION === 6);

        let nombreEmpacador = null;
        let nombreChequeador = null;

        if (empacador?.ID_EMPLEADO || chequeador?.ID_EMPLEADO) {
          try {
            const [resCedi, resAdmin] = await Promise.all([
              fetch("/api/empleadosCedi"),
              fetch("/api/empleadosAdmin"),
            ]);

            const empleadosCedi = await resCedi.json();
            const empleadosAdmin = await resAdmin.json();
            const todosEmpleados = [...empleadosCedi, ...empleadosAdmin];

            if (empacador?.ID_EMPLEADO) {
              const emp = todosEmpleados.find(
                (e) => e.CEDULA === empacador.ID_EMPLEADO,
              );
              nombreEmpacador = emp?.NOMBRE || "N/A";
            }

            if (chequeador?.ID_EMPLEADO) {
              const cheq = todosEmpleados.find(
                (e) => e.CEDULA === chequeador.ID_EMPLEADO,
              );
              nombreChequeador = cheq?.NOMBRE || "N/A";
            }
          } catch (error) {}
        }
        const gestionesConFilasSeparadas = [...gestionesPedido];

        if (empacador && nombreEmpacador && nombreEmpacador !== "N/A") {
          gestionesConFilasSeparadas.push({
            ...empacador,
            GESTION: "Empacador",
            NOMBRE: nombreEmpacador,
            EMPACADOR_NOMBRE: nombreEmpacador,
            CHEQUEADOR_NOMBRE: "N/A",
            ID: `${empacador.ID}_EMPACADOR`,
          });
        }

        if (chequeador && nombreChequeador && nombreChequeador !== "N/A") {
          gestionesConFilasSeparadas.push({
            ...chequeador,
            GESTION: "Chequeador",
            NOMBRE: nombreChequeador,
            EMPACADOR_NOMBRE: "N/A",
            CHEQUEADOR_NOMBRE: nombreChequeador,
            ID: `${chequeador.ID}_CHEQUEADOR`,
          });
        }

        setGestiones(gestionesConFilasSeparadas);
      } else {
        setGestiones([]);
      }
    } catch (error) {
      console.error("Error al cargar datos:", error);
      setGestiones([]);
      setErrorCarga(true);
      Swal.fire({
        title: "Error al cargar los datos",
        text: "Por favor, revise su conexión e intenta nuevamente.",
        icon: "error",
        confirmButtonColor: "#00796b",
        focusConfirm: true,
        customClass: {
          container: "swal-top",
        },
      });
    } finally {
      setLoadingGestiones(false);
      setCargandoContenidoPestaña((prev) => ({ ...prev, 2: false }));
    }
  };

  const renderEliminarButton = (params) => {
    if (!editandoEncabezado) {
      return null;
    }

    return (
      <IconButton
        color="error"
        size="small"
        onClick={() => handleEliminarLinea(params.row)}
        title={`Eliminar artículo ${params.row.ARTICULO}`}
        sx={{
          color: "#d32f2f",
          "&:hover": {
            color: "#b71c1c",
            backgroundColor: "rgba(211, 47, 47, 0.04)",
          },
        }}
      >
        <DeleteIcon fontSize="small" />
      </IconButton>
    );
  };

  // Detalle Líneas: mientras se edita CPed, PRECIO o DESC, las flechas ↑ ↓
  // guardan la casilla y pasan a la misma casilla de la fila de arriba o de
  // abajo, ya lista para escribir (en vez de sumar/restar al número)
  const apiRefLineas = useGridApiRef();
  const moverEdicionConFlechas = (params, event) => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    // Vale tanto escribiendo como con la casilla solo seleccionada (un clic),
    // pero solo en las columnas que se pueden editar
    const editando = params.cellMode === "edit";
    if (!editando && !params.isEditable) return;
    event.preventDefault();
    event.defaultMuiPrevented = true;
    const api = apiRefLineas.current;
    if (!api) return;
    const ids = api.getSortedRowIds();
    const destino = ids.indexOf(params.id) + (event.key === "ArrowDown" ? 1 : -1);
    if (destino < 0 || destino >= ids.length) return;
    const idDestino = ids[destino];
    // Detalle Líneas: abrir para escribir también la casilla de destino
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
          const input = raiz.querySelector(".MuiDataGrid-cell--editing input");
          if (input) input.select();
          else if (intento < 10) requestAnimationFrame(() => seleccionar(intento + 1));
        };
        requestAnimationFrame(() => seleccionar());
      }
    }, 0);
  };

  const columnsP = [
    { field: "ARTICULO", headerName: "CÓDIGO", width: 90, disableColumnMenu: true, editable: false },
    {
      field: "DESCRIPCION",
      headerName: "REFERENCIA",
      flex: 1,
      minWidth: 220,
      editable: false,
      // Si no cabe, pasa a otro renglón (no se corta con "…")
      cellClassName: "celda-larga",
    },
    { field: "Em", headerName: "EMP", width: 65, description: "Empaque", disableColumnMenu: true, editable: false },
    {
      field: "CPed",
      headerName: "C. PED",
      width: 75,
      description: "Cantidad pedida",
      disableColumnMenu: true,
      type: "number",
      editable: editandoEncabezado,
      valueFormatter: (value) => {
        if (value == null) return "";
        return value.toLocaleString("es-CO", { useGrouping: "always" });
      },
      cellClassName: (params) => {
        return editandoEncabezado ? "editable-cell" : "non-editable-cell";
      },
    },
    {
      field: "AFACT",
      headerName: "A FACT",
      width: 75,
      description: "Cantidad a facturar",
      disableColumnMenu: true,
      type: "number",
      editable: editandoEncabezado,
      valueFormatter: (value) => {
        if (value == null) return "";
        return value.toLocaleString("es-CO", { useGrouping: "always" });
      },
      cellClassName: (params) => {
        return editandoEncabezado ? "editable-cell" : "non-editable-cell";
      },
    },
    {
      field: "CDesp",
      headerName: "C. DESP",
      width: 80,
      description: "Cantidad despachada",
      disableColumnMenu: true,
      type: "number",
      editable: false,
      valueFormatter: (value) => {
        if (value == null) return "";
        return value.toLocaleString("es-CO", { useGrouping: "always" });
      },
    },
    {
      field: "PRECIO",
      headerName: "PRECIO",
      width: 95,
      description: "Precio del pedido",
      disableColumnMenu: true,
      valueFormatter: (value) => {
        if (value == null) return "";
        const precio = Number(value).toFixed(0);
        return `${parseFloat(precio).toLocaleString("es-CO", { useGrouping: "always" })}`;
      },
      editable: editandoEncabezado,
      type: "number",
      cellClassName: (params) => {
        return editandoEncabezado ? "editable-cell" : "non-editable-cell";
      },
    },

    {
      field: "PActual",
      headerName: "P. ACTUAL",
      width: 100,
      description: "Precio actual del producto",
      disableColumnMenu: true,
      valueFormatter: (value) => {
        if (value == null) return "";
        const precio = Number(value).toFixed(0);
        return `${parseFloat(precio).toLocaleString("es-CO", { useGrouping: "always" })}`;
      },
      editable: false,
      type: "number",
    },
    {
      field: "DIF",
      headerName: "DIF",
      width: 75,
      description: "Diferencia entre el precio del pedido y el precio actual",
      disableColumnMenu: true,
      valueFormatter: (value) => {
        if (value == null || value === undefined) return "";
        const valorAbsoluto = Math.abs(Number(value));
        const umbral = 0.01;
        if (valorAbsoluto < umbral) {
          return "0";
        }
        if (valorAbsoluto % 1 === 0) {
          return valorAbsoluto.toLocaleString("es-CO", { useGrouping: "always" });
        }
        // Sin decimales y con punto de miles, como el resto de la app (4.734)
        return valorAbsoluto.toLocaleString("es-CO", {
          minimumFractionDigits: 0,
          maximumFractionDigits: 0,
          useGrouping: "always",
        });
      },
      type: "number",
      editable: false,
      // Toda la columna en rojo para que resalte
      cellClassName: "columna-dif",
    },
    {
      field: "PORC_DCTO",
      headerName: "DESC",
      width: 65,
      description: "Porcentaje de descuento",
      disableColumnMenu: true,
      valueFormatter: (value) => {
        if (value == null) return "";
        const precio = Number(value).toFixed(1);
        return `${parseFloat(precio).toLocaleString("es-CO", { useGrouping: "always" })}`;
      },
      editable: editandoEncabezado,
      type: "number",
      cellClassName: (params) => {
        return editandoEncabezado ? "editable-cell" : "non-editable-cell";
      },
    },
    {
      field: "PORC_IMPUESTO",
      headerName: "IVA",
      width: 55,
      description: "Porcentaje de IVA",
      disableColumnMenu: true,
      valueFormatter: (value) => {
        const iva = Number(value).toFixed(1);
        return `${parseFloat(iva).toLocaleString("es-CO", { useGrouping: "always" })}`;
      },
      type: "number",
      editable: false,
    },
    {
      field: "DISP",
      headerName: "DISP",
      width: 70,
      description: "Disponible en bodega",
      disableColumnMenu: true,
      type: "number",
      valueFormatter: (value) => {
        if (value == null) return "";
        return value.toLocaleString("es-CO", { useGrouping: "always" });
      },
      editable: false,
    },
    {
      field: "acciones",
      headerName: "ACCIÓN",
      width: 90,
      sortable: false,
      filterable: false,
      disableColumnMenu: true,
      renderCell: renderEliminarButton,
    },
  ];

  // Excel de Detalle Líneas: las columnas de la tabla y todos los productos (no
  // solo los de la página), en el orden en que se ven
  const lineasParaExcel = () => {
    const filas = apiRefLineas.current?.state
      ? gridFilteredSortedRowEntriesSelector(apiRefLineas).map((f) => f.model)
      : productosP || [];
    const decimales = { PRECIO: 0, PActual: 0, DIF: 0, PORC_DCTO: 1, PORC_IMPUESTO: 1 };
    return filas.map((fila) =>
      Object.fromEntries(
        columnsP
          .filter((col) => col.field !== "acciones")
          .map((col) => {
            const dato = fila[col.field];
            // Los nombres traen espacios de más, que en pantalla no se ven
            if (col.type !== "number" || dato == null || dato === "")
              return [
                col.headerName,
                String(dato ?? "").replace(/\s+/g, " ").trim(),
              ];
            const numero = Number(dato);
            if (isNaN(numero)) return [col.headerName, dato];
            return [
              col.headerName,
              // DIF se muestra sin signo
              Number(
                (col.field === "DIF" ? Math.abs(numero) : numero).toFixed(
                  decimales[col.field] ?? 3,
                ),
              ),
            ];
          }),
      ),
    );
  };

  // Con el panel de productos al lado: solo lo que cabe y se edita
  const columnasConPanel = columnsP
    .filter(
      (col) => !["Em", "CDesp", "PActual", "DIF", "DISP"].includes(col.field),
    )
    .map((col) =>
      col.field === "DESCRIPCION" ? { ...col, minWidth: 150 } : col,
    );

  const fDate = (value) => {
    if (!value) return "";

    let input = value;

    if (typeof value === "string") {
      const hasTZ = /Z$|[+-]\d{2}:\d{2}$/.test(value);
      input = hasTZ ? value : value.replace(" ", "T") + "Z";
    }

    const date = new Date(input);

    const fecha = date.toLocaleDateString("es-ES", {
      year: "numeric",
      month: "short",
      day: "numeric",
      timeZone: "America/Bogota",
    });

    const hora = date.toLocaleTimeString("es-ES", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
      timeZone: "America/Bogota",
    });

    return `${fecha} ${hora}`;
  };

  const columnsGestion = [
    {
      field: "FECHA_GESTION",
      headerName: "FECHA GESTIÓN",
      width: 200,
      renderCell: (params) => fDate(params?.value),
    },
    { field: "PEDIDO", headerName: "PEDIDO", width: 120 },
    { field: "GESTION", headerName: "GESTIÓN", width: 150 },
    { field: "NOMBRE", headerName: "RESPONSABLE", width: 350 },
  ];

  const cerrarP = () => {
    if (esRedireccionDesdeCrear) return;

    Swal.fire({
      title: "¿Cerrar Pedido?",
      text: editandoEncabezado
        ? "Los cambios se guardarán automáticamente y se cerrará el pedido."
        : "¿Deseas cerrar el Pedido actual?",
      icon: "question",
      showCancelButton: true,
      confirmButtonColor: "#d32f2f",
      cancelButtonColor: "#37474f",
      confirmButtonText: "Sí, cerrar",
      cancelButtonText: "Cancelar",
      focusCancel: true,
      didOpen: () => {
        const popup = Swal.getPopup();
        popup.style.border = "2px solid #000000";
        popup.style.borderRadius = "10px";
      },
    }).then(async (result) => {
      if (result.isConfirmed) {
        // Si se está editando, primero se guarda (igual que con GUARDAR).
        // Si no se pudo guardar, el pedido se queda abierto para no perder nada.
        if (editandoEncabezado && !pedidoSinEdicion) {
          const guardado = await guardarEncabezadoPedido({
            sinPreguntas: true,
            preguntarCartera: true,
          });
          if (!guardado?.success) return;
        }
        // Limpiar storage
        localStorage.removeItem("pedidoEnProgreso");
        localStorage.removeItem("pedidoEnEdicion");
        localStorage.removeItem("pedidoDesdeCotizacion");
        localStorage.removeItem("pedidoRecienCreado");
        localStorage.removeItem("pedidoTemp");
        sessionStorage.removeItem("pedidoBackup");
        // Olvidar el pedido cerrado para que no aparezca al abrir otro
        setPedido([]);
        if (clienteP?.PEDIDO) borrarBorradorEdicion(clienteP.PEDIDO);
        // Pedido creado desde una cotización (aunque se haya recargado la página)
        const volverA = clienteP?.PEDIDO
          ? sessionStorage.getItem(`volverA:${String(clienteP.PEDIDO).trim()}`)
          : null;
        if (clienteP?.PEDIDO) {
          sessionStorage.removeItem(`volverA:${String(clienteP.PEDIDO).trim()}`);
        }
        const destino = from || volverA;

        const rutas = {
          pendientes: "/start/Depurar_Pendientes",
          pedidosList: "/start/pedidos",
          // Pedido creado desde una cotización: se vuelve a Cotizaciones
          cotizaciones: "/start/cotizaciones",
          clientes: "/start/clientes/clientesTemp/?tab=pedidos",
          digitadosFacturar: "/start/procesos/DetallePendientesFacturar",
          consultarGestion: "/start/procesos/consultarGestion",
          recepcion: "/start/procesos/recepcion",
          asignacion: "/start/procesos/asignacionPedidos",
          // ?volver=1: Buscar Producto restaura la búsqueda que se tenía
          buscarProd: "/start/buscarProd/?volver=1",
        };

        if (destino && rutas[destino]) {
          if (destino === "pendientes") {
            const vendedor = clienteP?.VENDEDOR || "";
            const params = vendedor ? { vendedor } : {};
            const encoded = encodeParams(params);
            router.push(`${rutas[destino]}?data=${encoded}`);
          } else {
            router.push(rutas[destino]);
          }
        } else {
          router.push("../");
        }
      }
    });
  };

  const handleSepararExitoso = (data) => {
    Swal.fire({
      icon: "success",
      title: "Pedido separado",
      text: "El pedido se ha separado correctamente",
      timer: 2000,
      showConfirmButton: false,
    });
  };

  // Avisa si el cliente está moroso o inactivo y devuelve true en ese caso.
  // - Al abrir un pedido (sin opciones): el aviso sale un momento después,
  //   para no cruzarse con los avisos de carga.
  // - Al guardar ({ esperar: true }): el aviso sale de una vez y se espera a
  //   que lo cierren antes de seguir (antes lo tapaba "¿Enviar a cartera?").
  const verificarClienteMorosoInactivo = async (
    codigoCliente,
    numeroPedido,
    { esperar = false } = {},
  ) => {
    if (!codigoCliente) return false;

    try {
      const response = await fetch(
        `${Conexion.url}/clientes/listar/${codigoCliente}`,
      );
      if (!response.ok) return false;

      const [clienteInfo] = await response.json();
      if (!clienteInfo) return false;

      const esMoroso = clienteInfo.MOROSO === "S";
      const esInactivo = clienteInfo.ACTIVO === "N";
      if (!esMoroso && !esInactivo) return false;

      const aviso = {
        icon: "warning",
        title: esMoroso ? "Cliente Moroso" : "Cliente Inactivo",
        html: `
            <div style="text-align: center;">
            <p><strong>Pedido:</strong> ${esc(numeroPedido || "N/A")}</p>
            <p><strong>Cliente:</strong> ${esc(clienteInfo.CLIENTE)}</p>
            <p><strong>Nombre:</strong> ${esc(clienteInfo.NOMBREALIAS)}</p>
            <p style="color: ${
              esMoroso ? "#d32f2f" : "#757575"
            }; font-weight: bold; margin-top: 15px;">
            ${
              esMoroso
                ? "Cliente Moroso, por favor comunicarse con cartera"
                : "Cliente marcado como inactivo"
            }
            </p>
            ${
              esperar
                ? "<p><strong>No se puede actualizar la disponibilidad.</strong> El pedido se guardó correctamente.</p>"
                : ""
            }
            </div>
            `,
        confirmButtonText: "ENTENDIDO",
        confirmButtonColor: esMoroso ? "#d32f2f" : "#00796b",
        allowOutsideClick: !esperar,
      };
      if (esperar) {
        Swal.close();
        await Swal.fire(aviso);
      } else {
        setTimeout(() => Swal.fire(aviso), 800);
      }
      return true;
    } catch (error) {
      console.log("No se pudo verificar cliente:", error);
      return false;
    }
  };

  const styles = `
      .editable-cell {
        background-color: #f0f9ff !important;
      }
      .non-editable-cell {
        background-color: #f5f5f5 !important;
        cursor: not-allowed !important;
      }
      .MuiDataGrid-cell.non-editable-cell:focus {
        outline: none !important;
      }
      @keyframes pulse {
        0% { opacity: 0.6; }
        50% { opacity: 1; }
        100% { opacity: 0.6; }
      }
    `;

  // ---------------------------------------------------------------------
  // Borrador de edición: mientras se edita el pedido, los cambios sin
  // guardar se copian en el navegador. Si se cierra la pestaña, se recarga o
  // se va la luz, al volver a abrir el pedido se ofrece continuar.
  // Se borra al guardar, al cancelar la edición o al cerrar el pedido (✖).
  // ---------------------------------------------------------------------
  const esPedidoNuevo = searchParams.get("nuevo") === "1";
  const editandoAntesRef = useRef(false);
  const avisoNuevoHechoRef = useRef(false);
  const revisandoBorradorRef = useRef(null);
  const clientePActualRef = useRef(clienteP);
  clientePActualRef.current = clienteP;
  const [reintentoBorrador, setReintentoBorrador] = useState(0);

  // Guardar el borrador (medio segundo después del último cambio)
  useEffect(() => {
    if (!editandoEncabezado || !clienteP?.PEDIDO) return;
    if (borradorRevisadoDe !== clienteP.PEDIDO) return;
    const temporizador = setTimeout(() => {
      try {
        localStorage.setItem(
          claveBorradorEdicion(clienteP.PEDIDO),
          JSON.stringify({
            fecha: new Date().toISOString(),
            clienteP,
            productosP,
            rowsEditados,
            seUsoExcelEnEstaEdicion,
          }),
        );
      } catch (error) {
        console.warn("No se pudo guardar el borrador del pedido:", error);
      }
    }, 500);
    return () => clearTimeout(temporizador);
  }, [editandoEncabezado, clienteP, productosP, rowsEditados, seUsoExcelEnEstaEdicion, borradorRevisadoDe]);

  // Al salir del modo editar (guardar o cancelar) ya no hay nada pendiente
  useEffect(() => {
    if (editandoAntesRef.current && !editandoEncabezado && clienteP?.PEDIDO) {
      borrarBorradorEdicion(clienteP.PEDIDO);
    }
    if (editandoAntesRef.current && !editandoEncabezado) setOpenM(false);
    editandoAntesRef.current = editandoEncabezado;
  }, [editandoEncabezado, clienteP?.PEDIDO]);

  // Al abrir un pedido: ¿quedaron cambios sin guardar?
  useEffect(() => {
    const id = clienteP?.PEDIDO;
    if (!id || borradorRevisadoDe === id || revisandoBorradorRef.current === id) return;
    if (cargandoDesdeMultiplesFuentes || loadingProd || lineasCargadasDe !== id) return;

    revisandoBorradorRef.current = id;
    const revisar = async () => {
      const borrador = leerBorradorEdicion(id);
      const hayCambios = borrador && Object.keys(borrador.rowsEditados || {}).length > 0;
      if (!hayCambios || pedidoSinEdicion) {
        if (borrador) borrarBorradorEdicion(id);
        setBorradorRevisadoDe(id);
        return;
      }
      await esperarSinAvisos();
      const cantidad = Object.keys(borrador.rowsEditados).length;
      const cuando = new Date(borrador.fecha).toLocaleString("es-CO", {
        dateStyle: "short",
        timeStyle: "short",
      });
      // Viene del aviso al entrar a la aplicación: ya respondió "Sí, continuar"
      const recuperarDirecto = searchParams.get("recuperar") === "1";
      if (recuperarDirecto) {
        const url = new URL(window.location.href);
        url.searchParams.delete("recuperar");
        window.history.replaceState(window.history.state, "", url.toString());
      }
      const respuesta = recuperarDirecto
        ? { isConfirmed: true }
        : await Swal.fire({
        icon: "question",
        title: "Tienes cambios sin guardar",
        html: `<p>En el pedido <strong>${esc(id)}</strong> quedaron <strong>${esc(cantidad)}</strong> cambio(s) sin guardar (${esc(cuando)}).</p><p>¿Quieres continuar donde ibas?</p>`,
        showCancelButton: true,
        confirmButtonText: "Sí, continuar",
        cancelButtonText: "Descartar cambios",
        confirmButtonColor: "#00796b",
        cancelButtonColor: "#37474f",
        allowOutsideClick: false,
        allowEscapeKey: false,
      });
      revisandoBorradorRef.current = null;
      // Otro aviso cerró esta pregunta (no fue el usuario): preguntar de nuevo
      if (!respuesta.isConfirmed && respuesta.dismiss !== Swal.DismissReason.cancel) {
        setReintentoBorrador((n) => n + 1);
        return;
      }
      if (!mismoPedido(clientePActualRef.current?.PEDIDO, id)) return;
      const actual = clientePActualRef.current;
      if (respuesta.isConfirmed) {
        // Se conservan los datos al día del pedido (estado, autorización…) y
        // se recuperan los cambios del encabezado y de las líneas
        const alDia = {
          ESTADO: actual.ESTADO,
          ESTADONOMBRE: actual.ESTADONOMBRE,
          AUTORIZADO: actual.AUTORIZADO,
          AUTORIZADONOM: actual.AUTORIZADONOM,
          IMPRESO: actual.IMPRESO,
          IMPRESONOM: actual.IMPRESONOM,
        };
        setClienteOriginal({ ...actual });
        setClienteP({ ...actual, ...(borrador.clienteP || {}), ...alDia });
        setProductosP(Array.isArray(borrador.productosP) ? borrador.productosP : []);
        setRowsEditados(borrador.rowsEditados || {});
        setSeUsoExcelEnEstaEdicion(Boolean(borrador.seUsoExcelEnEstaEdicion));
        setValue(0);
        setEditandoEncabezado(true);
        avisoNuevoHechoRef.current = true;
        if (recuperarDirecto) {
          Swal.fire({
            icon: "success",
            title: "Listo, seguimos donde ibas",
            text: "Recuperamos tus cambios. Cuando termines, dale Guardar.",
            timer: 2500,
            showConfirmButton: false,
          });
        }
      } else {
        borrarBorradorEdicion(id);
      }
      setBorradorRevisadoDe(id);
    };
    revisar();
  }, [clienteP?.PEDIDO, borradorRevisadoDe, cargandoDesdeMultiplesFuentes, loadingProd, lineasCargadasDe, pedidoSinEdicion, reintentoBorrador]);

  // Pedido recién creado (viene de Crear Pedido): abrir en modo editar
  useEffect(() => {
    const id = clienteP?.PEDIDO;
    if (!esPedidoNuevo || !id || avisoNuevoHechoRef.current) return;
    if (!pedidoIdFromUrl || String(id).trim() !== String(pedidoIdFromUrl).trim()) return;
    if (borradorRevisadoDe !== id) return;
    avisoNuevoHechoRef.current = true;

    // Quitar "nuevo=1" de la dirección para que al recargar no se repita
    const url = new URL(window.location.href);
    url.searchParams.delete("nuevo");
    window.history.replaceState(window.history.state, "", url.toString());

    if (pedidoSinEdicion) return;
    if (!editandoEncabezado) {
      setClienteOriginal({ ...clienteP });
      setEditandoEncabezado(true);
    }
    setValue(0);
    (async () => {
      await esperarSinAvisos();
      Swal.fire({
        toast: true,
        position: "center",
        title: "Ya puedes ingresar los productos",
        showConfirmButton: false,
        timer: 3500,
      });
    })();
  }, [esPedidoNuevo, clienteP, pedidoIdFromUrl, borradorRevisadoDe, editandoEncabezado, pedidoSinEdicion]);

  return (
    <>
      <style>{styles}</style>
      <Banner />

      {/* Aviso de carga / pedido no encontrado (abajo a la derecha, sin tapar botones) */}
      {!clienteP?.PEDIDO &&
        !esRedireccionDesdeCrear &&
        !buscandoAuto &&
        (pedidoNoEncontrado || (mostrarIndicadorDebug && cargandoDesdeMultiplesFuentes)) && (
          <Box
            role="status"
            sx={{
              position: "fixed",
              bottom: 24,
              right: 24,
              bgcolor: pedidoNoEncontrado ? "#d32f2f" : "#00796b",
              color: "white",
              p: 2,
              borderRadius: 1,
              zIndex: 1000,
              maxWidth: "320px",
              boxShadow: 3,
            }}
          >
            <Typography variant="body2" sx={{ fontWeight: "bold" }}>
              {pedidoNoEncontrado
                ? "Pedido no encontrado"
                : `Cargando pedido${pedidoIdFromUrl ? ` ${pedidoIdFromUrl}` : ""}…`}
            </Typography>
            <Typography variant="caption" sx={{ display: "block", mt: 1 }}>
              {pedidoNoEncontrado || "Espere un momento por favor"}
            </Typography>
          </Box>
        )}

      <Box
        className="container"
        sx={
          panelProductos
            ? {
                // El pedido y, a la derecha, el panel de productos. En
                // pantallas pequeñas el panel queda arriba
                display: "grid !important",
                gridTemplateColumns: {
                  xs: "minmax(0, 1fr)",
                  lg: "minmax(0, 58fr) minmax(0, 42fr)",
                },
              }
            : undefined
        }
      >
        {panelProductos && (
          <PanelProductos
            articulos={articulosDelPedido}
            onAgregar={handleProductosSeleccionados}
            onClose={() => setOpenM(false)}
            donde="el pedido"
            editarPrecio
            sinRepetir
            pedirLista={pedirLista}
          />
        )}
        <Box
          sx={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 1,
            p: 2,
            minWidth: 0,
            alignSelf: "start",
          }}
        >
          <Box
            sx={{
              width: anchoContenido,
              display: "flex",
              // Con el panel al lado los botones bajan si no caben
              flexWrap: panelProductos ? "wrap" : "nowrap",
              flexDirection: {
                xs: "column",
                md: "row",
              },
              justifyContent: {
                xs: "flex-start",
                sm: "flex-start",
                md: "space-between",
              },
              gap: { xs: 2 },
            }}
          >
            <Box
              sx={{
                flexWrap: { xs: "wrap", sm: "nowrap" },
                display: "flex",
                alignItems: { xs: "center" },
                justifyContent: { xs: "center", sm: "flex-start" },
                textAlign: "flex-start",
                mb: { xs: 0, md: 0 },
                gap: { xs: 1 }
              }}>
              <Typography
                variant="h5"
                sx={{
                  fontWeight: "bold",
                  m: 0,
                  whiteSpace: { xs: "wrap", sm: "nowrap" },
                  fontSize: 20,
                }}
              >
                Buscar Pedido N°
              </Typography>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                <TextField
                  variant="outlined"
                  size="small"
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="N° de pedido"
                  disabled={
                    cargandoBusqueda || buscandoAuto || esRedireccionDesdeCrear
                  }
                  sx={{ minWidth: "150px" }}
                />
                <Button
                  variant="contained"
                  size="small"
                  onClick={buscarPedido}
                  disabled={
                    cargandoBusqueda || buscandoAuto || esRedireccionDesdeCrear
                  }
                  sx={{
                    minWidth: "auto",
                    px: 1.5,
                  }}
                >
                  <SearchIcon />
                </Button>
              </Box>

              {buscandoAuto && pedidoRecienCreado && (
                <Typography
                  variant="caption"
                  sx={{
                    color: "#1976d2",
                    fontStyle: "italic",
                    display: "flex",
                    alignItems: "center",
                    gap: 0.5,
                  }}
                >
                  Buscando automáticamente: {pedidoRecienCreado}
                </Typography>
              )}
            </Box>

            <Box
              sx={{
                display: "flex",
                flexDirection: "row",
                justifyContent: { xs: "center", sm: "flex-end" },
                alignItems: "center",
                flexWrap: { xs: "wrap", sm: "nowrap" },
                gap: { xs: 1, md: 2 },
                mb: { xs: 1, sm: 0, md: 0 },
              }}
            >
              {pedidoNoEncontrado && pedidoIdFromUrl && !clienteP?.PEDIDO && (
                <Button
                  title="Volver a cargar el pedido"
                  aria-label="Volver a cargar el pedido"
                  variant="contained"
                  startIcon={<RefreshIcon />}
                  color="neutro"
                  size="small"
                  onClick={() => {
                    setPedidoNoEncontrado("");
                    setMostrarIndicadorDebug(true);
                    void cargarPedidoPorIdBackup(pedidoIdFromUrl);
                  }}
                >
                  Reintentar
                </Button>
              )}
              {editandoEncabezado ? (
                <>
                  <Button
                    title="Cancelar edición"
                    aria-label="Cancelar edición"
                    variant="contained"
                    color="neutro"
                    sx={{
                      width: "45px",
                      minWidth: "45px",
                      height: "35px",
                      "& .MuiButton-startIcon": {
                        margin: 0,
                        position: "absolute",
                        left: "50%",
                        transform: "translateX(-50%)",
                      },
                    }}
                    onClick={cancelarEdicion}
                    startIcon={<CancelIcon />}
                    disabled={esRedireccionDesdeCrear || pedidoSinEdicion}
                  ></Button>
                  <Button
                    title="Guardar cambios"
                    aria-label="Guardar cambios"
                    variant="contained"
                    sx={{
                      width: "45px",
                      minWidth: "45px",
                      height: "35px",
                      "& .MuiButton-startIcon": {
                        margin: 0,
                        position: "absolute",
                        left: "50%",
                        transform: "translateX(-50%)",
                      },
                    }}
                    onClick={guardarEncabezadoPedido}
                    startIcon={<SaveIcon />}
                    disabled={esRedireccionDesdeCrear || pedidoSinEdicion}
                  >
                    {" "}
                  </Button>
                  <Box
                    sx={{
                      display: "inline-flex",
                      "& button": {
                        fontSize: "0.8rem !important",
                        padding: "4px 8px !important",
                        minHeight: "32px !important",
                        height: "32px !important",
                        minWidth: "60px !important",
                      },
                    }}
                  >
                    <UseImportoExcel
                      onImportData={(data, desdeExcel, exitoso) =>
                        handleImportData(data, desdeExcel, exitoso)
                      }
                      existingProducts={productosP.filter((p) => !p.TEMPORAL)}
                      editMode={editandoEncabezado}
                      deshabilitarExcel={excelDeshabilitado || pedidoSinEdicion}
                    />
                  </Box>
                </>
              ) : (
                <Button
                  title="Editar pedido"
                  aria-label="Editar pedido"
                  variant="contained"
                  sx={{
                    width: "40px",
                    minWidth: "40px",
                    height: "35px",
                    padding: 0,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                  onClick={toggleEditarEncabezado}
                  disabled={
                    esRedireccionDesdeCrear || !clienteP?.PEDIDO || pedidoSinEdicion
                  }
                >
                  <EditIcon fontSize="small" />
                </Button>
              )}

                <Tooltip
                  title={motivoBloqueoImpresion || "Imprimir pedido"}
                  arrow
                >
                  <span>
                  <Button
                    aria-label="Imprimir pedido"
                    variant="contained"
                    color="azul"
                    sx={{
                      width: "50px",
                      minWidth: "50px",
                      height: "35px",
                    }}
                    onClick={handleGenerarPDF}
                    disabled={esRedireccionDesdeCrear || !!motivoBloqueoImpresion}
                  >
                    <PrintIcon />
                  </Button>
                  </span>
                </Tooltip>
              <Especial
                disabled={
                  esRedireccionDesdeCrear ||
                  !clienteP?.PEDIDO ||
                  pedidoSinEdicion
                }
                pedidoId={clienteP?.PEDIDO}
                usuario={(auth?.PER_Usuario || auth?.USUARIO)}
                esEspecial={esEspecial}
                onEspecialChange={(nuevoEstado) => {
                  setEsEspecial(nuevoEstado);
                  setClienteP((prev) => ({
                    ...prev,
                    U_COMPESPECIAL: nuevoEstado ? "SI" : "",
                  }));
                }}
                urlBase={Conexion.url}
              />
              <CancelarPedido
                pedidoId={clienteP?.PEDIDO}
                estadoPedido={clienteP?.ESTADONOMBRE}
                disabled={!clienteP?.PEDIDO || pedidoSoloConsulta}
                esRedireccionDesdeCrear={esRedireccionDesdeCrear}
                onCancelarExitoso={handleCancelarExitoso}
                usuario={(auth?.PER_Usuario || auth?.USUARIO)}
                urlBase={Conexion.url}
              />
              <Disp
                pedidoId={clienteP?.PEDIDO}
                clienteId={clienteP?.CLIENTE}
                clienteP={clienteP}
                onActualizacionExitosa={despuesDeDisp}
                antesDeActualizar={guardarAntesDeDisp}
                silencioso={editandoEncabezado && !pedidoSinEdicion}
                disabled={
                  !clienteP?.PEDIDO ||
                  esRedireccionDesdeCrear ||
                  pedidoSoloConsulta
                }
                esRedireccionDesdeCrear={esRedireccionDesdeCrear}
                totalesNumericos={{
                  TOTAL_A_FACTURAR: numericTotalAFacturar,
                  TOTAL_MERCADERIA: numericSumaSaldoTotalDESC,
                  TOTAL_IMPUESTO1: numericIva19 + numericIva5,
                  BASE_IMPUESTO1: numericSumaSaldoTotalDESC,
                }}
              />
              <SepararPedido
                pedidoId={clienteP?.PEDIDO}
                clienteId={clienteP?.CLIENTE}
                disabled={
                  !clienteP?.PEDIDO ||
                  esRedireccionDesdeCrear ||
                  pedidoSinEdicion
                }
                esRedireccionDesdeCrear={esRedireccionDesdeCrear}
                onSepararExitoso={handleSepararExitoso}
                productos={productosP}
              />
              <Button
                title="¿Cerrar Pedido?"
                aria-label="¿Cerrar Pedido?"
                variant="contained"
                color="error"
                sx={{
                  width: "45px",
                  minWidth: "45px",
                  height: "35px",
                  px: 0,
                }}
                onClick={cerrarP}
                disabled={esRedireccionDesdeCrear || !clienteP?.PEDIDO}
              >
                <CloseIcon />
              </Button>
            </Box>
          </Box>

          <Box sx={{ width: anchoContenido }}>
            <Paper
              elevation={3}
              sx={{
                display: "flex",
                flexDirection: "column",
                width: "100%",
                p: 2,
                gap: 2,
                boxShadow: 4,
              }}
            >
              <Grid
                container
                spacing={1}
                sx={{
                  alignItems: "center",
                  mb: 0,
                  width: "100%"
                }}>
                <Grid size={conPanel({ xs: 4, sm: 2 }, { lg: 3 })}>
                  <Typography variant="body1">
                    Estado:
                    <strong style={{ color: "#d32f2f" }}>
                      {" "}
                      {clienteP?.ESTADONOMBRE}
                    </strong>
                  </Typography>
                </Grid>

                <Grid size={conPanel({ xs: 8, sm: 4 }, { lg: 6 })}>
                  {/* En pantallas medianas la letra baja un poco para que
                      "NO TIENE - AUTORIZADO SISTEMA WEB" quepa en un renglón */}
                  <Typography
                    variant="body1"
                    sx={{ fontSize: { sm: "0.875rem", xl: "1rem" } }}
                  >
                    Autorización:
                    {/* Mismos colores que la lista de pedidos */}
                    <strong
                      style={{
                        color:
                          clienteP?.AUTORIZADONOM === "APROBADO"
                            ? "#008000"
                            : clienteP?.AUTORIZADONOM === "RETENIDO"
                              ? "#d32f2f"
                              : "#000000",
                      }}
                    >
                      {" "}
                      {clienteP?.AUTORIZADONOM || ""}
                    </strong>
                    {/* Comentario de cartera en la misma línea:
                        "NO TIENE - AUTORIZADO SISTEMA" */}
                    {String(clienteP?.COMENTARIO_CXC || "").trim() && (
                      <strong
                        style={{
                          color: String(clienteP.COMENTARIO_CXC)
                            .trim()
                            .toUpperCase()
                            .startsWith("AUTORIZADO")
                            ? "#008000"
                            : "#000000",
                        }}
                      >
                        {" - "}
                        {String(clienteP.COMENTARIO_CXC).trim()}
                      </strong>
                    )}
                  </Typography>
                </Grid>

                <Grid size={conPanel({ xs: 4, sm: 1.5 }, { lg: 3 })}>
                  <Typography variant="body1">
                    Impreso:
                    <strong> {clienteP?.IMPRESONOM || ""}</strong>
                  </Typography>
                </Grid>
                <Grid size={conPanel({ xs: 2, sm: 1 }, { lg: 3 })}>
                  <Typography variant="body1">
                    Especial:
                    <strong style={{ color: "#d32f2f" }}>
                      {" "}
                      {clienteP?.U_COMPESPECIAL || ""}
                    </strong>
                  </Typography>
                </Grid>
                <Grid size={conPanel({ xs: 4, sm: 2 }, { lg: 6 })}>
                  <Typography variant="body1">
                    Fecha:
                    <strong> {fecha || ""}</strong>
                  </Typography>
                </Grid>
                <Grid size={conPanel({ xs: 4, sm: 1.5 }, { lg: 3 })}>
                  <Typography variant="body1">
                    Nro:
                    <strong style={{ color: "#0549f5" }}>
                      {" "}
                      {clienteP?.PEDIDO || ""}
                    </strong>
                  </Typography>
                </Grid>

                <Grid size={conPanel({ xs: 12, sm: 4, md: 3 }, { lg: 5, xl: 4 })}>
                  <Box
                    sx={{
                      display: "flex",
                      alignItems: { xs: "flex-start", sm: "center" },
                      flexDirection: { xs: "column", sm: "row" },
                      gap: { xs: 0.5, sm: 1 }
                    }}>
                    <Typography
                      variant="body1"
                      sx={{
                        whiteSpace: "nowrap",
                        minWidth: "60px",
                        fontSize: { xs: "0.875rem", sm: "1rem" },
                      }}
                    >
                      Cliente:
                    </Typography>
                    {editandoEncabezado ? (
                      <Box
                        sx={{
                          display: "flex",
                          alignItems: "center",
                          gap: 1,
                          width: { xs: "100%", sm: "auto" }
                        }}>
                        <TextField
                          size="small"
                          variant="standard"
                          value={clienteP?.CLIENTE || ""}
                          onChange={(e) =>
                            handleCampoChange("CLIENTE", e.target.value)
                          }
                          sx={{
                            width: { xs: "100%", sm: "150px" },
                            "& .MuiInputBase-input": {
                              fontSize: { xs: "0.875rem", sm: "1rem" },
                            },
                          }}
                          placeholder="NIT/Cédula"
                          disabled={
                            !editandoEncabezado || esRedireccionDesdeCrear
                          }
                        />
                        <IconButton
                          color="primary"
                          size="small"
                          onClick={handleOpenClienteModal}
                          title="Seleccionar cliente"
                          disabled={
                            !editandoEncabezado || esRedireccionDesdeCrear
                          }
                          sx={{
                            flexShrink: 0,
                            display: { xs: "none", sm: "inline-flex" },
                          }}
                        >
                          <PersonIcon fontSize="small" />
                        </IconButton>
                      </Box>
                    ) : (
                      <Typography
                        component="strong"
                        sx={{
                          fontSize: { xs: "0.875rem", sm: "1rem" },
                          wordBreak: "break-all",
                          overflowWrap: "break-word",
                          maxWidth: "100%",
                          display: "block",
                          lineHeight: 1.2,
                        }}
                      >
                        {clienteP?.CLIENTE ? (
                          <Link
                            href={`/start/clientes/clientesTemp/?cliente=${encodeURIComponent(
                              String(clienteP.CLIENTE).trim(),
                            )}`}
                            title="Ver información del cliente"
                            style={{
                              color: "#00796b",
                              fontWeight: 600,
                              textDecoration: "underline",
                            }}
                          >
                            {clienteP.CLIENTE}
                          </Link>
                        ) : (
                          ""
                        )}
                      </Typography>
                    )}
                  </Box>
                </Grid>

                <Grid size={conPanel({ xs: 12, sm: 8, md: 7 }, { lg: 5, xl: 6 })}>
                  <Box
                    sx={{
                      display: "flex",
                      alignItems: { xs: "flex-start", sm: "center" },
                      flexDirection: { xs: "column", sm: "row" },
                      gap: { xs: 0.5, sm: 1 }
                    }}>
                    <Typography
                      variant="body1"
                      sx={{
                        whiteSpace: "nowrap",
                        minWidth: "30px",
                        fontSize: { xs: "0.875rem", sm: "1rem" },
                        display: { xs: "none", sm: "block" },
                      }}
                    ></Typography>
                    <Typography
                      component="strong"
                      sx={{
                        fontSize: { xs: "0.875rem", sm: "1rem" },
                        wordBreak: "break-word",
                        overflowWrap: "break-word",
                        maxWidth: "100%",
                        display: "block",
                        lineHeight: 1.2,
                        textAlign: { xs: "left", sm: "left" },
                      }}
                    >
                      {clienteP?.NOMBRE_RAZON || ""}
                    </Typography>
                  </Box>
                </Grid>
                {/* Vendedor, debajo de "Nro:" */}
                <Grid size={{ xs: 12, md: 2 }}>
                  {/* component="div": en modo editar lleva una casilla, que no puede ir dentro de <p> */}
                  <Typography
                    variant="body1"
                    component="div"
                    sx={{ display: "flex", alignItems: "center" }}
                  >
                    Vend:
                    {editandoEncabezado ? (
                      <TextField
                        size="small"
                        variant="standard"
                        value={clienteP?.VENDEDOR || ""}
                        onChange={(e) =>
                          handleCampoChange("VENDEDOR", e.target.value)
                        }
                        sx={{ ml: 1, width: "70px" }}
                        placeholder="Vendedor"
                        disabled={!editandoEncabezado || esRedireccionDesdeCrear}
                      />
                    ) : (
                      <strong style={{ marginLeft: 4 }}>
                        {clienteP?.VENDEDOR || ""}
                      </strong>
                    )}
                  </Typography>
                </Grid>
                <Box sx={{ width: { xs: "100%", md: "100%" } }}>
                  <Accordion
                    expanded={detallesAbiertos}
                    onChange={(_, abierto) => setDetallesAbiertos(abierto)}
                    sx={{
                      "&:before": {
                        display: "none",
                      },
                      mt: -1,
                    }}
                  >
                    <AccordionSummary
                      expandIcon={<ExpandMoreIcon />}
                      aria-controls="detalles-adicionales-content"
                      id="detalles-adicionales-header"
                      sx={{
                        // Verde clarito (el verde de la app) para que se
                        // note que se puede desplegar
                        mt: 2.5,
                        backgroundColor: "#e8f5f3",
                        border: "1px solid #b2dfdb",
                        borderRadius: 1,
                        minHeight: "36px !important",
                        color: "#00695c",
                        "&:hover": { backgroundColor: "#d4ede9" },
                        "& .MuiAccordionSummary-expandIconWrapper": {
                          color: "#00796b",
                        },
                        "& .MuiAccordionSummary-content": {
                          alignItems: "center",
                          my: "6px !important",
                        },
                      }}
                    >
                      <Typography
                        variant="h8"
                        sx={{ fontWeight: 600, fontSize: "0.9rem" }}
                      >
                        {detallesAbiertos
                          ? "Ocultar información adicional"
                          : "Ver información adicional"}
                      </Typography>
                    </AccordionSummary>

                    <AccordionDetails
                      sx={{
                        p: 3,
                        // Sin editar, los campos siguen bloqueados pero se
                        // leen con la letra normal (no en gris clarito)
                        ...(!editandoEncabezado && {
                          "& .MuiInputBase-input.Mui-disabled": {
                            color: "text.primary",
                            WebkitTextFillColor: "#000000",
                          },
                          "& .MuiInputLabel-root.Mui-disabled": {
                            color: "text.secondary",
                          },
                        }),
                      }}
                    >
                      <Grid container spacing={1} sx={{
                        alignItems: "center"
                      }}>
                        <Grid size={{ xs: 12 }}>
                          <Box
                            sx={{
                              display: "flex",
                              alignItems: "center",
                              gap: 1,
                              flexWrap: "40px",
                            }}
                          >
                            <Typography
                              variant="body1"
                              sx={{ minWidth: "120px" }}
                            >
                              Dirección de Envío:
                            </Typography>

                            <Box sx={{ flex: 1 }}>
                              {editandoEncabezado ? (
                                <SelectorDireccionEmbarque
                                  clienteId={clienteP?.CLIENTE}
                                  editandoEncabezado={editandoEncabezado}
                                  valorActual={clienteP?.DIREC_EMBARQUE}
                                  descripcionActual={
                                    clienteP?.DESC_DIREC_EMBARQUE ||
                                    clienteP?.DIRECCION_FACTURA ||
                                    clienteP?.DIRECCION
                                  }
                                  onDireccionSeleccionada={(direccionData) => {
                                    setClienteP((prev) => ({
                                      ...prev,
                                      DIRECCION_FACTURA:
                                        direccionData.DIRECCION_FACTURA || "",
                                      DIRECCION:
                                        direccionData.DIRECCION_FACTURA || "",
                                      DIREC_EMBARQUE:
                                        direccionData.DIREC_EMBARQUE || "",
                                      DESC_DIREC_EMBARQUE:
                                        direccionData.DESC_DIREC_EMBARQUE || "",
                                    }));
                                  }}
                                  onCambioManual={(valor) => {
                                    handleCampoChange(
                                      "DIRECCION_FACTURA",
                                      valor,
                                    );
                                  }}
                                />
                              ) : (
                                <Typography
                                  component="strong"
                                  sx={{
                                    fontSize: { xs: "0.875rem", sm: "1rem" },
                                    wordBreak: "break-word",
                                    overflowWrap: "break-word",
                                    maxWidth: "100%",
                                    display: "block",
                                    lineHeight: 1.2,
                                  }}
                                >
                                  {clienteP?.DESC_DIREC_EMBARQUE ||
                                    clienteP?.DIRECCION_FACTURA ||
                                    clienteP?.DIRECCION ||
                                    "No especificada"}
                                  {clienteP?.CIUDAD
                                    ? `, ${clienteP.CIUDAD}`
                                    : ""}
                                  {clienteP?.DEPTO
                                    ? ` - ${clienteP.DEPTO}`
                                    : ""}
                                </Typography>
                              )}
                            </Box>
                          </Box>
                        </Grid>

                        <Grid size={{ xs: 12, sm: 6 }}>
                          <TextField
                            label="Nota Factura (Doc2)"
                            variant="standard"
                            size="small"
                            value={clienteP?.RUBRO1 ?? ""}
                            onChange={(e) =>
                              handleCampoChange("RUBRO1", e.target.value)
                            }
                            sx={{ width: "100%" }}
                            disabled={
                              !editandoEncabezado || esRedireccionDesdeCrear
                            }
                            title={
                              clienteP?.RUBRO1
                                ? `RUBRO1: ${clienteP.RUBRO1}`
                                : "Sin datos"
                            }
                          />
                        </Grid>

                        <Grid size={{ xs: 6, sm: 1 }}>
                          <TextField
                            label="Finac % /Días"
                            variant="standard"
                            size="small"
                            value={clienteP?.RUBRO5 || ""}
                            onChange={(e) =>
                              handleCampoChange("RUBRO5", e.target.value)
                            }
                            sx={{ width: "100%" }}
                            disabled={
                              !editandoEncabezado || esRedireccionDesdeCrear
                            }
                            title={
                              clienteP?.RUBRO5
                                ? `RUBRO5: ${clienteP.RUBRO5}`
                                : "sin datos"
                            }
                          />
                        </Grid>

                        <Grid size={{ xs: 6, sm: 1 }}>
                          <TextField
                            label="D ´UNA"
                            variant="standard"
                            size="small"
                            value={clienteP?.RUBRO2 || ""}
                            onChange={(e) =>
                              handleCampoChange("RUBRO2", e.target.value)
                            }
                            sx={{ width: "100%" }}
                            disabled={
                              !editandoEncabezado || esRedireccionDesdeCrear
                            }
                            title={
                              clienteP?.RUBRO2
                                ? `RUBRO2: ${clienteP.RUBRO2}`
                                : "Sin datos"
                            }
                          />
                        </Grid>

                        {/* Campo RUBRO3 - Ped. Origen */}
                        <Grid size={{ xs: 6, sm: 2 }}>
                          <TextField
                            label="Ped. Origen"
                            variant="standard"
                            size="small"
                            value={
                              clienteP?.RUBRO3 ? String(clienteP.RUBRO3) : ""
                            }
                            onChange={(e) =>
                              handleCampoChange("RUBRO3", e.target.value)
                            }
                            // Si el pedido no traía nada aquí, no se puede escribir
                            disabled={
                              editandoEncabezado &&
                              !String(clienteOriginal?.RUBRO3 ?? "").trim()
                            }
                            sx={estiloEnlacePedido(
                              !editandoEncabezado && clienteP?.RUBRO3,
                            )}
                            title={
                              !editandoEncabezado && clienteP?.RUBRO3
                                ? `Abrir el pedido ${String(clienteP.RUBRO3).trim()}`
                                : undefined
                            }
                            onClick={() => {
                              if (!editandoEncabezado && clienteP?.RUBRO3) {
                                router.push(
                                  `/start/pedidos/pedidosC/?pedidoId=${encodeURIComponent(String(clienteP.RUBRO3).trim())}`,
                                );
                              }
                            }}
                            slotProps={{
                              input: {
                                readOnly:
                                  !editandoEncabezado || esRedireccionDesdeCrear,
                                endAdornment:
                                  !editandoEncabezado && clienteP?.RUBRO3 ? (
                                    <InputAdornment position="end">
                                      <OpenInNewIcon
                                        sx={{ fontSize: 16, color: "#00796b" }}
                                      />
                                    </InputAdornment>
                                  ) : null,
                              },

                              inputLabel: {
                                shrink: !!clienteP?.RUBRO3,
                              }
                            }} />
                        </Grid>

                        {/* Campo RUBRO4 - Pendiente */}
                        <Grid size={{ xs: 6, sm: 2 }}>
                          <TextField
                            label="Pendiente"
                            variant="standard"
                            size="small"
                            value={
                              clienteP?.RUBRO4 ? String(clienteP.RUBRO4) : ""
                            }
                            onChange={(e) =>
                              handleCampoChange("RUBRO4", e.target.value)
                            }
                            // Si el pedido no traía nada aquí, no se puede escribir
                            disabled={
                              editandoEncabezado &&
                              !String(clienteOriginal?.RUBRO4 ?? "").trim()
                            }
                            sx={estiloEnlacePedido(
                              !editandoEncabezado && clienteP?.RUBRO4,
                            )}
                            title={
                              !editandoEncabezado && clienteP?.RUBRO4
                                ? `Abrir el pedido ${String(clienteP.RUBRO4).trim()}`
                                : undefined
                            }
                            onClick={() => {
                              if (!editandoEncabezado && clienteP?.RUBRO4) {
                                router.push(
                                  `/start/pedidos/pedidosC/?pedidoId=${encodeURIComponent(String(clienteP.RUBRO4).trim())}`,
                                );
                              }
                            }}
                            slotProps={{
                              input: {
                                readOnly:
                                  !editandoEncabezado || esRedireccionDesdeCrear,
                                endAdornment:
                                  !editandoEncabezado && clienteP?.RUBRO4 ? (
                                    <InputAdornment position="end">
                                      <OpenInNewIcon
                                        sx={{ fontSize: 16, color: "#00796b" }}
                                      />
                                    </InputAdornment>
                                  ) : null,
                              },

                              inputLabel: {
                                shrink: !!clienteP?.RUBRO4,
                              }
                            }} />
                        </Grid>

                        <Grid size={{ xs: 12, sm: 10 }}>
                          <TextField
                            label="Observaciones"
                            variant="standard"
                            multiline
                            rows={2}
                            value={clienteP?.OBSERVACIONES || ""}
                            onChange={(e) =>
                              handleCampoChange("OBSERVACIONES", e.target.value)
                            }
                            size="small"
                            sx={{ width: "100%" }}
                            disabled={
                              !editandoEncabezado || esRedireccionDesdeCrear
                            }
                          />
                        </Grid>
                        <Grid size={{ xs: 12, sm: 2 }}>
                          <Typography variant="body1">
                            Plazo:
                            <strong style={{ color: "#d32f2f" }}>
                              {" "}
                              {clienteP?.CONDICION_PAGO || ""}
                            </strong>
                          </Typography>
                        </Grid>
                      </Grid>
                    </AccordionDetails>
                  </Accordion>
                </Box>
              </Grid>
            </Paper>
          </Box>

          <ClientesModal
            open={openClienteModal}
            onClose={handleCloseClienteModal}
            setOpen={setOpenClienteModal}
            seleccionarCliente={handleSelectCliente}
          />

          <Box
            sx={{
              display: "flex",
              flexDirection: "column",
              width: anchoContenido,
            }}
          >
            <Box
              sx={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                columnGap: 2,
                rowGap: 1,
                mb: 1,
              }}
            >
              <Tabs
                value={value}
                onChange={handleChanges}
                variant="scrollable"
                scrollButtons="auto"
                aria-label="scrollable tabs"
                sx={{
                  maxWidth: "100%",
                  "& .MuiTabs-scrollButtons": {
                    display: "inline-flex",
                  },
                }}
              >
                <Tab
                  label={
                    <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                      Detalle Líneas
                    </Box>
                  }
                  {...a11yProps(0)}
                  disabled={
                    cambiandoPestaña ||
                    cargandoContenidoPestaña[value] ||
                    esRedireccionDesdeCrear
                  }
                />
                <Tab
                  label={
                    <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                      Artículos Pendientes
                    </Box>
                  }
                  {...a11yProps(1)}
                  disabled={
                    cambiandoPestaña ||
                    cargandoContenidoPestaña[value] ||
                    esRedireccionDesdeCrear
                  }
                />
                <Tab
                  label={
                    <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                      Gestión Pedido
                    </Box>
                  }
                  {...a11yProps(2)}
                  disabled={
                    cambiandoPestaña ||
                    cargandoContenidoPestaña[value] ||
                    esRedireccionDesdeCrear
                  }
                />
                <Tab
                  label={
                    <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                      Adicionales
                    </Box>
                  }
                  {...a11yProps(3)}
                  disabled={
                    cambiandoPestaña ||
                    cargandoContenidoPestaña[value] ||
                    esRedireccionDesdeCrear
                  }
                />
              </Tabs>
              {/* Siempre a la vista al editar: con el panel abierto, trae de
                  nuevo la lista de productos */}
              {editandoEncabezado && (
                <Button
                  title={
                    panelProductos
                      ? "Traer de nuevo la lista de productos (precios y disponible)"
                      : "Ingresar productos al pedido"
                  }
                  variant="contained"
                  color="azulFuerte"
                  sx={{ whiteSpace: "nowrap" }}
                  onClick={abrirPanelProductos}
                  disabled={esRedireccionDesdeCrear || pedidoSinEdicion}
                  startIcon={<AddToPhotosOutlinedIcon />}
                >
                  Ingresar productos
                </Button>
              )}
              {/* Encima de la tabla que exporta, pegado a la derecha */}
              {value === 0 && (
                <Box sx={{ ml: "auto" }}>
                  <BotonExcel
                    datos={lineasParaExcel}
                    comoTabla
                    disabled={!clienteP?.PEDIDO || !productosP?.length}
                  />
                </Box>
              )}
            </Box>

            <CustomTabPanel value={value} index={0}>
              <Paper
                elevation={3}
                sx={{
                  width: "100%",
                  boxShadow: 4,
                  mb: 4,
                }}
              >
                <DataGrid
                  apiRef={apiRefLineas}
                  onCellKeyDown={moverEdicionConFlechas}
                  density="compact"
                  rowHeight={44}
                  // La fila crece si la referencia ocupa dos renglones
                  getRowHeight={() => "auto"}
                  rows={productosP || []}
                  columns={panelProductos ? columnasConPanel : columnsP}
                  getRowId={(row) => {
                    if (row.LINEA || row.ID || row.LINEA_ID) {
                      return `${row.ARTICULO}_${
                        row.LINEA || row.ID || row.LINEA_ID || row.INDEX
                      }`;
                    }
                    const index = productosP.findIndex(
                      (p) => p.ARTICULO === row.ARTICULO,
                    );
                    return `${row.ARTICULO}_${index}`;
                  }}
                  processRowUpdate={processRowUpdate}
                  onProcessRowUpdateError={(error) => {
                    console.error("Error actualizando fila:", error);
                    Swal.fire({
                      icon: "error",
                      title: "Error",
                      text: "Error al procesar la actualización",
                      timer: 2000,
                    });
                  }}
                  autoHeight
                  pageSizeOptions={[20, 30, 40]}
                  loading={
                    (loadingProd || cargandoDesdeMultiplesFuentes) &&
                    (productosP || []).length === 0
                  }
                  initialState={{
                    pagination: {
                      paginationModel: { page: 0, pageSize: 20 },
                    },
                  }}
                  slots={{
                    loadingOverlay: () => (
                      <Box
                        sx={{
                          height: "100%",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                        flexDirection: "column",
                        }}
                      >
                        <Typography variant="body2" sx={{ color: "#666" }}>
                          {cargandoDesdeMultiplesFuentes
                            ? "Cargando pedido…"
                            : "Cargando líneas…"}
                        </Typography>
                      </Box>
                    ),
                    noRowsOverlay: () => {
                      if (loadingProd || cargandoDesdeMultiplesFuentes) {
                        return (
                          <Box
                            sx={{
                              height: "auto",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              flexDirection: "column",
                              gap: 2,
                            }}
                          >
                            <Typography variant="body2" sx={{ color: "#666" }}>
                              {cargandoDesdeMultiplesFuentes
                                ? "Recuperando pedido…"
                                : "Cargando líneas…"}
                            </Typography>
                          </Box>
                        );
                      }
                      if (errorCarga) {
                        return (
                          <Box
                            sx={{
                              height: "auto",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              flexDirection: "column",
                              gap: 1,
                              p: 2,
                              color: "#666",
                              fontSize: "25px",
                            }}
                          >
                            No hay productos para este pedido
                          </Box>
                        );
                      }
                      return (
                        <Box
                          sx={{
                            height: "auto",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            fontSize: "20px",
                            color: "#666",
                          }}
                        >
                          {esRedireccionDesdeCrear
                            ? "Buscando productos del pedido..."
                            : "No se encontraron resultados"}
                        </Box>
                      );
                    },
                  }}
                  sx={{
                    "& .MuiDataGrid-cell": {
                      fontSize: "0.8rem",
                      py: 0,
                      minHeight: "44px !important",
                      display: "flex",
                      alignItems: "center",
                    },
                    "& .MuiDataGrid-cell.celda-larga": {
                      whiteSpace: "normal",
                      lineHeight: 1.3,
                      py: "4px",
                    },
                    // Columna DIF: fondo rojo suave con letra roja normal
                    "& .MuiDataGrid-cell.columna-dif": {
                      backgroundColor: "#f9cfcf",
                      color: "#c62828",
                    },
                    "& .MuiDataGrid-columnHeaderTitle": {
                      fontWeight: "bold",
                    },
                    minHeight: "auto",
                    "& .MuiDataGrid-cell:focus": {
                      outline: editandoEncabezado ? "auto" : "none",
                    },
                    "& .MuiDataGrid-cell--editing": {
                      backgroundColor: "#f0f9ff !important",
                    },
                    // Al editar CPed, PRECIO o DESC el número va a la derecha
                    // (como se ve la columna) y sin flechitas
                    "& .MuiDataGrid-cell--editing input": {
                      textAlign: "right",
                      MozAppearance: "textfield",
                    },
                    "& .MuiDataGrid-cell--editing input::-webkit-outer-spin-button, & .MuiDataGrid-cell--editing input::-webkit-inner-spin-button":
                      { WebkitAppearance: "none", margin: 0 },
                  }}
                />
              </Paper>
              {/* <Box sx={{ mt: 4, mb: 2 }}>
                <Typography
                  variant="h6"
                  sx={{
                    mb: 2,
                    color: "#00796b",
                    fontWeight: "bold",
                    borderBottom: "2px solid #00796b",
                    pb: 1,
                  }}
                >
                  NUEVA TABLA
                </Typography>
                <TablaPed
                  productos={productosP}
                  editandoEncabezado={editandoEncabezado}
                  cargando={
                    loadingProd || actualizando || cargandoDesdeMultiplesFuentes
                  }
                  esRedireccionDesdeCrear={esRedireccionDesdeCrear}
                  pedidoId={clienteP?.PEDIDO}
                  clienteId={clienteP?.CLIENTE}
                  onActualizacionExitosa={() => {
                    lineasEnCamino.clear();
                    conseguirProductosP();
                  }}
                  onError={(error) => {
                    console.error("Error en tabla personalizada:", error);
                  }}
                />
              </Box> */}
            </CustomTabPanel>

            <CustomTabPanel value={value} index={1}>
              {" "}
              <Box sx={{ position: "relative" }}>
                <Pendientes
                  pedidoId={clienteP?.PEDIDO}
                  estadoPedido={clienteP?.ESTADONOMBRE || clienteP?.ESTADO || ""}
                  active={value === 1}
                  esRedireccionDesdeCrear={esRedireccionDesdeCrear}
                  cargandoDesdeMultiplesFuentes={cargandoDesdeMultiplesFuentes}
                  from={from}
                  recargar={versionDisp}
                />
              </Box>
            </CustomTabPanel>

            <CustomTabPanel value={value} index={2}>
              <Paper
                elevation={3}
                sx={{
                  width: "100%",
                  boxShadow: 4,
                }}
              >
                <DataGrid
                  density="compact"
                  rowHeight={44}
                  rows={
                    loadingGestiones
                      ? []
                      : Array.isArray(gestiones)
                        ? gestiones
                        : []
                  }
                  autoHeight
                  columns={columnsGestion}
                  getRowId={(row) =>
                    row.ID || `${row.PEDIDO}-${row.FECHA_GESTION}`
                  }
                  pageSizeOptions={[10, 20, 30]}
                  loading={
                    loadingGestiones ||
                    esRedireccionDesdeCrear ||
                    cargandoDesdeMultiplesFuentes
                  }
                  initialState={{
                    pagination: {
                      paginationModel: { page: 0, pageSize: 10 },
                    },
                  }}
                  slots={{
                    noRowsOverlay: () => {
                      if (loadingGestiones || cargandoDesdeMultiplesFuentes) {
                        return (
                          <Box
                            sx={{
                              height: 400,
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              flexDirection: "column",
                              gap: 2,
                            }}
                          >
                            <Typography variant="body2" sx={{ color: "#666" }}>
                              {cargandoDesdeMultiplesFuentes
                                ? "Recuperando datos..."
                                : "Cargando gestiones..."}
                            </Typography>
                          </Box>
                        );
                      }
                      if (errorCarga) {
                        return (
                          <Box
                            sx={{
                              height: "auto",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              flexDirection: "column",
                              gap: 1,
                              p: 2,
                              color: "#666",
                              fontSize: "25px",
                            }}
                          >
                            No hay gestiones registradas para este pedido
                          </Box>
                        );
                      }
                      if (!gestiones || gestiones.length === 0) {
                        return (
                          <Box
                            sx={{
                              height: "auto",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              flexDirection: "column",
                              gap: 1,
                              p: 2,
                            }}
                          >
                            <Typography
                              variant="h6"
                              sx={{ color: "#666", textAlign: "center" }}
                            >
                              No hay gestiones registradas
                            </Typography>
                            <Typography variant="body2" sx={{ color: "#d32f2f" }}>
                              Aún no se han realizado gestiones para este pedido
                            </Typography>
                          </Box>
                        );
                      }
                      return (
                        <Box
                          sx={{
                            height: "auto",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            fontSize: "30px",
                            color: "#666",
                            fontWeight: "bold",
                          }}
                        >
                          No se encontraron resultados
                        </Box>
                      );
                    },
                  }}
                  sx={{
                    "& .MuiDataGrid-cell": {
                      fontSize: "0.8rem",
                      py: 0,
                    },
                    "& .MuiDataGrid-columnHeaderTitle": {
                      fontWeight: "bold",
                    },
                    "& .MuiDataGrid-virtualScroller": {
                      minHeight: "auto",
                    },
                    minheight: "auto",
                  }}
                />
              </Paper>
            </CustomTabPanel>

            {/* Facturas, ruteros, guías y autorización de cartera del pedido */}
            <CustomTabPanel value={value} index={3}>
              <AdicionalesPedido pedidoId={clienteP?.PEDIDO} active={value === 3} />
            </CustomTabPanel>
          </Box>

          <Box sx={{ width: anchoContenido }}>
            <Paper
              elevation={3}
              sx={{
                padding: 2,
                display: "flex",
                justifyContent: "flex-end",
                alignItems: "center",
                width: "100%",
                boxSizing: "border-box",
                boxShadow: 4,
              }}
            >
              <Box
                sx={{
                  display: "flex",
                  flexDirection: "row",
                  gap: 4,
                  justifyContent: "flex-end",
                  flexWrap: "wrap",
                  width: "100%",
                }}
              >
                <Box sx={{ textAlign: "right" }}>
                  <Typography
                    variant="body1"
                    sx={{ fontSize: 16, fontWeight: "bold" }}
                  >
                    SUBTOTAL:
                  </Typography>
                  <Typography variant="h6" sx={{ color: "text.secondary" }}>
                    {sumaSaldoTotal}
                  </Typography>
                </Box>
                <Box sx={{ textAlign: "right" }}>
                  <Typography
                    variant="body1"
                    sx={{ fontSize: 16, fontWeight: "bold" }}
                  >
                    TOTAL PEDIDO:
                  </Typography>
                  <Typography variant="h6" sx={{ color: "text.secondary" }}>
                    {sumaSaldoTotalDESC}
                  </Typography>
                </Box>
                <Box sx={{ textAlign: "right" }}>
                  <Typography
                    variant="body1"
                    sx={{ fontSize: 16, fontWeight: "bold" }}
                  >
                    TOTAL IVA 19%:
                  </Typography>
                  <Typography variant="h6" sx={{ color: "text.secondary" }}>
                    {iva19}
                  </Typography>
                </Box>
                <Box sx={{ textAlign: "right" }}>
                  <Typography
                    variant="body1"
                    sx={{ fontSize: 16, fontWeight: "bold" }}
                  >
                    TOTAL IVA 5%:
                  </Typography>
                  <Typography variant="h6" sx={{ color: "text.secondary" }}>
                    {iva5}
                  </Typography>
                </Box>
                <Box sx={{ textAlign: "right" }}>
                  <Typography
                    variant="body1"
                    sx={{ fontSize: 16, fontWeight: "bold" }}
                  >
                    SUBTOT A FACTURAR:
                  </Typography>
                  <Typography variant="h6" sx={{ color: "text.secondary" }}>
                    {subTotalAFacturar}
                  </Typography>
                </Box>
                <Box sx={{ textAlign: "right" }}>
                  <Typography
                    variant="body1"
                    sx={{ fontSize: 16, fontWeight: "bold" }}
                  >
                    TOTAL A FACTURAR:
                  </Typography>
                  <Typography
                    variant="h5"
                    color="primary"
                    sx={{ fontWeight: "bold" }}
                  >
                    {totalAFacturar}
                  </Typography>
                </Box>
              </Box>
            </Paper>
          </Box>

          <Box
            sx={{
              flexDirection: "row",
              display: "flex",
              justifyContent: "flex-end",
              width: anchoContenido,
              gap: 1,
              mt: 2,
              flexWrap: "wrap",
            }}
          >
            <strong>Editado por: </strong>
            <Typography
              sx={{
                display: "flex",
                alignItems: "center",
                fontSize: 14,
                m: 0,
              }}
              gutterBottom
            >
              {clienteP?.U_EDITADOPOR || ""}
            </Typography>
          </Box>
        </Box>
      </Box>
    </>
  );
};

// Cada pedido abierto desde un link arranca con la pantalla limpia: si cambia
// el número de pedido en la URL, se vuelve a montar todo desde cero (sin
// productos, gestiones ni datos del pedido anterior).
function PaginaPedido() {
  const searchParams = useSearchParams();
  const pedidoDelLink = pedidoIdDeUrl(searchParams);
  return <PedidosC key={pedidoDelLink ? String(pedidoDelLink).trim() : "sin-pedido"} />;
}

export default PaginaPedido;
