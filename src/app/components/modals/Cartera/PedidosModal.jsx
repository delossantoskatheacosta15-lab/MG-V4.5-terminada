"use client";

import React from "react";
import PropTypes from "prop-types";
import Grid from "@mui/material/Grid";
import DataGrid from "@/app/components/tablas/DataGridRecordado";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/authContext";
import PrintIcon from "@mui/icons-material/Print";
import DescriptionIcon from "@mui/icons-material/Description";
import { useEffect, useRef, useState, useCallback } from "react";
import useCalculoSumaSaldo from "@/app/hooks/useCalculoSumaSaldo";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import {
  Box,
  Tabs,
  Tab,
  Button,
  IconButton,
  Typography,
  Paper,
  TextField,
  Accordion,
  AccordionSummary,
  AccordionDetails,
  CircularProgress,
  Dialog,
  DialogContent,
  DialogTitle,
  DialogActions,
  IconButton as MuiIconButton,
  Alert,
} from "@mui/material";
import Swal from "sweetalert2";
import CloseIcon from "@mui/icons-material/Close";
import { formatoDinero } from "@/app/utils/formatoDinero";
import { esc } from "@/app/utils/escaparHtml";
import { ordenarLineas } from "@/app/utils/ordenarLineas";

// Componente auxiliar para mostrar el contenido de cada pestaña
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

// Función para generar propiedades de accesibilidad de las pestañas
function a11yProps(index) {
  return {
    id: `simple-tab-${index}`,
    "aria-controls": `simple-tabpanel-${index}`,
  };
}

// Componente principal del modal de pedidos
export const PedidosModal = ({ open, onClose, pedidoId: initialPedidoId }) => {
  const router = useRouter();
  const [fecha, setFecha] = useState("");
  const { pedido, setPedido } = useAuth();
  const [productosP, setProductosP] = useState([]); // productos del pedido (detalle líneas)
  const [productosConDISP0, setProductosConDISP0] = useState([]); // artículos pendientes (con disponibilidad 0)
  const [clienteP, setClienteP] = useState(null); // datos del encabezado del pedido
  const [loadingProd, setLoadingProd] = useState(false); // carga de productos
  const [loadingPendientes, setLoadingPendientes] = useState(false); // carga de pendientes
  const [errorCarga, setErrorCarga] = useState(false); // si hubo error al cargar
  const [value, setValue] = useState(0); // pestaña activa (0 = detalle líneas, 1 = pendientes)
  const [cambiandoPestaña, setCambiandoPestaña] = useState(false); // evita parpadeos al cambiar pestaña
  const [cargandoContenidoPestaña, setCargandoContenidoPestaña] = useState({
    0: false,
    1: false,
    2: false,
  });

  // datos para impresión (aún no implementada completamente)
  const [datosImpresion, setDatosImpresion] = useState([]);
  const [cargandoImpresion, setCargandoImpresion] = useState(false);

  // Hook personalizado que calcula sumas de saldos (subtotal y total con descuentos)
  const { sumaSaldoTotal, sumaSaldoTotalDESC, totalAFacturar } =
    useCalculoSumaSaldo(productosP, productosConDISP0, value);

  // Cuando se abre el modal y tenemos un ID de pedido, cargamos toda la información
  useEffect(() => {
    if (open && initialPedidoId) {
      cargarPedidoPorId(initialPedidoId);
    }
  }, [open, initialPedidoId]);

  // Función principal que carga el pedido completo desde varias fuentes
  const cargarPedidoPorId = async (pedidoId) => {
    try {
      setLoadingProd(true);
      setErrorCarga(false);

      // 1. Obtener datos básicos del pedido desde la lista general
      const responseLista = await fetch(
        `/api/pedidos?pedidoId=${encodeURIComponent(String(pedidoId).trim())}`
      );
      if (!responseLista.ok) throw new Error("Error al obtener pedidos");

      const todosLosPedidos = await responseLista.json();
      const pedidoEncontrado = todosLosPedidos.find(
        (p) => p.PEDIDO && p.PEDIDO.toString() === pedidoId.toString()
      );

      if (!pedidoEncontrado) throw new Error("Pedido no encontrado");

      // 2. Obtener encabezado completo (puede tener más campos)
      const encabezadoCompleto = await obtenerEncabezadoPedido(pedidoId);
      const pedidoCompleto = {
        ...pedidoEncontrado,
        ...(encabezadoCompleto || {}),
      };

      setClienteP(pedidoCompleto);
      setPedido([pedidoCompleto]);

      // 3. Cargar productos y datos de impresión en paralelo, sin que un error parcial bloquee todo
      await Promise.allSettled([
        cargarProductosConValidacion(pedidoId),
        cargarDatosImpresion(pedidoId),
      ]);

      // 4. Verificar si el cliente es moroso o inactivo y mostrar alerta si es necesario
      verificarClienteMorosoInactivo(pedidoEncontrado.CLIENTE, pedidoId);
    } catch (error) {
      console.error("Error cargando pedido:", error);
      setErrorCarga(true);
      Swal.fire({
        icon: "error",
        title: "Error al cargar el pedido",
        text: error.message || "No se pudo cargar la información del pedido",
        confirmButtonText: "Cerrar",
      });
    } finally {
      setLoadingProd(false);
    }
  };

  // Obtiene encabezado adicional del pedido desde un endpoint específico
  const obtenerEncabezadoPedido = async (pedidoId) => {
    try {
      const res = await fetch(`/api/pedidos/encabezado/${pedidoId}`);
      if (!res.ok) return null;
      return await res.json();
    } catch {
      return null;
    }
  };

  // Carga la lista de productos (detalle líneas) del pedido
  const cargarProductosConValidacion = async (pedidoId) => {
    try {
      setLoadingProd(true);
      const timestamp = Date.now(); // para evitar caché
      const response = await fetch(
        `/api/pedidos/detalle_lineas/${pedidoId}?t=${timestamp}`,
        {
          cache: "no-store",
          headers: { "Content-Type": "application/json" },
        }
      );

      if (!response.ok) {
        setProductosP([]);
        return;
      }

      const datos = await response.json();
      setProductosP(Array.isArray(datos) ? ordenarLineas(datos) : []);
    } catch (error) {
      console.error("Error cargando productos:", error);
      setProductosP([]);
    } finally {
      setLoadingProd(false);
    }
  };

  // Carga los datos necesarios para imprimir el pedido (aún no implementado completamente)
  const cargarDatosImpresion = async (pedidoId) => {
    if (!pedidoId) return;
    try {
      setCargandoImpresion(true);
      const res = await fetch(`/api/pedidos/imprimir/${pedidoId}`);
      if (res.ok) {
        const data = await res.json();
        setDatosImpresion(Array.isArray(data) ? ordenarLineas(data) : [data]);
      }
    } catch (error) {
      console.error("Error cargando datos de impresión:", error);
    } finally {
      setCargandoImpresion(false);
    }
  };

  // Consulta si el cliente es moroso o inactivo y muestra una alerta
  const verificarClienteMorosoInactivo = async (
    codigoCliente,
    numeroPedido
  ) => {
    if (!codigoCliente) return;
    try {
      const res = await fetch(
        `/api/clientes/listar/${codigoCliente}`
      );
      if (res.ok) {
        const [clienteInfo] = await res.json();
        if (!clienteInfo) return;
        const esMoroso = clienteInfo.MOROSO === "S";
        const esInactivo = clienteInfo.ACTIVO === "N";
        if (esMoroso || esInactivo) {
          // Pequeño retraso para que no interfiera con otras cargas
          setTimeout(() => {
            Swal.fire({
              icon: "warning",
              title: esMoroso ? "Cliente Moroso" : "Cliente Inactivo",
              html: `
                <div style="text-align: center;">
                  <p><strong>Pedido:</strong> ${esc(numeroPedido || "N/A")}</p>
                  <p><strong>Cliente:</strong> ${esc(clienteInfo.CLIENTE)}</p>
                  <p><strong>Nombre:</strong> ${esc(
                    clienteInfo.NOMBREALIAS || "",
                  )}</p>
                  <p style="color: ${
                    esMoroso ? "#d32f2f" : "#757575"
                  }; font-weight: bold; margin-top: 15px;">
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
            });
          }, 500);
        }
      }
    } catch (error) {
      console.log("No se pudo verificar cliente:", error);
    }
  };

  // Carga los artículos pendientes (con disponibilidad 0) para la pestaña correspondiente
  const conseguirProductosPendientes = async () => {
    if (!clienteP?.PEDIDO) return;
    try {
      setLoadingPendientes(true);
      const response = await fetch(
        `/api/pedidos/articulos_pendientes/${clienteP.PEDIDO}`
      );
      if (!response.ok) {
        setProductosConDISP0([]);
        return;
      }
      const datos = await response.json();
      setProductosConDISP0(Array.isArray(datos) ? datos : []);
    } catch (error) {
      console.error("Error cargando pendientes:", error);
      setProductosConDISP0([]);
    } finally {
      setLoadingPendientes(false);
    }
  };

  // Maneja el cambio de pestaña
  const handleChanges = (event, newValue) => {
    setCambiandoPestaña(true);
    setValue(newValue);
    // Pequeño retraso para evitar parpadeos mientras cambia
    setTimeout(() => setCambiandoPestaña(false), 300);
  };

  // Cuando se activa la pestaña de pendientes (índice 1), cargamos los datos si no estamos en medio de un cambio
  useEffect(() => {
    if (!cambiandoPestaña && clienteP?.PEDIDO) {
      if (value === 1) conseguirProductosPendientes();
    }
  }, [value, cambiandoPestaña, clienteP?.PEDIDO]);

  // Formatea la fecha del pedido para mostrarla de forma amigable (ej: "Abr 5, 2023")
  useEffect(() => {
    if (clienteP?.FECHA_PEDIDO) {
      const fechaPedido = new Date(clienteP.FECHA_PEDIDO);
      const dias = fechaPedido.getDate();
      const mes = fechaPedido.toLocaleString("es-CO", { month: "short" });
      const mesCapitalizado = mes.charAt(0).toUpperCase() + mes.slice(1);
      const anio = fechaPedido.getFullYear();
      setFecha(`${mesCapitalizado} ${dias}, ${anio}`);
    }
  }, [clienteP]);

  // Función para generar PDF (aún no implementada, solo muestra un mensaje)
  const handleGenerarPDF = async () => {
    if (!clienteP?.PEDIDO) return;
    try {
      if (
        datosImpresion.length === 0 ||
        datosImpresion[0]?.PEDIDO !== clienteP.PEDIDO
      ) {
        setCargandoImpresion(true);
        await cargarDatosImpresion(clienteP.PEDIDO);
        setCargandoImpresion(false);
      }
      // Aquí iría la lógica real de generación de PDF
      Swal.fire("Función de PDF no implementada en modo visualización");
    } catch (error) {
      console.error("Error al preparar PDF:", error);
    }
  };

  // Definición de columnas para la tabla de productos (usada en ambas pestañas)
  const columnsP = [
    { field: "ARTICULO", headerName: "CÓDIGO", width: 90 },
    { field: "DESCRIPCION", headerName: "REFERENCIA", width: 450 },
    { field: "Em", headerName: "EMP", width: 75 },
    {
      field: "CPed",
      headerName: "C. PED",
      width: 110,
      type: "number",
      valueFormatter: (value) => (value == null ? "" : value.toLocaleString()),
    },
    {
      field: "AFACT",
      headerName: "A FACT",
      width: 70,
      type: "number",
      valueFormatter: (value) => (value == null ? "" : value.toLocaleString()),
    },
    {
      field: "CDesp",
      headerName: "C. DESP",
      width: 105,
      type: "number",
      valueFormatter: (value) => (value == null ? "" : value.toLocaleString()),
    },
    {
      field: "PRECIO",
      headerName: "PRECIO",
      width: 110,
      valueFormatter: (value) =>
        value == null ? "" : formatoDinero(value),
    },
    {
      field: "PActual",
      headerName: "P. ACTUAL",
      width: 110,
      valueFormatter: (value) =>
        value == null ? "" : formatoDinero(value),
    },
    {
      field: "DIF",
      headerName: "DIF",
      width: 80,
      valueFormatter: (value) =>
        value == null ? "" : Math.abs(Number(value)).toFixed(0),
    },
    {
      field: "PORC_DCTO",
      headerName: "DESC",
      width: 90,
      valueFormatter: (value) =>
        value == null ? "" : Number(value).toFixed(1),
    },
    {
      field: "PORC_IMPUESTO",
      headerName: "IVA",
      width: 60,
      valueFormatter: (value) =>
        value == null ? "" : Number(value).toFixed(1),
    },
    {
      field: "DISP",
      headerName: "DISP",
      width: 100,
      valueFormatter: (value) => (value == null ? "" : value.toLocaleString()),
    },
  ];

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="xl"
      fullWidth
      scroll="paper"
      aria-labelledby="pedido-modal-title"
      slotProps={{
        paper: {
          sx: {
            borderRadius: 4,
            boxShadow: "0 20px 40px rgba(0, 0, 0, 0.452)",
            transition: "all 0.3s ease",
            overflow: "hidden",
          },
        }
      }}
    >
      {/* Header del modal con título y botón de cerrar */}
      <DialogTitle
        id="pedido-modal-title"
        sx={{
          backgroundColor: "#ffffff",
          borderBottom: "1px solid #e0e0e0",
          py: 2,
          px: 3,
        }}
      >
        <Box
          sx={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center"
          }}>
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              gap: 1
            }}>
            <DescriptionIcon sx={{ color: "#000" }} />
            <Typography
              variant="h6"
              sx={{ fontWeight: 600, color: "#000" }}
            >
              Visualización de Pedido
            </Typography>
          </Box>
          <IconButton
            edge="end"
            onClick={onClose}
            sx={{
              color: "#424242",
              "&:hover": { backgroundColor: "#f0f0f0", color: "#000" },
            }}
          >
            <CloseIcon />
          </IconButton>
        </Box>
      </DialogTitle>

      {/* Contenido del modal */}
      <DialogContent
        dividers
        sx={{ p: 4, backgroundColor: "#fafafa" }}
      >
        {/* Mientras carga, mostramos un círculo de progreso */}
        {loadingProd && (
          <Box sx={{ display: "flex", justifyContent: "center", p: 4 }}>
            <CircularProgress />
          </Box>
        )}

        {/* Cuando termina la carga y tenemos datos del cliente, mostramos todo */}
        {!loadingProd && clienteP && (
          <Box
            sx={{
              border: "1px solid #d1d1d1",
              borderRadius: 2,
              p: 2,
              mt: 2,
              backgroundColor: "#f5f5f5",
            }}
          >
            <Box
              className="container"
              sx={{ px: { xs: 0, sm: 1 } }}
            >
              <Box
                sx={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: 1,
                  p: 2,
                }}
              >
                {/* Tarjeta con información del encabezado del pedido */}
                <Box sx={{ width: { xs: "100%", md: "100%" } }}>
                  <Paper
                    elevation={3}
                    sx={{
                      display: "flex",
                      flexDirection: "column",
                      width: "100%",
                      p: 2,
                      gap: 2,
                      boxShadow: 4,
                      backgroundColor: "#ffffff",
                    }}
                  >
                    <Grid
                      container
                      spacing={1}
                      sx={{
                        alignItems: "center",
                        width: "100%"
                      }}>
                      {/* Primera fila: estado, autorización, impreso, número */}
                      <Grid size={{ xs: 10, sm: 3 }}>
                        <Typography
                          variant="body1"
                          sx={{ color: "#000" }}
                        >
                          Estado:{" "}
                          <strong style={{ color: "#d32f2f" }}>
                            {clienteP?.ESTADONOMBRE}
                          </strong>
                        </Typography>
                      </Grid>
                      <Grid size={{ xs: 10, sm: 4 }}>
                        <Typography
                          variant="body1"
                          sx={{ color: "#000" }}
                        >
                          Autorización:{" "}
                          {/* Mismos colores que el pedido */}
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
                            {clienteP?.AUTORIZADONOM || ""}
                          </strong>
                        </Typography>
                      </Grid>
                      <Grid size={{ xs: 10, sm: 2 }}>
                        <Typography
                          variant="body1"
                          sx={{ color: "#000" }}
                        >
                          Impreso: <strong>{clienteP?.IMPRESONOM || ""}</strong>
                        </Typography>
                      </Grid>
                      <Grid size={{ xs: 10, sm: 3 }}>
                        <Typography
                          variant="body1"
                          sx={{ color: "#000" }}
                        >
                          Nro:{" "}
                          <strong style={{ color: "#000" }}>
                            {clienteP?.PEDIDO || ""}
                          </strong>
                        </Typography>
                      </Grid>

                      {/* Segunda fila: código y nombre del cliente */}
                      <Grid size={{ xs: 12, sm: 4, md: 3 }}>
                        <Box
                          sx={{
                            display: "flex",
                            alignItems: "center",
                            gap: 1
                          }}>
                          <Typography
                            variant="body1"
                            sx={{ color: "#000" }}
                          >
                            Cliente:
                          </Typography>
                          <Typography
                            component="strong"
                            sx={{ color: "#000" }}
                          >
                            {clienteP?.CLIENTE || ""}
                          </Typography>
                        </Box>
                      </Grid>

                      <Grid size={{ xs: 12, sm: 8, md: 6 }}>
                        <Typography
                          component="strong"
                          sx={{ color: "#000" }}
                        >
                          {clienteP?.NOMBRE_RAZON || ""}
                        </Typography>
                      </Grid>

                      {/* Tercera fila: dirección de envío (ciudad y departamento) */}
                      <Grid size={{ xs: 10, sm: 3 }}>
                        <Typography
                          variant="body1"
                          sx={{ color: "#000" }}
                        >
                          Dirección de Envio:{" "}
                          <strong>
                            {clienteP?.CIUDAD || ""}
                            {clienteP?.DEPTO ? `-${clienteP.DEPTO}` : ""}
                          </strong>
                        </Typography>
                      </Grid>

                      {/* Acordeón con detalles adicionales (fecha, vendedor, especial, observaciones) */}
                      <Box sx={{ width: "100%" }}>
                        <Accordion defaultExpanded={false}>
                          <AccordionSummary
                            expandIcon={<ExpandMoreIcon />}
                            sx={{
                              backgroundColor: "#f8f9fa",
                              borderBottom: "1px solid #dee2e6",
                            }}
                          >
                            <Typography
                              variant="h8"
                              sx={{ fontWeight: "bold", color: "#000" }}
                            >
                              Detalles Adicionales del Pedido
                            </Typography>
                          </AccordionSummary>
                          <AccordionDetails sx={{ p: 3 }}>
                            <Grid
                              container
                              spacing={1}
                              sx={{
                                alignItems: "center"
                              }}
                            >
                              <Grid size={{ xs: 12, sm: 4 }}>
                                <Typography
                                  variant="body1"
                                  sx={{ color: "#000" }}
                                >
                                  Fecha: <strong>{fecha || ""}</strong>
                                </Typography>
                              </Grid>
                              <Grid size={{ xs: 12, sm: 2 }}>
                                <Typography
                                  variant="body1"
                                  sx={{ color: "#000" }}
                                >
                                  Vend:{" "}
                                  <strong>{clienteP?.VENDEDOR || ""}</strong>
                                </Typography>
                              </Grid>
                              <Grid size={{ xs: 12, sm: 3 }}>
                                <Typography
                                  variant="body1"
                                  sx={{ color: "#000" }}
                                >
                                  Especial:{" "}
                                  <strong style={{ color: "#d32f2f" }}>
                                    {clienteP?.U_COMPESPECIAL || ""}
                                  </strong>
                                </Typography>
                              </Grid>
                              <Grid size={{ xs: 12, sm: 10 }}>
                                <TextField
                                  label="Observaciones"
                                  variant="standard"
                                  multiline
                                  rows={2}
                                  value={clienteP?.OBSERVACIONES || ""}
                                  size="small"
                                  sx={{ width: "100%" }}
                                  disabled
                                  slotProps={{
                                    input: { sx: { color: "#000" } },
                                    inputLabel: { sx: { color: "#000" } }
                                  }} />
                              </Grid>
                            </Grid>
                          </AccordionDetails>
                        </Accordion>
                      </Box>
                    </Grid>
                  </Paper>
                </Box>

                {/* Área de pestañas: Detalle Líneas y Artículos Pendientes */}
                <Box sx={{ width: { xs: "100%", md: "100%" } }}>
                  <Box sx={{ display: "flex", alignItems: "center", mb: 1 }}>
                    <Tabs
                      value={value}
                      onChange={handleChanges}
                      variant="scrollable"
                      scrollButtons="auto"
                      sx={{
                        flexGrow: 1,
                        "& .MuiTabs-indicator": {
                          backgroundColor: "#d32f2f",
                        },
                      }}
                    >
                      <Tab
                        label={
                          <Box
                            sx={{
                              display: "flex",
                              alignItems: "center",
                              gap: 1,
                            }}
                          >
                            Detalle Líneas
                            {cargandoContenidoPestaña[0] && (
                              <CircularProgress size={12} />
                            )}
                          </Box>
                        }
                        {...a11yProps(0)}
                        disabled={cambiandoPestaña}
                        sx={{ color: "#000" }}
                      />
                      <Tab
                        label={
                          <Box
                            sx={{
                              display: "flex",
                              alignItems: "center",
                              gap: 1,
                            }}
                          >
                            Artículos Pendientes
                            {cargandoContenidoPestaña[1] && (
                              <CircularProgress size={12} />
                            )}
                          </Box>
                        }
                        {...a11yProps(1)}
                        disabled={cambiandoPestaña}
                        sx={{ color: "#000" }}
                      />
                    </Tabs>
                  </Box>

                  {/* Panel de Detalle Líneas (pestaña 0) */}
                  <CustomTabPanel
                    value={value}
                    index={0}
                  >
                    {/* Si no hay productos, mostramos un mensaje informativo */}
                    {!loadingProd && productosP.length === 0 && (
                      <Alert
                        severity="info"
                        sx={{ mb: 2 }}
                      >
                        Este pedido no tiene artículos registrados (posiblemente
                        es un pedido de prueba).
                      </Alert>
                    )}
                    <Paper
                      elevation={3}
                      sx={{ width: "100%", boxShadow: 4 }}
                    >
                      <DataGrid
                        recordarComo="modal-lineas"
                        disableColumnMenu
                        density="compact"
                        rows={productosP}
                        columns={columnsP}
                        getRowId={(row) =>
                          row.ARTICULO + (row.LINEA || row.ID || Math.random())
                        }
                        autoHeight
                        pageSizeOptions={[20, 30, 40]}
                        loading={loadingProd}
                        initialState={{
                          pagination: {
                            paginationModel: { page: 0, pageSize: 20 },
                          },
                        }}
                        slots={{
                          noRowsOverlay: () => (
                            <Box
                              sx={{ p: 2, textAlign: "center", color: "#666" }}
                            >
                              {loadingProd
                                ? "Cargando productos..."
                                : "No hay productos para este pedido"}
                            </Box>
                          ),
                        }}
                        sx={{
                          "& .MuiDataGrid-cell": {
                            fontSize: "0.8rem",
                            color: "#000",
                          },
                          "& .MuiDataGrid-columnHeaderTitle": {
                            fontWeight: "bold",
                            color: "#000",
                          },
                        }}
                      />
                    </Paper>
                  </CustomTabPanel>

                  {/* Panel de Artículos Pendientes (pestaña 1) */}
                  <CustomTabPanel
                    value={value}
                    index={1}
                  >
                    <Paper
                      elevation={3}
                      sx={{ width: "100%", boxShadow: 4 }}
                    >
                      <DataGrid
                        recordarComo="modal-pendientes"
                        disableColumnMenu
                        density="compact"
                        rows={productosConDISP0}
                        columns={columnsP}
                        getRowId={(row) => row.ARTICULO}
                        autoHeight
                        loading={loadingPendientes}
                        pageSizeOptions={[20, 30, 40]}
                        initialState={{
                          pagination: {
                            paginationModel: { page: 0, pageSize: 20 },
                          },
                        }}
                        slots={{
                          noRowsOverlay: () => (
                            <Box
                              sx={{ p: 2, textAlign: "center", color: "#666" }}
                            >
                              {loadingPendientes
                                ? "Cargando..."
                                : "No hay artículos pendientes"}
                            </Box>
                          ),
                        }}
                        sx={{
                          "& .MuiDataGrid-cell": {
                            fontSize: "0.8rem",
                            color: "#000",
                          },
                          "& .MuiDataGrid-columnHeaderTitle": {
                            fontWeight: "bold",
                            color: "#000",
                          },
                        }}
                      />
                    </Paper>
                  </CustomTabPanel>
                </Box>

                {/* Pie con totales: subtotal, total pedido y total a facturar */}
                <Box sx={{ width: { xs: "100%", md: "100%" } }}>
                  <Paper
                    elevation={3}
                    sx={{
                      padding: 2,
                      display: "flex",
                      justifyContent: "flex-end",
                      alignItems: "center",
                      width: "100%",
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
                          sx={{ fontWeight: "bold", color: "#000" }}
                        >
                          SUBTOTAL:
                        </Typography>
                        <Typography
                          variant="h6"
                          sx={{ color: "#424242" }}
                        >
                          {sumaSaldoTotal}
                        </Typography>
                      </Box>
                      <Box sx={{ textAlign: "right" }}>
                        <Typography
                          variant="body1"
                          sx={{ fontWeight: "bold", color: "#000" }}
                        >
                          TOTAL PEDIDO:
                        </Typography>
                        <Typography
                          variant="h6"
                          sx={{ color: "#424242" }}
                        >
                          {sumaSaldoTotalDESC}
                        </Typography>
                      </Box>
                      <Box sx={{ textAlign: "right" }}>
                        <Typography
                          variant="body1"
                          sx={{ fontWeight: "bold", color: "#000" }}
                        >
                          TOTAL A FACTURAR:
                        </Typography>
                        <Typography
                          variant="h5"
                          sx={{ fontWeight: "bold", color: "#d32f2f" }}
                        >
                          {totalAFacturar}
                        </Typography>
                      </Box>
                    </Box>
                  </Paper>
                </Box>

                {/* Información de quién editó el pedido */}
                <Box
                  sx={{
                    display: "flex",
                    justifyContent: "flex-end",
                    width: { xs: "100%", md: "100%" },
                    gap: 1,
                    mt: 2,
                  }}
                >
                  <strong style={{ color: "#000" }}>Editado por: </strong>
                  <Typography sx={{ color: "#000" }}>
                    {clienteP?.U_EDITADOPOR || ""}
                  </Typography>
                </Box>
              </Box>
            </Box>
          </Box>
        )}
      </DialogContent>
    </Dialog>
  );
};

// Definición de tipos de propiedades para verificación en desarrollo
PedidosModal.propTypes = {
  open: PropTypes.bool.isRequired,
  onClose: PropTypes.func.isRequired,
  pedidoId: PropTypes.string,
};

export default PedidosModal;
