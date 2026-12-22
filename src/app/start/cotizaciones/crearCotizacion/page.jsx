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
import PercentIcon from "@mui/icons-material/Percent";
import ShoppingCartCheckoutIcon from "@mui/icons-material/ShoppingCartCheckout";
import {
  Box,
  Button,
  InputBase,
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
import PanelProductos from "@/app/components/cotizaciones/PanelProductos";
import { obtenerCatalogo } from "@/app/utils/catalogoProductos";
import TipoPedidoModal from "@/app/components/cotizaciones/TipoPedidoModal";
import ClienteInfo from "@/app/components/clienteInfo/ClienteInfo";
import { crearPedidoConProductos } from "@/app/utils/crearPedidoConProductos";
import {
  descuentoFinancieroLinea,
  ivaLinea,
  ivaParaImprimir,
  netoLinea,
  totalesCotizacion,
} from "@/app/utils/descuentoFinanciero";
import ProductosGrid from "@/app/components/productosGrid/ProductosGrid";
import DetallesAdicionalesCliente from "@/app/components/clienteInfo/DetallesAdicionalesCliente";
// Letra de los PDF: sin esto salen en otra si se entra directo aquí
import { abrirPdf } from "@/app/utils/abrirPdf";
import { cargarPDF, precargarPDF } from "@/app/utils/cargarPDF";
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
  // Primero en la lista de productos guardada en el navegador (la misma del
  // panel de productos): sin una consulta a la API por cada línea del Excel
  try {
    const catalogo = await obtenerCatalogo();
    const porCodigo = new Map(
      catalogo.productos.map((p) => [String(p.ARTICULO || "").trim().toUpperCase(), p]),
    );
    codigos.forEach((c) => {
      const producto = porCodigo.get(String(c || "").trim().toUpperCase());
      if (producto) encontrados[c] = producto;
    });
  } catch {
    // sin lista guardada y la API no respondió: se busca uno por uno abajo
  }
  // Los que no están en la lista (por ejemplo, recién creados) se buscan en la
  // API, de a 5 a la vez para no saturar el servidor
  const faltan = codigos.filter((c) => !encontrados[c]);
  for (let i = 0; i < faltan.length; i += 5) {
    const grupo = faltan.slice(i, i + 5);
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
  const router = useRouter();
  const { cliente } = useAuth();
  const isSmallScreen = useMediaQuery("(max-width: 600px)");
  const alertaMostradaRef = useRef(false);
  const [notas, setNotas] = useState("");
  const [total, setTotal] = useState("0");
  const [subTotal, setSubTotal] = useState("0");
  const [subTotalRaw, setSubTotalRaw] = useState(0);
  const [totalRaw, setTotalRaw] = useState(0);
  const [cargando, setCargando] = useState(true);
  const [openClientModal, setOpenClientModal] = useState(false);
  // Panel de productos al lado de la cotización
  const [panelProductos, setPanelProductos] = useState(false);
  // Cada clic en "Ingresar productos" abre el panel y trae de la API la lista
  // de productos actualizada (agregar productos ya no llama a la API)
  const [pedirLista, setPedirLista] = useState(0);
  const abrirPanelProductos = () => {
    setPanelProductos(true);
    setPedirLista((n) => n + 1);
  };
  const [selectedArticles, setSelectedArticles] = useState([]);
  // Lo que hay en la cotización ahora (para revisar repetidos al importar)
  const articulosActualesRef = useRef([]);
  articulosActualesRef.current = selectedArticles;
  // Descuento financiero para todas las líneas: lo que se escribe en el campo
  // y el último que se aplicó con Enter (null = ninguno). También lo llevan los
  // productos que se ingresen después; cada línea se puede cambiar en la tabla
  const [textoDescFin, setTextoDescFin] = useState("");
  const [descFinTodos, setDescFinTodos] = useState(null);
  const descFinTodosRef = useRef(null);
  useEffect(() => {
    descFinTodosRef.current = descFinTodos;
  }, [descFinTodos]);
  const [selectedClient, setSelectedClient] = useState(cliente?.[0] || {});
  const [tabValue, setTabValue] = useState(0);
  const [cotizacion, setCotizacion] = useState(null);
  const [modoEdicion, setModoEdicion] = useState(false);
  const { auth } = useAuth();
  // Nombre de quien está usando la app: queda como "Realizado por" en el PDF
  const nombreUsuario = auth?.PER_Nom || auth?.PER_Usuario || "";
  const [fechaHora] = useState(format(new Date(), "yyyyMMddHHmmss"));
  // Estados para dirección de embarque
  const [direccionEmbarque, setDireccionEmbarque] = useState(null);
  const [direccionesEmbarque, setDireccionesEmbarque] = useState([]);

  useEffect(() => {
    if (selectedArticles.length > 0) {
      calculateTotals(selectedArticles);
    }
  }, [selectedArticles]);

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
        // Cada línea lleva su descuento financiero; las cotizaciones viejas
        // tenían uno solo para todas y se le pasa a cada línea
        setSelectedArticles(
          (cotizacion.articulos || []).map((art) => ({
            ...art,
            DESC_FINANCIERO: descuentoFinancieroLinea(
              art,
              cotizacion.descuentoFinanciero,
            ),
          })),
        );
        setDescFinTodos(cotizacion.descFinTodos ?? null);
        setTextoDescFin(String(cotizacion.descFinTodos ?? ""));
        setNotas(cotizacion.notas || "");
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
      confirmButtonColor: "#d32f2f",
      cancelButtonColor: "#37474f",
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
    if (cliente?.[0] && !selectedClient?.NOMBRE) {
      setSelectedClient(cliente[0]);
    }
  }, [cliente]);

  const handleOpenClientModal = () => setOpenClientModal(true);
  const handleCloseClientModal = () => setOpenClientModal(false);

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
    // Archivo vacío o con error: la cotización queda como estaba (antes se
    // borraban todos los productos)
    if (!data || data.length === 0) return;

    const importedArticles = data
      .map((row, index) => {
        const price = parseFloat(row["PRECIO"]) || 0;
        const quantityOrdered = parseFloat(row["CANT"]) || 0;
        const taxPercentage = parseFloat(row["IVA"]) || 0;
        const discountPercentage = parseFloat(row["DESC"]) || 0;
        const descuentoFin = Math.min(
          Math.max(
            parseFloat(row["DESC_FIN"] ?? descFinTodosRef.current) || 0,
            0,
          ),
          100,
        );
        const codigo = row["CODIGO"] ? String(row["CODIGO"]).trim() : null;
        const uniqueId = `${codigo || "temp"}_${Date.now()}_${index}_${Math.random().toString(36).substr(2, 9)}`;

        return {
          id: uniqueId,
          ARTICULO: codigo,
          cantped: quantityOrdered,
          PRECIO: price,
          PORC_IMPUESTO: taxPercentage,
          PORC_DCTO: discountPercentage,
          DESC_FINANCIERO: descuentoFin,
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

    // Productos del Excel que ya están en la cotización: se pregunta una vez
    // qué hacer, en vez de repetirlos
    const codigo = (a) => String(a?.ARTICULO ?? "").trim().toUpperCase();
    const actuales = new Set(articulosActualesRef.current.map(codigo));
    const repetidos = completados.filter((a) => actuales.has(codigo(a)));
    let accion = "agregar";
    if (repetidos.length > 0) {
      const respuesta = await Swal.fire({
        icon: "question",
        title: "Productos que ya están en la cotización",
        html: `<p><strong>${repetidos.length}</strong> de los ${completados.length} productos del Excel ya están en la cotización.</p><p>¿Qué hago con esos?</p>`,
        showDenyButton: true,
        showCancelButton: true,
        confirmButtonText: "Usar los datos del Excel",
        denyButtonText: "Dejarlos como están",
        cancelButtonText: "Cancelar",
        confirmButtonColor: "#00796b",
        denyButtonColor: "#37474f",
        reverseButtons: true,
      });
      if (respuesta.isDismissed) return;
      accion = respuesta.isConfirmed ? "reemplazar" : "omitir";
    }

    const delExcel = new Map(completados.map((a) => [codigo(a), a]));
    const lista = articulosActualesRef.current.map((actual) => {
      const nuevo = delExcel.get(codigo(actual));
      // Se cambian cantidad, precio y descuentos; la fila sigue siendo la misma
      if (!nuevo || accion !== "reemplazar") return actual;
      return { ...actual, ...nuevo, id: actual.id };
    });
    const nuevos = completados.filter((a) => !actuales.has(codigo(a)));
    const resultado = [...lista, ...nuevos];

    setSelectedArticles(resultado);
    // Totales de toda la cotización (antes solo se sumaba lo importado)
    calculateTotals(resultado);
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
      const descuentoFin = Number(newRow.DESC_FINANCIERO ?? 0);
      if (isNaN(descuentoFin) || descuentoFin < 0 || descuentoFin > 100) {
        throw new Error(
          "El descuento financiero debe ser un porcentaje entre 0 y 100.",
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
    // Productos a los que se les escribió el descuento en el panel: si ya
    // estaban en la cotización, queda el nuevo
    const conDescuentoNuevo = new Set(
      newArticles.filter((a) => a.cambiarDescuento).map((a) => a.ARTICULO),
    );
    const articlesWithCalculatedTotal = newArticles.map((articulo, index) => {
      const art = { ...articulo };
      delete art.cambiarDescuento;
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
            ...(conDescuentoNuevo.has(newArt.ARTICULO) && {
              PORC_DCTO: newArt.PORC_DCTO,
            }),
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
          updatedArticles.push({
            ...newArt,
            DESC_FINANCIERO:
              newArt.DESC_FINANCIERO ?? descFinTodosRef.current ?? 0,
          });
        }
      });

      calculateTotals(updatedArticles);
      return updatedArticles;
    });

  }, []);

  const calculateTotals = useCallback((articles) => {
    const { subTotal: subTotalFinal, total: totalFinal } =
      totalesCotizacion(articles);

    setSubTotal(Number(subTotalFinal.toFixed(0)).toLocaleString("es-CO"));
    setTotal(Number(totalFinal.toFixed(0)).toLocaleString("es-CO"));

    setSubTotalRaw(subTotalFinal);
    setTotalRaw(totalFinal);
  }, []);

  const escribirDescFin = (valor) => {
    const numero = valor.replace(",", ".");
    if (/^\d*\.?\d*$/.test(numero) && !(Number(numero) > 100))
      setTextoDescFin(valor);
  };

  const aplicarDescFinATodos = () => {
    const valor = parseFloat(textoDescFin.replace(",", "."));
    if (isNaN(valor)) {
      // Vacío: vuelve a mostrar el que está puesto
      setTextoDescFin(String(descFinTodos ?? ""));
      return;
    }
    setDescFinTodos(valor);
    setTextoDescFin(String(valor));
    setSelectedArticles((lineas) =>
      lineas.map((linea) => ({ ...linea, DESC_FINANCIERO: valor })),
    );
  };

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
      direccionEmbarque,
      descFinTodos,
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

      descuentoTotal += precioUnitario * cantidad * (porcDescuento / 100);
      ivaTotal += ivaLinea(item);
    });

    // IMPORTANTE: Incluir la dirección en la cotización
    const nuevaCotizacion = {
      ...cotizacion,
      realizadoPor: cotizacion?.realizadoPor || nombreUsuario,
      id: nuevoId,
      numero: nuevoId,
      cliente: selectedClient,
      articulos: selectedArticles,
      notas,
      // El descuento financiero ya va en cada línea (DESC_FINANCIERO)
      descuentoFinanciero: 0,
      descFinTodos,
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

  // CONVERTIR A PEDIDO: revisa la cotización y pregunta el tipo de pedido. Al
  // escogerlo guarda la cotización (por si hay cambios), crea el pedido con sus
  // productos y abre la pantalla del pedido
  const [openTipoPedido, setOpenTipoPedido] = useState(false);
  const [creandoPedido, setCreandoPedido] = useState(false);
  const creandoPedidoRef = useRef(false);
  const convertirAPedido = () => {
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
        text: "Ingresa productos a la cotización antes de crear el pedido",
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
    setOpenTipoPedido(true);
  };

  const crearPedidoDesdeCotizacion = async (tipo) => {
    if (creandoPedidoRef.current) return;
    creandoPedidoRef.current = true;
    setOpenTipoPedido(false);
    setCreandoPedido(true);
    const { id: idCotizacion } = guardarCotizacion({ silencioso: true });
    Swal.fire({
      title: "Creando pedido...",
      text: tipo.nombre,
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
        prefijo: tipo.prefijo,
        usuario: auth?.PER_Usuario || auth?.USUARIO || "",
      });
      // Al cerrar el pedido se vuelve a Cotizaciones
      sessionStorage.setItem(`volverA:${idPedido}`, "cotizaciones");
      localStorage.removeItem("cotizacionTemp");
      localStorage.removeItem("clienteTemp");
      // Ya es un pedido: sale de la lista de cotizaciones. Si los productos no
      // quedaron en el pedido se conserva, para no perderlos
      if (lineasOk) {
        const guardadas = JSON.parse(
          localStorage.getItem("cotizaciones") || "[]",
        );
        localStorage.setItem(
          "cotizaciones",
          JSON.stringify(guardadas.filter((c) => c.id !== idCotizacion)),
        );
      }
      if (!lineasOk) {
        await Swal.fire({
          icon: "warning",
          title: "Pedido creado sin productos",
          text: `El pedido ${idPedido} se creó, pero no se pudieron guardar los productos de la cotización. Agrégalos con "Ingresar productos". La cotización sigue en la lista.`,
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
      subTotalRaw: subTotalRaw,
      totalRaw: totalRaw,
      direccionEmbarque: direccionEmbarque, // Incluir dirección en el PDF si quieres
      realizadoPor: cotizacion?.realizadoPor,
    };

    generarPDFCotizacion(cotizacionParaImprimir);
  };

  // La librería del PDF se descarga por detrás al rato de abrir la pantalla
  useEffect(() => precargarPDF(), []);

  const generarPDFCotizacion = async (cotizacion) => {
    const { jsPDF, autoTable } = await cargarPDF();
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
      realizadoPor,
    } = cotizacion;

    const columnsParaPDF = [
      { field: "ARTICULO", headerName: "CODIGO" },
      { field: "cantped", headerName: "CANT" },
      { field: "UNIDAD_EMPAQUE", headerName: "UND" },
      { field: "DESCRIPCION", headerName: "DESCRIPCIÓN" },
      { field: "PORC_IMPUESTO", headerName: "%IVA" },
      { field: "PORC_DCTO", headerName: "%DTO" },
      { field: "DESC_FINANCIERO", headerName: "%DTO FIN" },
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

    const { iva: ivaTotal } = totalesCotizacion(articulos, descuentoFinanciero);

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
      // Con los dos descuentos e IVA: la suma de las líneas da el TOTAL
      const totalLinea =
        netoLinea(row, descuentoFinanciero) +
        ivaLinea(row);

      return [
        row.ARTICULO || "",
        formatearMilesYDecimales(row.cantped),
        row.UNIDAD_EMPAQUE || "",
        row.DESCRIPCION || "",
        formatearConDecimales(row.PORC_IMPUESTO),
        formatearConDecimales(row.PORC_DCTO),
        formatearConDecimales(
          descuentoFinancieroLinea(row, descuentoFinanciero),
        ),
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
        6: { cellWidth: 46, halign: "right" },
        7: { cellWidth: 55, halign: "right" },
        8: { cellWidth: 55, halign: "right" },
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
      // Los descuentos no van aquí: el SubTotal ya los tiene restados (los de
      // cada producto salen en %DTO y %DTO FIN), así SubTotal + IVA = TOTAL
      pdf.text(`IVA:`, marginLeft, y + 35);
      textRight(
        `${formatearMiles(ivaParaImprimir(ivaTotal, subTotalRaw, totalRaw))}`,
        marginRight,
        y + 35,
      );
      pdf.setFontSize(9);
      pdf.text(`TOTAL:`, marginLeft, y + 50);
      textRight(`${formatearMiles(totalRaw)}`, marginRight, y + 50);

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
      // Quien hizo la cotización (las guardadas antes no lo tienen: se pone
      // quien la imprime)
      const realizo = String(realizadoPor || nombreUsuario || "").trim();
      if (realizo) pdf.text(`Realizado por: ${realizo}`, 14, y + 121);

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
          confirmButtonColor: esMoroso ? "#d32f2f" : "#00796b",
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

  // Con el panel abierto, título y valor en un solo renglón
  const estiloTotal = panelProductos
    ? { display: "flex", alignItems: "center", gap: 1 }
    : { textAlign: "right" };

  // Con el panel de productos abierto van al final, para que las líneas y el
  // total queden a la vista
  const observaciones = (
    <Paper
      elevation={3}
      sx={{
        padding: 2,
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
    </Paper>
  );

  return (
    <>
      <Banner />

      <Box
        sx={{
          display: "grid",
          // Con el panel abierto: productos a la izquierda y la cotización a
          // la derecha. En pantallas pequeñas, uno encima del otro.
          gridTemplateColumns: {
            xs: "minmax(0, 1fr)",
            lg: panelProductos
              ? "minmax(0, 58fr) minmax(0, 42fr)"
              : "minmax(0, 1fr)",
          },
          alignItems: "start",
          gap: 1,
          px: 2,
          py: 3,
          width: "100%",
        }}
      >
        {panelProductos && (
          <PanelProductos
            articulos={selectedArticles}
            onAgregar={addArticlesToOrder}
            onClose={() => setPanelProductos(false)}
            pedirLista={pedirLista}
          />
        )}
        <Box
          sx={{
            display: "flex",
            flexDirection: "column",
            gap: 1,
            minWidth: 0,
          }}
        >
        <Box
          sx={{
            width: { xs: "100%", md: panelProductos ? "100%" : "80%" },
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
                  color="azul"
                  sx={{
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
              color="error"
              sx={{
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
            width: { xs: "100%", md: panelProductos ? "100%" : "80%" },
            display: "flex",
            // Cliente a todo el ancho y Observaciones debajo
            flexDirection: "column",
            mx: "auto",
            px: 2,
            overflowX: "hidden",
          }}
        >
          {/* AHORA ClienteInfo recibe TODAS las props necesarias */}
          <ClienteInfo
            cliente={selectedClient}
            // Todo en una fila: NIT, nombre, dirección y CONVERTIR A PEDIDO
            enUnaFila
            anchos={
              panelProductos
                ? {
                    // Con el panel abierto, en dos filas
                    nit: { sm: 4 },
                    nombre: { sm: 8 },
                    direccion: { sm: 12 },
                  }
                : {
                    nit: { sm: 4, lg: 1.5 },
                    nombre: { sm: 8, lg: 3.5 },
                    direccion: { sm: 12, lg: 7 },
                  }
            }
            accionDireccion={
              <Tooltip
                title={
                  modoEdicion
                    ? "Crear un pedido con esta cotización"
                    : "Primero guarda la cotización para convertirla a pedido"
                }
              >
                <span>
                  <Button
                    variant="contained"
                    fullWidth
                    onClick={convertirAPedido}
                    disabled={
                      creandoPedido ||
                      !modoEdicion ||
                      !selectedClient?.CLIENTE
                    }
                    startIcon={
                      creandoPedido ? (
                        <CircularProgress size={16} color="inherit" />
                      ) : (
                        <ShoppingCartCheckoutIcon />
                      )
                    }
                    sx={{
                      height: "40px",
                      whiteSpace: "nowrap",
                    }}
                  >
                    Convertir a pedido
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
                color="azulFuerte"
                startIcon={<SearchIcon />}
                sx={{
                  whiteSpace: "nowrap",
                }}
              >
                Cliente
              </Button>
            }
          />

          {!panelProductos && observaciones}
        </Box>

        <Box
          sx={{
            width: { xs: "100%", md: panelProductos ? "100%" : "80%" },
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
            <Box
              sx={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                columnGap: 2,
                rowGap: 1.5,
              }}
            >
              <Tabs
                value={tabValue}
                onChange={handleTabChange}
                aria-label="Pestañas del pedido"
                variant="scrollable"
                scrollButtons="auto"
                sx={{ maxWidth: "100%" }}
              >
                <Tab label="Detalle líneas" {...a11yProps(0)} />
                <Tab label="Información del cliente" {...a11yProps(1)} />
              </Tabs>
              {/* Siempre a la vista: con el panel abierto, trae de nuevo la
                  lista de productos */}
              <Button
                title={
                  panelProductos
                    ? "Traer de nuevo la lista de productos (precios y disponible)"
                    : "Buscar e ingresar productos"
                }
                variant="contained"
                color="azulFuerte"
                startIcon={<AddIcon />}
                onClick={abrirPanelProductos}
                sx={{ whiteSpace: "nowrap" }}
              >
                Ingresar productos
              </Button>
              <Box
                component="label"
                title="Escribe el % y presiona Enter (o haz clic afuera): se pone en todos los productos"
                sx={{
                  display: "inline-flex",
                  alignItems: "center",
                  height: 37,
                  borderRadius: "10px",
                  overflow: "hidden",
                  border: "2px solid",
                  borderColor: "primary.main",
                  bgcolor: "primary.main",
                  color: "#fff",
                  cursor: "text",
                  transition: "box-shadow .15s",
                  "&:hover": { boxShadow: 3 },
                  "&:focus-within": {
                    boxShadow: "0 0 0 3px rgba(0, 121, 107, 0.3)",
                  },
                }}
              >
                <PercentIcon sx={{ fontSize: 18, ml: 1.25, mr: 0.75 }} />
                <Typography
                  component="span"
                  sx={{
                    fontSize: "0.875rem",
                    fontWeight: 600,
                    whiteSpace: "nowrap",
                    mr: 1.25,
                  }}
                >
                  Desc. financiero
                </Typography>
                <InputBase
                  value={textoDescFin}
                  placeholder="0"
                  onChange={(e) => escribirDescFin(e.target.value)}
                  // El número queda siempre seleccionado (al entrar, con clic y
                  // después de Enter): lo que se escriba lo reemplaza
                  onFocus={(e) => e.target.select()}
                  onMouseDown={(e) => {
                    // El navegador quita la selección al hacer clic sobre ella
                    if (e.target.tagName !== "INPUT") return;
                    e.preventDefault();
                    e.target.focus();
                    e.target.select();
                  }}
                  onKeyDown={(e) => {
                    if (e.key !== "Enter") return;
                    e.preventDefault();
                    const casilla = e.target;
                    aplicarDescFinATodos();
                    setTimeout(() => casilla.select(), 0);
                  }}
                  // Al hacer clic afuera también se aplica, pero solo si se
                  // cambió el número: así no se pierde lo cambiado por línea
                  onBlur={() => {
                    if (textoDescFin !== String(descFinTodos ?? ""))
                      aplicarDescFinATodos();
                  }}
                  inputProps={{
                    inputMode: "decimal",
                    autoComplete: "off",
                    "aria-label": "Descuento financiero para todos los productos",
                  }}
                  sx={{
                    width: 64,
                    height: "100%",
                    bgcolor: "#fff",
                    "& input": {
                      textAlign: "center",
                      fontWeight: 700,
                      fontSize: "1rem",
                      color: "primary.main",
                      p: 0,
                    },
                  }}
                />
              </Box>
            </Box>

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
                      Aún no se han ingresado productos.
                    </Typography>
                    <Typography variant="body1">
                      Usa el botón &quot;Ingresar productos&quot; para comenzar.
                    </Typography>
                    <Button
                      title="Buscar e ingresar productos"
                      variant="contained"
                      startIcon={<AddIcon />}
                      sx={{
                        mt: 2,
                        whiteSpace: "normal",
                        wordBreak: "break-word",
                      }}
                      onClick={abrirPanelProductos}
                    >
                      Ingresar productos
                    </Button>
                  </Box>
                ) : (
                  <ProductosGrid
                    selectedArticles={selectedArticles}
                    setSelectedArticles={setSelectedArticles}
                    processRowUpdate={processRowUpdate}
                    calculateTotals={calculateTotals}
                    mostrarDescuentoFinanciero
                    mostrarSubtotal
                    compacta={panelProductos}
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
            width: { xs: "100%", md: panelProductos ? "100%" : "80%" },
            display: "flex",
            mx: "auto",
            px: 2,
            // Con el panel al lado, el total siempre a la vista
            ...(panelProductos && {
              position: { lg: "sticky" },
              bottom: { lg: 8 },
              zIndex: 2,
            }),
          }}
        >
          <Paper
            elevation={3}
            sx={{
              padding: panelProductos ? 1 : 2,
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
              <Box sx={estiloTotal}>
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
              <Box sx={estiloTotal}>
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
          {panelProductos && (
            <Box sx={{ px: 2 }}>{observaciones}</Box>
          )}
        </Box>
      </Box>

        <TipoPedidoModal
          open={openTipoPedido}
          onClose={() => setOpenTipoPedido(false)}
          onEscoger={crearPedidoDesdeCotizacion}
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
