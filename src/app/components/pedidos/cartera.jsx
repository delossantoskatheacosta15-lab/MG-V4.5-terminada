"use client";

import { useState } from "react";
import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Button,
  Typography,
  Box,
  CircularProgress,
  Alert,
} from "@mui/material";
import { Conexion } from "@/conexion";

const CarteraModal = ({ open, onClose, pedidoId, nitcliente, onConfirm }) => {
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState(null);

  const handleEnviarACartera = async () => {
    if (!pedidoId || !nitcliente) {
      setError("Falta información del pedido o cliente");
      return;
    }

    setCargando(true);
    setError(null);

    try {
      const response = await fetch(
        `${Conexion.url}/pedidos/validar_estado_cartera?pedido=${pedidoId}&nitcliente=${nitcliente}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
        },
      );

      if (!response.ok) {
        throw new Error(`Error ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();

      onClose();

      if (onConfirm) {
        onConfirm(data);
      }
    } catch (error) {
      console.error("Error enviando a cartera:", error);
      setError(error.message || "Error al enviar a cartera");
    } finally {
      setCargando(false);
    }
  };

  const handleNoEnviar = () => {
    onClose();
    if (onConfirm) {
      onConfirm(null);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={cargando ? null : onClose}
      maxWidth="sm"
      fullWidth
      slotProps={{
        paper: {
          sx: {
            borderRadius: 2,
            p: 1,
            border: "2px solid #000000",
          },
        },
      }}
    >
      <DialogTitle sx={{ pb: 1 }}>
        <Typography variant="h5" component="div" sx={{ fontWeight: "bold" }}>
          Confirmar envío a Cartera
        </Typography>
      </DialogTitle>

      <DialogContent>
        <Box sx={{ mt: 1 }}>
          <Typography variant="body1" sx={{ mb: 2 }}>
            El pedido se ha guardado correctamente.
          </Typography>

          <Typography
            variant="body1"
            sx={{
              fontWeight: "bold",
              mb: 3,
              fontSize: "1.1rem",
            }}
          >
            ¿Deseas enviarlo a Cartera?
          </Typography>

          {error && (
            <Alert severity="error" sx={{ mt: 2 }}>
              {error}
            </Alert>
          )}

          {cargando && (
            <Box
              sx={{
                display: "flex",
                justifyContent: "center",
                alignItems: "center",
                mt: 3,
              }}
            >
              <CircularProgress size={30} />
              <Typography variant="body2" sx={{ ml: 2 }}>
                Enviando a cartera...
              </Typography>
            </Box>
          )}
        </Box>
      </DialogContent>

      <DialogActions sx={{ p: 2, pt: 0 }}>
        <Button
          onClick={handleEnviarACartera}
          disabled={cargando}
          variant="contained"
          sx={{
            bgcolor: "#00796b",
            "&:hover": {
              bgcolor: "#00514b",
            },
            ml: 2,
          }}
        >
          {cargando ? "Enviando..." : "Sí, enviar a Cartera"}
        </Button>
        <Button
          onClick={handleNoEnviar}
          disabled={cargando}
          variant="contained"
          color="error"
          sx={{
            borderColor: "#d32f2f",
            color: "white",
            "&:hover": {
              borderColor: "#b71c15",
            },
          }}
        >
          No enviar
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default CarteraModal;
