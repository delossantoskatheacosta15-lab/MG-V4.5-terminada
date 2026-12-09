import React, { useState } from "react";
import Button from "@mui/material/Button";
import Swal from "sweetalert2";
import LockIcon from "@mui/icons-material/Lock";
import CircularProgress from "@mui/material/CircularProgress";

const Especial = ({
  pedidoId,
  usuario,
  disabled = false,
  esEspecial = false,
  onEspecialChange,
  urlBase = "",
}) => {
  const [cargando, setCargando] = useState(false);

  const handleMarcarEspecial = async () => {
    if (esEspecial) {
      const result = await Swal.fire({
        text: "Este pedido ya está marcado. ¿Desea cambiarlo?",
        icon: "warning",
        showCancelButton: true,
        confirmButtonColor: "#1976d2",
        cancelButtonColor: "#d32f2f",
        confirmButtonText: "Sí",
        cancelButtonText: "No",
        didOpen: () => {
          const popup = Swal.getPopup();
          popup.style.border = "2px solid #000000";
          popup.style.borderRadius = "10px";
        },
      });

      if (result.isConfirmed) {
        await actualizarEstado(1);
      }
    } else {
      const result = await Swal.fire({
        text: "¿Desea marcarlo como especial?",
        icon: "question",
        showCancelButton: true,
        confirmButtonColor: "#1976d2",
        cancelButtonColor: "#d32f2f",
        confirmButtonText: "Sí",
        cancelButtonText: "No",
        didOpen: () => {
          const popup = Swal.getPopup();
          popup.style.border = "2px solid #000000";
          popup.style.borderRadius = "10px";
        },
      });

      if (result.isConfirmed) {
        await actualizarEstado(0);
      }
    }
  };

  const actualizarEstado = async (sw) => {
    setCargando(true);

    try {
      const response = await fetch(
        `${urlBase}/pedidos/actualizacion_puntual/${pedidoId}?sw=${sw}&usuario=${usuario}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
        },
      );

      if (!response.ok) {
        throw new Error("Error en la petición");
      }

      const data = await response.json();

      if (onEspecialChange) {
        onEspecialChange(sw === 0);
      }
    } catch (error) {
      console.error("Error:", error);
      Swal.fire({
        title: "Error",
        text: "Hubo un problema al actualizar el estado del pedido.",
        icon: "error",
        confirmButtonText: "Aceptar",
      });
    } finally {
      setCargando(false);
    }
  };

  return (
    <Button
      title={
        esEspecial
          ? "Quitar marca especial (Descomprometer)"
          : "Marcar como especial (Comprometer)"
      }
      aria-label={esEspecial ? "Descomprometer pedido" : "Comprometer pedido"}
      variant="contained"
      sx={{
        color: "#ffffff",
        bgcolor: esEspecial ? "#000000" : "#000000",
        "&:hover": {
          bgcolor: esEspecial ? "#000000" : "#000000",
        },
        width: "40px",
        minWidth: "40px",
        height: "35px",
        padding: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        ml: 1,
        opacity: cargando ? 0.7 : 1,
      }}
      onClick={handleMarcarEspecial}
      disabled={disabled || cargando}
    >
      {cargando ? (
        <CircularProgress size={20} sx={{ color: "#ffffff" }} />
      ) : esEspecial ? (
        <LockIcon fontSize="small" />
      ) : (
        <LockIcon fontSize="small" />
      )}
    </Button>
  );
};

export default Especial;
