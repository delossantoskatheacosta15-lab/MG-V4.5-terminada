"use client";

import React from "react";

import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  DialogContentText,
  Button,
  Box,
  Typography,
} from "@mui/material";
import { Trash2, AlertCircle } from "lucide-react";

const DialogoConfirmacion = React.memo(
  ({
    open,
    onClose,
    onConfirm,
    titulo = "Confirmar acción",
    mensaje = "¿Está seguro de que desea realizar esta acción?",
    textoConfirmar = "Confirmar",
    textoCancelar = "Cancelar",
    tipo = "advertencia",
  }) => {
    const getColorsByType = () => {
      switch (tipo) {
        case "peligro":
          return {
            primary: "#E11D48",
            light: "#FEF2F2",
            border: "#FCA5A5",
            gradient: "linear-gradient(135deg, #FECACA, #FEE2E2)", // Degradado rojo
          };
        case "informativo":
          return {
            primary: "#2563EB",
            light: "#EFF6FF",
            border: "#BFDBFE",
            gradient: "linear-gradient(135deg, #DBEAFE, #EFF6FF)", // Degradado azul
          };
        default:
          return {
            primary: "#b71c1c",
            light: "#FFF9F0",
            border: "#F3E9D2",
            gradient: "linear-gradient(135deg, #FFFDF8, #FFF9F0)", // Degradado naranja claro
          };
      }
    };
    const colors = getColorsByType();

    return (
      // Diálogo principal de Material-UI
      <Dialog
        open={open} // Controla visibilidad
        onClose={onClose} // Función al intentar cerrar
        maxWidth="xs"
        fullWidth
        slotProps={{
          paper: {
            sx: {
              borderRadius: 4,
              overflow: "hidden",
              boxShadow: "0 10px 40px rgba(0,0,0,0.15)",
              border: `1px solid ${colors.border}`,
              background: colors.gradient,
            },
          }
        }}
      >
        {/* ENCABEZADO DEL DIÁLOGO */}
        <DialogTitle
          sx={{
            display: "flex",
            alignItems: "center",
            gap: 2,
            py: 3,
            px: 4,
            backgroundColor: colors.light,
            borderBottom: `1px solid ${colors.border}`,
          }}
        >
          {/* CÍRCULO DEL ÍCONO */}
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: 46,
              height: 46,
              borderRadius: "50%",
              backgroundColor: `${colors.primary}22`,
              color: colors.primary,
            }}
          >
            <AlertCircle size={26} /> {/* Ícono de alerta */}
          </Box>

          {/* TÍTULO DEL DIÁLOGO */}
          <Typography
            variant="h6"
            sx={{
              color: colors.primary,
              fontWeight: 700,
              fontSize: "1.2rem",
              letterSpacing: 0.3,
            }}
          >
            {titulo} {/* Texto del título desde props */}
          </Typography>
        </DialogTitle>

        {/* CONTENIDO PRINCIPAL DEL DIÁLOGO */}
        <DialogContent
          sx={{
            py: 3.5,
            px: 4,
          }}
        >
          <DialogContentText
            sx={{
              fontSize: "1.05rem",
              color: "#374151",
              textAlign: "center",
              lineHeight: 1.7,
            }}
          >
            {mensaje} {/* Mensaje desde props */}
          </DialogContentText>
        </DialogContent>

        {/* PIE DEL DIÁLOGO - ÁREA DE BOTONES */}
        <DialogActions
          sx={{
            px: 4,
            pb: 4,
            display: "flex",
            justifyContent: "center",
            gap: 2,
          }}
        >
          {/* BOTÓN CANCELAR */}
          <Button
            onClick={onClose} // Ejecuta función onClose al hacer click
            variant="outlined" // Estilo con borde, sin fondo
            sx={{
              borderColor: "#D1D5DB",
              color: "#6B7280",
              textTransform: "none",
              fontWeight: 500,
              borderRadius: 3,
              px: 4,
              py: 1.2,
              "&:hover": {
                backgroundColor: "#F9FAFB",
                borderColor: "#9CA3AF",
              },
            }}
          >
            {textoCancelar} {/* Texto del botón desde props */}
          </Button>

          {/* BOTÓN CONFIRMAR */}
          <Button
            onClick={onConfirm} // Ejecuta función onConfirm al hacer click
            variant="contained"
            startIcon={<Trash2 size={18} />} // Ícono de basura/acción
            sx={{
              backgroundColor: colors.primary,
              textTransform: "none", // Sin mayúsculas forzadas
              fontWeight: 600, // Negrita
              borderRadius: 3,
              px: 4,
              py: 1.2,
              boxShadow: `0 4px 12px ${colors.primary}55`,
              "&:hover": {
                backgroundColor: colors.primary,
                transform: "translateY(-1px)",
                boxShadow: `0 6px 14px ${colors.primary}66`,
              },
              "&:active": {
                transform: "translateY(0)", // Vuelve a posición original al hacer click
              },
            }}
          >
            {textoConfirmar} {/* Texto del botón desde props */}
          </Button>
        </DialogActions>
      </Dialog>
    );
  }
);
DialogoConfirmacion.displayName = "DialogoConfirmacion";

export default DialogoConfirmacion;
