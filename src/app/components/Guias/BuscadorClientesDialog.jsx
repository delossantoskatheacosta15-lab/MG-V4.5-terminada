"use client";

import React, { useState, useMemo, useCallback } from "react";

import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Box,
  CircularProgress,
  Paper,
  Typography,
  Button,
  Alert,
} from "@mui/material";

import { Search, MapPin, Phone, User } from "lucide-react";
import CloseIcon from "@mui/icons-material/Close";

const BuscadorClientesDialog = React.memo(
  ({
    open,
    onClose,
    todosLosClientes,
    onSeleccionarCliente,
    cargandoClientes,
  }) => {
    const [terminoBusqueda, setTerminoBusqueda] = useState("");

    const clientesFiltrados = useMemo(() => {
      // Si no hay cliente en especifico se mostrara solo los primeros 10 clientes
      if (!terminoBusqueda.trim()) return todosLosClientes.slice(0, 10);

      //Sin importar si es mayuscula o minuscula la busqueda se podra hacer, esto es para búsqueda case-insensitive
      const searchLower = terminoBusqueda.toLowerCase();

      // Filtra los clientes que coincidan con la busqueda que se haga
      return todosLosClientes
        .filter(
          (cliente) =>
            (cliente.CLIENTE &&
              cliente.CLIENTE.toLowerCase().includes(searchLower)) ||
            (cliente.NOMBREALIAS &&
              cliente.NOMBREALIAS.toLowerCase().includes(searchLower)) ||
            (cliente.CIUDAD &&
              cliente.CIUDAD.toLowerCase().includes(searchLower)) ||
            (cliente.DIRECCION &&
              cliente.DIRECCION.toLowerCase().includes(searchLower))
        )
        .slice(0, 20); // Limita a 20 resultados máximo
    }, [terminoBusqueda, todosLosClientes]);

    const handleSeleccionar = useCallback(
      (cliente) => {
        onSeleccionarCliente(cliente.CLIENTE);
        onClose();
        // Limpia el campo de búsqueda para la próxima vez que se abra
        setTerminoBusqueda("");
      },
      [onSeleccionarCliente, onClose]
    );

    return (
      <Dialog
        open={open} // Controla si está abierto o cerrado
        onClose={onClose} // Función que se llama al intentar cerrar
        maxWidth="md"
        fullWidth
        slotProps={{
          paper: {
            sx: { borderRadius: 2 },
          }
        }}
      >
        {/* TÍTULO DEL DIÁLOGO */}
        <DialogTitle>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            {/* Ícono de búsqueda */}
            <Search size={20} />
            <Typography variant="h6" component="span">
              Buscar Cliente
            </Typography>
          </Box>
        </DialogTitle>

        {/* CONTENIDO PRINCIPAL DEL DIÁLOGO */}
        <DialogContent>
          {/* CAMPO DE BÚSQUEDA */}
          <TextField
            autoFocus // Enfoca automáticamente al abrir
            fullWidth
            label="Buscar por código, nombre, ciudad o dirección"
            value={terminoBusqueda}
            onChange={(e) => setTerminoBusqueda(e.target.value)}
            sx={{ mb: 2, mt: 1 }}
            placeholder="Ingrese código, nombre, ciudad o dirección del cliente..."
            slotProps={{
              input: {
                // Ícono al inicio del campo
                startAdornment: (
                  <Search size={18} style={{ marginRight: 8, color: "#666" }} />
                ),
              }
            }}
          />

          {/* ESTADOS DE CARGA Y RESULTADOS */}

          {cargandoClientes ? (
            // ↓ ESTADO: CARGANDO - Muestra spinner de carga
            <Box sx={{ display: "flex", justifyContent: "center", py: 3 }}>
              <CircularProgress />
            </Box>
          ) : todosLosClientes.length === 0 ? (
            <Alert severity="info" sx={{ mb: 2 }}>
              No hay clientes cargados. Los clientes se cargan automáticamente
              al iniciar la aplicación.
            </Alert>
          ) : clientesFiltrados.length === 0 && terminoBusqueda ? (
            // ↓ ESTADO: NO HAY RESULTADOS - Muestra alerta de advertencia
            <Alert severity="warning" sx={{ mb: 2 }}>
              No se encontraron clientes que coincidan con &quot;{terminoBusqueda}&quot;
            </Alert>
          ) : (
            <Box sx={{ maxHeight: 400, overflow: "auto" }}>
              {" "}
              <Typography
                variant="caption"
                sx={{
                  color: "text.secondary",
                  mb: 1,
                  display: "block"
                }}>
                {terminoBusqueda
                  ? `Mostrando ${clientesFiltrados.length} de ${todosLosClientes.length} clientes`
                  : `Mostrando primeros 10 de ${todosLosClientes.length} clientes`}
              </Typography>
              {clientesFiltrados.map((cliente, index) => (
                <Paper
                  key={`${cliente.CLIENTE}-${index}`}
                  sx={{
                    p: 2,
                    mb: 1,
                    cursor: "pointer",
                    border: "1px solid #e0e0e0",
                    transition: "all 0.2s ease",
                    "&:hover": {
                      // Estilos al hacer hover
                      backgroundColor: "#f8f9fa",
                      borderColor: "#007bff",
                      transform: "translateY(-1px)",
                      boxShadow: "0 2px 8px rgba(0,0,0,0.1)",
                    },
                  }}
                  onClick={() => handleSeleccionar(cliente)}
                >
                  {/* ENCABEZADO DE LA TARJETA - Código y Ciudad */}
                  <Box
                    sx={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "flex-start",
                      mb: 1,
                    }}
                  >
                    {/* Código/NIT del cliente */}
                    <Typography
                      variant="subtitle2"
                      sx={{
                        fontWeight: 600,
                        color: "#1976d2",
                        fontSize: "0.9rem",
                      }}
                    >
                      {cliente.CLIENTE}
                    </Typography>

                    {/* Ciudad*/}
                    {cliente.CIUDAD && (
                      <Typography
                        variant="caption"
                        sx={{
                          backgroundColor: "#e3f2fd",
                          color: "#1976d2",
                          px: 1,
                          py: 0.5,
                          borderRadius: 1,
                          fontSize: "0.7rem",
                          fontWeight: 500,
                        }}
                      >
                        {cliente.CIUDAD}
                      </Typography>
                    )}
                  </Box>

                  {/* NOMBRE DEL CLIENTE */}
                  <Typography
                    variant="body2"
                    sx={{
                      fontWeight: 500,
                      mb: 1,
                      color: "#333",
                    }}
                  >
                    {cliente.NOMBREALIAS}
                  </Typography>

                  {/* INFORMACIÓN ADICIONAL DEL CLIENTE */}
                  <Box
                    sx={{ display: "flex", flexDirection: "column", gap: 0.5 }}
                  >
                    {/* DIRECCIÓN */}
                    {cliente.DIRECCION && (
                      <Box
                        sx={{ display: "flex", alignItems: "center", gap: 0.5 }}
                      >
                        <MapPin size={12} color="#666" />{" "}
                        {/* Ícono de ubicación */}
                        <Typography variant="caption" sx={{
                          color: "text.secondary"
                        }}>
                          {cliente.DIRECCION}
                        </Typography>
                      </Box>
                    )}

                    {/* TELÉFONO */}
                    {cliente.TELEFONO1 && (
                      <Box
                        sx={{ display: "flex", alignItems: "center", gap: 0.5 }}
                      >
                        <Phone size={12} color="#666" />{" "}
                        {/* Ícono de teléfono */}
                        <Typography variant="caption" sx={{
                          color: "text.secondary"
                        }}>
                          {cliente.TELEFONO1}
                        </Typography>
                      </Box>
                    )}

                    {/* VENDEDOR ASIGNADO */}
                    {cliente.VENDEDOR && (
                      <Box
                        sx={{ display: "flex", alignItems: "center", gap: 0.5 }}
                      >
                        <User size={12} color="#666" /> {/* Ícono de usuario */}
                        <Typography variant="caption" sx={{
                          color: "text.secondary"
                        }}>
                          Vendedor: {cliente.NOMVENDEDOR || cliente.VENDEDOR}
                        </Typography>
                      </Box>
                    )}
                  </Box>
                </Paper>
              ))}
            </Box>
          )}
        </DialogContent>

        {/* PIE DEL DIÁLOGO - BOTONES Y INFORMACIÓN */}
        <DialogActions sx={{ px: 3, pb: 2 }}>
          {" "}
          <Button onClick={onClose} variant="contained" startIcon={<CloseIcon />} color="neutro" sx={{ borderRadius: 1 }}>
            Cancelar
          </Button>
          {!terminoBusqueda && (
            <Typography
              variant="caption"
              sx={{
                color: "text.secondary",
                flex: 1
              }}>
              {todosLosClientes.length} clientes cargados
            </Typography>
          )}
        </DialogActions>
      </Dialog>
    );
  }
);
BuscadorClientesDialog.displayName = "BuscadorClientesDialog";
export default BuscadorClientesDialog;
