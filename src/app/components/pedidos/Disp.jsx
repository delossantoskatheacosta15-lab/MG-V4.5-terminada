import React, { useState } from "react";
import PropTypes from "prop-types";
import { Button, CircularProgress, Box } from "@mui/material";
import Swal from "sweetalert2";
import { Conexion } from "@/conexion";
import { useAuth } from "@/context/authContext";
import { esc } from "@/app/utils/escaparHtml";

export const Disp = ({
  pedidoId,
  clienteId,
  clienteP,
  onActualizacionExitosa,
  disabled = false,
  esRedireccionDesdeCrear = false,
  totalesNumericos = null,
  // Se llama antes de actualizar (p. ej. guardar lo que se está editando).
  // Si devuelve false, no se actualiza la disponibilidad.
  antesDeActualizar = null,
  // true (modo editar): sin preguntas ni avisos, solo el botón girando.
  // Los errores sí se muestran.
  silencioso = false,
}) => {
  const { auth } = useAuth();
  const [actualizando, setActualizando] = useState(false);

  const verificarClienteMorosoInactivo = async () => {
    if (!clienteId) return false;

    try {
      const response = await fetch(
        `${Conexion.url}/clientes/listar/${clienteId}`,
      );

      if (response.ok) {
        const [clienteInfo] = await response.json();
        if (!clienteInfo) return false;

        const esMoroso = clienteInfo.MOROSO === "S";
        const esInactivo = clienteInfo.ACTIVO === "N";

        if (esMoroso || esInactivo) {
          await Swal.fire({
            icon: "warning",
            title: esMoroso ? "Cliente Moroso" : "Cliente Inactivo",
            html: `
              <div style="text-align: center;">
                <p><strong>Pedido:</strong> ${esc(pedidoId || "N/A")}</p>
                <p><strong>Cliente:</strong> ${esc(clienteId)}</p>
                <p><strong>Nombre:</strong> ${esc(clienteInfo.NOMBREALIAS || clienteInfo.NOMBRE_RAZON || "")}</p>
                <p style="color: ${esMoroso ? "#d32f2f" : "#757575"}; font-weight: bold; margin-top: 15px;">
                  ${
                    esMoroso
                      ? "Cliente Moroso, por favor comunicarse con cartera"
                      : "Cliente marcado como inactivo"
                  }
                </p>
                <p><strong>No se puede actualizar la disponibilidad</strong></p>
              </div>
            `,
            confirmButtonText: "ENTENDIDO",
            confirmButtonColor: esMoroso ? "#d32f2f" : "#757575",
          });
          return true;
        }
      }
    } catch (error) {
      console.warn("Error al verificar cliente:", error);
    }
    return false;
  };

  // Función para actualizar los totales en el encabezado
  const actualizarTotalesEncabezado = async () => {
    if (!pedidoId || !totalesNumericos) return true;

    try {
      const datosTotales = {
        FECHA: clienteP?.FECHA_PEDIDO,
        CLIENTE: clienteP?.CLIENTE,
        NOMBRE_CLIENTE: clienteP?.NOMBRE_RAZON || clienteP?.NOMBRE_CLIENTE,
        DIRECCION_FACTURA: clienteP?.DIRECCION_FACTURA || clienteP?.DIRECCION,
        DIREC_EMBARQUE: clienteP?.DIREC_EMBARQUE || "",
        DESC_DIREC_EMBARQUE: clienteP?.DESC_DIREC_EMBARQUE || "",
        CONDICION_PAGO: parseFloat(clienteP?.CONDICION_PAGO) || 0,
        VENDEDOR: clienteP?.VENDEDOR || "",
        DIVISION_GEOGRAFICA1:
          clienteP?.DIVISION_GEOGRAFICA1 || clienteP?.DIVISION_GEOGRAFICA || "",
        DIVISION_GEOGRAFICA2: clienteP?.DIVISION_GEOGRAFICA2 || "",
        // Queda el usuario de quien da DISP (es el que Cartera muestra en
        // "Enviado por")
        U_EDITADOPOR:
          auth?.PER_Usuario || auth?.USUARIO || clienteP?.U_EDITADOPOR || "",
        U_COMPESPECIAL: clienteP?.U_COMPESPECIAL || "NO",
        RUBRO1: clienteP?.RUBRO || clienteP?.RUBRO1 || "",
        RUBRO2: clienteP?.RUBRO2 || "",
        RUBRO3: clienteP?.RUBRO3 || "",
        RUBRO4: clienteP?.RUBRO4 || "",
        RUBRO5: clienteP?.RUBRO5 || "",
        OBSERVACIONES: clienteP?.OBSERVACIONES || "",
        IMPRESO: clienteP?.IMPRESO,
        // Valores numéricos puros (sin formato)
        TOTAL_A_FACTURAR: totalesNumericos.TOTAL_A_FACTURAR || 0,
        TOTAL_MERCADERIA: totalesNumericos.TOTAL_MERCADERIA || 0,
        TOTAL_IMPUESTO1: totalesNumericos.TOTAL_IMPUESTO1 || 0,
        BASE_IMPUESTO1: totalesNumericos.BASE_IMPUESTO1 || 0,
      };

      const response = await fetch(
        `${Conexion.url}/pedidos/actualizar_encabezado/${pedidoId}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify(datosTotales),
        },
      );

      if (!response.ok) {
        console.warn("Error al actualizar totales:", response.status);
        return false;
      }

      return true;
    } catch (error) {
      console.error("Error en actualizarTotalesEncabezado:", error);
      return false;
    }
  };

  const actualizarDisp = async () => {
    if (disabled || esRedireccionDesdeCrear) return;

    try {
      const tieneProblema = await verificarClienteMorosoInactivo();
      if (tieneProblema) return;

      const confirmacion = silencioso ? { isConfirmed: true } : await Swal.fire({
        title: "¿Actualizar disponibilidad?",
        html: `
          <div style="text-align: center;">
            <p>¿Está seguro de actualizar la existencia DISPONIBLE y la cantidad a FACTURAR?</p>
          </div>
        `,
        icon: "question",
        showCancelButton: true,
        confirmButtonColor: "#1976d2",
        cancelButtonColor: "#d32f2f",
        confirmButtonText: "Sí, actualizar",
        cancelButtonText: "Cancelar",
        focusCancel: true,
        didOpen: () => {
          const popup = Swal.getPopup();
          if (popup) {
            popup.style.border = "2px solid #000000";
            popup.style.borderRadius = "10px";
          }
        },
      });

      if (!confirmacion.isConfirmed) return;

      setActualizando(true);

      if (antesDeActualizar) {
        const listo = await antesDeActualizar();
        if (!listo) return;
      }

      if (!silencioso) {
        Swal.fire({
          title: "Actualizando disponibilidad...",
          text: "Por favor espere",
          allowOutsideClick: false,
          didOpen: () => {
            Swal.showLoading();
          },
        });
      }

      if (totalesNumericos) {
        await actualizarTotalesEncabezado();
      }

      const response = await fetch(
        `${Conexion.url}/pedidos/actualizar_disponible/${pedidoId}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
        },
      );

      if (!silencioso) Swal.close();

      if (response.ok) {
        if (!silencioso) {
          await Swal.fire({
            icon: "success",
            title: "¡Actualización exitosa!",
            text: "La disponibilidad y cantidad a facturar se han actualizado correctamente.",
            timer: 2000,
            showConfirmButton: false,
          });
        }

        // Notificar al componente padre para recargar los productos
        if (onActualizacionExitosa) {
          onActualizacionExitosa();
        }
      } else {
        const errorText = await response.text();
        console.error("Error en la actualización:", errorText);

        await Swal.fire({
          icon: "error",
          title: "Error en la actualización",
          text: "No se pudo actualizar la disponibilidad. Por favor, intente nuevamente.",
          confirmButtonText: "Entendido",
        });
      }
    } catch (error) {
      console.error("Error de red", error);

      Swal.fire({
        title: "Error de conexión",
        text: "No se pudieron actualizar los productos. Por favor, revise su conexión e intente nuevamente.",
        icon: "error",
        confirmButtonText: "Entendido",
      });
    } finally {
      setActualizando(false);
    }
  };

  return (
    <Button
      title="Actualizar disponibilidad"
      aria-label="Actualizar disponibilidad"
      variant="contained"
      sx={{
        color: "#ffffff",
        bgcolor: "#1976d2",
        "&:hover": { bgcolor: "#2261e0" },
        width: "55px",
        minWidth: "55px",
        height: "35px",
      }}
      onClick={actualizarDisp}
      disabled={disabled || esRedireccionDesdeCrear || actualizando}
    >
      {actualizando ? (
        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
          <CircularProgress size={16} color="inherit" />
          <span>DISP</span>
        </Box>
      ) : (
        "DISP"
      )}
    </Button>
  );
};

Disp.propTypes = {
  pedidoId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  clienteId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  clienteP: PropTypes.object,
  onActualizacionExitosa: PropTypes.func,
  antesDeActualizar: PropTypes.func,
  silencioso: PropTypes.bool,
  disabled: PropTypes.bool,
  esRedireccionDesdeCrear: PropTypes.bool,
  totalesNumericos: PropTypes.shape({
    TOTAL_A_FACTURAR: PropTypes.number,
    TOTAL_MERCADERIA: PropTypes.number,
    TOTAL_IMPUESTO1: PropTypes.number,
    BASE_IMPUESTO1: PropTypes.number,
  }),
};

export default Disp;
