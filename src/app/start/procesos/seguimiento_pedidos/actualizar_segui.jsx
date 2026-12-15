"use client";

import React, { useState, useEffect } from "react";
import {
  Modal,
  Box,
  Typography,
  Button,
  Autocomplete,
  TextField,
  CircularProgress,
  Tooltip,
} from "@mui/material";
import Swal from "sweetalert2";
import { Conexion } from "@/conexion";
import { useAuth } from "@/context/authContext";
import CloseIcon from "@mui/icons-material/Close";
import SaveIcon from "@mui/icons-material/Save";

export default function ActualizarSeguimiento({
  pedido,
  empleados,
  onUpdated,
  onClose,
  autoOpen = false,
}) {
  const { auth, loading } = useAuth();
  const [empleadoSeleccionado, setEmpleadoSeleccionado] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const [autorizado, setAutorizado] = useState(false);
  const [verificando, setVerificando] = useState(true);
  const [open, setOpen] = useState(false);

  // 🧠 Autoabrir si viene con autoOpen
  useEffect(() => {
    if (autoOpen && pedido) handleOpen();
  }, [autoOpen, pedido]);

  const handleOpen = () => {
    if (loading) return;

    if (!auth) {
      Swal.fire({
        title: "🔒 Acceso restringido",
        text: "Debe iniciar sesión para actualizar entregas.",
        icon: "warning",
        confirmButtonColor: "#00796b",
      });
      return;
    }

    const permiso = Number(
      auth?.PERAUTOPED ??
        auth?.perautoped ??
        auth?.PER_AUTOPED ??
        auth?.user?.PERAUTOPED ??
        auth?.user?.perautoped ??
        auth?.user?.PER_AUTOPED ??
        NaN
    );

    if (![2, 4].includes(permiso)) {
      Swal.fire({
        title: "🚫 No autorizado",
        text: "No tienes permiso para actualizar entregas.",
        icon: "error",
        confirmButtonColor: "#00796b",
      });
      setAutorizado(false);
      setVerificando(false);
      return;
    }

    setAutorizado(true);
    setVerificando(false);
    setOpen(true);
  };

  const handleClose = () => {
    setEmpleadoSeleccionado(null);
    setOpen(false);
    onClose?.();
  };

  // 💾 Guardar
  const handleGuardar = async () => {
    if (!autorizado) {
      Swal.fire({
        icon: "error",
        title: "Acceso denegado",
        text: "No tiene permiso para guardar esta actualización.",
        confirmButtonColor: "#00796b",
      });
      return;
    }

    if (!empleadoSeleccionado) {
      Swal.fire({
        title: "⚠️ Campos incompletos",
        text: "Debe seleccionar quién entregó el pedido.",
        icon: "warning",
        confirmButtonColor: "#00796b",
      });
      return;
    }

    if (!pedido?.id && !pedido?.ID) {
      Swal.fire({
        icon: "error",
        title: "Error en los datos",
        text: "No se encontró el ID del pedido.",
        confirmButtonColor: "#00796b",
      });
      return;
    }

    setGuardando(true);

    try {
      const url = `${Conexion.url}/pedidos_gestion/editar/${
        pedido.id ?? pedido.ID
      }`;
      const bodyData = {
        PEDIDO: pedido.PEDIDO || pedido.pedido || "",
        FECHA_GESTION: new Date().toISOString(),
        ID_TIPO_GESTION: pedido.ID_TIPO_GESTION,
        ID_EMPLEADO:
          empleadoSeleccionado.CEDULA ||
          empleadoSeleccionado.id ||
          empleadoSeleccionado.ID_EMPLEADO ||
          "",
        NOTAS:
          pedido.NOTAS ||
          `Entrega actualizada por ${auth?.user?.NOMBRE || "usuario"}`,
      };

      const res = await fetch(url, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(bodyData),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `Error ${res.status}`);

      Swal.fire({
        icon: "success",
        title: "✅ Entrega actualizada",
        text: "La información se guardó correctamente.",
        confirmButtonColor: "#00796b",
      });

      handleClose();
      onUpdated?.({ ...pedido, PEDIDO: pedido.PEDIDO || pedido.pedido });
    } catch (error) {
      console.error("❌ Error al actualizar entrega:", error);
      Swal.fire({
        icon: "error",
        title: "Error al guardar",
        text: "No se pudo actualizar la entrega. Intente nuevamente.",
        confirmButtonColor: "#00796b",
      });
    } finally {
      setGuardando(false);
    }
  };

  if (verificando || loading) {
    return (
      <Modal open={open}>
        <Box
          sx={{
            ...estilosModal,
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
          }}
        >
          <CircularProgress />
        </Box>
      </Modal>
    );
  }

  if (!autorizado) return null;

  return (
    <Modal
      open={open}
      onClose={handleClose}
    >
      <Box sx={estilosModal}>
        <Typography
          variant="h6"
          sx={{ fontWeight: "bold", mb: 2, textAlign: "center" }}
        >
          Actualizar Entrega
        </Typography>

        <Box sx={{ mb: 2 }}>
          <Typography variant="subtitle1">
            <strong>Pedido:</strong> {pedido.PEDIDO || pedido.pedido}
          </Typography>
          <Typography variant="subtitle1">
            <strong>Responsable actual:</strong> {pedido.responsable || "—"}
          </Typography>
        </Box>

        <Autocomplete
          options={empleados}
          getOptionLabel={(option) => option.NOMBRE || option.nombre || ""}
          value={empleadoSeleccionado}
          onChange={(_, value) => setEmpleadoSeleccionado(value)}
          renderInput={(params) => (
            <TextField
              {...params}
              label="Seleccionar nuevo responsable"
              size="small"
              required
            />
          )}
          sx={{ mb: 3 }}
        />

        <Box sx={{ display: "flex", justifyContent: "flex-end", gap: 2 }}>
          <Tooltip
            title="Cancelar y cerrar"
            arrow
          >
            <span>
              <Button
                variant="contained"
                startIcon={<CloseIcon />}
                color="neutro"
                onClick={handleClose}
                disabled={guardando}
                sx={estilosBotonCancelar}
              >
                Cancelar
              </Button>
            </span>
          </Tooltip>

          <Tooltip
            title="Guardar cambios"
            arrow
          >
            <span>
              <Button
                variant="contained"
                startIcon={!guardando && <SaveIcon />}
                onClick={handleGuardar}
                disabled={guardando}
                sx={estilosBotonGuardar}
              >
                {guardando ? (
                  <CircularProgress
                    size={24}
                    color="inherit"
                  />
                ) : (
                  "Guardar"
                )}
              </Button>
            </span>
          </Tooltip>
        </Box>
      </Box>
    </Modal>
  );
}

// 🎨 Estilos
const estilosModal = {
  position: "absolute",
  top: "50%",
  left: "50%",
  transform: "translate(-50%, -50%)",
  bgcolor: "background.paper",
  boxShadow: 24,
  p: 4,
  borderRadius: 3,
  width: 400,
  outline: "none",
};

const estilosBotonCancelar = {
  borderColor: "#808080",
  color: "#808080",
  px: 3,
  py: 1,
  borderRadius: 2,
  fontWeight: "bold",
  transition: "all 0.2s ease",
  "&:hover": {
    transform: "scale(1.08)",
    boxShadow: "0 4px 10px rgba(0,0,0,0.2)",
  },
};

const estilosBotonGuardar = {
  backgroundColor: "#1976d2",
  px: 3,
  py: 1,
  borderRadius: 2,
  fontWeight: "bold",
  transition: "all 0.2s ease",
  "&:hover": {
    transform: "scale(1.08)",
    boxShadow: "0 4px 10px rgba(0,0,0,0.2)",
    backgroundColor: "#115293",
  },
};
