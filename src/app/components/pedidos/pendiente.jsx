"use client";

import React, { useCallback, useState, useEffect } from "react";
import PropTypes from "prop-types";
import DataGridRecordado from "../tablas/DataGridRecordado";
import {
  Box,
  Paper,
  Typography,
  Button,
} from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import Swal from "sweetalert2";
import { Conexion } from "@/conexion";
import { useAuth } from "@/context/authContext";
import { useRouter } from "next/navigation";
import { conIdFila, idFila } from "@/app/utils/idFila";
import { celdaDisp } from "@/app/utils/celdaDisp";

const Pendientes = ({
  pedidoId,
  esRedireccionDesdeCrear,
  cargandoDesdeMultiplesFuentes,
  from = null,
  estadoPedido = "",
  active = false,
  recargar = 0,
}) => {
  const router = useRouter();
  const { auth } = useAuth();
  const [productosPendientes, setProductosPendientes] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const [cargandoContenido, setCargandoContenido] = useState(false);
  const pedidoCancelado = ["C", "CANCELADO", "ANULADO"].includes(
    String(estadoPedido || "").trim().toUpperCase(),
  );

  const columnsPendientes = [
    { field: "ARTICULO", headerName: "CÓDIGO", width: 90, editable: false },
    {
      field: "DESCRIPCION",
      headerName: "REFERENCIA",
      width: 300,
      editable: false,
    },
    { field: "Em", headerName: "EMP", width: 75, editable: false },
    {
      field: "CPed",
      headerName: "C. PED",
      width: 70,
      type: "number",
      editable: false,
      valueFormatter: (value) => {
        if (value == null) return "";
        return value.toLocaleString("es-CO", { useGrouping: "always" });
      },
    },
    {
      field: "AFACT",
      headerName: "A FACT",
      width: 75,
      type: "number",
      editable: false,
      valueFormatter: (value) => {
        if (value == null) return "";
        return value.toLocaleString("es-CO", { useGrouping: "always" });
      },
    },
    {
      field: "CDesp",
      headerName: "C. DESP",
      width: 75,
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
      valueFormatter: (value) => {
        if (value == null) return "";
        const precio = Number(value).toFixed(0);
        return `${parseFloat(precio).toLocaleString("es-CO", { useGrouping: "always" })}`;
      },
      editable: false,
      type: "number",
    },
    {
      field: "PActual",
      headerName: "P. ACTUAL",
      width: 100,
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
      width: 70,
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
        return valorAbsoluto.toLocaleString(undefined, {
          minimumFractionDigits: 0,
          maximumFractionDigits: 0,
        });
      },
      type: "number",
      editable: false,
    },
    {
      field: "PORC_DCTO",
      headerName: "DESC",
      width: 70,
      valueFormatter: (value) => {
        if (value == null) return "";
        const precio = Number(value).toFixed(1);
        return `${parseFloat(precio).toLocaleString("es-CO", { useGrouping: "always" })}`;
      },
      editable: false,
      type: "number",
    },
    {
      field: "PORC_IMPUESTO",
      headerName: "IVA",
      width: 55,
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
      width: 75,
      type: "number",
      renderCell: celdaDisp,
      editable: false,
    },
  ];

  const cargarProductosPendientes = useCallback(async () => {
    if (!pedidoId || pedidoCancelado) return;

    try {
      setLoading(true);
      setError(false);
      setCargandoContenido(true);

      const response = await fetch(
        `${Conexion.url}/pedidos/articulos_pendientes/${pedidoId}`,
        {
          method: "GET",
          headers: { "Content-Type": "application/json" },
        },
      );

      // El backend responde 500 (o 404) cuando el pedido no tiene
      // artículos pendientes: se muestra "No hay artículos pendientes"
      if (response.status === 404 || response.status === 500) {
        setProductosPendientes([]);
        setError(false);
        return;
      }
      if (!response.ok) {
        throw new Error(`Error HTTP: ${response.status}`);
      }

      const datos = await response.json();

      if (datos && datos.length > 0) {
        setProductosPendientes(datos);
      } else {
        setProductosPendientes([]);
      }
      setError(false);
    } catch (error) {
      console.warn("No se pudieron cargar los artículos pendientes:", error);
      setError(true);
    } finally {
      setLoading(false);
      setCargandoContenido(false);
    }
  }, [pedidoId, pedidoCancelado]);

  const crearPedidoConPendientes = async () => {
    if (!productosPendientes || productosPendientes.length === 0) {
      Swal.fire({
        icon: "warning",
        title: "Sin artículos",
        text: "No hay artículos pendientes para crear un nuevo pedido",
      });
      return;
    }

    setLoading(true);
    const pedidoOriginalId = pedidoId; // Guardamos el ID original

    try {
      // 1. Obtener datos del pedido original
      const responsePedidoOriginal = await fetch(
        `${Conexion.url}/pedidos/encabezado/${pedidoOriginalId}`,
        { headers: { accept: "application/json" } },
      );
      if (!responsePedidoOriginal.ok)
        throw new Error("Error al obtener datos del pedido original");
      const pedidoOriginal = await responsePedidoOriginal.json();

      // 2. Crear el nuevo pedido
      const prefijo = "PPW";
      const fechaActual = new Date().toISOString();
      const fechaSolo = fechaActual.split("T")[0];
      const nuevoPedidoData = {
        FECHA: fechaActual,
        CLIENTE: String(pedidoOriginal.CLIENTE || "").trim() || "",
        NOMBRE_CLIENTE:
          String(pedidoOriginal.NOMBRE_CLIENTE || "").trim() || "",
        DIREC_EMBARQUE:
          String(pedidoOriginal.DIREC_EMBARQUE || "").trim() || "ND",
        DESC_DIREC_EMBARQUE:
          String(pedidoOriginal.DESC_DIREC_EMBARQUE || "").trim() || "",
        DIRECCION_FACTURA:
          String(
            pedidoOriginal.DIRECCION_FACTURA || pedidoOriginal.DIRECCION || "",
          ).trim() || "",
        CONDICION_PAGO: parseInt(pedidoOriginal.CONDICION_PAGO) || 0,
        VENDEDOR: String(pedidoOriginal.VENDEDOR || "").trim() || "0",
        DIVISION_GEOGRAFICA1:
          String(pedidoOriginal.DIVISION_GEOGRAFICA1 || "").trim() || "",
        DIVISION_GEOGRAFICA2:
          String(pedidoOriginal.DIVISION_GEOGRAFICA2 || "").trim() || "",
        U_CREADOPOR: String((auth?.PER_Usuario || auth?.USUARIO) || "").trim() || "",
        U_EDITADOPOR: String((auth?.PER_Usuario || auth?.USUARIO) || "").trim() || "",
        RUBRO1: String(pedidoOriginal.RUBRO1 || "").trim(),
        RUBRO2: String(pedidoOriginal.RUBRO2 || "").trim(),
        RUBRO3: String(pedidoOriginalId || "").trim(),
        RUBRO4: "",
        RUBRO5: String(pedidoOriginal.RUBRO5 || "").trim(),
        OBSERVACIONES: String(pedidoOriginal.OBSERVACIONES || "").trim(),
      };

      const responseNuevoPedido = await fetch(
        `${Conexion.url}/pedidos/encabezado_pedido/${prefijo}`,
        {
          method: "POST",
          headers: {
            accept: "application/json",
            "Content-Type": "application/json",
          },
          body: JSON.stringify(nuevoPedidoData),
        },
      );
      if (!responseNuevoPedido.ok) {
        const errorText = await responseNuevoPedido.text();
        throw new Error(`Error al crear el nuevo pedido: ${errorText}`);
      }

      const respuesta = await responseNuevoPedido.json();

      let nuevoPedidoId;
      if (typeof respuesta === "string") {
        nuevoPedidoId = respuesta;
      } else if (typeof respuesta === "object" && respuesta !== null) {
        nuevoPedidoId =
          respuesta.PEDIDO ||
          respuesta.id ||
          respuesta.pedidoId ||
          respuesta.numped ||
          respuesta.ID;

        if (!nuevoPedidoId) {
          for (const key of Object.keys(respuesta)) {
            const valor = respuesta[key];
            if (typeof valor === "string" && valor.match(/^PPW\d+$/)) {
              nuevoPedidoId = valor;
              break;
            }
          }
        }
      }

      nuevoPedidoId = String(nuevoPedidoId || respuesta).replace(
        /[^A-Z0-9]/gi,
        "",
      );

      if (!nuevoPedidoId) {
        throw new Error("No se pudo obtener el ID del nuevo pedido");
      }

      console.log("Nuevo pedido creado con ID:", nuevoPedidoId);

      // 3. Preparar TODAS las líneas para agregar masivamente
      const lineasParaAgregar = [];

      for (const producto of productosPendientes) {
        const cantidadAFacturar = parseFloat(producto.AFACT) || 0;

        if (cantidadAFacturar <= 0) {
          console.log(
            `Producto ${producto.ARTICULO} sin cantidad pendiente, se omite`,
          );
          continue;
        }

        lineasParaAgregar.push({
          ARTICULO: producto.ARTICULO,
          PRECIO_UNITARIO: parseFloat(producto.PRECIO) || 0,
          CANTIDAD_PEDIDA: cantidadAFacturar,
          PORC_DESCUENTO:
            producto.PORC_DCTO === "0E-8"
              ? 0
              : parseFloat(producto.PORC_DCTO) || 0,
          PORC_IMPUESTO1: parseFloat(producto.PORC_IMPUESTO) || 0,
          U_VALOR_IVA: parseFloat(producto.PORC_IMPUESTO) || 0,
          BODEGA: "1",
          FECHA_ENTREGA: fechaSolo,
          FECHA_PROMETIDA: fechaSolo,
        });
      }

      if (lineasParaAgregar.length === 0) {
        throw new Error(
          "No hay productos con cantidad pendiente válida para agregar",
        );
      }

      console.log(
        `Agregando ${lineasParaAgregar.length} líneas al pedido ${nuevoPedidoId}`,
      );

      const responseLineas = await fetch(
        `${Conexion.url}/pedidos/${nuevoPedidoId}/lineas-masivas/`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify(lineasParaAgregar),
        },
      );

      if (!responseLineas.ok) {
        const errorText = await responseLineas.text();
        console.error(
          `Error en creación masiva (${responseLineas.status}):`,
          errorText,
        );

        let errorMessage = `Error ${responseLineas.status}: ${responseLineas.statusText}`;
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

        throw new Error(errorMessage);
      }

      const responseData = await responseLineas.json();
      console.log("Líneas agregadas exitosamente:", responseData);

      // 5. Actualizar el pedido original con el ID del nuevo pedido
      try {
        const responseOriginalActual = await fetch(
          `${Conexion.url}/pedidos/encabezado/${pedidoOriginalId}`,
          {
            headers: { accept: "application/json" },
          },
        );

        let datosOriginalActual = {};
        if (responseOriginalActual.ok) {
          datosOriginalActual = await responseOriginalActual.json();
        }

        const datosActualizacionOriginal = {
          FECHA: datosOriginalActual.FECHA || fechaActual,
          CLIENTE:
            String(
              datosOriginalActual.CLIENTE || pedidoOriginal.CLIENTE || "",
            ).trim() || "",
          NOMBRE_CLIENTE:
            String(
              datosOriginalActual.NOMBRE_CLIENTE ||
                pedidoOriginal.NOMBRE_CLIENTE ||
                "",
            ).trim() || "",
          DIREC_EMBARQUE:
            String(
              datosOriginalActual.DIREC_EMBARQUE ||
                pedidoOriginal.DIREC_EMBARQUE ||
                "",
            ).trim() || "ND",
          DESC_DIREC_EMBARQUE:
            String(
              datosOriginalActual.DESC_DIREC_EMBARQUE ||
                pedidoOriginal.DESC_DIREC_EMBARQUE ||
                "",
            ).trim() || "",
          DIRECCION_FACTURA:
            String(
              datosOriginalActual.DIRECCION_FACTURA ||
                pedidoOriginal.DIRECCION_FACTURA ||
                "",
            ).trim() || "",
          DIVISION_GEOGRAFICA1:
            String(
              datosOriginalActual.DIVISION_GEOGRAFICA1 ||
                pedidoOriginal.DIVISION_GEOGRAFICA1 ||
                "",
            ).trim() || "",
          DIVISION_GEOGRAFICA2:
            String(
              datosOriginalActual.DIVISION_GEOGRAFICA2 ||
                pedidoOriginal.DIVISION_GEOGRAFICA2 ||
                "",
            ).trim() || "",
          CONDICION_PAGO:
            parseFloat(
              datosOriginalActual.CONDICION_PAGO ||
                pedidoOriginal.CONDICION_PAGO,
            ) || 0,
          VENDEDOR:
            String(
              datosOriginalActual.VENDEDOR || pedidoOriginal.VENDEDOR || "",
            ).trim() || "",
          U_EDITADOPOR: String((auth?.PER_Usuario || auth?.USUARIO) || "").trim() || "",
          RUBRO1: String(
            datosOriginalActual.RUBRO1 || pedidoOriginal.RUBRO1 || "",
          ).trim(),
          RUBRO2: String(
            datosOriginalActual.RUBRO2 || pedidoOriginal.RUBRO2 || "",
          ).trim(),
          RUBRO3: String(
            datosOriginalActual.RUBRO3 || pedidoOriginal.RUBRO3 || "",
          ).trim(),
          RUBRO4: String(nuevoPedidoId || "").trim(),
          RUBRO5: String(
            datosOriginalActual.RUBRO5 || pedidoOriginal.RUBRO5 || "",
          ).trim(),
          OBSERVACIONES: String(
            datosOriginalActual.OBSERVACIONES ||
              pedidoOriginal.OBSERVACIONES ||
              "",
          ).trim(),
        };

        const responseUpdateOriginal = await fetch(
          `${Conexion.url}/pedidos/actualizar_encabezado/${pedidoOriginalId}`,
          {
            method: "PUT",
            headers: {
              "Content-Type": "application/json",
              Accept: "application/json",
            },
            body: JSON.stringify(datosActualizacionOriginal),
          },
        );

        if (!responseUpdateOriginal.ok) {
          const errorText = await responseUpdateOriginal.text();
          console.error("Error al actualizar pedido original:", errorText);

          Swal.fire({
            icon: "warning",
            title: "Advertencia",
            text: "El nuevo pedido se creó pero no se pudo actualizar el campo Pendiente del pedido original",
            timer: 3000,
            showConfirmButton: false,
          });
        } else {
          console.log("Pedido original actualizado correctamente");
        }
      } catch (updateError) {
        console.error("Error actualizando pedido original:", updateError);
      }

      try {
        await fetch(
          `${
            Conexion.url
          }/pedidos/actualizacion_puntual/${pedidoOriginalId}?sw=1&usuario=${
            (auth?.PER_Usuario || auth?.USUARIO)
          }`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
          },
        );
      } catch (cancelError) {
        console.error("Error al procesar pedido original:", cancelError);
      }

      const pedidoTemp = [
        {
          PEDIDO: nuevoPedidoId,
          CLIENTE: pedidoOriginal.CLIENTE,
          NOMBRE_CLIENTE: pedidoOriginal.NOMBRE_CLIENTE,
          NOMBRE_RAZON: pedidoOriginal.NOMBRE_CLIENTE,
          DIREC_EMBARQUE: pedidoOriginal.DIREC_EMBARQUE || "",
          DESC_DIREC_EMBARQUE: pedidoOriginal.DESC_DIREC_EMBARQUE || "",
          DIRECCION_FACTURA: pedidoOriginal.DIRECCION_FACTURA || "",
          CONDICION_PAGO: pedidoOriginal.CONDICION_PAGO,
          VENDEDOR: pedidoOriginal.VENDEDOR,
          FECHA_PEDIDO: fechaActual,
          DIVISION_GEOGRAFICA1: pedidoOriginal.DIVISION_GEOGRAFICA1,
          DIVISION_GEOGRAFICA2: pedidoOriginal.DIVISION_GEOGRAFICA2,
          U_CREADOPOR: (auth?.PER_Usuario || auth?.USUARIO),
          U_EDITADOPOR: (auth?.PER_Usuario || auth?.USUARIO),
          RUBRO1: pedidoOriginal.RUBRO1 || "",
          RUBRO2: pedidoOriginal.RUBRO2 || "",
          RUBRO3: pedidoOriginalId,
          RUBRO4: "",
          RUBRO5: pedidoOriginal.RUBRO5 || "",
          OBSERVACIONES: pedidoOriginal.OBSERVACIONES || "",
        },
      ];

      localStorage.setItem("pedidoRecienCreado", nuevoPedidoId);
      localStorage.setItem("pedidoTemp", JSON.stringify(pedidoTemp));
      sessionStorage.setItem("pedidoBackup", JSON.stringify(pedidoTemp[0]));

      Swal.fire({
        icon: "success",
        title: "¡Pedido creado!",
        timer: 2000,
        showConfirmButton: false,
      });

      setTimeout(() => {
        const dataToSend = {
          pedidoId: nuevoPedidoId,
          tab: 0,
          from: from || null,
        };
        const jsonString = JSON.stringify(dataToSend);
        const base64 = btoa(jsonString);
        window.location.href = `/start/pedidos/pedidosC?data=${base64}`;
      }, 1500);
    } catch (error) {
      console.error("Error al crear pedido con pendientes:", error);
      Swal.fire({
        icon: "error",
        title: "Error",
        text: error.message || "No se pudo crear el nuevo pedido",
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!active || !pedidoId || esRedireccionDesdeCrear) return;
    if (pedidoCancelado) {
      setProductosPendientes([]);
      setError(false);
      setLoading(false);
      setCargandoContenido(false);
      return;
    }

    if (pedidoId) {
      cargarProductosPendientes();
    }
  }, [pedidoId, esRedireccionDesdeCrear, pedidoCancelado, active, cargarProductosPendientes, recargar]);

  const renderNoRowsOverlay = () => {
    if (loading || cargandoContenido || cargandoDesdeMultiplesFuentes) {
      return (
        <Box
          sx={{
            height: "auto",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexDirection: "column",
          }}
        >
          <Typography variant="body2" sx={{ color: "#666" }}>
            {cargandoDesdeMultiplesFuentes
              ? "Recuperando datos…"
              : "Cargando artículos pendientes…"}
          </Typography>
        </Box>
      );
    }

    if (error) {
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
          {pedidoCancelado
            ? "El pedido está cancelado; no se consultan artículos pendientes"
            : "No se pudieron cargar los artículos pendientes"}
        </Box>
      );
    }

    if (!productosPendientes || productosPendientes.length === 0) {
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
          <Typography variant="h6" sx={{ color: "#666", textAlign: "center" }}>
            No hay artículos pendientes
          </Typography>
          <Typography
            variant="body2"
            sx={{ color: "#999", textAlign: "center" }}
          >
            Todos los artículos han sido completados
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
          fontSize: "1rem",
          color: "#666",
          fontWeight: "bold",
        }}
      >
        No se encontraron resultados
      </Box>
    );
  };

  // Botones "+" (arriba) y "Nuevo" (debajo de la tabla)
  const confirmarNuevoPedido = () => {
    Swal.fire({
      title: "Nuevo Pedido",
      html: `
        <div style="text-align: center;">
          <p>¿Deseas crear un nuevo pedido con los artículos pendientes?</p>
        </div>
      `,
      icon: "question",
      showCancelButton: true,
      confirmButtonColor: "#00796b",
      confirmButtonText: "Crear pedido",
      cancelButtonText: "Cancelar",
      cancelButtonColor: "#37474f",
      didOpen: () => {
        const popup = Swal.getPopup();
        popup.style.border = "2px solid #000000";
        popup.style.borderRadius = "10px";
      },
    }).then((result) => {
      if (result.isConfirmed) {
        crearPedidoConPendientes();
      }
    });
  };

  const sinPendientes =
    loading || !productosPendientes || productosPendientes.length === 0;

  return (
    <>
    {/* A la derecha de las pestañas del pedido */}
    <Button
      title="Nuevo pedido con los artículos pendientes"
      aria-label="Nuevo pedido con los artículos pendientes"
      variant="contained"
      sx={{ position: "absolute", top: -48, right: 0, zIndex: 2, minWidth: 48, height: 30 }}
      onClick={confirmarNuevoPedido}
      disabled={sinPendientes || esRedireccionDesdeCrear}
    >
      <AddIcon />
    </Button>
    <Paper
      elevation={3}
      sx={{
        width: "100%",
        boxShadow: 4,
      }}
    >
      {/* Las columnas se acomodan al ancho: se ve todo sin correr a la derecha */}
      <DataGridRecordado
        recordarComo="articulosPendientes"
        density="compact"
        rows={conIdFila(productosPendientes, "ARTICULO")}
        columns={columnsPendientes}
        pageSizeOptions={[20, 30, 40]}
        getRowId={idFila}
        autoHeight
        loading={
          (loading || cargandoContenido || cargandoDesdeMultiplesFuentes) &&
          productosPendientes.length === 0
        }
        initialState={{
          pagination: {
            paginationModel: { page: 0, pageSize: 20 },
          },
        }}
        slots={{
          noRowsOverlay: renderNoRowsOverlay,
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
        }}
      />

      {/* Botón AGREGAR centrado debajo de la tabla */}
      <Box
        sx={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          p: 2,
          borderTop: "1px solid #e0e0e0",
          backgroundColor: "#f5f5f5",
        }}
      >
        <Button
          variant="contained"
          color="primary"
          startIcon={<AddIcon />}
          onClick={confirmarNuevoPedido}
          disabled={sinPendientes}
          sx={{
            minWidth: "120px",
            fontWeight: "bold",
          }}
        >
          {loading ? "Cargando…" : "Nuevo"}
        </Button>
      </Box>
    </Paper>
    </>
  );
};

Pendientes.propTypes = {
  pedidoId: PropTypes.string,
  esRedireccionDesdeCrear: PropTypes.bool,
  cargandoDesdeMultiplesFuentes: PropTypes.bool,
  from: PropTypes.string,
  estadoPedido: PropTypes.string,
  active: PropTypes.bool,
};

Pendientes.defaultProps = {
  pedidoId: null,
  esRedireccionDesdeCrear: false,
  cargandoDesdeMultiplesFuentes: false,
  from: null,
  estadoPedido: "",
  active: false,
};

export default Pendientes;
