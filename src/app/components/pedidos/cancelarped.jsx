"use client";

import React, { useState } from "react";
import PropTypes from "prop-types";
import { Button, CircularProgress } from "@mui/material";
import DeleteIcon from "@mui/icons-material/Delete";
import Swal from "sweetalert2";

const CancelarPedido = ({
  pedidoId,
  estadoPedido = "",
  disabled = false,
  esRedireccionDesdeCrear = false,
  onCancelarExitoso,
  usuario = "sistema",
  urlBase = "",
}) => {
  const [cargando, setCargando] = useState(false);
  const estaCancelado =
    estadoPedido?.toUpperCase() === "CANCELADO" ||
    estadoPedido?.toUpperCase() === "ANULADO" ||
    estadoPedido?.toUpperCase() === "C";
  const botonDeshabilitado =
    estaCancelado ||
    disabled ||
    !pedidoId ||
    esRedireccionDesdeCrear ||
    cargando;

  const handleCancelarPedido = async () => {
    if (!pedidoId || disabled || esRedireccionDesdeCrear || estaCancelado) {
      return;
    }

    const confirmacion = await Swal.fire({
      title: "¿Cancelar pedido?",
      text: `¿Estás seguro de cancelar el pedido ${pedidoId}? Esta acción no se podrá deshacer`,
      icon: "question",
      showCancelButton: true,
      confirmButtonColor: "#1976d2",
      cancelButtonColor: "#d32f2f",
      confirmButtonText: "Anular",
      cancelButtonText: "Cancelar",
      focusCancel: true,
      didOpen: () => {
        const popup = Swal.getPopup();
        popup.style.border = "2px solid #000000";
        popup.style.borderRadius = "10px";
      },
    });

    if (!confirmacion.isConfirmed) {
      return;
    }

    setCargando(true);

    try {
      const baseUrl = urlBase || "";
      const url = `${baseUrl}/pedidos/actualizacion_puntual/${pedidoId}?sw=3&usuario=${encodeURIComponent(usuario)}`;

      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
      });

      if (!response.ok) {
        const errorText = await response.text();
        let errorMessage = `Error ${response.status}: ${response.statusText}`;

        try {
          const errorData = JSON.parse(errorText);
          if (errorData.detail) {
            errorMessage = errorData.detail;
          } else if (errorData.message) {
            errorMessage = errorData.message;
          }
        } catch {
          if (errorText) {
            errorMessage = errorText.substring(0, 200);
          }
        }

        throw new Error(errorMessage);
      }

      let responseData;
      const contentType = response.headers.get("content-type");
      if (contentType && contentType.includes("application/json")) {
        responseData = await response.json();
      } else {
        responseData = await response.text();
      }

      Swal.fire({
        icon: "success",
        title: "Pedido cancelado",
        text: `El pedido ${pedidoId} ha sido cancelado`,
        timer: 2000,
        showConfirmButton: false,
      });

      if (onCancelarExitoso) {
        onCancelarExitoso({
          pedidoId,
          response: responseData,
        });
      }
    } catch (error) {
      console.error("Error al cancelar pedido:", error);

      Swal.fire({
        icon: "error",
        title: "Error al cancelar",
        text: error.message || "No se pudo cancelar el pedido",
        confirmButtonText: "Entendido",
      });
    } finally {
      setCargando(false);
    }
  };

  return (
    <Button
      title={estaCancelado ? "Pedido ya cancelado" : "Cancelar pedido"}
      aria-label="Cancelar pedido"
      variant="contained"
      sx={{
        color: "#ffffff",
        bgcolor: botonDeshabilitado ? "#9e9e9e" : "#d32f2f",
        "&:hover": {
          bgcolor: botonDeshabilitado ? "#9e9e9e" : "#b71c1c",
        },
        width: "45px",
        minWidth: "45px",
        height: "35px",
        px: 0,
        opacity: botonDeshabilitado ? 0.6 : 1,
        cursor: botonDeshabilitado ? "not-allowed" : "pointer",
      }}
      onClick={handleCancelarPedido}
      disabled={botonDeshabilitado}
    >
      {cargando ? (
        <CircularProgress size={20} color="inherit" />
      ) : (
        <DeleteIcon />
      )}
    </Button>
  );
};

CancelarPedido.propTypes = {
  pedidoId: PropTypes.string,
  estadoPedido: PropTypes.string,
  disabled: PropTypes.bool,
  esRedireccionDesdeCrear: PropTypes.bool,
  onCancelarExitoso: PropTypes.func,
  usuario: PropTypes.string,
  urlBase: PropTypes.string,
};

export default CancelarPedido;
