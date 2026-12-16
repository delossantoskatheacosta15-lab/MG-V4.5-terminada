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
  // Botón opcional al lado de la dirección (p. ej. CONVERTIR A PEDIDO en Crear Cotización)
  accionDireccion = null,
  // Botón opcional al lado del título "INFORMACIÓN DEL CLIENTE"
  accionTitulo = null,
  // false: no escoger la primera dirección; el usuario la elige (Crear Pedido)
  autoSeleccionarDireccion = true,
  // Anchos (de 12, por tamaño de pantalla, p. ej. { lg: 3 }) de nit, nombre,
  // direccion y tipoPedido; sin esto quedan como en Crear Pedido
  anchos = {},
  // true: NIT y nombre a la misma altura que los campos de dirección y tipo
  // (cuando todo va en una sola fila, p. ej. Crear Cotización)
  enUnaFila = false,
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

      {/* Todo en una sola cuadrícula: con anchos se puede dejar en una fila */}
      <Grid container columnSpacing={1} rowSpacing={1.5}>
        {/*Nombre y NIT */}
            {/* NIT */}
            <Grid size={{ xs: 12, sm: 4, ...anchos.nit }}>
              <Box
                sx={{
                  display: "flex",
                  alignItems: enUnaFila ? "flex-start" : "center",
                }}>
                <BadgeIcon
                  sx={{
                    mr: 1,
                    fontSize: "1.2rem",
                    color: "primary.main",
                    mt: enUnaFila ? 0.5 : 0,
                  }}
                />
                <Box sx={{ flex: 1 }}>
                  <Typography
                    variant="body2"
                    color="textSecondary"
                    sx={{ fontSize: "0.7rem", lineHeight: 1, mb: enUnaFila ? 0.5 : 0 }}
                  >
                    NIT/ID
                  </Typography>
                  <Typography
                    variant="body1"
                    sx={{
                      fontWeight: "bold",
                      fontSize: "0.85rem",
                      lineHeight: 1.2,
                      // A la altura del texto de los campos de al lado
                      ...(enUnaFila && {
                        minHeight: 40,
                        display: "flex",
                        alignItems: "center",
                      }),
                    }}
                  >
                    {cliente.CLIENTE || "No especificado"}
                  </Typography>
                </Box>
              </Box>
            </Grid>
            {/* Nombre */}
            <Grid size={{ xs: 12, sm: 8, ...anchos.nombre }}>
              <Box
                sx={{
                  display: "flex",
                  alignItems: enUnaFila ? "flex-start" : "center",
                }}>
                <EmojiPeopleIcon
                  sx={{
                    mr: 1,
                    fontSize: "1.2rem",
                    color: "primary.main",
                    mt: enUnaFila ? 0.5 : 0,
                  }}
                />
                <Box sx={{ flex: 1 }}>
                  <Typography
                    variant="body2"
                    color="textSecondary"
                    sx={{ fontSize: "0.7rem", lineHeight: 1, mb: enUnaFila ? 0.5 : 0 }}
                  >
                    NOMBRE
                  </Typography>
                  <Typography
                    variant="body1"
                    sx={{
                      fontWeight: "bold",
                      fontSize: "0.85rem",
                      lineHeight: 1.2,
                      // A la altura del texto de los campos de al lado
                      ...(enUnaFila && {
                        minHeight: 40,
                        display: "flex",
                        alignItems: "center",
                      }),
                    }}
                  >
                    {cliente.NOMBREALIAS || "No especificado"}
                  </Typography>
                </Box>
              </Box>
            </Grid>

        {/*Dirección y tipo de pedido */}
            {/* Dirección de Embarque - AHORA ES UN SELECTOR */}
            <Grid
              size={{
                xs: 12,
                ...(anchos.direccion || { sm: accionDireccion ? 6 : 4 }),
              }}
            >
              <Box
                sx={{
                  display: "flex",
                  flexWrap: { xs: "wrap", sm: "nowrap" },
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
                  // En celular va debajo de la dirección
                  <Box
                    sx={{
                      ml: { xs: 0, sm: 1 },
                      mt: { xs: 1.5, sm: 0 },
                      width: { xs: "100%", sm: "auto" },
                      alignSelf: "flex-end",
                      "& > span": { display: "block" },
                    }}
                  >
                    {accionDireccion}
                  </Box>
                )}
              </Box>
            </Grid>

            {/* Tipo de pedido */}
            {tiposPedido && tiposPedido.length > 0 && (
              <Grid size={{ xs: 12, ...(anchos.tipoPedido || { sm: 4 }) }}>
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
    </Paper>
  );
};

export default ClienteInfo;
