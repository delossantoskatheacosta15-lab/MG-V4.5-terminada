"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Swal from "sweetalert2";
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
  Typography,
  useMediaQuery,
  Chip,
  CircularProgress,
} from "@mui/material";
import Banner from "@/app/components/banner/Banner";
import { Conexion } from "@/conexion";
import { useAuth } from "@/context/authContext";
import ImportarExcel from "@/app/hooks/ImportarExcel";
import ClientesModal from "@/app/components/modals/ClientesModal";
import ProductosModal from "@/app/components/modals/ProductosModal";
import ClienteInfo from "@/app/components/clienteInfo/ClienteInfo";
import ProductosGrid from "@/app/components/productosGrid/ProductosGrid";
import DetallesAdicionalesCliente from "@/app/components/clienteInfo/DetallesAdicionalesCliente";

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

const SAVE_MODE = {
  DRAFT: "draft",
  COMPLETE: "complete",
};

const CrearPedido = () => {
  const inputRef = useRef(null);
  const router = useRouter();
  // true cuando el pedido ya se creó y se va a la pantalla del pedido
  const pedidoCreadoRef = useRef(false);
  // Evita crear el pedido dos veces si se hace doble clic en GUARDAR
  const creandoPedidoRef = useRef(false);
  // El pedido se está creando desde una cotización: al cerrarlo se vuelve a Cotizaciones
  const vieneDeCotizacionRef = useRef(false);
  const { cliente, setPedido, auth } = useAuth();
  const isSmallScreen = useMediaQuery("(max-width: 600px)");
  const [notas, setNotas] = useState("");
  const [total, setTotal] = useState("0");
  const [subTotal, setSubTotal] = useState("0");
  const [cargando, setCargando] = useState(true);
  const [openClientModal, setOpenClientModal] = useState(false);
  const [openProductModal, setOpenProductModal] = useState(false);
  const [selectedOrderType, setSelectedOrderType] = useState("");
  const [selectedArticles, setSelectedArticles] = useState([]);
  const [rowModesModel, setRowModesModel] = useState({});
  const [selectedOrderTypeData, setSelectedOrderTypeData] = useState(null);
  const [selectedClient, setSelectedClient] = useState(cliente?.[0] || {});
  const [tabValue, setTabValue] = useState(0);
  const [tiposPedido, setTiposPedido] = useState([]);
  const [pedidoIdGuardado, setPedidoIdGuardado] = useState(null);
  const [estadoPedido, setEstadoPedido] = useState("NUEVO");
  const [pedidoCreado, setPedidoCreado] = useState(null);
  const [encabezadoCreado, setEncabezadoCreado] = useState(false);
  const [pedidoId, setPedidoId] = useState(null);
  const [loadingEncabezado, setLoadingEncabezado] = useState(false);
  const [guardandoProductos, setGuardandoProductos] = useState(false);
  const [direccionesEmbarque, setDireccionesEmbarque] = useState([]);
  const [direccionEmbarque, setDireccionEmbarque] = useState(null);
  const obtenerDatosCompletosCliente = useCallback(async (clienteId) => {
    if (!clienteId) {
      return null;
    }
    try {
      const response = await fetch(
        `${Conexion.url}/clientes/listar/${clienteId}`,
        {
          method: "GET",
          headers: {
            "Content-Type": "application/json",
          },
        },
      );
      if (!response.ok) {
        throw new Error(`Error ${response.status} al obtener cliente`);
      }
      const datos = await response.json();
      if (Array.isArray(datos) && datos.length > 0) {
        const clienteCompleto = datos[0];
        return clienteCompleto;
      }
      return null;
    } catch (error) {
      return null;
    }
  });

  const convertirTotalANumero = (totalString) => {
    if (typeof totalString === "number") return totalString;
    if (!totalString) return 0;
    const limpio = totalString
      .toString()
      .replace(/\./g, "")
      .replace(",", ".")
      .replace(/\s/g, "");
    const resultado = parseFloat(limpio);
    return isNaN(resultado) ? 0 : resultado;
  };

  const calculateTotals = useCallback((articles) => {
    let newSubTotal = 0;
    let newTotal = 0;
    articles.forEach((art) => {
      const basePrice = parseFloat(art.PRECIO) || 0;
      const quantity = parseFloat(art.cantped) || 0;
      const discount = parseFloat(art.PORC_DCTO) / 100 || 0;
      const iva = parseFloat(art.PORC_IMPUESTO) / 100 || 0;
      const subTotalArticle = basePrice * quantity;
      const totalWithDiscount = subTotalArticle * (1 - discount);
      const totalArticle = totalWithDiscount * (1 + iva);
      newSubTotal += subTotalArticle;
      newTotal += totalArticle;
    });
    const subTotalFinal = Math.round(newSubTotal);
    const totalFinal = Math.round(newTotal);
    setSubTotal(subTotalFinal.toLocaleString("es-CO"));
    setTotal(totalFinal.toLocaleString("es-CO"));
  }, []);

  const crearEncabezadoPedido = async () => {
    if (!selectedClient?.CLIENTE) {
      Swal.fire({
        icon: "warning",
        title: "Selecciona un cliente",
        text: "Debes seleccionar un cliente antes de crear el pedido",
      });
      return;
    }

    if (direccionesEmbarque?.length > 0 && !direccionEmbarque) {
      Swal.fire({
        icon: "warning",
        title: "Selecciona la dirección",
        text: "Debes escoger la dirección de embarque antes de guardar el pedido",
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
    creandoPedidoRef.current = true;

    try {
      setLoadingEncabezado(true);

      Swal.fire({
        title: "Creando pedido...",
        text: "Por favor espera",
        allowOutsideClick: false,
        showConfirmButton: false,
        didOpen: () => {
          Swal.showLoading();
        },
      });

      const direccionParaEnviar =
        selectedClient.DIRECCION_FACTURA ||
        selectedClient.DIRECCION ||
        selectedClient.DIRECCION_ENTREGA ||
        selectedClient.DIR ||
        selectedClient.DIRECCION1 ||
        selectedClient.address ||
        "";

      const datosCliente = {
        FECHA: new Date().toISOString(),
        CLIENTE: selectedClient.CLIENTE || "",
        NOMBRE_CLIENTE:
          selectedClient.NOMBRE_CLIENTE ||
          selectedClient.NOMBREALIAS ||
          selectedClient.NOMBRE ||
          selectedClient.NOMBRE_RAZON ||
          "CLIENTE SIN NOMBRE",
        DIREC_EMBARQUE: direccionEmbarque?.DIRECCION,
        DESC_DIREC_EMBARQUE: direccionEmbarque?.DESCRIPCION,
        DIRECCION_FACTURA: direccionEmbarque?.DESCRIPCION,
        CONDICION_PAGO: parseInt(selectedClient.CONDICION_PAGO) || 0,
        VENDEDOR: selectedClient.VENDEDOR || "",
        DIVISION_GEOGRAFICA1:
          selectedClient.DIVISION_GEOGRAFICA1 ||
          selectedClient.DEPTO_CODIGO ||
          "",
        DIVISION_GEOGRAFICA2:
          selectedClient.DIVISION_GEOGRAFICA2 ||
          selectedClient.CIUDAD_CODIGO ||
          "",
        U_CREADOPOR: auth?.PER_Usuario,
        U_EDITADOPOR: (auth?.PER_Usuario || auth?.USUARIO) || "",
        RUBRO1: selectedClient.RUBRO1 || selectedClient.RUBRO || "",
        RUBRO2: selectedClient.RUBRO2 || "",
        RUBRO3: selectedClient.RUBRO3 || "",
        RUBRO4: selectedClient.RUBRO4 || "",
        RUBRO5: selectedClient.RUBRO5 || "",
        OBSERVACIONES: notas || "",
        EMBARCAR_A:
          selectedClient.NOMBRE_CLIENTE ||
          selectedClient.NOMBREALIAS ||
          selectedClient.NOMBRE ||
          selectedClient.NOMBRE_RAZON ||
          "CLIENTE SIN NOMBRE",
      };

      if (selectedArticles.length > 0) {
        const totalCalculado = convertirTotalANumero(total);
        datosCliente.TOTAL_A_FACTURAR = totalCalculado;
      }

      const response = await fetch(
        `${Conexion.url}/pedidos/encabezado_pedido/${selectedOrderTypeData.prefijo}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify(datosCliente),
        },
      );

      const responseText = await response.text();

      if (!response.ok) {
        throw new Error(`Error ${response.status}: ${responseText}`);
      }

      let nuevoPedidoId;
      try {
        const responseData = JSON.parse(responseText);
        nuevoPedidoId =
          responseData.numped || responseData.NUMPED || responseData;
      } catch (e) {
        nuevoPedidoId = responseText;
      }

      if (!nuevoPedidoId) {
        throw new Error("No se pudo obtener el ID del pedido");
      }

      // El pedido ya existe: se continúa en la pantalla del pedido, en modo
      // editar, para agregar los productos. El borrador de esta pantalla ya
      // no hace falta (la pantalla del pedido guarda el suyo).
      pedidoCreadoRef.current = true;
      localStorage.removeItem("pedidoEnProgreso");
      sessionStorage.removeItem("pedidoBackup");
      const idPedido = String(nuevoPedidoId).trim();
      const vieneDeCotizacion =
        vieneDeCotizacionRef.current ||
        sessionStorage.getItem("crearPedidoDesdeCotizacion") === "1";
      sessionStorage.removeItem("crearPedidoDesdeCotizacion");
      // El pedido recuerda que vino de una cotización: al cerrarlo vuelve allá
      if (vieneDeCotizacion) {
        sessionStorage.setItem(`volverA:${idPedido}`, "cotizaciones");
      }

      // Si el pedido viene de una cotización ya trae productos: se guardan
      // de una vez en el pedido nuevo para que no se pierdan.
      if (selectedArticles.length > 0) {
        const hoy = new Date().toISOString().split("T")[0];
        const lineasPedido = selectedArticles.map((article) => ({
          ARTICULO: article.ARTICULO || "",
          PRECIO_UNITARIO: parseFloat(article.PRECIO) || 0,
          CANTIDAD_PEDIDA: parseFloat(article.cantped) || 0,
          PORC_DESCUENTO: parseFloat(article.PORC_DCTO) || 0,
          PORC_IMPUESTO1: parseFloat(article.PORC_IMPUESTO) || 0,
          BODEGA: "1",
          FECHA_ENTREGA: hoy,
          FECHA_PROMETIDA: hoy,
        }));
        let lineasOk = false;
        try {
          const respLineas = await fetch(
            `${Conexion.url}/pedidos/${encodeURIComponent(idPedido)}/lineas-masivas/`,
            {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                Accept: "application/json",
              },
              body: JSON.stringify(lineasPedido),
            },
          );
          lineasOk = respLineas.ok;
          if (!lineasOk) {
            console.warn("No se guardaron las líneas:", await respLineas.text());
          }
        } catch (errLineas) {
          console.warn("No se guardaron las líneas:", errLineas.message);
        }
        if (!lineasOk) {
          await Swal.fire({
            icon: "warning",
            title: "Pedido creado sin productos",
            text: `El pedido ${idPedido} se creó, pero no se pudieron guardar los productos de la cotización. Agrégalos con "Ingresar productos".`,
            confirmButtonText: "Ir al pedido",
          });
        }
      }


      router.push(
        `/start/pedidos/pedidosC?pedidoId=${encodeURIComponent(idPedido)}&nuevo=1${
          vieneDeCotizacion ? "&from=cotizaciones" : ""
        }`,
      );
      Swal.close();
    } catch (error) {
      // El error ya se le muestra al usuario; console.error abre el aviso rojo de Next
      console.warn("Error al crear encabezado:", error.message);
      Swal.fire({
        icon: "error",
        title: "Error al crear el pedido",
        text: /Error 5\d\d/.test(error.message || "")
          ? "El servidor no pudo crear el pedido. Revisa en la lista de Pedidos si ya quedó creado antes de intentarlo otra vez."
          : error.message || "Ocurrió un error inesperado",
        confirmButtonText: "Entendido",
      });
    } finally {
      creandoPedidoRef.current = false;
      setLoadingEncabezado(false);
    }
  };

  const guardarProductosYFinalizar = async () => {
    if (!encabezadoCreado || !pedidoId) {
      Swal.fire({
        icon: "warning",
        title: "Pedido no creado",
        text: "Primero debes crear el encabezado del pedido",
      });
      return;
    }

    if (selectedArticles.length === 0) {
      Swal.fire({
        icon: "warning",
        title: "Sin productos",
        text: "Agrega al menos un producto antes de finalizar",
      });
      return;
    }

    const result = await Swal.fire({
      title: "Crear pedido",
      text: `¿Agregar ${selectedArticles.length} producto(s) al pedido ${pedidoId}?`,
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Crear",
      cancelButtonText: "Cancelar",
      confirmButtonColor: "#00796b",
      cancelButtonColor: "#d32f2f",
    });

    if (!result.isConfirmed) return;

    try {
      setGuardandoProductos(true);

      Swal.fire({
        title: "Creando pedido...",
        allowOutsideClick: false,
        showConfirmButton: false,
        didOpen: () => {
          Swal.showLoading();
        },
      });

      // Actualizar el total en el encabezado
      const totalActualizado = convertirTotalANumero(total);
      await fetch(`${Conexion.url}/pedidos/update_encabezado/${pedidoId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          TOTAL_A_FACTURAR: totalActualizado,
          ESTADO: "PENDIENTE",
          OBSERVACIONES: notas,
        }),
      });

      // Preparar todas las líneas del pedido en un solo array
      const lineasPedido = selectedArticles.map((article) => ({
        ARTICULO: article.ARTICULO || "",
        PRECIO_UNITARIO: parseFloat(article.PRECIO) || 0,
        CANTIDAD_PEDIDA: parseFloat(article.cantped) || 0,
        PORC_DESCUENTO: parseFloat(article.PORC_DCTO) || 0,
        PORC_IMPUESTO1: parseFloat(article.PORC_IMPUESTO) || 0,
        BODEGA: "1",
        FECHA_ENTREGA: new Date().toISOString().split("T")[0],
        FECHA_PROMETIDA: new Date().toISOString().split("T")[0],
      }));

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

      Swal.close();

      if (response.ok) {
        setPedidoCreado({
          id: pedidoId,
          productosExitosos: selectedArticles.length,
          productosErrores: [],
        });

        localStorage.removeItem("pedidoEnProgreso");
        localStorage.removeItem("pedidoEnEdicion");

        window.location.href = `/start/pedidos/pedidosC?pedidoId=${pedidoId}&creacion=exitosa&t=${Date.now()}`;
      } else {
        const errorText = await response.text();
        console.error("Error en creación masiva:", errorText);

        let errorMessage = "Hubo un problema al crear el pedido";
        try {
          const errorData = JSON.parse(errorText);
          if (errorData.detail) {
            errorMessage = `Error: ${JSON.stringify(errorData.detail)}`;
          }
        } catch (e) {
          errorMessage = `Error ${response.status}: ${errorText || "Error desconocido"}`;
        }

        throw new Error(errorMessage);
      }
    } catch (error) {
      console.error("Error finalizando pedido:", error);
      Swal.fire({
        icon: "error",
        title: "Error al finalizar",
        text:
          error.message ||
          "Hubo un problema, pero puedes intentar agregar los productos manualmente",
        confirmButtonText: "Ir al pedido",
        confirmButtonColor: "#1976d2",
      }).then(() => {
        window.location.href = `/start/pedidos/pedidosC?pedidoId=${pedidoId}&t=${Date.now()}`;
      });
    } finally {
      setGuardandoProductos(false);
    }
  };

  // Crear Pedido ya no guarda borrador: siempre arranca vacío. Los cambios
  // sin guardar se recuperan solo en la pantalla del pedido (modo editar).
  const guardarPedidoEnProgreso = useCallback(() => {}, []);

  // Borradores de versiones anteriores de esta pantalla: ya no se usan
  useEffect(() => {
    localStorage.removeItem("pedidoEnProgreso");
    localStorage.removeItem("pedidoEnEdicion");
    sessionStorage.removeItem("pedidoBackup");
    setCargando(false);
  }, []);

  useEffect(() => {
    const clienteGuardado = localStorage.getItem("clienteTemp");
    if (clienteGuardado) {
      const clienteParseado = JSON.parse(clienteGuardado);
      const nuevoCliente = clienteParseado[0];
      setSelectedClient(nuevoCliente);
    }
    localStorage.removeItem("clienteTemp");
  }, []);

  useEffect(() => {
    if (cliente?.[0]) {
      setSelectedClient(cliente[0]);
    }
  }, [cliente]);

  useEffect(() => {
    if (openProductModal && !cargando && inputRef.current) {
      inputRef.current.focus();
    }
  }, [openProductModal, cargando]);

  useEffect(() => {
    const cotizacionParaPedido = localStorage.getItem("pedidoDesdeCotizacion");
    if (cotizacionParaPedido) {
      const datos = JSON.parse(cotizacionParaPedido);
      vieneDeCotizacionRef.current = true;
      // También en sessionStorage por si la pantalla se vuelve a montar
      sessionStorage.setItem("crearPedidoDesdeCotizacion", "1");
      setSelectedClient(datos.cliente || null);
      const articulos = datos.articulos || [];
      setSelectedArticles(articulos);
      calculateTotals(articulos);
      setNotas(datos.notas || "");
      setEncabezadoCreado(false);
      Swal.fire({
        icon: "success",
        title: "Cotización cargada",
        text: `Se cargaron ${articulos.length} productos. Ahora debes crear el encabezado del pedido.`,
        timer: 2500,
        showConfirmButton: false,
      });
      localStorage.removeItem("pedidoDesdeCotizacion");
    }
  }, [calculateTotals]);

  useEffect(() => {
    const fetchPrefijos = async () => {
      try {
        const response = await fetch(`${Conexion.url}/pedidos/prefijos`);
        if (!response.ok) throw new Error("Error al obtener los prefijos");
        const data = await response.json();

        const tiposPedidoFormateados = data.map((prefijo) => ({
          id: prefijo.id,
          nombre: prefijo.descripcion,
          prefijo: prefijo.prefijo,
        }));

        setTiposPedido(tiposPedidoFormateados);
      } catch (error) {
        console.error("Error al obtener los prefijos", error);
      }
    };
    fetchPrefijos();
  }, []);


  const handleNotasChange = (nuevasNotas) => {
    setNotas(nuevasNotas);
    guardarPedidoEnProgreso();
  };

  const handleCerrar = () => {
    Swal.fire({
      title: "¿Cerrar creacion de pedido?",
      text: encabezadoCreado
        ? `El encabezado del pedido ${pedidoId} ya fue creado. ¿Deseas cerrar de todas formas?`
        : "",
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
        localStorage.removeItem("pedidoEnProgreso");
        localStorage.removeItem("pedidoEnEdicion");
        const vieneDeCotizacion =
          vieneDeCotizacionRef.current ||
          sessionStorage.getItem("crearPedidoDesdeCotizacion") === "1";
        sessionStorage.removeItem("crearPedidoDesdeCotizacion");
        router.push(vieneDeCotizacion ? "/start/cotizaciones" : "/start/pedidos");
      }
    });
  };

  const handleOpenClientModal = () => setOpenClientModal(true);
  const handleCloseClientModal = () => setOpenClientModal(false);

  const handleOpenProductModal = () => {
    if (!encabezadoCreado) {
      Swal.fire({
        icon: "warning",
        title: "Primero crea el pedido",
        text: "Debes crear el encabezado del pedido antes de agregar productos",
        timer: 2000,
      });
      return;
    }
    setOpenProductModal(true);
  };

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
      }
    });
  };

  const handleSelectClient = useCallback(
    (clientSelected) => {
      const nombreCliente =
        clientSelected.NOMBRE_CLIENTE ||
        clientSelected.NOMBREALIAS ||
        clientSelected.NOMBRE ||
        clientSelected.NOMBRE_RAZON ||
        "CLIENTE SIN NOMBRE";

      const direccionCliente =
        clientSelected.DIRECCION_FACTURA ||
        clientSelected.DIRECCION ||
        clientSelected.DIRECCION_ENTREGA ||
        clientSelected.DIR ||
        clientSelected.DIRECCION1 ||
        clientSelected.address ||
        "";

      const clienteActualizado = {
        ...clientSelected,
        CLIENTE: clientSelected.CLIENTE || "",
        NOMBRE_CLIENTE: nombreCliente,
        NOMBREALIAS: nombreCliente,
        NOMBRE: nombreCliente,
        NOMBRE_RAZON: nombreCliente,
        DIRECCION_FACTURA: direccionCliente,
        DIRECCION: direccionCliente || "",
        VENDEDOR: clientSelected.VENDEDOR || "",
        CONDICION_PAGO: clientSelected.CONDICION_PAGO,
        CIUDAD: clientSelected.CIUDAD || "",
        DEPTO: clientSelected.DEPARTAMENTO || clientSelected.DEPTO || "",
        DIVISION_GEOGRAFICA1:
          clientSelected.DIVISION_GEOGRAFICA1 ||
          clientSelected.DEPT_CODIGO ||
          "",
        DIVISION_GEOGRAFICA2:
          clientSelected.DIVISION_GEOGRAFICA2 ||
          clientSelected.CIUDAD_CODIGO ||
          "",
        RUBRO1: clientSelected.RUBRO1 || clientSelected.RUBRO || "",
        RUBRO2: clientSelected.RUBRO2 || "",
        RUBRO3: clientSelected.RUBRO3 || "",
        RUBRO4: clientSelected.RUBRO4 || "",
        RUBRO5: clientSelected.RUBRO5 || "",
      };
      setSelectedClient(clienteActualizado);
      setEstadoPedido("NUEVO");
      guardarPedidoEnProgreso();
    },
    [guardarPedidoEnProgreso],
  );

  const handleImportData = useCallback(
    (data) => {
      try {
        if (!data || data.length === 0) {
          return;
        }
        if (!encabezadoCreado) {
          Swal.fire({
            icon: "warning",
            title: "Primero crea el pedido",
            text: "Debes crear el encabezado del pedido antes de importar productos",
            timer: 2000,
          });
          return;
        }
        const productosProcesados = data
          .map((row, index) => {
            try {
              const codigo = row["ARTICULO"] || row["CODIGO"];
              if (!codigo) return null;
              const precio = parseFloat(row["PRECIO"]) || 0;
              const cantidad = parseFloat(row["cantped"] || row["CANT"]) || 0;
              const descuento =
                parseFloat(row["PORC_DCTO"] || row["DESC"]) || 0;
              const iva = parseFloat(row["PORC_IMPUESTO"] || row["IVA"]) || 0;
              const subtotalArticle = precio * cantidad;
              const totalWithDiscount = subtotalArticle * (1 - descuento / 100);
              const totalArticle = totalWithDiscount * (1 + iva / 100);
              return {
                id: String(codigo).trim(),
                ARTICULO: String(codigo).trim(),
                DESCRIPCION: row["DESCRIPCION"] || row["REFERENCIA"] || "",
                REFERENCIA: row["REFERENCIA"] || row["DESCRIPCION"] || "",
                SUBLINEA: row["SUBLINEA"] || "",
                UNIDAD_EMPAQUE: row["UNIDAD_EMPAQUE"] || row["EMP"] || "",
                cantped: cantidad,
                CANT: cantidad,
                PRECIO: precio,
                PORC_IMPUESTO: iva,
                PORC_DCTO: descuento,
                PRECIOMASIVA: parseFloat(row["PRECIOMASIVA"]) || 0,
                TOTAL_DISP: parseFloat(row["TOTAL_DISP"] || row["DISP"]) || 0,
                EXIST_REAL: parseFloat(row["EXIST_REAL"]) || 0,
                Total: totalArticle,
              };
            } catch (error) {
              console.error(`Error procesando fila ${index}:`, error);
              return null;
            }
          })
          .filter(Boolean);
        if (productosProcesados.length === 0) {
          return;
        }
        setSelectedArticles(productosProcesados);
        calculateTotals(productosProcesados);
        guardarPedidoEnProgreso();
        Swal.fire({
          icon: "success",
          title: "Excel importado",
          html: `
          <div style="text-align: center;">
            <p><strong>${productosProcesados.length} productos</strong> cargados</p>
          </div>
        `,
          timer: 1500,
          showConfirmButton: false,
        });
      } catch (error) {
        console.error("Error en handleImportData:", error);
      }
    },
    [calculateTotals, guardarPedidoEnProgreso, encabezadoCreado],
  );

  const handleSelectOrderType = useCallback(
    (event, value) => {
      if (value) {
        setSelectedOrderType(value.nombre);
        setSelectedOrderTypeData({
          id: value.id,
          nombre: value.nombre,
          prefijo: value.prefijo,
        });
        setEstadoPedido("NUEVO");
        guardarPedidoEnProgreso();
      } else {
        setSelectedOrderType("");
        setSelectedOrderTypeData(null);
      }
    },
    [guardarPedidoEnProgreso],
  );

  const handleTabChange = (event, newValue) => {
    setTabValue(newValue);
  };

  const addArticlesToOrder = useCallback(
    (newArticles, isReplacement = false) => {
      if (newArticles.length === 0) return;
      if (!encabezadoCreado) {
        Swal.fire({
          icon: "warning",
          title: "Primero crea el pedido",
          text: "Debes crear el encabezado del pedido antes de agregar productos",
          timer: 2000,
        });
        return;
      }
      let updatedArticles;
      if (isReplacement) {
        updatedArticles = [...selectedArticles];
        newArticles.forEach((newArt) => {
          const index = updatedArticles.findIndex(
            (existingArt) => existingArt.ARTICULO === newArt.ARTICULO,
          );
          if (index !== -1) {
            const priceUnit = parseFloat(newArt.PRECIO) || 0;
            const quantity = parseFloat(newArt.cantped) || 0;
            const taxRate = parseFloat(newArt.PORC_IMPUESTO) / 100 || 0;
            const discountRate = parseFloat(newArt.PORC_DCTO) / 100 || 0;
            const subtotalArticle = priceUnit * quantity;
            const totalWithDiscount = subtotalArticle * (1 - discountRate);
            const totalArticle = totalWithDiscount * (1 + taxRate);
            updatedArticles[index] = {
              ...updatedArticles[index],
              ...newArt,
              Total: totalArticle,
            };
          }
        });
      } else {
        const productosSinDuplicados = newArticles.filter((newArt) => {
          return !selectedArticles.some(
            (existingArt) => existingArt.ARTICULO === newArt.ARTICULO,
          );
        });
        if (productosSinDuplicados.length === 0) return;
        let startId =
          selectedArticles.length > 0
            ? Math.max(...selectedArticles.map((art) => art.id || 0)) + 1
            : 1;
        const articlesWithCalculatedTotal = productosSinDuplicados.map(
          (art, index) => {
            const priceUnit = parseFloat(art.PRECIO) || 0;
            const quantity = parseFloat(art.cantped) || 0;
            const taxRate = parseFloat(art.PORC_IMPUESTO) / 100 || 0;
            const discountRate = parseFloat(art.PORC_DCTO) / 100 || 0;
            const subtotalArticle = priceUnit * quantity;
            const totalWithDiscount = subtotalArticle * (1 - discountRate);
            const totalArticle = totalWithDiscount * (1 + taxRate);
            return {
              ...art,
              id: startId + index,
              Total: totalArticle,
            };
          },
        );
        updatedArticles = [...selectedArticles, ...articlesWithCalculatedTotal];
      }
      setSelectedArticles(updatedArticles);
      calculateTotals(updatedArticles);
      guardarPedidoEnProgreso();
      setOpenProductModal(false);
      Swal.fire({
        icon: "success",
        title: "¡Productos agregados!",
        text: `${newArticles.length} producto(s) agregados al pedido`,
        timer: 1500,
        showConfirmButton: false,
      });
    },
    [
      selectedArticles,
      calculateTotals,
      guardarPedidoEnProgreso,
      setOpenProductModal,
      encabezadoCreado,
    ],
  );

  const handleProcessRowUpdate = useCallback(
    (newRow, oldRow) => {
      const precio = parseFloat(newRow.PRECIO);
      const cantidad = parseFloat(newRow.cantped);
      const descuento = parseFloat(newRow.PORC_DCTO);
      if (isNaN(precio) || precio <= 0) {
        throw new Error("El precio debe ser un número mayor que cero.");
      }
      if (isNaN(cantidad) || cantidad <= 0) {
        throw new Error("La cantidad debe ser un número mayor que cero.");
      }
      if (descuento === "" || descuento === null || descuento === undefined) {
        throw new Error("El descuento no puede estar vacío");
      }
      const iva = parseFloat(newRow.PORC_IMPUESTO) || 0;
      const subtotalArticle = precio * cantidad;
      const totalWithDiscount = subtotalArticle * (1 - descuento / 100);
      const totalArticle = totalWithDiscount * (1 + iva / 100);
      const updatedRow = {
        ...newRow,
        Total: totalArticle,
        isNew: false,
      };
      const articleIndex = selectedArticles.findIndex(
        (art) => art.ARTICULO === newRow.ARTICULO,
      );
      if (articleIndex !== -1) {
        const newArticles = [...selectedArticles];
        newArticles[articleIndex] = updatedRow;
        setSelectedArticles(newArticles);
        calculateTotals(newArticles);
        guardarPedidoEnProgreso();
      }
      return updatedRow;
    },
    [selectedArticles, calculateTotals, guardarPedidoEnProgreso],
  );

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
            justifyContent: "space-between",
            alignItems: "center",
            pt: 3,
            pb: 1,
            px: 2,
          }}
        >
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              gap: 2,
              mb: { xs: 1, sm: 1, md: 0 },
            }}
          >
            <h2 style={{ margin: 0 }}>
              <strong>CREAR PEDIDO</strong>
            </h2>

            {encabezadoCreado && pedidoId && (
              <Chip
                label={`ID: ${pedidoId} - ${estadoPedido === "BORRADOR" ? "Borrador" : "En progreso"}`}
                color={estadoPedido === "BORRADOR" ? "warning" : "success"}
                variant="outlined"
                size="small"
                sx={{ fontWeight: "bold" }}
              />
            )}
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
              title="Seleccionar Cliente"
              aria-label="Seleccionar Cliente"
              onClick={handleOpenClientModal}
              variant="contained"
              sx={{
                color: "#ffffff",
                bgcolor: "#1976d2",
                "&:hover": { bgcolor: "#115293" },
                minHeight: "36px",
                height: "auto",
                padding: "6px 16px",
              }}
            >
              <SearchIcon />
              Cliente
            </Button>


            <Button
              title="Agregar Productos"
              variant="contained"
              onClick={handleOpenProductModal}
              disabled={!encabezadoCreado}
              sx={{
                minHeight: "36px",
                height: "auto",
                padding: "6px 16px",
                bgcolor: !encabezadoCreado ? "#e0e0e0" : "#00796b",
                "&:hover": {
                  bgcolor: !encabezadoCreado ? "#e0e0e0" : "#00796b",
                },
              }}
            >
              <AddIcon />
              {!encabezadoCreado ? "Productos" : "Productos"}
            </Button>

            <ImportarExcel
              onImportData={handleImportData}
              selectedArticles={selectedArticles}
              disabled={!encabezadoCreado}
            />

            <Button
              title="Crear Pedido"
              variant="contained"
              onClick={guardarProductosYFinalizar}
              disabled={
                !encabezadoCreado ||
                selectedArticles.length === 0 ||
                guardandoProductos
              }
              sx={{
                bgcolor:
                  !encabezadoCreado || selectedArticles.length === 0
                    ? "#e0e0e0"
                    : "#00796b",
                "&:hover": {
                  bgcolor:
                    !encabezadoCreado || selectedArticles.length === 0
                      ? "#e0e0e0"
                      : "#00514b",
                },
                minHeight: "36px",
                height: "auto",
                padding: "6px 16px",
              }}
            >
              {guardandoProductos ? (
                <CircularProgress size={20} color="inherit" />
              ) : (
                <>
                  <SaveIcon />
                  Crear Pedido
                </>
              )}
            </Button>

            <Button
              title="Cerrar sin guardar"
              variant="contained"
              onClick={handleCerrar}
              sx={{
                color: "#ffffff",
                bgcolor: "#d32f2f",
                "&:hover": { bgcolor: "#b71c1c" },
                minHeight: "36px",
                height: "auto",
                padding: "6px 16px",
              }}
            >
              <CloseIcon />
            </Button>
          </Box>
        </Box>

        <Box
          sx={{
            width: { xs: "100%", md: "80%" },
            height: 205,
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
          <ClienteInfo
            cliente={selectedClient}
            tiposPedido={tiposPedido}
            selectedOrderType={selectedOrderType}
            handleSelectOrderType={handleSelectOrderType}
            direccionEmbarque={direccionEmbarque}
            setDireccionEmbarque={setDireccionEmbarque}
            direccionesEmbarque={direccionesEmbarque}
            setDireccionesEmbarque={setDireccionesEmbarque}
            accionTipoPedido={
              !encabezadoCreado && (
                <Button
                  title="Guardar el pedido y continuar con los productos"
                  aria-label="Guardar pedido"
                  variant="contained"
                  onClick={crearEncabezadoPedido}
                  disabled={
                    loadingEncabezado ||
                    !selectedClient?.CLIENTE ||
                    !selectedOrderTypeData
                  }
                  startIcon={
                    loadingEncabezado ? (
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
              )
            }
          />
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
              <Tab label="DETALLE LÍNEAS" {...a11yProps(0)} />
              <Tab label="ARTÍCULOS PENDIENTES" {...a11yProps(1)} />
              <Tab label="DETALLES ADICIONALES" {...a11yProps(2)} />
            </Tabs>
            <TabPanel
              value={tabValue}
              index={0}
              sx={{
                height: "auto",
              }}
            >
              <Box
                sx={{
                  height: "auto",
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
                      height: 200,
                      textAlign: "center",
                      color: "text.secondary",
                    }}
                  >
                    <Typography variant="h6" gutterBottom>
                      {encabezadoCreado
                        ? "Aún no se han agregado productos."
                        : "Selecciona el cliente y el tipo de pedido, y dale GUARDAR."}
                    </Typography>
                    {encabezadoCreado && (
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
                    )}
                  </Box>
                ) : (
                  <ProductosGrid
                    selectedArticles={selectedArticles}
                    setSelectedArticles={setSelectedArticles}
                    rowModesModel={rowModesModel}
                    setRowModesModel={setRowModesModel}
                    processRowUpdate={handleProcessRowUpdate}
                    calculateTotals={calculateTotals}
                    disabled={!encabezadoCreado}
                  />
                )}
              </Box>
            </TabPanel>
            <TabPanel value={tabValue} index={1}>
              <Typography style={{ color: "#d32f2f" }}>
                Aquí va el contenido de la segunda pestaña.
              </Typography>
            </TabPanel>
            <TabPanel value={tabValue} index={2}>
              <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
                <DetallesAdicionalesCliente cliente={selectedClient} />

                <Paper elevation={3} sx={{ padding: 3, boxShadow: 4 }}>
                  <Typography
                    variant="h6"
                    gutterBottom
                    sx={{ fontWeight: "bold" }}
                  >
                    OBSERVACIONES DEL PEDIDO
                  </Typography>
                  <TextField
                    id="observaciones-input"
                    label="Escriba aquí las observaciones del pedido..."
                    size="small"
                    multiline
                    minRows={4}
                    value={notas}
                    onChange={(e) => handleNotasChange(e.target.value)}
                    variant="outlined"
                    fullWidth
                  />
                </Paper>
              </Box>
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
                height: 45,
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
                  {subTotal}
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
                  {total}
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
        selectedArticles={selectedArticles}
        disabled={!encabezadoCreado}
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

export default CrearPedido;
