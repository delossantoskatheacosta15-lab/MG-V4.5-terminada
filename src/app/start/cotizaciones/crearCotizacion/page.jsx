"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Swal from "sweetalert2";
import { format } from "date-fns";
import { Conexion } from "@/conexion";
import PrintIcon from "@mui/icons-material/Print";
import SaveIcon from "@mui/icons-material/Save";
import CloseIcon from "@mui/icons-material/Close";
import SearchIcon from "@mui/icons-material/Search";
import AddIcon from "@mui/icons-material/Add";
import {
  Box,
  Button,
  Paper,
  Tab,
  Tabs,
  TextField,
  Tooltip,
  CircularProgress,
  Typography,
  useMediaQuery,
} from "@mui/material";
import Banner from "@/app/components/banner/Banner";
import { useAuth } from "@/context/authContext";
import UseImportoExcel from "@/app/hooks/useImportoExcel";
import ClientesModal from "@/app/components/modals/ClientesModal";
import ProductosModal from "@/app/components/modals/ProductosModal";
import ClienteInfo from "@/app/components/clienteInfo/ClienteInfo";
import { crearPedidoConProductos } from "@/app/utils/crearPedidoConProductos";
import ProductosGrid from "@/app/components/productosGrid/ProductosGrid";
import DetallesAdicionalesCliente from "@/app/components/clienteInfo/DetallesAdicionalesCliente";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { abrirPdf } from "@/app/utils/abrirPdf";
import { esc } from "@/app/utils/escaparHtml";

function TabPanel(props) {
  const { children, value, index, ...other } = props;
  const isActive = value === index;
  return (
    <div
      role="tabpanel"
      id={`order-tabpanel-${index}`}
      aria-labelledby={`order-tab-${index}`}
      style={{ display: isActive ? "block" : "none", width: "100%" }}
      {...other}
    >
      {isActive && <Box sx={{ p: 2 }}>{children}</Box>}
    </div>
  );
}

function a11yProps(index) {
  return {
    id: `order-tab-${index}`,
    "aria-controls": `order-tabpanel-${index}`,
  };
}

// Busca un código en la base de datos (sin importar mayúsculas/minúsculas)
const buscarProductoPorCodigo = async (codigo) => {
  const params = new URLSearchParams({ skip: "0", limit: "20", search: codigo });
  const respuesta = await fetch(
    `${Conexion.url}/productos/listar_solo_para_mg/paginacion?${params}`,
  );
  if (!respuesta.ok) return null;
  const datos = await respuesta.json();
  const lista = Array.isArray(datos) ? datos : datos?.products || [];
  const buscado = codigo.trim().toUpperCase();
  return (
    lista.find((p) => String(p.ARTICULO || "").trim().toUpperCase() === buscado) ||
    null
  );
};

const estaVacio = (valor) =>
  valor === null || valor === undefined || String(valor).trim() === "";

// Completa las líneas importadas del Excel con el nombre (REFERENCIA) y los
// datos del producto. Lo que venga escrito en el Excel (cantidad, precio,
// descuento) se respeta.
const completarConBaseDeDatos = async (articulos, filasExcel) => {
  const codigos = [...new Set(articulos.map((a) => a.ARTICULO))];
  const encontrados = {};
  // De a 5 a la vez para no saturar el servidor
  for (let i = 0; i < codigos.length; i += 5) {
    const grupo = codigos.slice(i, i + 5);
    const resultados = await Promise.all(
      grupo.map((c) => buscarProductoPorCodigo(c).catch(() => null)),
    );
    grupo.forEach((c, k) => {
      encontrados[c] = resultados[k];
    });
  }

  const noEncontrados = [];
  const completados = articulos.map((articulo, index) => {
    const producto = encontrados[articulo.ARTICULO];
    if (!producto) {
      noEncontrados.push(articulo.ARTICULO);
      return articulo;
    }
    const fila = filasExcel[index] || {};
    return {
      ...articulo,
      ARTICULO: producto.ARTICULO,
      DESCRIPCION: articulo.DESCRIPCION || producto.DESCRIPCION || "",
      SUBLINEA: articulo.SUBLINEA || producto.SUBLINEA || "",
      UNIDAD_EMPAQUE: articulo.UNIDAD_EMPAQUE || producto.UNIDAD_EMPAQUE || "",
      PORC_IMPUESTO: estaVacio(fila.IVA)
        ? parseFloat(producto.PORC_IMPUESTO) || 0
        : articulo.PORC_IMPUESTO,
      PRECIOMASIVA: parseFloat(producto.PRECIOMASIVA) || 0,
      TOTAL_DISP: parseFloat(producto.TOTAL_DISP) || 0,
      EXIST_REAL: parseFloat(producto.EXIST_REAL) || 0,
    };
  });

  // Recalcular el total por si cambió el IVA
  completados.forEach((a) => {
    a.Total =
      a.PRECIO *
      a.cantped *
      (1 + (a.PORC_IMPUESTO || 0) / 100) *
      (1 - (a.PORC_DCTO || 0) / 100);
  });

  if (noEncontrados.length > 0) {
    Swal.fire({
      icon: "warning",
      title: "Algunos códigos no existen",
      text: `No se encontraron en el sistema: ${noEncontrados.join(", ")}. Se agregaron sin nombre; revísalos.`,
    });
  }
  return completados;
};

const CrearCotizacion = () => {
  const inputRef = useRef(null);
  const router = useRouter();
  const { cliente } = useAuth();
  const isSmallScreen = useMediaQuery("(max-width: 600px)");
  const alertaMostradaRef = useRef(false);
  const [notas, setNotas] = useState("");
  const [descuentoFinanciero, setDescuentoFinanciero] = useState(0);
  const [total, setTotal] = useState("0");
  const [subTotal, setSubTotal] = useState("0");
  const [subTotalRaw, setSubTotalRaw] = useState(0);
  const [totalRaw, setTotalRaw] = useState(0);
  const [cargando, setCargando] = useState(true);
  const [openClientModal, setOpenClientModal] = useState(false);
  const [openProductModal, setOpenProductModal] = useState(false);
  const [quantities, setQuantities] = useState({});
  const [selectedArticles, setSelectedArticles] = useState([]);
  const [selectedClient, setSelectedClient] = useState(cliente?.[0] || {});
  const [tabValue, setTabValue] = useState(0);
  const [cotizacion, setCotizacion] = useState(null);
  const [modoEdicion, setModoEdicion] = useState(false);
  const [selectedOrderType, setSelectedOrderType] = useState("");
  const [selectedOrderTypeData, setSelectedOrderTypeData] = useState(null);
  const { auth } = useAuth();
  const [fechaHora] = useState(format(new Date(), "yyyyMMddHHmmss"));
  // Estados para dirección de embarque
  const [direccionEmbarque, setDireccionEmbarque] = useState(null);
  const [direccionesEmbarque, setDireccionesEmbarque] = useState([]);

  useEffect(() => {
    if (selectedArticles.length > 0) {
      calculateTotals(selectedArticles);
    }
  }, [descuentoFinanciero, selectedArticles]);

  useEffect(() => {
    const cotizacionTemp = localStorage.getItem("cotizacionTemp");
    if (cotizacionTemp) {
      setModoEdicion(true);
    }
  }, []);

  // Cargar cotización existente
  useEffect(() => {
    const data = localStorage.getItem("cotizacionTemp");
    if (data) {
      try {
        const cotizacionesParsed = JSON.parse(data);
        const cotizacion = Array.isArray(cotizacionesParsed)
          ? cotizacionesParsed[0]
          : cotizacionesParsed;

        setCotizacion(cotizacion);
        setSelectedArticles(cotizacion.articulos || []);
        setNotas(cotizacion.notas || "");
        setDescuentoFinanciero(cotizacion.descuentoFinanciero || 0);
        setSubTotal(cotizacion.subTotal || 0);
        setTotal(cotizacion.total || 0);

        // Recuperar dirección guardada
        if (cotizacion.direccionEmbarque) {
          setDireccionEmbarque(cotizacion.direccionEmbarque);
        }

        if (cotizacion.cliente) {
          setSelectedClient(cotizacion.cliente);
        }
      } catch (err) {
        console.error("Error al parsear cotizacionTemp:", err);
      }
    }
  }, []);

  // Cargar cliente temporal
  useEffect(() => {
    const clienteGuardado = localStorage.getItem("clienteTemp");
    if (clienteGuardado) {
      const clienteParseado = JSON.parse(clienteGuardado);
      const nuevoCliente = clienteParseado[0];
      setSelectedClient(nuevoCliente);
      setCotizacion((prev) => ({
        ...prev,
        cliente: nuevoCliente,
        descuentoFinanciero: prev?.descuentoFinanciero || 0,
      }));

      localStorage.removeItem("clienteTemp");
    }
  }, []);

  const handleCerrar = () => {
    Swal.fire({
      title: "¿Cerrar cotizacion?",
      text: "¿Deseas cerrar la cotizacion que esta en curso?",
      icon: "question",
      showCancelButton: true,
      confirmButtonColor: "#1976d2",
      cancelButtonColor: "#d32f2f",
      confirmButtonText: "Sí, cerrar",
      cancelButtonText: "Cancelar",
      focusCancel: true,
    }).then((result) => {
      if (result.isConfirmed) {
        localStorage.removeItem("clienteTemp");
        localStorage.removeItem("cotizacionTemp");
        localStorage.removeItem("selectedArticles");
        localStorage.removeItem("cotizacionEnEdicion");
        router.push("/start/cotizaciones");
      }
    });
  };

  useEffect(() => {
    if (openProductModal && !cargando && inputRef.current) {
      inputRef.current.focus();
    }
  }, [openProductModal, cargando]);

  useEffect(() => {
    if (cliente?.[0] && !selectedClient?.NOMBRE) {
      setSelectedClient(cliente[0]);
    }
  }, [cliente]);

  const handleOpenClientModal = () => setOpenClientModal(true);
  const handleCloseClientModal = () => setOpenClientModal(false);
  const handleOpenProductModal = () => setOpenProductModal(true);
  const handleCloseProductModal = () => {
    Swal.fire({
      title: "¿Cerrar sin guardar?",
      text: "Si cierras ahora, no se guardarán los productos seleccionados.",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#1976d2",
      cancelButtonColor: "#d32f2f",
      confirmButtonText: "Sí, cerrar",
      cancelButtonText: "Cancelar",
      focusCancel: true,
    }).then((result) => {
      if (result.isConfirmed) {
        setOpenProductModal(false);
        setQuantities({});
      }
    });
  };

  const handleSelectClient = useCallback(
    async (clientSelected) => {
      setSelectedClient(clientSelected);
      if (cliente && Array.isArray(cliente)) {
        cliente[0] = clientSelected;
      }

      const codigoCliente =
        clientSelected.CLIENTE ||
        clientSelected.CODIGO ||
        clientSelected.CODIGO_CLIENTE ||
        clientSelected.NIT;

      if (codigoCliente) {
        await verificarClienteMorosoInactivo(codigoCliente, clientSelected);
      }
    },
    [cliente],
  );

  useEffect(() => {
    if (selectedClient?.CLIENTE && !alertaMostradaRef.current) {
      const codigoCliente =
        selectedClient.CLIENTE ||
        selectedClient.CODIGO ||
        selectedClient.CODIGO_CLIENTE;

      if (codigoCliente) {
        const timer = setTimeout(() => {
          verificarClienteMorosoInactivo(codigoCliente, selectedClient);
        }, 1000);

        return () => clearTimeout(timer);
      }
    }
  }, [selectedClient?.CLIENTE]);

  const handleImportData = useCallback(async (data) => {
    if (!data || data.length === 0) {
      setSelectedArticles([]);
      calculateTotals([]);
      return;
    }

    const importedArticles = data
      .map((row, index) => {
        const price = parseFloat(row["PRECIO"]) || 0;
        const quantityOrdered = parseFloat(row["CANT"]) || 0;
        const taxPercentage = parseFloat(row["IVA"]) || 0;
        const discountPercentage = parseFloat(row["DESC"]) || 0;
        const codigo = row["CODIGO"] ? String(row["CODIGO"]).trim() : null;
        const uniqueId = `${codigo || "temp"}_${Date.now()}_${index}_${Math.random().toString(36).substr(2, 9)}`;

        return {
          id: uniqueId,
          ARTICULO: codigo,
          cantped: quantityOrdered,
          PRECIO: price,
          PORC_IMPUESTO: taxPercentage,
          PORC_DCTO: discountPercentage,
          DESCRIPCION: row["REFERENCIA"] || "",
          SUBLINEA: row["SUBLINEA"] || "",
          UNIDAD_EMPAQUE: row["EMP"] || "",
          PRECIOMASIVA: row["MASIVA"] || 0,
          TOTAL_DISP: row["DISP"] || 0,
          EXIST_REAL: row["EXIST_REAL"] || 0,
          Total:
            price *
            quantityOrdered *
            (1 + taxPercentage / 100) *
            (1 - discountPercentage / 100),
        };
      })
      .filter((row) => row.ARTICULO);

    // El Excel muchas veces solo trae el código: se completa el nombre
    // (REFERENCIA) y los demás datos del producto con la base de datos.
    const completados = await completarConBaseDeDatos(importedArticles, data);

    setSelectedArticles((prevArticles) => [
      ...prevArticles,
      ...completados,
    ]);
    calculateTotals([...completados]);
  }, []);

  const handleTabChange = (event, newValue) => {
    setTabValue(newValue);
  };

  const processRowUpdate = useCallback(
    (newRow) => {
      const precio = Number(newRow.PRECIO);
      const cantidad = parseFloat(newRow.cantped);
      const descuento = Number(newRow.PORC_DCTO);

      if (isNaN(precio) || precio <= 0) {
        throw new Error("El precio debe ser un número mayor que cero.");
      }
      if (isNaN(cantidad) || cantidad <= 0) {
        throw new Error("La cantidad debe ser un número mayor que cero.");
      }
      if (descuento === "" || descuento === null || descuento === undefined) {
        throw new Error(
          "El descuento no puede estar vacío y debe ser un porcentaje entre 0 y 100.",
        );
      }

      const index = selectedArticles.findIndex(
        (row) => row.ARTICULO === newRow.ARTICULO,
      );

      if (index === -1) {
        console.error(
          "Artículo no encontrado para actualizar:",
          newRow.ARTICULO,
        );
        return newRow;
      }

      const updatedRow = { ...newRow, isNew: false };
      const newArticlesList = [...selectedArticles];
      newArticlesList[index] = updatedRow;
      setSelectedArticles(newArticlesList);
      calculateTotals(newArticlesList);

      // Sin mensaje: si la cotización ya se guardó una vez, el cambio se
      // guarda solo por debajo (ver guardado automático)
      return updatedRow;
    },
    [selectedArticles],
  );

  const addArticlesToOrder = useCallback((newArticles) => {
    const articlesWithCalculatedTotal = newArticles.map((art, index) => {
      const priceUnit = parseFloat(art.PRECIO) || 0;
      const quantity = parseFloat(art.cantped) || 0;
      const taxRate = parseFloat(art.PORC_IMPUESTO) / 100 || 0;
      const discountRate = parseFloat(art.PORC_DCTO) / 100 || 0;

      const subtotalArticle = priceUnit * quantity;
      const totalWithDiscount = subtotalArticle * (1 - discountRate);
      const totalArticle = totalWithDiscount * (1 + taxRate);

      const uniqueId =
        art.id ||
        `${art.ARTICULO || "temp"}_${Date.now()}_${index}_${Math.random().toString(36).substr(2, 9)}`;

      return {
        ...art,
        id: uniqueId,
        Total: totalArticle,
      };
    });

    setSelectedArticles((prevArticles) => {
      const updatedArticles = [...prevArticles];

      articlesWithCalculatedTotal.forEach((newArt) => {
        const existingArticleIndex = updatedArticles.findIndex(
          (existingArt) => existingArt.ARTICULO === newArt.ARTICULO,
        );

        if (existingArticleIndex > -1) {
          const existingId = updatedArticles[existingArticleIndex].id;
          updatedArticles[existingArticleIndex] = {
            ...updatedArticles[existingArticleIndex],
            cantped:
              updatedArticles[existingArticleIndex].cantped + newArt.cantped,
            id: existingId,
          };
          const updatedArt = updatedArticles[existingArticleIndex];
          const updatedPriceUnit = parseFloat(updatedArt.PRECIO) || 0;
          const updatedQuantity = parseFloat(updatedArt.cantped) || 0;
          const updatedTaxRate =
            parseFloat(updatedArt.PORC_IMPUESTO) / 100 || 0;
          const updatedDiscountRate =
            parseFloat(updatedArt.PORC_DCTO) / 100 || 0;

          const updatedSubtotalArticle = updatedPriceUnit * updatedQuantity;
          const updatedTotalWithDiscount =
            updatedSubtotalArticle * (1 - updatedDiscountRate);
          updatedArt.Total = updatedTotalWithDiscount * (1 + updatedTaxRate);
        } else {
          updatedArticles.push(newArt);
        }
      });

      calculateTotals(updatedArticles);
      return updatedArticles;
    });

    setQuantities({});
    setOpenProductModal(false);
  }, []);

  const calculateTotals = useCallback(
    (articles) => {
      // Calcular subtotal con descuentos comerciales (sin descuento financiero)
      let subTotalConDescuentos = 0;
      let totalCalculado = 0;

      articles.forEach((art) => {
        const basePrice = parseFloat(art.PRECIO) || 0;
        const quantity = parseFloat(art.cantped) || 0;
        const discount = parseFloat(art.PORC_DCTO) / 100 || 0;
        const iva = parseFloat(art.PORC_IMPUESTO) / 100 || 0;

        const valorBruto = basePrice * quantity;
        const valorConDescuento = valorBruto * (1 - discount);

        subTotalConDescuentos += valorConDescuento;

        const totalArticle = valorConDescuento * (1 + iva);
        totalCalculado += totalArticle;
      });

      // Aplicar descuento financiero sobre el subtotal con descuentos comerciales
      const descuentoFinancieroDecimal = (descuentoFinanciero || 0) / 100;
      const subTotalFinal =
        subTotalConDescuentos * (1 - descuentoFinancieroDecimal);
      const totalFinal = totalCalculado * (1 - descuentoFinancieroDecimal);

      setSubTotal(Number(subTotalFinal.toFixed(0)).toLocaleString("es-CO"));
      setTotal(Number(totalFinal.toFixed(0)).toLocaleString("es-CO"));

      setSubTotalRaw(subTotalFinal);
      setTotalRaw(totalFinal);
    },
    [descuentoFinanciero],
  );

  const generarNuevoId = () => {
    const prefijo = auth?.PREFIJO || "";
    if (prefijo == "") {
      return `${fechaHora}`;
    } else {
      return `${prefijo}${fechaHora}`;
    }
  };

  // Lo que escribe el usuario en la cotización; sirve para saber si hay
  // cambios sin guardar (los totales salen de esto, no cuentan aparte)
  const resumenCotizacion = () =>
    JSON.stringify({
      cliente: selectedClient,
      articulos: selectedArticles,
      notas,
      descuentoFinanciero,
      direccionEmbarque,
    });
  const ultimoGuardadoRef = useRef(null);

  // silencioso: guarda por debajo, sin mensaje (guardado automático y al
  // enviar). Devuelve la cotización guardada.
  const guardarCotizacion = ({ silencioso = false } = {}) => {
    const esEdicion = !!cotizacion?.id;
    const nuevoId = esEdicion ? cotizacion.id : generarNuevoId();
    let descuentoTotal = 0;
    let ivaTotal = 0;

    selectedArticles.forEach((item) => {
      const precioUnitario = Number(item.PRECIO || 0);
      const cantidad = Number(item.cantped || 0);
      const porcDescuento = Number(item.PORC_DCTO || 0);
      const porcIva = Number(item.PORC_IMPUESTO || 0);

      const valorBruto = precioUnitario * cantidad;
      const valorDescuento = valorBruto * (porcDescuento / 100);
      const valorIva = (valorBruto - valorDescuento) * (porcIva / 100);

      descuentoTotal += valorDescuento;
      ivaTotal += valorIva;
    });

    // IMPORTANTE: Incluir la dirección en la cotización
    const nuevaCotizacion = {
      ...cotizacion,
      id: nuevoId,
      numero: nuevoId,
      cliente: selectedClient,
      articulos: selectedArticles,
      notas,
      descuentoFinanciero,
      subTotal: subTotalRaw,
      total: totalRaw,
      descuentoTotal: descuentoTotal,
      ivaTotal: ivaTotal,
      fecha: new Date().toISOString(),
      direccionEmbarque: direccionEmbarque, // Guardar dirección seleccionada
    };

    const cotizacionesPrevias = JSON.parse(
      localStorage.getItem("cotizaciones") || "[]",
    );

    let cotizacionesActualizadas;

    if (esEdicion) {
      cotizacionesActualizadas = cotizacionesPrevias.map((c) =>
        c.id === cotizacion.id ? nuevaCotizacion : c,
      );
    } else {
      cotizacionesActualizadas = [...cotizacionesPrevias, nuevaCotizacion];
    }

    localStorage.setItem(
      "cotizaciones",
      JSON.stringify(cotizacionesActualizadas),
    );

    localStorage.setItem("cotizacionTemp", JSON.stringify(nuevaCotizacion));
    setCotizacion(nuevaCotizacion);
    setModoEdicion(true);
    ultimoGuardadoRef.current = resumenCotizacion();

    if (silencioso) return nuevaCotizacion;

    const mensaje = esEdicion
      ? {
          icon: "info",
          title: "Cotización actualizada",
          text: "Los cambios fueron guardados correctamente.",
        }
      : {
          icon: "success",
          title: "Nueva cotización guardada",
          text: "La cotización fue almacenada localmente.",
        };

    // Se queda en la misma pantalla (ya guardada); al cerrar (X) vuelve a la
    // lista, donde el usuario decide si la envía como pedido o la edita.
    Swal.fire({
      toast: true,
      position: "center",
      icon: mensaje.icon === "info" ? "success" : mensaje.icon,
      title: mensaje.title,
      showConfirmButton: false,
      timer: 2000,
    });
    return nuevaCotizacion;
  };

  // Guardado automático: después del primer guardado (o al abrir una
  // cotización ya guardada), cada cambio se guarda solo, sin mensaje
  const guardarCotizacionRef = useRef(guardarCotizacion);
  useEffect(() => {
    guardarCotizacionRef.current = guardarCotizacion;
  });
  const resumenActual = resumenCotizacion();
  const hayCotizacionGuardada = !!cotizacion?.id && modoEdicion;
  useEffect(() => {
    if (!hayCotizacionGuardada) return;
    // Al abrir una cotización guardada, lo que se ve es lo guardado
    if (ultimoGuardadoRef.current === null) {
      ultimoGuardadoRef.current = resumenActual;
      return;
    }
    if (resumenActual === ultimoGuardadoRef.current) return;
    const espera = setTimeout(
      () => guardarCotizacionRef.current({ silencioso: true }),
      600,
    );
    return () => clearTimeout(espera);
  }, [hayCotizacionGuardada, resumenActual]);

  // Tipos de pedido (prefijos) para crear el pedido desde la cotización
  const [tiposPedido, setTiposPedido] = useState([]);
  useEffect(() => {
    fetch(`${Conexion.url}/pedidos/prefijos`)
      .then((r) => (r.ok ? r.json() : []))
      .then((data) =>
        setTiposPedido(
          (Array.isArray(data) ? data : []).map((p) => ({
            id: p.id,
            nombre: p.descripcion,
            prefijo: p.prefijo,
          })),
        ),
      )
      .catch((error) => console.warn("Error al obtener los prefijos", error));
  }, []);
  const handleSelectOrderType = (event, value) => {
    setSelectedOrderType(value?.nombre || "");
    setSelectedOrderTypeData(value || null);
  };

  // GUARDAR al lado del tipo de pedido: guarda la cotización (por si hay
  // cambios), crea el pedido con sus productos y abre la pantalla del pedido
  const [creandoPedido, setCreandoPedido] = useState(false);
  const creandoPedidoRef = useRef(false);
  const crearPedidoDesdeCotizacion = async () => {
    if (!selectedClient?.CLIENTE) {
      Swal.fire({
        icon: "warning",
        title: "Selecciona un cliente",
        text: "Debes seleccionar un cliente antes de crear el pedido",
      });
      return;
    }
    if (!selectedArticles?.length) {
      Swal.fire({
        icon: "warning",
        title: "Sin productos",
        text: "Agrega productos a la cotización antes de crear el pedido",
      });
      return;
    }
    if (direccionesEmbarque?.length > 0 && !direccionEmbarque) {
      Swal.fire({
        icon: "warning",
        title: "Selecciona la dirección",
        text: "Debes escoger la dirección de embarque antes de crear el pedido",
      });
      return;
    }
    if (!selectedOrderTypeData?.prefijo) {
      Swal.fire({
        icon: "warning",
        title: "Selecciona un tipo de pedido",
        text: "Debes seleccionar el tipo de pedido antes de crear el pedido",
      });
      return;
    }
    if (creandoPedidoRef.current) return;

    const confirmacion = await Swal.fire({
      title: "¿Crear el pedido?",
      text: `Se creará un pedido ${selectedOrderTypeData.nombre} con los ${selectedArticles.length} productos de esta cotización.`,
      icon: "question",
      showCancelButton: true,
      confirmButtonColor: "#1976d2",
      cancelButtonColor: "#d32f2f",
      confirmButtonText: "Sí, crear",
      cancelButtonText: "Cancelar",
      focusCancel: true,
    });
    if (!confirmacion.isConfirmed) return;

    creandoPedidoRef.current = true;
    setCreandoPedido(true);
    guardarCotizacion({ silencioso: true });
    Swal.fire({
      title: "Creando pedido...",
      text: "Por favor espera",
      allowOutsideClick: false,
      showConfirmButton: false,
      didOpen: () => Swal.showLoading(),
    });
    try {
      const { idPedido, lineasOk } = await crearPedidoConProductos({
        cliente: selectedClient,
        direccionEmbarque,
        notas,
        articulos: selectedArticles,
        prefijo: selectedOrderTypeData.prefijo,
        usuario: auth?.PER_Usuario || auth?.USUARIO || "",
      });
      // Al cerrar el pedido se vuelve a Cotizaciones
      sessionStorage.setItem(`volverA:${idPedido}`, "cotizaciones");
      localStorage.removeItem("cotizacionTemp");
      localStorage.removeItem("clienteTemp");
      if (!lineasOk) {
        await Swal.fire({
          icon: "warning",
          title: "Pedido creado sin productos",
          text: `El pedido ${idPedido} se creó, pero no se pudieron guardar los productos de la cotización. Agrégalos con "Ingresar productos".`,
          confirmButtonText: "Ir al pedido",
        });
      }
      router.push(
        `/start/pedidos/pedidosC?pedidoId=${encodeURIComponent(idPedido)}&nuevo=1&from=cotizaciones`,
      );
      Swal.close();
    } catch (error) {
      console.warn("Error al crear el pedido:", error.message);
      Swal.fire({
        icon: "error",
        title: "Error al crear el pedido",
        text: /Error 5\d\d/.test(error.message || "")
          ? "El servidor no pudo crear el pedido. Revisa en la lista de Pedidos si ya quedó creado antes de intentarlo otra vez."
          : error.message || "Ocurrió un error inesperado",
        confirmButtonText: "Entendido",
      });
      creandoPedidoRef.current = false;
      setCreandoPedido(false);
    }
  };

  const handleImprimirCotizacion = () => {
    if (!selectedArticles || selectedArticles.length === 0) {
      Swal.fire({
        icon: "warning",
        title: "Sin productos",
        text: "No hay productos para imprimir en esta cotización.",
      });
      return;
    }

    if (!selectedClient || !selectedClient.CLIENTE) {
      Swal.fire({
        icon: "warning",
        title: "Sin cliente",
        text: "Debe seleccionar un cliente antes de imprimir.",
      });
      return;
    }

    const cotizacionParaImprimir = {
      id: cotizacion?.id || generarNuevoId(),
      cliente: selectedClient,
      articulos: selectedArticles,
      notas: notas,
      fecha: new Date().toISOString(),
      descuentoFinanciero: descuentoFinanciero,
      subTotalRaw: subTotalRaw,
      totalRaw: totalRaw,
      direccionEmbarque: direccionEmbarque, // Incluir dirección en el PDF si quieres
    };

    generarPDFCotizacion(cotizacionParaImprimir);
  };

  const generarPDFCotizacion = (cotizacion) => {
    const pdf = new jsPDF("portrait", "pt", "letter");
    const {
      cliente,
      articulos,
      notas,
      id,
      fecha,
      descuentoFinanciero = 0,
      subTotalRaw,
      totalRaw,
      direccionEmbarque,
    } = cotizacion;

    const columnsParaPDF = [
      { field: "ARTICULO", headerName: "CODIGO" },
      { field: "cantped", headerName: "CANT" },
      { field: "UNIDAD_EMPAQUE", headerName: "UND" },
      { field: "DESCRIPCION", headerName: "DESCRIPCIÓN" },
      { field: "PORC_IMPUESTO", headerName: "%IVA" },
      { field: "PORC_DCTO", headerName: "%DTO" },
      { field: "PRECIO", headerName: "VALOR UNI" },
      { field: "Total", headerName: "TOTAL" },
    ];

    const styles = {
      theme: "plain",
      tableWidth: "auto",
      lineColor: [200, 200, 200],
      lineWidth: 0.1,
      font: "Sora",
      fontStyle: "normal",
      textColor: [0, 0, 0],
      display: "flex",
      fontSize: 7,
    };

    let descuentoTotal = 0;
    let ivaTotal = 0;
    let subTotalConDescuentos = 0;

    articulos.forEach((item) => {
      const precioUnitario = Number(item.PRECIO || 0);
      const cantidad = Number(item.cantped || 0);
      const porcDescuento = Number(item.PORC_DCTO || 0);
      const porcIva = Number(item.PORC_IMPUESTO || 0);

      const valorBruto = precioUnitario * cantidad;
      const valorDescuento = valorBruto * (porcDescuento / 100);
      const valorConDescuento = valorBruto - valorDescuento;
      const valorIva = valorConDescuento * (porcIva / 100);

      descuentoTotal += valorDescuento;
      ivaTotal += valorIva;
      subTotalConDescuentos += valorConDescuento;
    });

    const subTotalBruto =
      articulos?.reduce((sum, item) => {
        const precio = Number(item.PRECIO) || 0;
        const cantidad = Number(item.cantped) || 0;
        return sum + precio * cantidad;
      }, 0) || 0;

    // Usar subTotalBruto en lugar de subTotalRaw
    const descuentoFinancieroValor =
      subTotalConDescuentos * (descuentoFinanciero / 100);

    const formatearConDecimales = (valor) => {
      const num = Number(valor) || 0;
      return num.toLocaleString("es-ES", {
        minimumFractionDigits: num % 1 === 0 ? 0 : 1,
        maximumFractionDigits: 1,
      });
    };

    const formatearMiles = (valor) => {
      const num = Math.round(Number(valor) || 0);
      return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    };

    const formatearMilesYDecimales = (valor) => {
      if (valor === null || valor === undefined || valor === "") return "";
      const numero = Number(valor);
      return numero.toLocaleString("es-CO", {
        minimumFractionDigits: 0,
        maximumFractionDigits: 1,
      });
    };

    const dataToPrint = articulos.map((row) => {
      const precioUnitario = Number(row.PRECIO || 0);
      const cantidad = Number(row.cantped || 0);
      const porcDescuento = Number(row.PORC_DCTO || 0);
      const porcIva = Number(row.PORC_IMPUESTO || 0);

      const valorBruto = precioUnitario * cantidad;
      const valorDescuento = valorBruto * (porcDescuento / 100);
      const valorConDescuento = valorBruto - valorDescuento;
      const valorIva = valorConDescuento * (porcIva / 100);
      const totalLinea = valorConDescuento + valorIva;

      return [
        row.ARTICULO || "",
        formatearMilesYDecimales(row.cantped),
        row.UNIDAD_EMPAQUE || "",
        row.DESCRIPCION || "",
        formatearConDecimales(row.PORC_IMPUESTO),
        formatearConDecimales(row.PORC_DCTO),
        formatearMiles(row.PRECIO),
        formatearMiles(totalLinea),
      ];
    });

    const fechaFormateada = fecha
      ? format(new Date(fecha), "dd/MM/yyyy HH:mm:ss")
      : format(new Date(), "dd/MM/yyyy HH:mm:ss");

    const width = 70;
    const ratio = 115 / 200;
    const height = width * ratio;

    function encabezado() {
      pdf.setFontSize(8);
      pdf.setFont("Sora");
      pdf.text(
        "Calle 100 Sur #45-345, Bodega 105, La Estrella - Antioquia. Tel: (604) 604 3380 - 320 350 9705",
        115,
        17,
      );
      pdf.setFontSize(12);
      pdf.text(
        "______________________________________________________________________________________",
        8,
        20,
      );
      pdf.setFontSize(12);
      pdf.addImage("/logo3_factura.png", "PNG", 59, 20, width, height);
      pdf.setFontSize(12);
      pdf.text(`COTIZACIÓN N°:   ${id}`, 300, 45);
      pdf.setFontSize(8);
      pdf.text(` ${fechaFormateada}`, 338, 62);
      pdf.setFontSize(10);
      pdf.text("FECHA:", 300, 62);
      pdf.text("MIGUEL GÓMEZ Y CÍA S.A.S", 25, 62);
      pdf.text("NIT: 890.900.137-1", 47, 74);
      pdf.setFontSize(8);
      pdf.text(`CLIENTE:    ${cliente?.NOMBREALIAS || ""}`, 12, 105);
      pdf.text(`NIT/CEDULA:    ${cliente?.CLIENTE || ""}`, 12, 118);
      pdf.text(`TEL:    ${cliente?.TELEFONO1 || ""}`, 300, 118);

      if (direccionEmbarque) {
        pdf.text(`DIRECCIÓN:    ${cliente.DIRECCION || ""}`, 12, 131);
        pdf.text(
          `VENDEDOR: ${cliente?.VENDEDOR ? cliente.VENDEDOR + " - " + (cliente.NOMVENDEDOR || "") : "No asignado"}`,
          410,
          118,
        );
        pdf.text(`Desc Finan: ${descuentoFinanciero} %`, 410, 131);
        pdf.text(
          `MUNICIPIO:    ${cliente?.CIUDAD || ""}-${cliente?.DEPARTAMENTO || ""}`,
          12,
          144,
        );
        if (notas) pdf.text(`Observaciones:   ${notas}`, 12, 157);
      } else {
        pdf.text(
          `VENDEDOR: ${cliente?.VENDEDOR ? cliente.VENDEDOR + " - " + (cliente.NOMVENDEDOR || "") : "No asignado"}`,
          410,
          118,
        );
        pdf.text(`Desc Finan: ${descuentoFinanciero} %`, 410, 135);
        pdf.text(
          `MUNICIPIO:    ${cliente?.CIUDAD || ""}-${cliente?.DEPARTAMENTO || ""}`,
          12,
          131,
        );
        pdf.text(`DIRECCION:    ${cliente?.DIRECCION || ""}`, 12, 144);
        if (notas) pdf.text(`Observaciones:   ${notas}`, 12, 157);
      }
    }

    encabezado();
    const result = autoTable(pdf, {
      head: [columnsParaPDF.map((c) => c.headerName)],
      body: dataToPrint,
      startY: 165,
      theme: "plain",
      columnStyles: {
        0: { cellWidth: "auto" },
        1: { cellWidth: 40, halign: "right" },
        2: { cellWidth: 40 },
        3: { cellWidth: "auto" },
        4: { cellWidth: 32, halign: "right" },
        5: { cellWidth: 32, halign: "right" },
        6: { cellWidth: 55, halign: "right" },
        7: { cellWidth: 55, halign: "right" },
      },
      styles,
      tableWidth: pdf.internal.pageSize.width - 30,
      margin: { left: 12, right: 12 },
    });

    function agregarContenido() {
      pdf.setFontSize(9);
      pdf.setFont("Sora");
      const y = result?.finalY ?? pdf.lastAutoTable?.finalY ?? 165;

      const marginRight = 580;
      const marginLeft = 471;
      const textRight = (text, x, y) => {
        const width = pdf.getTextWidth(text);
        pdf.text(text, x - width, y);
      };
      pdf.text(`TOTAL ITEMS:    ${articulos?.length || 0}`, 370, y + 20);
      pdf.text(`SubTotal:`, marginLeft, y + 20);
      textRight(`${formatearMiles(subTotalRaw)}`, marginRight, y + 20);
      pdf.text(`Desc:`, marginLeft, y + 35);
      textRight(`${formatearMiles(descuentoTotal)}`, marginRight, y + 35);
      pdf.text(`IVA:`, marginLeft, y + 50);
      textRight(`${formatearMiles(ivaTotal)}`, marginRight, y + 50);
      pdf.text(`Desc Finan:`, marginLeft, y + 65);
      textRight(
        `${formatearMiles(descuentoFinancieroValor)}`,
        marginRight,
        y + 65,
      );
      pdf.setFontSize(9);
      pdf.text(`TOTAL:`, marginLeft, y + 80);
      textRight(`${formatearMiles(totalRaw)}`, marginRight, y + 80);

      pdf.setFontSize(10);
      pdf.text(
        "Este documento constituye una propuesta comercial no vinculante. \nLos valores, condiciones y disponibilidad están sujetos a cambios \nsin previo aviso y dependiendo de las condiciones del mercado. \nAgradecemos su interés en nuestros productos y servicios.",
        14,
        y + 20,
      );
      pdf.text(
        `IMP: ${format(new Date(), "dd/MM/yyyy HH:mm:ss")}`,
        14,
        y + 107,
      );

      pdf.rect(12, y + 9, 452, 88);
      pdf.rect(469, y + 9, 125, 88);
    }

    const totalPages = pdf.internal.getNumberOfPages();
    for (let i = 1; i <= totalPages; i++) {
      pdf.setPage(i);
      const pageSize = pdf.internal.pageSize;
      const pageHeight = pageSize.height
        ? pageSize.height
        : pageSize.getHeight();
      const pageWidth = pageSize.width ? pageSize.width : pageSize.getWidth();
      pdf.setFontSize(8);
      pdf.setFont("Sora");
      pdf.text(`Página ${i} de ${totalPages}`, pageWidth - 80, pageHeight - 10);
    }

    agregarContenido();
    abrirPdf(pdf, `Cotización ${id ?? ""}`);
  };

  const verificarClienteMorosoInactivo = async (codigoCliente, clienteData) => {
    if (!codigoCliente) return;

    if (alertaMostradaRef.current) {
      return;
    }

    try {
      const response = await fetch(
        `${Conexion.url}/clientes/listar/${codigoCliente}`,
      );
      if (!response.ok) return;

      const data = await response.json();
      const clienteInfo =
        Array.isArray(data) && data.length > 0 ? data[0] : null;

      if (!clienteInfo) return;

      const esMoroso = clienteInfo.MOROSO === "S";
      const esInactivo = clienteInfo.ACTIVO === "N";

      if (esMoroso || esInactivo) {
        alertaMostradaRef.current = true;

        await Swal.fire({
          icon: "warning",
          title: esMoroso ? "Cliente Moroso" : "Cliente Inactivo",
          html: `
          <div style="text-align: center;">
            <p><strong>Cliente:</strong> ${esc(clienteInfo.CLIENTE)}</p>
            <p><strong>Nombre:</strong> ${esc(clienteInfo.NOMBREALIAS || clienteInfo.NOMBRE_RAZON || "")}</p>
            <p style="color: ${esMoroso ? "#d32f2f" : "#757575"}; font-weight: bold; margin-top: 15px;">
              ${
                esMoroso
                  ? "Cliente Moroso, por favor comunicarse con cartera"
                  : "Cliente marcado como inactivo"
              }
            </p>
          </div>
        `,
          confirmButtonText: "ENTENDIDO",
          confirmButtonColor: esMoroso ? "#d32f2f" : "#757575",
          showCancelButton: false,
          allowOutsideClick: true,
        });
        setTimeout(() => {
          alertaMostradaRef.current = false;
        }, 2000);
      }
    } catch (error) {
      console.log("No se pudo verificar cliente:", error);
    }
  };

  return (
    <>
      <Banner />

      <Box
        sx={{
          display: "flex",
          flexDirection: "column",
          gap: 1,
          px: 2,
          py: 3,
          width: "100%",
        }}
      >
        <Box
          sx={{
            width: { xs: "100%", md: "80%" },
            display: "flex",
            mx: "auto",
            flexDirection: {
              xs: "column",
              sm: "column",
              md: "row",
            },
            justifyContent: {
              xs: "flex-start",
              sm: "flex-start",
              md: "space-between",
            },
            pt: 3,
            pb: 1,
            px: 2,
          }}
        >
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              justifyContent: "flex-start",
              textAlign: "flex-start",
              mb: { xs: 1, sm: 1, md: 0 },
            }}
          >
            <h2 style={{ margin: 0, whiteSpace: "normal", overflow: "hidden" }}>
              <strong>CREAR COTIZACIÓN</strong>
            </h2>
          </Box>

          <Box
            sx={{
              display: "flex",
              gap: 1,
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: {
                xs: "flex-start",
                sm: "space-between",
                md: "flex-end",
              },
            }}
          >
            <Button
              title="Seleccionar Productos"
              aria-label="Seleccionar Productos"
              variant="contained"
              sx={{
                minHeight: "36px",
                height: "auto",
                padding: "6px 16px",
                whiteSpace: "normal",
                wordBreak: "break-word",
                width: "auto",
              }}
              onClick={handleOpenProductModal}
            >
              <AddIcon />
              Productos
            </Button>

            <UseImportoExcel
              onImportData={handleImportData}
              editMode={true}
              deshabilitarExcel={false}
            />

            <Tooltip
              title={
                cotizacion?.id
                  ? "Imprimir cotizacion"
                  : "Primero guarda la cotizacion antes de imprimir"
              }
            >
              <span>
                <Button
                  title="Imprimir cotizacion"
                  aria-label="Imprimir cotizacion"
                  onClick={handleImprimirCotizacion}
                  disabled={!cotizacion?.id}
                  variant="contained"
                  sx={{
                    color: "#ffffff",
                    bgcolor: "#36454F",
                    "&:hover": { bgcolor: "#1a1e24" },
                    minHeight: "36px",
                    height: "auto",
                    padding: "6px 16px",
                    width: "auto",
                    opacity: !cotizacion?.id ? 0.6 : 1,
                  }}
                >
                  <PrintIcon />
                </Button>
              </span>
            </Tooltip>

            <Button
              title="Guardar Cotización"
              aria-label="Guardar Cotización"
              onClick={() => guardarCotizacion()}
              variant="contained"
              sx={{
                color: "#00796b",
                bgcolor: "#5de46f",
                "&:hover": { bgcolor: "#3ae92a" },
                minHeight: "36px",
                height: "auto",
                padding: "6px 16px",
                width: "auto",
              }}
            >
              <SaveIcon />
            </Button>
            <Button
              title="Cerrar cotizacion"
              aria-label="Cerrar cotizacion"
              variant="contained"
              sx={{
                color: "#ffffff",
                bgcolor: "#d32f2f",
                "&:hover": { bgcolor: "#b71c1c" },
                minHeight: "36px",
                height: "auto",
                padding: "6px 16px",
                width: "auto",
              }}
              onClick={handleCerrar}
            >
              <CloseIcon />
            </Button>
          </Box>
        </Box>

        <Box
          sx={{
            width: { xs: "100%", md: "80%" },
            display: "flex",
            flexDirection: {
              xs: "column",
              md: "row",
            },
            gap: { xs: 0, md: 3 },
            mx: "auto",
            px: 2,
            overflowX: "hidden",
          }}
        >
          {/* AHORA ClienteInfo recibe TODAS las props necesarias */}
          <ClienteInfo
            cliente={selectedClient}
            tiposPedido={tiposPedido}
            anchoDireccion={{ xl: 5 }}
            anchoTipoPedido={{ xl: 7 }}
            selectedOrderType={selectedOrderType}
            handleSelectOrderType={handleSelectOrderType}
            accionTipoPedido={
              <Tooltip
                title={
                  modoEdicion
                    ? "Crear el pedido con esta cotización e ir al pedido"
                    : "Primero guarda la cotización antes de crear el pedido"
                }
              >
                <span>
                  <Button
                    aria-label="Crear pedido"
                    variant="contained"
                    onClick={crearPedidoDesdeCotizacion}
                    disabled={
                      creandoPedido ||
                      !modoEdicion ||
                      !selectedClient?.CLIENTE ||
                      !selectedOrderTypeData
                    }
                    startIcon={
                      creandoPedido ? (
                        <CircularProgress size={16} color="inherit" />
                      ) : (
                        <SaveIcon />
                      )
                    }
                    sx={{
                      bgcolor: "#00796b",
                      "&:hover": { bgcolor: "#00514b" },
                      height: "40px",
                      whiteSpace: "nowrap",
                    }}
                  >
                    Guardar
                  </Button>
                </span>
              </Tooltip>
            }
            direccionEmbarque={direccionEmbarque}
            setDireccionEmbarque={setDireccionEmbarque}
            direccionesEmbarque={direccionesEmbarque}
            setDireccionesEmbarque={setDireccionesEmbarque}
            accionTitulo={
              <Button
                title="Seleccionar Cliente"
                aria-label="Seleccionar Cliente"
                onClick={handleOpenClientModal}
                variant="contained"
                size="small"
                startIcon={<SearchIcon />}
                sx={{
                  color: "#ffffff",
                  bgcolor: "#1976d2",
                  "&:hover": { bgcolor: "#115293" },
                  whiteSpace: "nowrap",
                }}
              >
                Cliente
              </Button>
            }
          />

          <Paper
            elevation={3}
            sx={{
              padding: 3,
              flex: 1,
              minWidth: { xs: "100%", sm: 0 },
              display: "flex",
              flexDirection: "column",
              boxShadow: 4,
              my: 1,
              gap: 1,
            }}
          >
            <TextField
              label="Observaciones"
              size="small"
              multiline
              minRows={2}
              value={notas}
              onChange={(e) => setNotas(e.target.value)}
              variant="outlined"
              fullWidth
              slotProps={{
                input: {
                  sx: { alignItems: "start" },
                }
              }}
            />
            <TextField
              label="Descuento Financiero"
              size="small"
              type="number"
              value={descuentoFinanciero === 0 ? "" : descuentoFinanciero}
              onChange={(e) => {
                const value = e.target.value;
                if (value === "") {
                  setDescuentoFinanciero(0);
                  return;
                }
                let num = parseFloat(value);
                if (isNaN(num)) {
                  setDescuentoFinanciero(0);
                  return;
                }
                if (num < 0) num = 0;
                if (num > 100) num = 100;
                setDescuentoFinanciero(num);
              }}
              variant="outlined"
              fullWidth
              slotProps={{
                htmlInput: {
                  step: "0.1",
                  min: 0,
                  max: 100,
                  inputMode: "decimal",
                }
              }}
            />
          </Paper>
        </Box>

        <Box
          sx={{
            width: { xs: "100%", md: "80%" },
            display: "flex",
            mx: "auto",
            px: 2,
            mt: 1,
          }}
        >
          <Paper
            elevation={3}
            sx={{
              padding: 2,
              width: "100%",
              boxSizing: "border-box",
              boxShadow: 4,
            }}
          >
            <Tabs
              value={tabValue}
              onChange={handleTabChange}
              aria-label="Pestañas del pedido"
              variant="scrollable"
              scrollButtons="auto"
            >
              <Tab label="Detalle líneas" {...a11yProps(0)} />
              <Tab label="Detalles del cliente" {...a11yProps(1)} />
            </Tabs>

            <TabPanel value={tabValue} index={0}>
              <Box
                sx={{
                  height: selectedArticles.length > 0 ? "auto" : "100%",
                  width: "100%",
                }}
              >
                {selectedArticles.length === 0 ? (
                  <Box
                    sx={{
                      display: "flex",
                      flexDirection: "column",
                      justifyContent: "center",
                      alignItems: "center",
                      height: "100%",
                      textAlign: "center",
                      color: "text.secondary",
                    }}
                  >
                    <Typography variant="h6" gutterBottom>
                      Aún no se han agregado productos.
                    </Typography>
                    <Typography variant="body1">
                      Usa el botón &quot;Agregar Productos&quot; para comenzar.
                    </Typography>
                    <Button
                      title="Seleccionar Productos"
                      aria-label="Seleccionar Productos"
                      variant="contained"
                      sx={{
                        mt: 2,
                        whiteSpace: "normal",
                        wordBreak: "break-word",
                      }}
                      onClick={handleOpenProductModal}
                    >
                      Agregar Productos
                    </Button>
                  </Box>
                ) : (
                  <ProductosGrid
                    selectedArticles={selectedArticles}
                    setSelectedArticles={setSelectedArticles}
                    processRowUpdate={processRowUpdate}
                    calculateTotals={calculateTotals}
                    onProductDeleted={() => {
                      Swal.fire({
                        icon: "success",
                        title: "Producto eliminado",
                        text: "El producto se eliminó correctamente",
                        timer: 1500,
                        showConfirmButton: false,
                      });
                    }}
                  />
                )}
              </Box>
            </TabPanel>
            <TabPanel value={tabValue} index={1}>
              <DetallesAdicionalesCliente cliente={selectedClient} />
            </TabPanel>
          </Paper>
        </Box>

        <Box
          sx={{
            width: { xs: "100%", md: "80%" },
            display: "flex",
            mx: "auto",
            px: 2,
          }}
        >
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
                  SUB-TOTAL:
                </Typography>
                <Typography variant="h6" sx={{ color: "text.secondary" }}>
                  {subTotal.toLocaleString("es-CO")}
                </Typography>
              </Box>
              <Box sx={{ textAlign: "right" }}>
                <Typography
                  variant="body1"
                  sx={{ fontSize: 16, fontWeight: "bold" }}
                >
                  TOTAL:
                </Typography>
                <Typography
                  variant="h5"
                  color="primary"
                  sx={{ fontWeight: "bold" }}
                >
                  {total.toLocaleString("es-CO")}
                </Typography>
              </Box>
            </Box>
          </Paper>
        </Box>
      </Box>

      <ProductosModal
        open={openProductModal}
        onClose={handleCloseProductModal}
        setOpen={setOpenProductModal}
        addArticlesToOrder={addArticlesToOrder}
        setSelectedArticles={setSelectedArticles}
        setSubTotal={setSubTotal}
        setTotal={setTotal}
      />

      <ClientesModal
        open={openClientModal}
        onClose={handleCloseClientModal}
        setOpen={setOpenClientModal}
        seleccionarCliente={handleSelectClient}
      />
    </>
  );
};

export default CrearCotizacion;
