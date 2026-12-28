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
import { useAuth } from "@/context/authContext";
import CloseIcon from "@mui/icons-material/Close";
import SaveIcon from "@mui/icons-material/Save";

export default function ActualizarConsulta({
  pedido,
  empleados,
  onUpdated,
  autoOpen = false, // 🆕 Permite abrir modal automáticamente
}) {
  const { auth, loading } = useAuth();
  const [empleadoSeleccionado, setEmpleadoSeleccionado] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const [autorizado, setAutorizado] = useState(false);
  const [verificando, setVerificando] = useState(true);
  const [open, setOpen] = useState(false);

  // 🧠 DEBUG: ver qué llega como empleados y pedido
  useEffect(() => {
    console.log("📦 Pedido recibido en modal:", pedido);
    console.log("👥 Empleados recibidos en modal:", empleados);
  }, [pedido, empleados]);

  // 🧠 Efecto para abrir automáticamente el modal cuando autoOpen es true
  useEffect(() => {
    if (autoOpen && pedido) handleOpen();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoOpen, pedido]);

  // 🟢 Función para abrir el modal con validación de permisos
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

    if (!Number.isFinite(permiso) || ![2, 4].includes(permiso)) {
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
  };

  // 💾 Guardar cambios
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

    if (!pedido?.id) {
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
      // Por la app: así la lista que guarda en memoria queda al día sin
      // volver a bajarla completa (ver src/app/api/asignaciones/route.js)
      const url = `/api/asignaciones/?id=${encodeURIComponent(pedido.id)}`;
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

      console.log("📤 Enviando actualización:", bodyData);

      const res = await fetch(url, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(bodyData),
      });

      if (!res.ok) throw new Error(`Error ${res.status}: ${res.statusText}`);

      Swal.fire({
        icon: "success",
        title: "✅ Entrega actualizada",
        text: "La información se guardó correctamente.",
        confirmButtonColor: "#00796b",
      });

      handleClose();

      // 🔹 Retorna los datos del pedido actualizado para que el padre lo use
      onUpdated?.({
        ...pedido,
        PEDIDO: pedido.PEDIDO || pedido.pedido,
      });
    } catch (error) {
      console.error("❌ Error al guardar:", error);
      Swal.fire({
        icon: "error",
        title: "Error al guardar",
        text:
          error.message ||
          "No se pudo actualizar la entrega. Intente nuevamente.",
        confirmButtonColor: "#00796b",
      });
    } finally {
      setGuardando(false);
    }
  };

  // 🔄 Si está verificando permisos o cargando usuario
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

  // 🧩 Manejo robusto del Autocomplete
  const listaEmpleados = Array.isArray(empleados) ? empleados : [];
  const sinOpciones = !listaEmpleados.length;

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
            <strong>Entregado por:</strong>{" "}
            {pedido.NOMBRE ||
              pedido.nombre ||
              pedido.RESPONSABLE ||
              pedido.responsable ||
              pedido.EMPLEADO ||
              pedido.empleado ||
              "—"}
          </Typography>
        </Box>

        <Autocomplete
          options={listaEmpleados}
          loading={!listaEmpleados.length}
          noOptionsText={
            sinOpciones ? "⚠️ No hay empleados disponibles" : "Sin resultados"
          }
          getOptionLabel={(option) =>
            option?.NOMBRE ||
            option?.nombre ||
            option?.NOMBRES ||
            option?.nombres ||
            "Sin nombre"
          }
          value={empleadoSeleccionado}
          onChange={(_, value) => setEmpleadoSeleccionado(value)}
          renderInput={(params) => (
            <TextField
              {...params}
              label="Seleccionar nuevo responsable"
              size="small"
              required
              slotProps={{
                ...params.slotProps,

                input: {
                  ...params.slotProps.input,
                  endAdornment: (
                    <>
                      {(!listaEmpleados.length && (
                        <CircularProgress
                          color="inherit"
                          size={20}
                        />
                      )) ||
                        null}
                      {params.slotProps.input.endAdornment}
                    </>
                  ),
                }
              }}
            />
          )}
          sx={{ mb: 3 }}
        />

        {/* 🔘 Botones */}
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

// 🎨 Estilos reutilizables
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
