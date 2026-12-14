"use client";

import React, { useState, useEffect } from "react";
import {
  Paper,
  Grid,
  Box,
  Typography,
  Autocomplete,
  TextField,
} from "@mui/material";
import BadgeIcon from "@mui/icons-material/Badge";
import LocationOnIcon from "@mui/icons-material/LocationOn";
import EmojiPeopleIcon from "@mui/icons-material/EmojiPeople";
import CategoryIcon from "@mui/icons-material/Category";
import { Conexion } from "@/conexion";

const ClienteInfo = ({
  cliente,
  tiposPedido,
  selectedOrderType,
  handleSelectOrderType,
  direccionEmbarque,
  setDireccionEmbarque,
  direccionesEmbarque,
  setDireccionesEmbarque,
  // Botón opcional al lado del tipo de pedido (p. ej. GUARDAR en Crear Pedido)
  accionTipoPedido = null,
  // Botón opcional al lado de la dirección (p. ej. CLIENTE en Crear Cotización)
  accionDireccion = null,
  // Botón opcional al lado del título "INFORMACIÓN DEL CLIENTE"
  accionTitulo = null,
  // false: no escoger la primera dirección; el usuario la elige (Crear Pedido)
  autoSeleccionarDireccion = true,
  // Ancho (de 12, por tamaño de pantalla: { lg: 5 }) de dirección y tipo de
  // pedido cuando la tarjeta es angosta (p. ej. Crear Cotización); sin esto
  // quedan como en Crear Pedido
  anchoDireccion = null,
  anchoTipoPedido = null,
}) => {
  const [cargandoDirecciones, setCargandoDirecciones] = useState(false);

  useEffect(() => {
    const cargarDirecciones = async () => {
      if (!cliente?.CLIENTE) {
        setDireccionesEmbarque([]); // ← Asegurar array vacío
        setDireccionEmbarque(null);
        return;
      }

      try {
        setCargandoDirecciones(true);
        const response = await fetch(
          `${Conexion.url}/clientes/direcciones_embarque/${cliente.CLIENTE}`,
        );

        if (response.ok) {
          const data = await response.json();
          const direccionesArray = Array.isArray(data) ? data : [];
          setDireccionesEmbarque(direccionesArray);

          if (autoSeleccionarDireccion && direccionesArray.length > 0) {
            setDireccionEmbarque(direccionesArray[0]);
          } else {
            // Conservar la dirección ya escogida si es de este cliente
            // (p. ej. al recuperar un borrador); si no, dejarla vacía
            setDireccionEmbarque((actual) =>
              actual &&
              direccionesArray.some((d) => d.DIRECCION === actual.DIRECCION)
                ? actual
                : null,
            );
          }
        }
      } catch (error) {
        console.error("Error cargando direcciones:", error);
        setDireccionesEmbarque([]);
      } finally {
        setCargandoDirecciones(false);
      }
    };

    cargarDirecciones();
  }, [cliente?.CLIENTE, setDireccionesEmbarque, setDireccionEmbarque, autoSeleccionarDireccion]);

  if (!cliente) {
    return (
      <Paper elevation={3} sx={{ p: 2, my: 1 }}>
        <Typography sx={{
          color: "text.secondary"
        }}>
          No hay cliente seleccionado.
        </Typography>
      </Paper>
    );
  }

  return (
    <Paper
      elevation={3}
      sx={{
        padding: 2,
        flex: 1,
        minWidth: { xs: "100%", sm: 0 },
        boxShadow: 4,
        my: 1,
      }}
    >
      <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, mb: 2 }}>
        <Typography
          variant="h6"
          sx={{ fontWeight: "bold", fontSize: "1rem" }}
        >
          INFORMACIÓN DEL CLIENTE
        </Typography>
        {accionTitulo}
      </Box>

      <Grid container spacing={1.5}>
        {/*Nombre y NIT */}
        <Grid size={12}>
          <Grid container spacing={1}>
            {/* NIT (mismo ancho que la dirección, para que todo quede en
                columna) */}
            <Grid size={{ xs: 12, sm: 4, ...(anchoDireccion || {}) }}>
              <Box
                sx={{
                  display: "flex",
                  alignItems: "center"
                }}>
                <BadgeIcon
                  sx={{ mr: 1, fontSize: "1.2rem", color: "primary.main" }}
                />
                <Box sx={{ flex: 1 }}>
                  <Typography
                    variant="body2"
                    color="textSecondary"
                    sx={{ fontSize: "0.7rem", lineHeight: 1 }}
                  >
                    NIT/ID
                  </Typography>
                  <Typography
                    variant="body1"
                    sx={{
                      fontWeight: "bold",
                      fontSize: "0.85rem",
                      lineHeight: 1.2,
                    }}
                  >
                    {cliente.CLIENTE || "No especificado"}
                  </Typography>
                </Box>
              </Box>
            </Grid>
            {/* Nombre (empieza donde empieza el tipo de pedido) */}
            <Grid size={{ xs: 12, sm: 8, ...(anchoTipoPedido || {}) }}>
              <Box
                sx={{
                  display: "flex",
                  alignItems: "center"
                }}>
                <EmojiPeopleIcon
                  sx={{ mr: 1, fontSize: "1.2rem", color: "primary.main" }}
                />
                <Box sx={{ flex: 1 }}>
                  <Typography
                    variant="body2"
                    color="textSecondary"
                    sx={{ fontSize: "0.7rem", lineHeight: 1 }}
                  >
                    NOMBRE
                  </Typography>
                  <Typography
                    variant="body1"
                    sx={{
                      fontWeight: "bold",
                      fontSize: "0.85rem",
                      lineHeight: 1.2,
                    }}
                  >
                    {cliente.NOMBREALIAS || "No especificado"}
                  </Typography>
                </Box>
              </Box>
            </Grid>
          </Grid>
        </Grid>

        {/*Dirección y tipo de pedido */}
        <Grid size={12}>
          <Grid container spacing={1}>
            {/* Dirección de Embarque - AHORA ES UN SELECTOR */}
            <Grid
              size={{
                xs: 12,
                ...(anchoDireccion || { sm: accionDireccion ? 6 : 4 }),
              }}
            >
              <Box
                sx={{
                  display: "flex",
                  alignItems: "flex-start"
                }}>
                <LocationOnIcon
                  sx={{
                    mr: 1,
                    fontSize: "1.2rem",
                    color: "primary.main",
                    mt: 0.5,
                  }}
                />
                <Box sx={{ flex: 1 }}>
                  <Typography
                    variant="body2"
                    color="textSecondary"
                    sx={{ fontSize: "0.7rem", lineHeight: 1, mb: 0.5 }}
                  >
                    DIRECCIÓN
                  </Typography>
                  <Autocomplete
                    options={direccionesEmbarque || {}}
                    value={direccionEmbarque}
                    onChange={(event, newValue) => {
                      setDireccionEmbarque(newValue);
                    }}
                    getOptionLabel={(option) => {
                      if (!option) return "";
                      return option.DESCRIPCION || option.DIRECCION || "";
                    }}
                    loading={cargandoDirecciones}
                    disablePortal
                    size="small"
                    fullWidth
                    noOptionsText="No hay direcciones disponibles"
                    loadingText="Cargando direcciones..."
                    renderInput={(params) => (
                      <TextField
                        {...params}
                        placeholder={
                          cargandoDirecciones
                            ? "Cargando direcciones..."
                            : !direccionesEmbarque ||
                                direccionesEmbarque.length === 0
                              ? "Sin direcciones disponibles"
                              : "Seleccione dirección de embarque"
                        }
                      />
                    )}
                    renderOption={({ key, ...props }, option) => (
                      <li key={key} {...props}>
                        <Box sx={{ display: "flex", flexDirection: "column" }}>
                          <Typography variant="body2">
                            <strong>{option.DIRECCION || "Sin código"}</strong>
                          </Typography>
                          <Typography variant="caption" sx={{
                            color: "text.secondary"
                          }}>
                            {option.DESCRIPCION || "Sin descripción"}
                          </Typography>
                        </Box>
                      </li>
                    )}
                  />
                </Box>
                {accionDireccion && (
                  <Box sx={{ ml: 1, alignSelf: "flex-end" }}>{accionDireccion}</Box>
                )}
              </Box>
            </Grid>

            {/* Tipo de pedido */}
            {tiposPedido && tiposPedido.length > 0 && (
              <Grid size={{ xs: 12, ...(anchoTipoPedido || { sm: 4 }) }}>
                <Box
                  sx={{
                    display: "flex",
                    alignItems: "flex-start"
                  }}>
                  <CategoryIcon
                    sx={{
                      mr: 1,
                      fontSize: "1.2rem",
                      color: "primary.main",
                      mt: 0.5,
                    }}
                  />
                  <Box sx={{ flex: 1 }}>
                    <Typography
                      variant="body2"
                      color="textSecondary"
                      sx={{ fontSize: "0.7rem", lineHeight: 1, mb: 0.5 }}
                    >
                      TIPO DE PEDIDO
                    </Typography>
                    <Autocomplete
                      options={tiposPedido}
                      value={
                        tiposPedido.find(
                          (t) => t.nombre === selectedOrderType,
                        ) || null
                      }
                      onChange={handleSelectOrderType}
                      getOptionLabel={(option) => option.nombre || ""}
                      disablePortal
                      size="small"
                      fullWidth
                      renderInput={(params) => (
                        <TextField
                          {...params}
                          placeholder="Seleccione tipo de pedido"
                        />
                      )}
                    />
                  </Box>
                  {accionTipoPedido && (
                    <Box sx={{ ml: 1, alignSelf: "flex-end" }}>{accionTipoPedido}</Box>
                  )}
                </Box>
              </Grid>
            )}
          </Grid>
        </Grid>
      </Grid>
    </Paper>
  );
};

export default ClienteInfo;
