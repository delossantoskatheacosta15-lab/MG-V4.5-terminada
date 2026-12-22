"use client";

import Swal from "sweetalert2";
import PropTypes from "prop-types";
import Grid from "@mui/material/Grid";
import { useEffect, useRef, useState } from "react";
import { GridClearIcon } from "@mui/x-data-grid";
import DataGrid from "@/app/components/tablas/DataGridRecordado";
import SearchIcon from "@mui/icons-material/Search";
import Banner from "@/app/components/banner/Banner";
import BotonExcel from "@/app/hooks/useExportoExcel";
import {
  Autocomplete,
  Box,
  Button,
  IconButton,
  Tab,
  Tabs,
  TextField,
  useTheme,
  LinearProgress,
  Typography,
  InputAdornment,
  Tooltip,
} from "@mui/material";
import Link from "next/link";
import { ordenarPorFechaDesc } from "@/app/utils/ordenarPorFecha";
import { conIdFila, idFila } from "@/app/utils/idFila";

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
      {value === index && <Box sx={{ p: 0 }}>{children}</Box>}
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

const fDate = (dateString) => {
  const options = {
    year: "numeric",
    month: "short",
    day: "numeric",
  };
  return new Date(dateString).toLocaleDateString("es-ES", options);
};

const extraerProductos = (respuesta) => {
  if (Array.isArray(respuesta)) return respuesta;
  if (Array.isArray(respuesta?.data)) return respuesta.data;
  if (Array.isArray(respuesta?.products)) return respuesta.products;
  if (respuesta?.ARTICULO) return [respuesta];
  return [];
};

const formatoNumero = (
  valor,
  minimoDecimales = 0,
  maximoDecimales = minimoDecimales,
) => {
  if (valor === null || valor === undefined || valor === "") return "—";
  const numero = Number(valor);
  if (!Number.isFinite(numero)) return "—";
  return new Intl.NumberFormat("es-CO", {
    minimumFractionDigits: minimoDecimales,
    maximumFractionDigits: maximoDecimales,
  }).format(numero);
};

// Estado de la búsqueda para poder volver desde el pedido (con la "✖" de
// pedidosC o con la flecha "atrás" del navegador) tal como se dejó: criterio, texto, artículo, pestaña y datos ya cargados.
//
// En el historial del navegador la búsqueda es un paso aparte (?volver=1):
// pedido -> atrás -> la búsqueda -> atrás -> la pantalla vacía.
const CLAVE_ESTADO_BUSQUEDA = "buscarProdEstado";
const MARCA_BUSQUEDA = "?volver=1";
let guardarEstadoBusqueda = () => {};
// Al recargar con F5 la pantalla abre vacía, como siempre
let primeraVez = true;

const enBuscarProductos = () =>
  window.location.pathname.includes("/buscarProd");
const hayMarcaBusqueda = () =>
  new URLSearchParams(window.location.search).get("volver") === "1";
const seRecargoEstaPantalla = () => {
  const entrada = performance.getEntriesByType("navigation")[0];
  return entrada?.type === "reload" && entrada.name.includes("/buscarProd");
};
const ponerMarcaBusqueda = () => {
  if (enBuscarProductos() && !hayMarcaBusqueda()) {
    window.history.pushState(null, "", MARCA_BUSQUEDA);
  }
};
const quitarMarcaBusqueda = () => {
  if (enBuscarProductos() && hayMarcaBusqueda()) {
    window.history.replaceState(null, "", window.location.pathname);
  }
};

// Número de pedido como link a la pantalla del pedido (igual que en las demás pantallas)
const renderLinkPedido = (params) => {
  const numeroPedido = params.value;
  if (!numeroPedido) return "";
  // Facturas antiguas sin pedido real traen solo ceros: sin link
  if (/^0+$/.test(String(numeroPedido).trim())) return numeroPedido;

  const query = new URLSearchParams({
    pedidoId: String(numeroPedido),
    from: "buscarProd",
  }).toString();

  return (
    <Link
      href={`/start/pedidos/pedidosC?${query}`}
      onClick={(event) => {
        event.stopPropagation();
        guardarEstadoBusqueda();
      }}
      style={{ color: "#00796b", fontWeight: 600, textDecoration: "underline" }}
    >
      {numeroPedido}
    </Link>
  );
};

// Número de factura como link: abre el PDF de remisión en otra pestaña
// (mismo comportamiento que en Clientes y Cartera).
const renderLinkFactura = (params) => {
  const factura = params.value;
  if (!factura) return "";

  const query = new URLSearchParams({ factura: String(factura), tipo: "normal", auto: "1" });
  if (params.row?.CLIENTE) query.set("cliente", String(params.row.CLIENTE));

  return (
    <Link
      href={`/start/facturas/?${query.toString()}`}
      target="_blank"
      rel="noopener noreferrer"
      title="Abrir PDF de remisión"
      onClick={(event) => event.stopPropagation()}
      style={{ color: "#00796b", fontWeight: 600, textDecoration: "underline" }}
    >
      {factura}
    </Link>
  );
};

const columns = [
  { field: "ARTICULO", headerName: "CÓDIGO", width: 130 },
  { field: "DESCRIPCION", headerName: "REFERENCIA", minWidth: 280, flex: 1 },
  { field: "SUBLINEA", headerName: "SUBLÍNEA", width: 180 },
  {
    field: "TOTAL_DISP",
    headerName: "DISPONIBLE MG",
    description: "Cantidad disponible según el sistema MG.",
    width: 130,
    valueFormatter: (value) => formatoNumero(value),
    type: "number",
  },
  {
    field: "EXIST_REAL",
    headerName: "EXISTENCIA REAL",
    description: "Existencia real reportada para el producto.",
    width: 130,
    valueFormatter: (value) => formatoNumero(value),
    type: "number",
  },
  {
    field: "PRECIO",
    headerName: "PRECIO UNITARIO",
    width: 130,
    valueFormatter: (value) => formatoNumero(value),
    type: "number",
  },
  {
    field: "PORC_IMPUESTO",
    headerName: "IVA (%)",
    width: 100,
    valueFormatter: (value) => formatoNumero(value, 0, 1),
    type: "number",
  },
  {
    field: "PRECIOMASIVA",
    headerName: "PRECIO MASIVO",
    description: "Precio registrado para ventas masivas.",
    width: 130,
    valueFormatter: (value) => formatoNumero(value),
    type: "number",
  },
  {
    field: "PORC_DCTO",
    headerName: "DESCUENTO (%)",
    description: "Porcentaje de descuento 1 registrado para el producto.",
    width: 100,
    type: "number",
    valueFormatter: (value) => formatoNumero(value, 0, 1),
  },
  {
    field: "UNIDAD_EMPAQUE",
    headerName: "UNIDAD EMPAQUE",
    description: "Unidad o presentación en la que se empaca el producto.",
    width: 150,
  },
];

const columnsP = [
  {
    field: "FECHA",
    headerName: "FECHA",
    width: 180,
    renderCell: (params) => fDate(params.value),
  },
  { field: "CLIENTE", headerName: "CLIENTE", width: 160 },
  {
    field: "PEDIDO",
    headerName: "PEDIDO",
    width: 130,
    renderCell: renderLinkPedido,
  },
  {
    field: "PED",
    headerName: "PED",
    width: 110,
    valueFormatter: (value) => {
      const ped = Number(value).toFixed(0);
      return `${parseFloat(ped).toLocaleString("es-CO", { useGrouping: "always" })}`;
    },
    type: "number",
  },
  {
    field: "DESP",
    headerName: "DESP",
    width: 120,
    valueFormatter: (value) => {
      const desp = Number(value).toFixed(0);
      return `${parseFloat(desp).toLocaleString("es-CO", { useGrouping: "always" })}`;
    },
    type: "number",
  },
  {
    field: "PEND",
    headerName: "PEND",
    width: 120,
    valueFormatter: (value) => {
      const pend = Number(value).toFixed(0);
      return `${parseFloat(pend).toLocaleString("es-CO", { useGrouping: "always" })}`;
    },
    type: "number",
  },
  { field: "ESTADO", headerName: "ESTADO", width: 140 },
  {
    field: "AUTORIZADO",
    headerName: "AUTORIZADO",
    width: 170,
    renderCell: (params) => {
      const AUTORIZADO = params.row.AUTORIZADO;
      const cellStyle = {
        color:
          AUTORIZADO === "APROBADO"
            ? "#008000"
            : AUTORIZADO === "RETENIDO"
            ? "#d32f2f"
            : "#000000",
        backgroundColor: "transparent",
        fontSize: "inherit",
        display: "flex",
        alignItems: "center",
        height: "100%",
      };
      return <Typography style={cellStyle}>{AUTORIZADO}</Typography>;
    },
  },
  { field: "VE", headerName: "VEND", width: 120, cellClassName: "autor-cell" },
];

const columnsF = [
  { field: "FACTURA", headerName: "FACTURA", width: 125, renderCell: renderLinkFactura },
  {
    field: "FECHA_DESPACHO",
    headerName: "FECHA",
    width: 150,
    renderCell: (params) => fDate(params.value),
  },
  { field: "ANULADA", headerName: "ANULADA", width: 125 },
  {
    field: "PRECIO_TOTAL",
    headerName: "VALOR FACT",
    width: 150,
    valueFormatter: (value) => {
      const precio = Number(value).toFixed(0);
      return `${parseFloat(precio).toLocaleString("es-CO", { useGrouping: "always" })}`;
    },
    type: "number",
  },
  {
    field: "PEDIDO",
    headerName: "PEDIDO",
    width: 125,
    renderCell: renderLinkPedido,
  },
  { field: "ARTICULO", headerName: "ARTÍCULO", width: 125 },
  {
    field: "DESCRIPCION",
    headerName: "DESCRIPCIÓN",
    width: 330,
    cellClassName: "texto-largo",
  },
  {
    field: "CANTIDAD",
    headerName: "CANT",
    width: 90,
    valueFormatter: (value) => {
      const cantidad = Number(value).toFixed(0);
      return `${parseFloat(cantidad).toLocaleString("es-CO", { useGrouping: "always" })}`;
    },
    type: "number",
  },
  {
    field: "PRECIO_UNITARIO",
    headerName: "PRECIO UNI.",
    width: 150,
    valueFormatter: (value) => {
      const precio = Number(value).toFixed(0);
      return `${parseFloat(precio).toLocaleString("es-CO", { useGrouping: "always" })}`;
    },
    type: "number",
  },
  {
    field: "PORCIVA",
    headerName: "IVA",
    width: 80,
    valueFormatter: (value) => {
      const iva = Number(value).toFixed(1);
      return `${parseFloat(iva).toLocaleString("es-CO", { useGrouping: "always" })}`;
    },
    type: "number",
  },
  {
    field: "PORDESC",
    headerName: "DESC",
    width: 90,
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
  {
    field: "TOTAL_MERCADERIA",
    headerName: "VALOR TOTAL",
    width: 160,
    valueFormatter: (value) => {
      const precio = Number(value).toFixed(0);
      return `${parseFloat(precio).toLocaleString("es-CO", { useGrouping: "always" })}`;
    },
    type: "number",
    cellClassName: "autor-cell",
  },
  { field: "IDRUTERO", headerName: "ID RUTERO", width: 125 },
  { field: "IDGUIA", headerName: "ID GUÍA", width: 110 },
  {
    field: "OBSERVACIONES",
    headerName: "OBSERVACIONES",
    width: 420,
    cellClassName: "texto-largo",
  },
  { field: "RUBRO1", headerName: "DOCS 2", width: 220, cellClassName: "texto-largo" },
];

const BuscarProductos = () => {
  const [value, setValue] = useState(0);
  const [pedidos, setPedidos] = useState([]);
  const [facturas, setFacturas] = useState([]);
  const [criterio, setCriterio] = useState("CODIGO");
  const [productos, setProductos] = useState([]);
  const [busquedaRealizada, setBusquedaRealizada] = useState(false);
  const [cargandoArticulos, setCargandoArticulos] = useState(false);
  const [cargandoPedidos, setCargandoPedidos] = useState(false);
  const [cargandoFacturas, setCargandoFacturas] = useState(false);
  const [errorConexionProductos, setErrorConexionProductos] = useState(false);
  const [errorConexionPedidos, setErrorConexionPedidos] = useState(false);
  const [errorConexionFacturas, setErrorConexionFacturas] = useState(false);
  const [valorBusqueda, setValorBusqueda] = useState("");
  const [seleccionarArticulo, setSeleccionarArticulo] = useState("");
  const [errorCriterio, setErrorCriterio] = useState(false);
  const [errorBusqueda, setErrorBusqueda] = useState(false);
  const theme = useTheme();
  const textFieldRef = useRef(null);
  const guardarRef = useRef(() => {});
  // Consultas en curso, para cancelarlas al cambiar de producto o salir
  const consultasRef = useRef({ pedidos: null, facturas: null });

  useEffect(() => {
    const consultas = consultasRef.current;
    return () => {
      consultas.pedidos?.abort();
      consultas.facturas?.abort();
    };
  }, []);

  // Guardar la búsqueda actual antes de abrir un pedido
  useEffect(() => {
    guardarEstadoBusqueda = () => {
      if (productos.length === 0) return; // nada que recordar
      const estado = {
        criterio, valorBusqueda, productos, seleccionarArticulo,
        value, pedidos, facturas, busquedaRealizada,
        // Lo que no alcanzó a cargar se pide de nuevo al volver
        faltan: [
          cargandoPedidos && "pedidos",
          cargandoFacturas && "facturas",
        ].filter(Boolean),
      };
      try {
        sessionStorage.setItem(CLAVE_ESTADO_BUSQUEDA, JSON.stringify(estado));
      } catch {
        // Si no cabe (muchas facturas), se guarda sin ellas
        try {
          sessionStorage.setItem(
            CLAVE_ESTADO_BUSQUEDA,
            JSON.stringify({
              ...estado,
              facturas: [],
              faltan: [...new Set([...estado.faltan, "facturas"])],
            }),
          );
        } catch {
          // Sin espacio: al volver se mostrará la búsqueda vacía
          sessionStorage.removeItem(CLAVE_ESTADO_BUSQUEDA);
        }
      }
    };
    guardarRef.current = guardarEstadoBusqueda;
    return () => {
      guardarEstadoBusqueda = () => {};
    };
  }, [criterio, valorBusqueda, productos, seleccionarArticulo, value, pedidos, facturas, busquedaRealizada, cargandoPedidos, cargandoFacturas]);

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
    escogerArticulo(null); // quita lo de la búsqueda anterior
    setBusquedaRealizada(true);
    setErrorConexionProductos(false); // reset antes de la búsqueda

    try {
      // Si es búsqueda por REFERENCIA, traemos todos y filtramos localmente
      if (criterio === "REFERENCIA") {
        const response = await fetch(
          "/api/productos/listar_solo_para_mg",
          {
            method: "GET",
            headers: { "Content-Type": "application/json" },
          },
        );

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
          ponerMarcaBusqueda();
          escogerArticulo(productosFiltrados[0]);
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
            confirmButtonColor: "#00796b",
            focusConfirm: true, // El foco inicial en "Confirmar"
            // Esto asegura que el Swal quede encima de los modales
            customClass: { container: "swal-top" },
          });
        }
      } else {
        const codigoBuscado = valorBusqueda.trim();
        let datos = [];

        // Conserva la consulta puntual y, si no encuentra el producto,
        // lo busca en el catálogo paginado de la base de datos.
        try {
          const response = await fetch(
            `/api/productos/${encodeURIComponent(codigoBuscado)}`,
            {
              method: "GET",
              headers: { "Content-Type": "application/json" },
            },
          );
          if (response.ok) datos = extraerProductos(await response.json());
        } catch (error) {
          console.warn("No respondió la búsqueda puntual de producto:", error);
        }

        if (datos.length === 0) {
          const params = new URLSearchParams({
            skip: "0",
            limit: "1000",
            search: codigoBuscado,
          });
          const respuestaCatalogo = await fetch(
            `/api/productos/listar_solo_para_mg/paginacion?${params}`,
            {
              method: "GET",
              headers: { "Content-Type": "application/json" },
            },
          );
          if (!respuestaCatalogo.ok) {
            throw new Error(`Error en la búsqueda (${respuestaCatalogo.status})`);
          }

          const catalogo = extraerProductos(await respuestaCatalogo.json());
          const coincidencia = catalogo.find(
            (producto) =>
              String(producto.ARTICULO || "").trim().toUpperCase() ===
              codigoBuscado.toUpperCase(),
          );
          if (coincidencia) datos = [coincidencia];
        }

        if (datos.length === 0) {
          setProductos([]);
          setSeleccionarArticulo("");
          setValue(0);
          Swal.fire({
            icon: "warning",
            title: "El código solicitado no existe.",
            text: "No encontramos ese código en el catálogo de productos.",
            confirmButtonColor: "#00796b",
            customClass: { container: "swal-top" },
          });
          return;
        }

        setProductos(datos);
        ponerMarcaBusqueda();
        escogerArticulo(datos[0]);
        setValue(0);
      }
    } catch (error) {
      setProductos([]);
      setErrorConexionProductos(true);
      Swal.fire({
        icon: "error",
        title: "❌ Error al cargar los artículos",
        text: "Por favor, revise su conexión e intente nuevamente.",
        confirmButtonColor: "#00796b",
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

  const handleChanges = (event, newValue) => {
    setValue(newValue);
  };

  const handleRowClick = (params) => {
    if (params.row.ARTICULO !== seleccionarArticulo?.ARTICULO) {
      escogerArticulo(params.row);
    }
  };

  // Pedidos o facturas de un producto. Si se escoge otro producto antes de que
  // responda, se cancela la consulta anterior para no mezclar datos.
  const cargarDetalle = async (tipo, codigo) => {
    const { guardar, setCargando, setError } =
      tipo === "pedidos"
        ? {
            guardar: setPedidos,
            setCargando: setCargandoPedidos,
            setError: setErrorConexionPedidos,
          }
        : {
            guardar: setFacturas,
            setCargando: setCargandoFacturas,
            setError: setErrorConexionFacturas,
          };

    consultasRef.current[tipo]?.abort();
    consultasRef.current[tipo] = null;
    guardar([]);
    setError(false);
    if (!codigo) {
      setCargando(false);
      return;
    }

    const consulta = new AbortController();
    consultasRef.current[tipo] = consulta;
    setCargando(true);
    try {
      const response = await fetch(
        `/api/productos/${tipo}/${encodeURIComponent(codigo)}`,
        { signal: consulta.signal },
      );
      if (response.ok) {
        const datos = await response.json();
        if (consultasRef.current[tipo] !== consulta) return;
        guardar(Array.isArray(datos) ? datos : []);
      } else if (response.status >= 500) {
        // El backend falla con algunos artículos (p. ej. sin pedidos):
        // se informa dentro de la tabla
        console.warn(`El servidor no pudo consultar ${tipo} (${response.status})`);
        if (consultasRef.current[tipo] === consulta) setError("servidor");
      } else if (response.status !== 404) {
        throw new Error(`Error en la solicitud: ${response.status}`);
      }
    } catch (error) {
      if (consulta.signal.aborted) return;
      // Sin ventana emergente (carga sola): el error se ve en la pestaña
      console.warn(`Error al cargar ${tipo}`, error);
      setError(true);
    } finally {
      if (consultasRef.current[tipo] === consulta) {
        consultasRef.current[tipo] = null;
        setCargando(false);
      }
    }
  };

  // Escoge el producto y carga de una vez sus pedidos y sus facturas
  const escogerArticulo = (articulo) => {
    setSeleccionarArticulo(articulo || "");
    cargarDetalle("pedidos", articulo?.ARTICULO);
    cargarDetalle("facturas", articulo?.ARTICULO);
  };

  // Al entrar a la pestaña ya están cargados; solo se reintenta si falló
  const reintentarSiFallo = (tipo, fallo) => {
    if (fallo) cargarDetalle(tipo, seleccionarArticulo?.ARTICULO);
  };

  const limpiarBusqueda = () => {
    setValorBusqueda("");
    setProductos([]);
    setBusquedaRealizada(false);
    escogerArticulo(null);
    setValue(0); // Reiniciar pestaña
  };

  const restaurarBusqueda = () => {
    const guardado = sessionStorage.getItem(CLAVE_ESTADO_BUSQUEDA);
    if (!guardado) {
      quitarMarcaBusqueda();
      return;
    }
    try {
      const estado = JSON.parse(guardado);
      setCriterio(estado.criterio || "CODIGO");
      setValorBusqueda(estado.valorBusqueda || "");
      setProductos(Array.isArray(estado.productos) ? estado.productos : []);
      setSeleccionarArticulo(estado.seleccionarArticulo || "");
      setPedidos(Array.isArray(estado.pedidos) ? estado.pedidos : []);
      setFacturas(Array.isArray(estado.facturas) ? estado.facturas : []);
      setBusquedaRealizada(Boolean(estado.busquedaRealizada));
      setValue(Number(estado.value) || 0);
      // Con espera: en desarrollo React monta la pantalla dos veces y la
      // primera vez cancelaría la consulta
      setTimeout(() => {
        (estado.faltan || []).forEach((tipo) =>
          cargarDetalle(tipo, estado.seleccionarArticulo?.ARTICULO),
        );
      }, 0);
    } catch {
      sessionStorage.removeItem(CLAVE_ESTADO_BUSQUEDA);
      quitarMarcaBusqueda();
    }
  };

  useEffect(() => {
    // Al entrar: si se vuelve a una búsqueda, queda como estaba
    if (hayMarcaBusqueda()) {
      if (primeraVez && seRecargoEstaPantalla()) quitarMarcaBusqueda();
      else restaurarBusqueda();
    }
    primeraVez = false;

    // Flechas del navegador sin salir de esta pantalla
    const alMoverHistorial = () => {
      if (!enBuscarProductos()) return;
      if (hayMarcaBusqueda()) {
        restaurarBusqueda();
      } else {
        guardarRef.current(); // por si luego le dan "adelante"
        limpiarBusqueda();
      }
    };
    // Al irse a otra pantalla por el menú también se recuerda
    const alSalir = () => guardarRef.current();
    // "Buscar por Código/Referencia" del menú estando ya aquí: Next no vuelve a
    // montar la pantalla, así que se deja vacía a mano
    const alTocarMenu = (event) => {
      const enlace = event.target.closest?.('a[href^="/start/buscarProd"]');
      if (!enlace || event.ctrlKey || event.metaKey || event.shiftKey) return;
      guardarRef.current();
      limpiarBusqueda();
    };
    document.addEventListener("click", alTocarMenu, true);
    window.addEventListener("popstate", alMoverHistorial);
    window.addEventListener("pagehide", alSalir);
    return () => {
      document.removeEventListener("click", alTocarMenu, true);
      window.removeEventListener("popstate", alMoverHistorial);
      window.removeEventListener("pagehide", alSalir);
      alSalir();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const tituloPestana = (nombre, cargando, error, cantidad) =>
    `${nombre}: ${cargando ? "..." : error === true ? "error" : cantidad}`;

  return (
    <>
      <Banner />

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
                        label="Criterio de búsqueda"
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
                      gap: 1,
                      width: "100%",
                    }}
                  >
                    <TextField
                      inputRef={textFieldRef}
                      size="small"
                      label={
                        criterio === "CODIGO"
                          ? "Código del producto"
                          : "Referencia del producto"
                      }
                      placeholder={
                        criterio === "CODIGO" ? "Ej.: ABR002" : "Ej.: lija de agua"
                      }
                      value={valorBusqueda}
                      onChange={handleValorChange}
                      onKeyDown={handleKeyPress}
                      error={errorBusqueda}
                      helperText={
                        errorBusqueda ? "Este valor es requerido" : ""
                      }
                      fullWidth
                      sx={{ minWidth: { xs: "100%", sm: 240 }, flex: 1 }}
                      slotProps={{
                        input: {
                          endAdornment: (
                            <>
                              {valorBusqueda && (
                                <InputAdornment position="end">
                                  <IconButton
                                    aria-label="Limpiar búsqueda"
                                    onClick={() => {
                                      limpiarBusqueda();
                                      quitarMarcaBusqueda();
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
                    <Button
                      title="Buscar producto"
                      aria-label="Buscar producto"
                      onClick={consultarArticulo}
                      disabled={cargandoArticulos}
                      variant="contained"
                      startIcon={<SearchIcon />}
                      sx={{
                        minWidth: { xs: "100%", sm: "auto" },
                      }}
                    >
                      Buscar
                    </Button>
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
                  <h3
                    style={{
                      margin: 0,
                      color: "#00796b",
                      overflowWrap: "anywhere",
                    }}
                  >
                    {seleccionarArticulo?.ARTICULO ? (
                      `${seleccionarArticulo.ARTICULO} - ${seleccionarArticulo.DESCRIPCION || ""}`
                    ) : (
                      <span style={{ color: "#666", fontSize: "0.9rem" }}>
                        Selecciona un producto para ver sus detalles
                      </span>
                    )}
                  </h3>
                </Box>

                {/* Botón de Excel */}
                <Box
                  sx={{
                    display: "flex",
                    justifyContent: { xs: "center", sm: "flex-end" },
                    width: { xs: "100%", sm: "auto" }, // centrado en móviles
                  }}
                >
                  <Tooltip
                    title={`Exportar los ${productos.length} productos encontrados`}
                    arrow
                  >
                    <span>
                      <BotonExcel datos={productos} />
                    </span>
                  </Tooltip>
                </Box>
              </Box>
            </Box>

            {/* ---------------------------------------------------------------------------------------------------------------------------------------------- */}
            {/* PARTE DE ABAJO. LA TABLA */}

            <Grid sx={{ width: "100%" }}>
              <Box sx={{ width: "100%" }}>
                <Box
                  sx={{
                    borderBottom: 1,
                    borderColor: "divider",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 2,
                  }}
                >
                  <Tabs
                    value={value}
                    onChange={handleChanges}
                    variant="scrollable"
                    scrollButtons="auto"
                    aria-label="scrollable tabs"
                  >
                    <Tab
                      label="Artículos"
                      {...a11yProps(0)}
                    />
                    <Tab
                      label={tituloPestana("Pedidos", cargandoPedidos, errorConexionPedidos, pedidos.length)}
                      {...a11yProps(1)}
                      onClick={() => reintentarSiFallo("pedidos", errorConexionPedidos)}
                    />
                    <Tab
                      label={tituloPestana("Facturas", cargandoFacturas, errorConexionFacturas, facturas.length)}
                      {...a11yProps(2)}
                      onClick={() => reintentarSiFallo("facturas", errorConexionFacturas)}
                    />
                  </Tabs>
                  <Typography
                    variant="body2"
                    sx={{
                      color: "text.secondary",
                      px: 1,
                      whiteSpace: "nowrap"
                    }}>
                    {productos.length} {productos.length === 1 ? "producto" : "productos"}
                  </Typography>
                </Box>

                <CustomTabPanel
                  component={Box}
                  value={value}
                  index={0}
                  dir={theme.direction}
                >
                  {cargandoArticulos ? (
                    <Box sx={{ width: "100%" }}>
                      <LinearProgress />
                    </Box>
                  ) : (
                    <DataGrid
                      recordarComo="productos"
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
                        minHeight: 460,
                        "& .MuiDataGrid-columnHeaders": {
                          backgroundColor: "background.paper",
                        },
                        "& .MuiDataGrid-columnHeaderTitle": {
                          fontWeight: "bold",
                        },
                        "& .MuiDataGrid-row:hover": {
                          backgroundColor: "action.hover",
                        },
                        "& .MuiDataGrid-row.producto-seleccionado": {
                          backgroundColor: "action.selected",
                        },
                      }}
                      getRowClassName={(params) =>
                        params.id === seleccionarArticulo?.ARTICULO
                          ? "producto-seleccionado"
                          : ""
                      }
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
                              <h2>
                                {busquedaRealizada
                                  ? "No se encontraron productos para esta búsqueda."
                                  : "Busca por código o referencia para ver productos."}
                              </h2>
                            </Box>
                          ),
                      }}
                    />
                  )}
                </CustomTabPanel>

                <CustomTabPanel
                  component={Box}
                  value={value}
                  index={1}
                  dir={theme.direction}
                >
                  {cargandoPedidos ? (
                    <Box sx={{ width: "100%" }}>
                      <LinearProgress />
                    </Box>
                  ) : (
                    <DataGrid
                      recordarComo="pedidos"
                      rows={conIdFila(ordenarPorFechaDesc(pedidos, "FECHA"), "PEDIDO")}
                      columns={columnsP}
                      getRowId={idFila}
                      pageSizeOptions={[12, 20, 30]}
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
                          errorConexionPedidos ? (
                            <Box
                              sx={{
                                height: "100%",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                fontSize: "1rem",
                                // 5xx del backend (falla con artículos sin pedidos):
                                // se muestra como resultado vacío, en gris
                                color:
                                  errorConexionPedidos === "servidor"
                                    ? "#808080"
                                    : "#d32f2f",
                              }}
                            >
                              {errorConexionPedidos === "servidor"
                                ? "No se encontraron pedidos para este artículo."
                                : "Error de conexión. No se cargaron los pedidos."}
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
                              <h2>No hay pedidos para este artículo.</h2>
                            </Box>
                          ),
                      }}
                    />
                  )}
                </CustomTabPanel>

                <CustomTabPanel
                  component={Box}
                  value={value}
                  index={2}
                  dir={theme.direction}
                >
                  {cargandoFacturas ? (
                    <Box sx={{ width: "100%" }}>
                      <LinearProgress />
                    </Box>
                  ) : (
                    <DataGrid
                      recordarComo="facturas"
                      rows={conIdFila(ordenarPorFechaDesc(facturas, "FECHA_DESPACHO"), "FACTURA")}
                      columns={columnsF}
                      // Cada columna con su ancho (si no cabe, barra hacia la
                      // derecha): números, códigos y fechas en un solo renglón.
                      // Solo descripción y observaciones pasan a otro renglón.
                      ajustarColumnas={false}
                      getRowHeight={() => "auto"}
                      initialState={{
                        pagination: {
                          paginationModel: { page: 0, pageSize: 12 },
                        },
                      }}
                      pageSizeOptions={[12, 20, 30]}
                      getRowId={idFila}
                      sx={{
                        "& .MuiDataGrid-columnHeaderTitle": {
                          fontWeight: "bold",
                        },
                        "& .MuiDataGrid-cell": {
                          whiteSpace: "nowrap",
                          py: "6px",
                          display: "flex",
                          alignItems: "center",
                        },
                        "& .MuiDataGrid-cell.texto-largo": {
                          whiteSpace: "normal",
                          lineHeight: 1.3,
                        },
                      }}
                      slots={{
                        noRowsOverlay: () =>
                          errorConexionFacturas ? (
                            <Box
                              sx={{
                                height: "100%",
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "center",
                                fontSize: "1rem",
                                // 5xx del backend (falla con artículos sin facturas):
                                // se muestra como resultado vacío, en gris
                                color:
                                  errorConexionFacturas === "servidor"
                                    ? "#808080"
                                    : "#d32f2f",
                              }}
                            >
                              {errorConexionFacturas === "servidor"
                                ? "No se encontraron facturas para este artículo."
                                : "Error de conexión. No se cargaron las facturas."}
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
                              <h2>No hay facturas para este artículo.</h2>
                            </Box>
                          ),
                      }}
                    />
                  )}
                </CustomTabPanel>
              </Box>
            </Grid>
          </Grid>
        </Box>
      </Box>
    </>
  );
};

export default BuscarProductos;
