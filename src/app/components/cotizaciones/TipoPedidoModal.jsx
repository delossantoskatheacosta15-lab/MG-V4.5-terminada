"use client";

// Ventana que pregunta el tipo de pedido al convertir una cotización. Al
// escoger uno se crea el pedido de una vez.

import { useCallback, useEffect, useState } from "react";
import {
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Typography,
} from "@mui/material";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import CloseIcon from "@mui/icons-material/Close";
import { Conexion } from "@/conexion";

export default function TipoPedidoModal({ open, onClose, onEscoger }) {
  const [tipos, setTipos] = useState([]);
  const [estado, setEstado] = useState("cargando"); // cargando | listo | error

  const cargar = useCallback(async () => {
    try {
      const respuesta = await fetch(`${Conexion.url}/pedidos/prefijos`);
      if (!respuesta.ok) throw new Error(`Error ${respuesta.status}`);
      const datos = await respuesta.json();
      const lista = (Array.isArray(datos) ? datos : []).map((p) => ({
        id: p.id,
        nombre: p.descripcion,
        prefijo: p.prefijo,
      }));
      setTipos(lista);
      setEstado(lista.length > 0 ? "listo" : "error");
    } catch (error) {
      console.warn("Error al obtener los tipos de pedido:", error.message);
      setEstado("error");
    }
  }, []);

  useEffect(() => {
    if (!open || tipos.length > 0) return;
    const espera = setTimeout(cargar, 0);
    return () => clearTimeout(espera);
  }, [open, tipos.length, cargar]);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="xs"
      fullWidth
      aria-labelledby="titulo-tipo-pedido"
    >
      <DialogTitle
        id="titulo-tipo-pedido"
        sx={{ fontWeight: 700, fontSize: "1.1rem", pb: 0.5 }}
      >
        CONVERTIR A PEDIDO
      </DialogTitle>
      <DialogContent>
        <Typography sx={{ mb: 2 }}>
          Por favor selecciona el tipo de pedido. Al escogerlo se crea el
          pedido.
        </Typography>
        {estado === "cargando" && (
          <Box sx={{ display: "flex", justifyContent: "center", py: 3 }}>
            <CircularProgress size={28} />
          </Box>
        )}
        {estado === "error" && (
          <Box sx={{ textAlign: "center", py: 1 }}>
            <Typography sx={{ mb: 1.5 }}>
              No se pudieron cargar los tipos de pedido.
            </Typography>
            <Button
              variant="contained"
              onClick={() => {
                setEstado("cargando");
                cargar();
              }}
            >
              Intentar otra vez
            </Button>
          </Box>
        )}
        {estado === "listo" && (
          <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
            {tipos.map((tipo) => (
              <Button
                key={tipo.id}
                variant="outlined"
                fullWidth
                endIcon={<ChevronRightIcon />}
                onClick={() => onEscoger(tipo)}
                sx={{ justifyContent: "space-between", py: 1.25, px: 2 }}
              >
                {tipo.nombre}
              </Button>
            ))}
          </Box>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button
          variant="contained"
          color="error"
          startIcon={<CloseIcon />}
          onClick={onClose}
        >
          Cancelar
        </Button>
      </DialogActions>
    </Dialog>
  );
}
