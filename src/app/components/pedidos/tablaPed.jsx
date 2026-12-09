// app/components/pedidos/tablaPed.jsx
"use client";

import React, {
  useMemo,
  useCallback,
  memo,
  useState,
  useRef,
  useEffect,
} from "react";
import PropTypes from "prop-types";
import { Conexion } from "@/conexion";
import DeleteIcon from "@mui/icons-material/Delete";
import AddIcon from "@mui/icons-material/Add";
import {
  Box,
  Typography,
  Paper,
  CircularProgress,
  IconButton,
  Button,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  TableFooter,
  Tooltip,
  Skeleton,
} from "@mui/material";
import Swal from "sweetalert2";
import ProductosModal from "../modals/ProductosModal";

// Cache para productos por pedido
const productosCache = new Map();
const CACHE_TTL = 5 * 60 * 1000; // 5 minutos

const ProductoRow = memo(
  ({ row, editandoEncabezado, onCambioValor, onEliminar }) => {
    const handleCambio = (campo, valor) => {
      onCambioValor(row.ID, campo, valor);
    };

    const handleNumberChange = (campo, e) => {
      const rawValue = e.target.value;

      // Si el campo está vacío, enviar null para que se muestre vacío
      if (rawValue === "") {
        handleCambio(campo, null);
        return;
      }

      const numValue = parseFloat(rawValue);

      // Si no es un número válido, no hacer nada
      if (isNaN(numValue)) {
        return;
      }

      // Validaciones específicas por campo
      if (campo === "CPed") {
        // No permitir números negativos en CPed
        if (numValue < 0) {
          return;
        }
      }

      if (campo === "PORC_DCTO") {
        // Limitar descuento entre 0 y 100
        if (numValue < 0) {
          handleCambio(campo, 0);
          return;
        }
        if (numValue > 100) {
          return; // No permitir valores mayores a 100
        }
      }

      // Para PRECIO, no permitir valores negativos
      if (campo === "PRECIO" && numValue < 0) {
        return;
      }

      // Para AFACT, no permitir valores negativos
      if (campo === "AFACT" && numValue < 0) {
        return;
      }

      handleCambio(campo, numValue);
    };

    // Función para mostrar el valor formateado
    const mostrarValor = (valor) => {
      if (valor === null || valor === undefined || valor === "") {
        return "";
      }
      if (typeof valor === "number" && !isNaN(valor)) {
        return Math.round(valor).toLocaleString("es-CO", { useGrouping: "always" });
      }
      return valor;
    };

    // Función para mostrar el valor en el input
    const getInputValue = (valor) => {
      if (valor === null || valor === undefined || valor === "") {
        return "";
      }
      return valor;
    };

    return (
      <TableRow className="producto-row" hover>
        <TableCell>
          <Typography variant="body2">{row.ARTICULO}</Typography>
        </TableCell>
        <TableCell>
          <Typography variant="body2" sx={{ fontSize: "0.8rem" }}>
            {row.DESCRIPCION}
          </Typography>
        </TableCell>
        <TableCell align="center">
          <Typography variant="body2">{row.Em || "-"}</Typography>
        </TableCell>
        <TableCell align="center">
          {editandoEncabezado ? (
            <TextField
              size="small"
              type="number"
              value={getInputValue(row.CPed)}
              onChange={(e) => handleNumberChange("CPed", e)}
              sx={{ width: 80 }}
              error={row.CPed !== null && row.CPed < 0}
              helperText={
                row.CPed !== null && row.CPed < 0 ? "No negativo" : ""
              }
              slotProps={{
                input: {
                  inputProps: {
                    min: 0,
                    step: 1,
                    // Esto evita que el usuario pueda poner números negativos manualmente
                    onKeyDown: (e) => {
                      if (e.key === "-" || e.key === "e") {
                        e.preventDefault();
                      }
                    },
                  },
                }
              }}
            />
          ) : (
            <Typography variant="body2">{mostrarValor(row.CPed)}</Typography>
          )}
        </TableCell>
        <TableCell align="center">
          {editandoEncabezado ? (
            <TextField
              size="small"
              type="number"
              value={getInputValue(row.AFACT)}
              onChange={(e) => handleNumberChange("AFACT", e)}
              sx={{ width: 80 }}
              error={row.AFACT !== null && row.AFACT < 0}
              helperText={
                row.AFACT !== null && row.AFACT < 0 ? "No negativo" : ""
              }
              slotProps={{
                input: {
                  inputProps: {
                    min: 0,
                    step: 1,
                    onKeyDown: (e) => {
                      if (e.key === "-" || e.key === "e") {
                        e.preventDefault();
                      }
                    },
                  },
                }
              }}
            />
          ) : (
            <Typography variant="body2">{mostrarValor(row.AFACT)}</Typography>
          )}
        </TableCell>
        <TableCell align="center">
          <Typography variant="body2">{mostrarValor(row.CDesp)}</Typography>
        </TableCell>
        <TableCell align="right">
          {editandoEncabezado ? (
            <TextField
              size="small"
              type="number"
              value={getInputValue(row.PRECIO)}
              onChange={(e) => handleNumberChange("PRECIO", e)}
              sx={{ width: 100 }}
              error={row.PRECIO !== null && row.PRECIO < 0}
              helperText={
                row.PRECIO !== null && row.PRECIO < 0 ? "No negativo" : ""
              }
              slotProps={{
                input: {
                  inputProps: {
                    min: 0,
                    step: 1,
                    onKeyDown: (e) => {
                      if (e.key === "-" || e.key === "e") {
                        e.preventDefault();
                      }
                    },
                  },
                }
              }}
            />
          ) : (
            <Typography variant="body2">{mostrarValor(row.PRECIO)}</Typography>
          )}
        </TableCell>
        <TableCell align="right">
          <Typography variant="body2">{mostrarValor(row.PActual)}</Typography>
        </TableCell>
        <TableCell align="right">
          <Typography variant="body2">
            {mostrarValor(Math.abs(Math.round(row.PRECIO - row.PActual)))}
          </Typography>
        </TableCell>
        <TableCell align="center">
          {editandoEncabezado ? (
            <TextField
              size="small"
              type="number"
              value={getInputValue(row.PORC_DCTO)}
              onChange={(e) => handleNumberChange("PORC_DCTO", e)}
              sx={{ width: 70 }}
              error={
                row.PORC_DCTO !== null &&
                (row.PORC_DCTO < 0 || row.PORC_DCTO > 100)
              }
              helperText={
                row.PORC_DCTO !== null && row.PORC_DCTO < 0
                  ? "No negativo"
                  : row.PORC_DCTO !== null && row.PORC_DCTO > 100
                    ? "Máximo 100%"
                    : ""
              }
              slotProps={{
                input: {
                  inputProps: {
                    min: 0,
                    max: 100,
                    step: 1,
                    onKeyDown: (e) => {
                      if (e.key === "-" || e.key === "e") {
                        e.preventDefault();
                      }
                    },
                  },
                }
              }}
            />
          ) : (
            <Typography variant="body2">
              {mostrarValor(row.PORC_DCTO)}
            </Typography>
          )}
        </TableCell>
        <TableCell align="center">
          <Typography variant="body2">
            {mostrarValor(row.PORC_IMPUESTO)}
          </Typography>
        </TableCell>
        <TableCell align="center">
          <Typography variant="body2">{mostrarValor(row.DISP)}</Typography>
        </TableCell>
        <TableCell align="center">
          {editandoEncabezado && (
            <Tooltip title="Eliminar">
              <IconButton
                size="small"
                color="error"
                onClick={() => onEliminar(row)}
              >
                <DeleteIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          )}
        </TableCell>
      </TableRow>
    );
  },
);

ProductoRow.displayName = "ProductoRow";

const SkeletonRow = () => (
  <TableRow>
    {Array(13)
      .fill(0)
      .map((_, index) => (
        <TableCell key={index}>
          <Skeleton variant="text" width="100%" height={30} />
        </TableCell>
      ))}
  </TableRow>
);

const TablaPed = ({
  productos = [],
  editandoEncabezado = false,
  cargando = false,
  esRedireccionDesdeCrear = false,
  pedidoId = null,
  onActualizacionExitosa,
  onError,
}) => {
  const [productosP, setProductosP] = React.useState([]);
  const [actualizando, setActualizando] = React.useState(false);
  const [openProductosModal, setOpenProductosModal] = React.useState(false);
  const [cargaRapida, setCargaRapida] = React.useState(true);
  const [cambiosPendientes, setCambiosPendientes] = React.useState({});
  const abortControllerRef = useRef(null);
  const timeoutRef = useRef(null);
  const productosPRef = useRef(productosP);

  // Mantener referencia actualizada de productosP
  useEffect(() => {
    productosPRef.current = productosP;
  }, [productosP]);

  const productosMemo = useMemo(() => productosP, [productosP]);

  const cargarProductosRapido = useCallback(
    async (pedidoIdActual, forceRefresh = false) => {
      if (!pedidoIdActual) return;

      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }

      const abortController = new AbortController();
      abortControllerRef.current = abortController;

      try {
        setCargaRapida(true);

        const cached = productosCache.get(pedidoIdActual);
        const now = Date.now();

        if (!forceRefresh && cached && now - cached.timestamp < CACHE_TTL) {
          setProductosP(cached.data);
          setCambiosPendientes({});
          setCargaRapida(false);
          return;
        }

        const timeoutId = setTimeout(() => {
          abortController.abort();
        }, 5000);

        const response = await fetch(
          `${Conexion.url}/pedidos/detalle_lineas/${pedidoIdActual}?t=${now}`,
          {
            method: "GET",
            headers: {
              "Content-Type": "application/json",
              "Cache-Control": "no-cache",
            },
            signal: abortController.signal,
          },
        );

        clearTimeout(timeoutId);

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }

        const data = await response.json();

        if (Array.isArray(data)) {
          productosCache.set(pedidoIdActual, {
            data,
            timestamp: now,
          });
          setProductosP(data);
          setCambiosPendientes({});
        } else {
          setProductosP([]);
        }
      } catch (error) {
        if (error.name === "AbortError") {
          const cached = productosCache.get(pedidoIdActual);
          if (cached) {
            setProductosP(cached.data);
          } else {
            setProductosP([]);
            if (onError) onError("Timeout al cargar productos");
          }
        } else {
          const cached = productosCache.get(pedidoIdActual);
          if (cached) {
            setProductosP(cached.data);
          } else {
            setProductosP([]);
            if (onError) onError(error.message);
          }
        }
      } finally {
        setCargaRapida(false);
        if (abortControllerRef.current === abortController) {
          abortControllerRef.current = null;
        }
      }
    },
    [onError],
  );

  useEffect(() => {
    if (pedidoId && !esRedireccionDesdeCrear) {
      cargarProductosRapido(pedidoId, false);
    }

    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, [pedidoId, cargarProductosRapido, esRedireccionDesdeCrear]);

  useEffect(() => {
    if (productos && productos.length > 0 && pedidoId) {
      productosCache.set(pedidoId, {
        data: productos,
        timestamp: Date.now(),
      });
      setProductosP(productos);
      setCambiosPendientes({});
    }
  }, [productos, pedidoId]);

  const recargarProductos = useCallback(() => {
    if (pedidoId) {
      cargarProductosRapido(pedidoId, true);
    }
  }, [pedidoId, cargarProductosRapido]);

  const extraerNumeroLinea = useCallback((idValue) => {
    if (!idValue) return null;
    if (typeof idValue === "string" && idValue.includes("-")) {
      const numero = parseInt(idValue.split("-").pop(), 10);
      if (!isNaN(numero)) return numero;
    }
    if (typeof idValue === "number") return idValue;
    return null;
  }, []);

  const actualizarLineaAPI = useCallback(
    async (row, camposCambiados) => {
      const lineaId = extraerNumeroLinea(row.ID);
      if (!lineaId) {
        throw new Error(`No se pudo identificar la línea`);
      }

      const today = new Date().toISOString().split("T")[0];
      const datosActualizados = {
        ARTICULO: row.ARTICULO,
        PRECIO_UNITARIO:
          camposCambiados.PRECIO !== undefined
            ? camposCambiados.PRECIO
            : row.PRECIO,
        CANTIDAD_PEDIDA:
          camposCambiados.CPed !== undefined ? camposCambiados.CPed : row.CPed,
        CANTIDAD_A_FACTURA:
          camposCambiados.AFACT !== undefined
            ? camposCambiados.AFACT
            : row.AFACT,
        PORC_DESCUENTO:
          camposCambiados.PORC_DCTO !== undefined
            ? camposCambiados.PORC_DCTO
            : row.PORC_DCTO,
        PORC_IMPUESTO1: row.PORC_IMPUESTO || 0,
        U_VALOR_IVA: row.PORC_IMPUESTO || 0,
        BODEGA: "1",
        FECHA_ENTREGA: today,
        FECHA_PROMETIDA: today,
      };

      console.log("Enviando PUT:", datosActualizados);

      const response = await fetch(
        `${Conexion.url}/pedidos/${pedidoId}/lineas/${lineaId}`,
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
        throw new Error(errorText || `Error ${response.status}`);
      }

      return await response.json();
    },
    [pedidoId, extraerNumeroLinea],
  );

  const guardarTodosLosCambios = useCallback(async () => {
    const cambiosActuales = cambiosPendientes;
    const productosActuales = productosPRef.current;

    if (Object.keys(cambiosActuales).length === 0) return;

    console.log("Guardando cambios:", cambiosActuales);

    setActualizando(true);
    const errores = [];
    const exitosos = [];

    for (const [id, cambios] of Object.entries(cambiosActuales)) {
      const productoOriginal = productosActuales.find((p) => p.ID === id);
      if (!productoOriginal) continue;

      console.log(
        `Guardando cambios para ${productoOriginal.ARTICULO}:`,
        cambios,
      );

      try {
        await actualizarLineaAPI(productoOriginal, cambios);
        exitosos.push(productoOriginal.ARTICULO);
      } catch (error) {
        console.error(`Error guardando ${productoOriginal.ARTICULO}:`, error);
        errores.push({
          articulo: productoOriginal.ARTICULO,
          error: error.message,
        });
      }
    }

    setActualizando(false);

    if (errores.length === 0 && exitosos.length > 0) {
      setCambiosPendientes({});
      // Actualizar cache
      if (pedidoId) {
        productosCache.set(pedidoId, {
          data: productosActuales,
          timestamp: Date.now(),
        });
      }
      if (onActualizacionExitosa) {
        onActualizacionExitosa(false);
      }
      console.log("Todos los cambios guardados exitosamente");
    } else if (errores.length > 0) {
      Swal.fire({
        icon: "error",
        title: "Error al guardar",
        html: `<div>✅ ${exitosos.length} exitosos<br/>❌ ${errores.length} fallidos</div>`,
        confirmButtonText: "Entendido",
      });
      if (onError) onError(errores);
    }
  }, [
    cambiosPendientes,
    actualizarLineaAPI,
    pedidoId,
    onActualizacionExitosa,
    onError,
  ]);

  const handleCambioValor = useCallback(
    (id, campo, valor) => {
      // Actualizar estado local inmediatamente
      setProductosP((prev) =>
        prev.map((p) => (p.ID === id ? { ...p, [campo]: valor } : p)),
      );

      // Guardar cambio pendiente
      setCambiosPendientes((prev) => {
        const nuevosCambios = {
          ...prev,
          [id]: {
            ...prev[id],
            [campo]: valor,
          },
        };

        console.log("Cambios pendientes actualizados:", nuevosCambios);
        return nuevosCambios;
      });

      // Debounce para guardar automáticamente después de 1 segundo sin cambios
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }

      timeoutRef.current = setTimeout(() => {
        console.log("Ejecutando guardado automático...");
        guardarTodosLosCambios();
      }, 1000);
    },
    [guardarTodosLosCambios],
  );

  const handleEliminarLinea = useCallback(
    async (row) => {
      if (!editandoEncabezado) return;

      const confirmacion = await Swal.fire({
        title: "¿Eliminar artículo?",
        text: `¿Eliminar ${row.ARTICULO}?`,
        icon: "warning",
        showCancelButton: true,
        confirmButtonColor: "#d32f2f",
        confirmButtonText: "Eliminar",
      });

      if (!confirmacion.isConfirmed) return;

      setActualizando(true);
      const lineaId = extraerNumeroLinea(row.ID);

      if (lineaId) {
        try {
          const response = await fetch(
            `${Conexion.url}/pedidos/${pedidoId}/lineas/${lineaId}`,
            {
              method: "DELETE",
              headers: { "Content-Type": "application/json" },
            },
          );

          if (response.ok) {
            const nuevosProductos = productosP.filter((p) => p.ID !== row.ID);
            setProductosP(nuevosProductos);
            // Limpiar cambios pendientes de este producto
            setCambiosPendientes((prev) => {
              const newPendientes = { ...prev };
              delete newPendientes[row.ID];
              return newPendientes;
            });
            productosCache.set(pedidoId, {
              data: nuevosProductos,
              timestamp: Date.now(),
            });
            Swal.fire({
              icon: "success",
              title: "Eliminado",
              timer: 1500,
              showConfirmButton: false,
            });
            if (onActualizacionExitosa) onActualizacionExitosa(true);
          } else {
            throw new Error("Error al eliminar");
          }
        } catch (error) {
          Swal.fire({
            icon: "error",
            title: "Error",
            text: error.message,
            timer: 2000,
          });
        }
      }
      setActualizando(false);
    },
    [
      editandoEncabezado,
      pedidoId,
      extraerNumeroLinea,
      onActualizacionExitosa,
      productosP,
    ],
  );

  const handleAgregarProductos = useCallback(
    async (productosSeleccionados) => {
      if (!pedidoId || !editandoEncabezado || !productosSeleccionados?.length)
        return;

      setActualizando(true);
      const today = new Date().toISOString().split("T")[0];
      const resultados = [];
      const errores = [];

      for (const prod of productosSeleccionados) {
        try {
          const datosProducto = {
            ARTICULO: prod.ARTICULO.trim(),
            PRECIO_UNITARIO: Math.round(
              parseFloat(prod.PRECIO || prod.precioUnitario || 0),
            ),
            CANTIDAD_PEDIDA: parseFloat(prod.cantped || prod.cantidad || 1),
            PORC_DESCUENTO: parseFloat(prod.PORC_DCTO || prod.descuento || 0),
            PORC_IMPUESTO1: parseFloat(prod.PORC_IMPUESTO || 0),
            U_VALOR_IVA: parseFloat(prod.PORC_IMPUESTO || 0),
            BODEGA: "1",
            FECHA_ENTREGA: today,
            FECHA_PROMETIDA: today,
          };

          const response = await fetch(
            `${Conexion.url}/pedidos/${pedidoId}/lineas/`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(datosProducto),
            },
          );

          if (response.ok) {
            resultados.push(prod.ARTICULO);
          } else {
            errores.push({
              articulo: prod.ARTICULO,
              error: await response.text(),
            });
          }
        } catch (error) {
          errores.push({ articulo: prod.ARTICULO, error: error.message });
        }
      }

      setActualizando(false);
      setOpenProductosModal(false);

      if (errores.length === 0) {
        Swal.fire({
          icon: "success",
          title: "Productos agregados",
          text: `${resultados.length} producto(s) agregado(s)`,
          timer: 2000,
          showConfirmButton: false,
        });
        recargarProductos();
      } else {
        Swal.fire({
          icon: "error",
          title: "Error",
          html: `<div>${resultados.length} exitosos<br/>${errores.length} fallidos</div>`,
          confirmButtonText: "Entendido",
        });
      }
    },
    [pedidoId, editandoEncabezado, recargarProductos],
  );

  const calcularTotal = useCallback(() => {
    return productosMemo.reduce((sum, p) => sum + p.PRECIO * p.CPed, 0);
  }, [productosMemo]);

  const total = useMemo(() => calcularTotal(), [calcularTotal]);
  const isLoading = cargando || actualizando || cargaRapida;

  return (
    <>
      <style>{`
        .producto-row:hover {
          background-color: #f5f5f5 !important;
        }
        .MuiTableCell-root {
          padding: 8px 12px;
        }
      `}</style>

      <Paper elevation={3} sx={{ boxShadow: 4, overflow: "hidden" }}>
        <TableContainer sx={{ overflowX: "auto", width: "100%" }}>
          <Table sx={{ width: "max-content", minWidth: "100%" }}>
            <TableHead>
              <TableRow
                sx={{
                  backgroundColor: "#f8f9fa",
                  borderBottom: "2px solid #dee2e6",
                }}
              >
                <TableCell sx={{ fontWeight: 600, width: "80px" }}>
                  Código
                </TableCell>
                <TableCell sx={{ fontWeight: 600, width: "350px" }}>
                  Referencia
                </TableCell>
                <TableCell
                  sx={{ fontWeight: 600, width: "60px", textAlign: "center" }}
                >
                  EMP
                </TableCell>
                <TableCell
                  sx={{ fontWeight: 600, width: "70px", textAlign: "center" }}
                >
                  CPed
                </TableCell>
                <TableCell
                  sx={{ fontWeight: 600, width: "70px", textAlign: "center" }}
                >
                  A Fact
                </TableCell>
                <TableCell
                  sx={{ fontWeight: 600, width: "70px", textAlign: "center" }}
                >
                  CDesp
                </TableCell>
                <TableCell
                  sx={{ fontWeight: 600, width: "100px", textAlign: "right" }}
                >
                  Precio
                </TableCell>
                <TableCell
                  sx={{ fontWeight: 600, width: "100px", textAlign: "right" }}
                >
                  P.Actual
                </TableCell>
                <TableCell
                  sx={{ fontWeight: 600, width: "80px", textAlign: "right" }}
                >
                  DIF
                </TableCell>
                <TableCell
                  sx={{ fontWeight: 600, width: "70px", textAlign: "center" }}
                >
                  DESC
                </TableCell>
                <TableCell
                  sx={{ fontWeight: 600, width: "60px", textAlign: "center" }}
                >
                  IVA
                </TableCell>
                <TableCell
                  sx={{ fontWeight: 600, width: "70px", textAlign: "center" }}
                >
                  DISP
                </TableCell>
                <TableCell
                  sx={{ fontWeight: 600, width: "80px", textAlign: "center" }}
                >
                  Acción
                </TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {isLoading ? (
                Array(5)
                  .fill(0)
                  .map((_, i) => <SkeletonRow key={i} />)
              ) : productosMemo.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={13} align="center" sx={{ py: 8 }}>
                    <Typography variant="h6">No hay productos</Typography>
                    <Typography variant="body2">
                      Haz clic en &quot;Agregar un producto&quot;
                    </Typography>
                  </TableCell>
                </TableRow>
              ) : (
                productosMemo.map((row) => (
                  <ProductoRow
                    key={row.ID}
                    row={row}
                    editandoEncabezado={editandoEncabezado}
                    onCambioValor={handleCambioValor}
                    onEliminar={handleEliminarLinea}
                  />
                ))
              )}
            </TableBody>
          </Table>
        </TableContainer>

        <Box
          sx={{
            p: 2,
            backgroundColor: "#fafafa",
            borderTop: "1px solid #e0e0e0",
          }}
        >
          <Button
            variant="contained"
            startIcon={<AddIcon />}
            sx={{
              backgroundColor: "#00796b",
              "&:hover": { backgroundColor: "#00493b" },
            }}
            onClick={() => setOpenProductosModal(true)}
            disabled={!editandoEncabezado || esRedireccionDesdeCrear}
          >
            Agregar un producto
          </Button>
        </Box>
      </Paper>

      <ProductosModal
        open={openProductosModal}
        onClose={() => setOpenProductosModal(false)}
        setOpen={setOpenProductosModal}
        addArticlesToOrder={handleAgregarProductos}
        setSelectedArticles={() => {}}
        selectedArticles={productosMemo}
      />
    </>
  );
};

TablaPed.propTypes = {
  productos: PropTypes.array,
  editandoEncabezado: PropTypes.bool,
  cargando: PropTypes.bool,
  esRedireccionDesdeCrear: PropTypes.bool,
  pedidoId: PropTypes.string,
  onActualizacionExitosa: PropTypes.func,
  onError: PropTypes.func,
};

export default TablaPed;
