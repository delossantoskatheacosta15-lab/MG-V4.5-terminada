"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/authContext";
import PropTypes from "prop-types";
import { Conexion } from "@/conexion";
import Grid from "@mui/material/Grid";
import { useEffect, useState } from "react";
//import { useAuth } from "@/context/authContext";
import Banner from "@/app/components/banner/Banner";
import PedidosGrid from "@/app/components/pedidosGrid/PedidosGrid";
import FacturasGrid from "@/app/components/facturasGrid/FacturasGrid";
import CarteraGrid from "@/app/components/carteraGrid/CarteraGrid";
import ResumenCartera from "@/app/components/resumenCartera/ResumenCartera";
import {
  Box,
  Tabs,
  Tab,
  Typography,
  TextField,
  Button,
  useMediaQuery,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  CircularProgress,
  TablePagination,
  IconButton,
} from "@mui/material";

// Importaciones de Material-UI Icons
import BusinessIcon from "@mui/icons-material/Business";
import EmailIcon from "@mui/icons-material/Email";
import EmojiPeopleIcon from "@mui/icons-material/EmojiPeople";
import LocationOnIcon from "@mui/icons-material/LocationOn";
import MapIcon from "@mui/icons-material/Map";
import PhoneIcon from "@mui/icons-material/Phone";
import SmartphoneIcon from "@mui/icons-material/Smartphone";
import CloseIcon from "@mui/icons-material/Close";
import Swal from "sweetalert2";
import AddIcon from "@mui/icons-material/Add";
import SearchIcon from "@mui/icons-material/Search";
import PortraitOutlinedIcon from "@mui/icons-material/PortraitOutlined";
import { Stack } from "@mui/system";
import RequestQuoteIcon from "@mui/icons-material/RequestQuote";
import ShoppingCartIcon from "@mui/icons-material/ShoppingCart";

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

const ClientesTemp = () => {
  const router = useRouter();
  const { setPedido } = useAuth();
  //const { cliente } = useAuth();
  const [selectedRows] = useState([]);
  const [value, setValue] = useState(0); // Por defecto mostrar la pestaña de búsqueda
  const [cartera, setCartera] = useState([]);
  const [pedidos, setPedidos] = useState([]);
  const [facturas, setFacturas] = useState([]);
  const [errorFacturas, setErrorFacturas] = useState("");
  const [cargando, setCargando] = useState(false);
  const [errorCarga, setErrorCarga] = useState(false);
  const [errorPedidos, setErrorPedidos] = useState("");
  const [clienteT, setClienteT] = useState(null);
  const isSmallScreen = useMediaQuery("(max-width: 600px)");
  const rows = isSmallScreen ? 4 : 2;

  // Estados para la búsqueda
  const [searchTerm, setSearchTerm] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState(null);
  const [searchPage, setSearchPage] = useState(0);
  const [searchRowsPerPage, setSearchRowsPerPage] = useState(20);
  const [totalCount, setTotalCount] = useState(0);

  const handleChange = (e, newValue) => {
    setValue(newValue);
  };

  /* ESTE BLOQUE ES PARA EL BOTON QUE LIMPIA EL LOCALSTORAGE Y PODER CARGAR UN NUEVO CLIENTE EN 'crearCotizacion' */
  const handleCrearCotizacion = () => {
    // Limpia datos previos si existen
    localStorage.removeItem("cotizacionTemp");
    localStorage.removeItem("selectedArticles");
    localStorage.removeItem("cotizacionEnEdicion");
    // Asegúrate de guardar el cliente actual
    if (clienteT) {
      localStorage.setItem("clienteTemp", JSON.stringify([clienteT]));
    }
    // Redirige a la creación de cotización
    router.push("/start/cotizaciones/crearCotizacion");
  };

  console.log("🚀 Cliente seleccionado en ClientesTemp:", clienteT);

  /* ESTE BLOQUE ES PARA EL BOTON QUE LIMPIA EL LOCALSTORAGE Y PODER CARGAR UN NUEVO CLIENTE EN 'crearPedido' */
  const handleCrearPedido = () => {
    // Limpia datos previos si existen
    localStorage.removeItem("cotizacionTemp");
    localStorage.removeItem("selectedArticles");
    localStorage.removeItem("cotizacionEnEdicion");
    // Asegúrate de guardar el cliente actual
    if (clienteT) {
      localStorage.setItem("clienteTemp", JSON.stringify([clienteT]));
    }
    // Redirige a la creación de pedido
    router.push("/start/pedidos/crearPedido");
  };

  const handleAbrirPedido = (pedido) => {
    const pedidoId = pedido?.PEDIDO?.toString();
    if (pedidoId == null || pedidoId === "") return;

    const pedidoCompleto = { ...pedido };
    localStorage.setItem("pedidoTemp", JSON.stringify([pedidoCompleto]));
    setPedido([pedidoCompleto]);

    const params = new URLSearchParams({
      pedidoId,
      from: "clientes",
      filtro: "NIT",
      busqueda: String(clienteT?.CLIENTE || ""),
    });
    router.push(`/start/pedidos/pedidosC?${params.toString()}`);
  };

  /* LIMPIA EL LOCALSTORAGE CON EL BOTON CERRAR PARA QUE NO LO VUELVA A CARGAR EN OTRO LADO */
  const handleCerrar = () => {
    // Limpia datos previos si existen
    localStorage.removeItem("clienteTemp");
    // Redirige a clientes
    router.push("/start/clientes");
  };

  /* Función para buscar clientes */
  const buscarClientes = async (
    termino,
    skip = 0,
    limit = searchRowsPerPage,
  ) => {
    if (!termino || termino.length < 2) {
      setSearchResults([]);
      setTotalCount(0);
      return;
    }

    setSearchLoading(true);
    setSearchError(null);
    try {
      const params = new URLSearchParams({
        skip: skip.toString(),
        limit: limit.toString(),
        search: termino,
      });
      const response = await fetch(
        `${Conexion.url}/clientes/listar/paginacion?${params}`,
      );
      if (!response.ok) {
        throw new Error(`Error ${response.status}: ${response.statusText}`);
      }
      const data = await response.json();
      // Ajusta según la estructura real de tu API
      if (Array.isArray(data)) {
        setSearchResults(data);
        setTotalCount(data.length);
      } else if (data.data && typeof data.total === "number") {
        setSearchResults(data.data);
        setTotalCount(data.total);
      } else {
        setSearchResults([]);
        setTotalCount(0);
      }
    } catch (err) {
      setSearchError(err.message);
      setSearchResults([]);
      setTotalCount(0);
    } finally {
      setSearchLoading(false);
    }
  };

  /* Maneja el evento de presionar Enter en el campo de búsqueda */
  const handleSearchKeyPress = (e) => {
    if (e.key === "Enter") {
      setSearchPage(0);
      buscarClientes(searchTerm, 0, searchRowsPerPage);
      // Opcional: cambiar a la pestaña de búsqueda si no está activa
      if (value !== 0) setValue(0);
    }
  };

  /* Cambio de página en los resultados */
  const handleSearchPageChange = (event, newPage) => {
    setSearchPage(newPage);
    const newSkip = newPage * searchRowsPerPage;
    buscarClientes(searchTerm, newSkip, searchRowsPerPage);
  };

  const handleSearchRowsPerPageChange = (event) => {
    const newRowsPerPage = parseInt(event.target.value, 10);
    setSearchRowsPerPage(newRowsPerPage);
    setSearchPage(0);
    buscarClientes(searchTerm, 0, newRowsPerPage);
  };

  /* Selección de un cliente desde los resultados */
  const handleSeleccionarCliente = (cliente) => {
    setClienteT(cliente);
    localStorage.setItem("clienteTemp", JSON.stringify([cliente]));
    setValue(1); // Mostrar primero el detalle del cliente
    // Limpiar datos anteriores para que se recarguen al cambiar de pestaña
    setPedidos([]);
    setFacturas([]);
    setErrorFacturas("");
    setCartera([]);
    setErrorCarga(false);
    setErrorPedidos("");
  };

  // ========== Funciones para obtener datos de pedidos, facturas y cartera ==========
  const ConseguirPedidos = async (clienteT) => {
    try {
      setErrorCarga(false);
      setErrorPedidos("");
      // Pendientes + facturados (ruta propia: src/app/api/clientes/pedidos_todos)
      let response = await fetch(
        `/api/clientes/pedidos_todos/?cliente=${encodeURIComponent(clienteT.CLIENTE)}`,
        { method: "GET", headers: { "Content-Type": "application/json" } },
      );
      if (response.status >= 500) {
        const params = new URLSearchParams({
          skip: "0",
          limit: "1000",
          search: String(clienteT.CLIENTE),
        });
        response = await fetch(`/api/pedidos/listar_paginacion/?${params}`, {
          method: "GET",
          headers: { "Content-Type": "application/json" },
          cache: "no-store",
        });
      }
      if (!response.ok) {
        if (response.status === 404) return [];
        const respuestaError = await response.text();
        let detalle = "";

        try {
          const errorApi = JSON.parse(respuestaError);
          detalle = errorApi.detail || errorApi.error || errorApi.message || "";
        } catch {
          // Se conserva el estado HTTP cuando el backend responde texto o HTML.
        }

        throw new Error(
          `Error HTTP ${response.status} al cargar pedidos${
            detalle ? `: ${detalle}` : ""
          }`,
        );
      }
      const datos = await response.json();
      if (!Array.isArray(datos)) {
        throw new Error("La API de pedidos devolvió un formato inesperado");
      }
      return datos.filter(
        (pedido) =>
          String(pedido.CLIENTE).trim() === String(clienteT.CLIENTE).trim(),
      );
    } catch (error) {
      setErrorCarga(true);
      setErrorPedidos(error.message || "No se pudieron cargar los pedidos");
      Swal.fire({
        title: "❌ Error al cargar los datos",
        text: "Por favor, revise su conexión e intente nuevamente.",
        icon: "error",
        confirmButtonColor: "#00796b",
        focusConfirm: true,
      });
      return [];
    }
  };

  const ConseguirFacturas = async (clienteT) => {
    try {
      setErrorFacturas("");
      const response = await fetch(
        `/api/clientes/facturas/${encodeURIComponent(clienteT.CLIENTE)}`,
        { method: "GET", headers: { "Content-Type": "application/json" } },
      );
      if (!response.ok) {
        // El backend responde 500 (o 404) cuando el cliente no tiene
        // facturas: se muestra la tabla vacía en vez de un error
        if (response.status === 404 || response.status === 500) return [];
        throw new Error(`Error HTTP ${response.status} al cargar facturas`);
      }
      const datos = await response.json();
      if (!Array.isArray(datos)) {
        throw new Error("El servidor devolvió un formato de facturas no válido");
      }
      return datos;
    } catch (error) {
      setErrorFacturas(error.message || "No fue posible cargar las facturas.");
      return [];
    }
  };

  const ConseguirCarteras = async (clienteT) => {
    // No hay documentos pendientes que listar cuando el saldo maestro es cero.
    // El endpoint de cartera devuelve HTTP 500 para algunos clientes sin movimientos.
    if (Number(clienteT?.SALDO) === 0) {
      setErrorCarga(false);
      return [];
    }

    try {
      const response = await fetch(
        `/api/clientes/cartera/${clienteT.CLIENTE}`,
        { method: "GET", headers: { "Content-Type": "application/json" } },
      );
      if (!response.ok) {
        if (response.status === 404) return [];
        throw new Error(`Error HTTP ${response.status} al cargar cartera`);
      }
      setErrorCarga(false);
      return response.json();
    } catch {
      setErrorCarga(true);
      Swal.fire({
        title: "❌ Error al cargar los datos",
        text: "Por favor, revise su conexión e intente nuevamente.",
        icon: "error",
        confirmButtonColor: "#00796b",
        focusConfirm: true,
      });
      return [];
    }
  };

  const obtenerPedidos = async () => {
    const datos = await ConseguirPedidos(clienteT);
    if (datos) {
      setPedidos(datos);
    } else {
      setPedidos([]);
    }
  };

  const obtenerFacturas = async () => {
    const datos = await ConseguirFacturas(clienteT);
    if (datos) {
      setFacturas(datos);
    } else {
      setFacturas([]);
    }
  };

  const obtenerCarteras = async () => {
    const datos = await ConseguirCarteras(clienteT);
    if (datos) {
      setCartera(datos);
    } else {
      setCartera([]);
    }
  };

  // Carga de datos según la pestaña seleccionada
  useEffect(() => {
    const cargarDatos = async () => {
      if (!clienteT) return;
      setCargando(true);
      try {
        switch (value) {
          case 2: // Pedidos
            await obtenerPedidos();
            break;
          case 3: // Facturas
            await obtenerFacturas();
            break;
          case 4: // Detalle Cartera
            await obtenerCarteras();
            break;
          case 5: // Resumen Cartera (depende de cartera)
            if (cartera.length === 0) await obtenerCarteras();
            break;
          default:
            break;
        }
      } catch (error) {
        console.error("Error al cargar datos:", error);
      } finally {
        setCargando(false);
      }
    };

    cargarDatos();
  }, [value, clienteT]);

  // Abrir un cliente desde un link: /start/clientes/clientesTemp/?cliente=<código>
  // (p. ej. desde el número de cliente en la pantalla del pedido).
  useEffect(() => {
    const codigo = new URLSearchParams(window.location.search).get("cliente")?.trim();
    if (!codigo) return;

    const controller = new AbortController();
    (async () => {
      try {
        const res = await fetch(
          `${Conexion.url}/clientes/listar/${encodeURIComponent(codigo)}`,
          { signal: controller.signal, cache: "no-store" },
        );
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        const cliente = Array.isArray(data) ? data[0] : data;
        if (!cliente || cliente.CLIENTE == null) throw new Error("Cliente no encontrado");

        localStorage.setItem("clienteTemp", JSON.stringify([cliente]));
        setClienteT(cliente);
        setValue(1); // Mostrar el detalle del cliente
      } catch (error) {
        if (controller.signal.aborted) return;
        console.warn("No se pudo abrir el cliente desde el link:", error.message);
        Swal.fire({
          icon: "error",
          title: "Cliente no encontrado",
          text: `No se pudo cargar la información del cliente ${codigo}.`,
          confirmButtonColor: "#00796b",
        });
      }
    })();
    return () => controller.abort();
  }, []);

  // Recuperar cliente de localStorage al montar
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("cliente")) return; // lo carga el efecto anterior
    const clienteGuardado = localStorage.getItem("clienteTemp");
    if (!clienteGuardado) return;

    try {
      const clienteParseado = JSON.parse(clienteGuardado);
      const cliente = Array.isArray(clienteParseado)
        ? clienteParseado[0]
        : null;

      if (!cliente || typeof cliente !== "object" || cliente.CLIENTE == null) {
        throw new Error("El cliente guardado no es válido");
      }

      setClienteT(cliente);
      const pestanaSolicitada = new URLSearchParams(window.location.search).get("tab");
      setValue(pestanaSolicitada === "pedidos" ? 2 : 1);
    } catch {
      localStorage.removeItem("clienteTemp");
      setClienteT(null);
      setValue(0);
    }
  }, []);

  return (
    <>
      <Banner />

      <Box className="container">
        <Box
          sx={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            gap: 1,
            p: 2,
          }}
        >
          {/* CABECERA: título + buscador + botones */}
          <Stack
            direction={{ xs: "column", sm: "row" }}
            spacing={2}
            sx={{
              justifyContent: "space-between",
              alignItems: { xs: "stretch", sm: "center" },
              width: { xs: "100%", md: "80%" },
              mb: 2
            }}>
            {/* Grupo izquierdo: título + buscador */}
            <Stack
              direction={{ xs: "column", sm: "row" }}
              spacing={2}
              sx={{
                alignItems: "center",
                flex: { sm: "1 1 auto" }
              }}>
              <Typography component="h1" sx={{ fontWeight: 700, fontSize: "1rem" }}>
                CLIENTES
              </Typography>

              <TextField
                placeholder="Buscar por NIT o nombre (mín. 2 caracteres)"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                onKeyPress={handleSearchKeyPress}
                disabled={searchLoading}
                sx={{
                  width: { xs: "100%", sm: 280, md: 320 },
                  "& .MuiOutlinedInput-root": {
                    borderRadius: 3,
                    backgroundColor: "#f9f9f9",
                    transition: "all 0.2s",
                    "& fieldset": { borderColor: "rgba(0,0,0,0.12)" },
                    "&:hover fieldset": { borderColor: "primary.main" },
                    "&.Mui-focused": {
                      backgroundColor: "#fff",
                      boxShadow: "0 2px 8px rgba(0,0,0,0.08)",
                      "& fieldset": {
                        borderColor: "primary.main",
                        borderWidth: 2,
                      },
                    },
                  },
                  "& .MuiInputBase-input": { py: 1.5, fontSize: "1rem" },
                }}
                slotProps={{
                  input: {
                    startAdornment: <SearchIcon />,
                    endAdornment: (
                      <>
                        {searchTerm && !searchLoading && (
                          <IconButton
                            size="small"
                            onClick={() => setSearchTerm("")}
                            edge="end"
                          >
                            <CloseIcon fontSize="small" />
                          </IconButton>
                        )}
                        {searchLoading && <CircularProgress size={20} />}
                      </>
                    ),
                  }
                }}
              />
            </Stack>

            {/* Botones condicionales, empujados a la derecha */}
            {clienteT && (
              <Stack
                direction="row"
                spacing={1}
                sx={{ marginLeft: { sm: "auto" }, flexShrink: 0 }}
              >
                <Button
                  variant="contained"
                  color="azul"
                  disabled={cargando}
                  startIcon={<RequestQuoteIcon />}
                  onClick={handleCrearCotizacion}
                >
                  Cotización
                </Button>
                <Button
                  variant="contained"
                  disabled={cargando}
                  startIcon={<ShoppingCartIcon />}
                  onClick={handleCrearPedido}
                >
                  Pedido
                </Button>
                <Button
                  variant="contained"
                  color="error"
                  disabled={cargando}
                  startIcon={<CloseIcon />}
                  onClick={handleCerrar}
                >
                  Cerrar
                </Button>
              </Stack>
            )}
          </Stack>

          {/* Panel con NIT y Nombre del cliente (solo si hay cliente) */}
          {clienteT && (
            <Box sx={{ width: { xs: "100%", md: "80%" } }}>
              <Paper elevation={3} sx={{ p: 2, boxShadow: 4 }}>
                <Grid container spacing={2} sx={{
                  alignItems: "center"
                }}>
                  <Grid size={{ xs: 12, md: 4 }}>
                    <Box
                      sx={{
                        display: "flex",
                        alignItems: "center"
                      }}>
                      <Typography
                        variant="h6"
                        sx={{ wordBreak: "break-word", color: "#d32f2f" }}
                      >
                        <strong>Nit:</strong> {clienteT.CLIENTE || ""}
                      </Typography>
                    </Box>
                  </Grid>
                  <Grid size={{ xs: 12, md: 8 }}>
                    <Box
                      sx={{
                        display: "flex",
                        justifyContent: "flex-end",
                        width: "100%",
                      }}
                    >
                      <Typography
                        variant="h6"
                        sx={{
                          fontSize: 20,
                          color: "#d32f2f",
                          fontWeight: "bold",
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          textAlign: "right",
                          width: "100%",
                        }}
                        title={clienteT?.NOMBREALIAS || ""}
                      >
                        {clienteT?.NOMBREALIAS || ""}
                      </Typography>
                    </Box>
                  </Grid>
                </Grid>
              </Paper>
            </Box>
          )}

          {/* TABS */}
          <Box sx={{ width: { xs: "100%", md: "80%" } }}>
            <Tabs
              value={value}
              onChange={handleChange}
              variant="scrollable"
              scrollButtons="auto"
              aria-label="Información del cliente"
            >
              <Tab
                icon={<PortraitOutlinedIcon />}
                aria-label="Buscador"
                {...a11yProps(0)}
              />
              <Tab label="Detalles cliente" {...a11yProps(1)} />
              <Tab label="Pedidos" {...a11yProps(2)} />
              <Tab label="Facturas" {...a11yProps(3)} />
              <Tab label="Detalle Cartera" {...a11yProps(4)} />
              <Tab label="Resumen Cartera" {...a11yProps(5)} />
            </Tabs>

            {/* Pestaña Buscador (índice 0) */}
            <CustomTabPanel value={value} index={0}>
              {searchError && (
                <Typography color="error" sx={{ mt: 2 }}>
                  Error: {searchError}
                </Typography>
              )}
              {searchResults.length > 0 ? (
                <Paper sx={{ mt: 2, overflowX: "auto" }}>
                  <TableContainer>
                    <Table size="small">
                      <TableHead>
                        <TableRow>
                          <TableCell>NIT</TableCell>
                          <TableCell>Nombre / Razón Social</TableCell>
                          <TableCell>Ciudad</TableCell>
                          <TableCell>Teléfono</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {searchResults.map((cliente) => (
                          <TableRow
                            key={cliente.CLIENTE}
                            hover
                            onClick={() => handleSeleccionarCliente(cliente)}
                            style={{ cursor: "pointer" }}
                          >
                            <TableCell>{cliente.CLIENTE}</TableCell>
                            <TableCell>{cliente.NOMBREALIAS}</TableCell>
                            <TableCell>{cliente.CIUDAD}</TableCell>
                            <TableCell>{cliente.TELEFONO1}</TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                  <TablePagination
                    rowsPerPageOptions={[10, 20, 50, 100]}
                    component="div"
                    count={totalCount}
                    rowsPerPage={searchRowsPerPage}
                    page={searchPage}
                    onPageChange={handleSearchPageChange}
                    onRowsPerPageChange={handleSearchRowsPerPageChange}
                    labelRowsPerPage="Filas por página"
                  />
                </Paper>
              ) : searchTerm.length >= 2 && !searchLoading ? (
                <Typography sx={{ mt: 4, textAlign: "center" }}>
                  No se encontraron clientes.
                </Typography>
              ) : null}
            </CustomTabPanel>

            {/* Pestaña Detalles cliente (índice 1) */}
            <CustomTabPanel value={value} index={1}>
              {clienteT ? (
                <Box sx={{ width: "100%" }}>
                  <Paper elevation={3} sx={{ p: 2, gap: 2, boxShadow: 4 }}>
                    <Grid container spacing={2}>
                      {/* Razón Social */}
                      <Grid size={{ xs: 12 }}>
                        <Box
                          sx={{
                            display: "flex",
                            alignItems: "center"
                          }}>
                          <Typography
                            variant="body1"
                            sx={{ wordBreak: "break-word" }}
                          >
                            <strong>Razón Social:</strong>{" "}
                            {clienteT.NOMBREALIAS || ""}
                          </Typography>
                        </Box>
                      </Grid>

                      {/* Email, Teléfono, Celular */}
                      <Grid size={{ xs: 12, sm: 6 }}>
                        <Box
                          sx={{
                            display: "flex",
                            alignItems: "center"
                          }}>
                          <EmailIcon
                            sx={{
                              mr: 0.5,
                              fontSize: "1.1rem",
                              color: "action.active",
                            }}
                          />
                          <Typography variant="body1">
                            {clienteT.E_MAIL || ""}
                          </Typography>
                        </Box>
                      </Grid>
                      <Grid size={{ xs: 12, sm: 3 }}>
                        <Box
                          sx={{
                            display: "flex",
                            alignItems: "center"
                          }}>
                          <PhoneIcon
                            sx={{
                              mr: 0.5,
                              fontSize: "1.1rem",
                              color: "action.active",
                            }}
                          />
                          <Typography variant="body1">
                            {clienteT.TELEFONO1 || ""}
                          </Typography>
                        </Box>
                      </Grid>
                      <Grid size={{ xs: 12, sm: 3 }}>
                        <Box
                          sx={{
                            display: "flex",
                            alignItems: "center"
                          }}>
                          <SmartphoneIcon
                            sx={{
                              mr: 0.5,
                              fontSize: "1.1rem",
                              color: "action.active",
                            }}
                          />
                          <Typography variant="body1">
                            {clienteT.TELEFONO1 || ""}
                          </Typography>
                        </Box>
                      </Grid>

                      {/* Dirección, Ciudad, Departamento */}
                      <Grid size={{ xs: 12, sm: 6 }}>
                        <Box
                          sx={{
                            display: "flex",
                            alignItems: "center"
                          }}>
                          <LocationOnIcon
                            sx={{
                              mr: 0.5,
                              fontSize: "1.1rem",
                              color: "action.active",
                            }}
                          />
                          <Typography variant="body1">
                            {clienteT.DIRECCION || ""}
                          </Typography>
                        </Box>
                      </Grid>
                      <Grid size={{ xs: 12, sm: 3 }}>
                        <Box
                          sx={{
                            display: "flex",
                            alignItems: "center"
                          }}>
                          <BusinessIcon
                            sx={{
                              mr: 0.5,
                              fontSize: "1.1rem",
                              color: "action.active",
                            }}
                          />
                          <Typography variant="body1">
                            {clienteT.CIUDAD || ""}
                          </Typography>
                        </Box>
                      </Grid>
                      <Grid size={{ xs: 12, sm: 3 }}>
                        <Box
                          sx={{
                            display: "flex",
                            alignItems: "center"
                          }}>
                          <MapIcon
                            sx={{
                              mr: 0.5,
                              fontSize: "1.1rem",
                              color: "action.active",
                            }}
                          />
                          <Typography variant="body1">
                            {clienteT.DEPARTAMENTO || ""}
                          </Typography>
                        </Box>
                      </Grid>

                      {/* Vendedor y Por Facturar */}
                      <Grid size={{ xs: 12, sm: 6 }}>
                        <Box
                          sx={{
                            display: "flex",
                            alignItems: "center"
                          }}>
                          <EmojiPeopleIcon
                            sx={{
                              mr: 0.5,
                              fontSize: "1.1rem",
                              color: "action.active",
                            }}
                          />
                          <Typography variant="body1">
                            {clienteT.VENDEDOR || ""} -{" "}
                            {clienteT.NOMVENDEDOR || ""}
                          </Typography>
                        </Box>
                      </Grid>
                      <Grid size={{ xs: 12, sm: 6 }}>
                        <Box
                          sx={{
                            display: "flex",
                            alignItems: "center"
                          }}>
                          <Typography variant="body1">
                            <strong>Por Facturar:</strong>{" "}
                            <strong style={{ color: "#008000" }}>
                              {Math.round(
                                Number(clienteT.TotalPorFacturar || "0"),
                              ).toLocaleString("es-CO", { useGrouping: "always" })}
                            </strong>
                          </Typography>
                        </Box>
                      </Grid>

                      {/* Comentarios */}
                      <Grid size={{ xs: 12 }}>
                        <Box
                          sx={{
                            display: "flex",
                            alignItems: "flex-start",
                            flexWrap: "wrap"
                          }}>
                          <Typography
                            variant="body1"
                            sx={{ fontWeight: "bold", mr: 1 }}
                          >
                            Comentarios:
                          </Typography>
                          <TextField
                            multiline
                            rows={rows}
                            defaultValue=""
                            variant="outlined"
                            fullWidth
                            sx={{
                              "& .MuiOutlinedInput-root": {
                                border: "1px solid #1976d2",
                                p: 0,
                              },
                              minHeight: "auto",
                            }}
                          />
                        </Box>
                      </Grid>
                    </Grid>
                  </Paper>
                </Box>
              ) : (
                <Typography sx={{ mt: 4, textAlign: "center" }}>
                  No hay cliente seleccionado.
                </Typography>
              )}
            </CustomTabPanel>

            {/* Pestaña Pedidos (índice 2) */}
            <CustomTabPanel value={value} index={2}>
              <PedidosGrid
                recordarComo={`pedidos-${clienteT?.CLIENTE || ""}`}
                pedidos={pedidos}
                cargando={cargando}
                errorCarga={errorCarga}
                errorMensaje={errorPedidos}
                selectedRows={selectedRows}
                onOpenPedido={handleAbrirPedido}
              />
            </CustomTabPanel>

            {/* Pestaña Facturas (índice 3) */}
            <CustomTabPanel value={value} index={3}>
              <FacturasGrid
                recordarComo={`facturas-${clienteT?.CLIENTE || ""}`}
                facturas={facturas}
                cargando={cargando}
                errorCarga={Boolean(errorFacturas)}
                errorMensaje={errorFacturas}
                onRetry={obtenerFacturas}
                selectedRows={selectedRows}
              />
            </CustomTabPanel>

            {/* Pestaña Detalle Cartera (índice 4) */}
            <CustomTabPanel value={value} index={4}>
              <CarteraGrid
                recordarComo={`cartera-${clienteT?.CLIENTE || ""}`}
                cartera={cartera}
                cargando={cargando}
                errorCarga={errorCarga}
                sinSaldo={Number(clienteT?.SALDO) === 0}
                selectedRows={selectedRows}
              />
            </CustomTabPanel>

            {/* Pestaña Resumen Cartera (índice 5) */}
            <CustomTabPanel value={value} index={5}>
              <ResumenCartera clienteT={clienteT} cartera={cartera} />
            </CustomTabPanel>
          </Box>
        </Box>
      </Box>
    </>
  );
};

export default ClientesTemp;
