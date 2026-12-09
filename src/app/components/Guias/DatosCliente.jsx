// DatosCliente.jsx - Versión con códigos y tipos completamente ocultos
"use client";

import React, { useState, useEffect, useCallback, useMemo } from "react";

import {
  Grid,
  Box,
  TextField,
  Typography,
  Paper,
  Alert,
  CircularProgress,
  InputAdornment,
  IconButton,
  Collapse,
  Button,
  Autocomplete,
} from "@mui/material";

import {
  Search,
  User,
  MapPin,
  Phone,
  ChevronDown,
  ChevronUp,
} from "lucide-react";

const DatosCliente = React.memo(
  ({
    datosGuia,
    setDatosGuia,
    cargandoCliente,
    errorCliente,
    onAbrirBuscador,
    transportadores = [],
    conductores = [],
    cargandoTransportadores = false,
  }) => {
    const [datosExpandidos, setDatosExpandidos] = useState(true);

    // Función para crear opciones amigables (sin códigos ni tipos visibles)
    const crearOpcionAmigable = useCallback((opcion) => {
      if (!opcion) return null;

      return {
        // Datos internos completos (mantenemos todo)
        ...opcion,
        // Display AMIGABLE: solo el nombre, sin código ni tipo
        displayText: opcion.nombre || "",
        // Texto de búsqueda COMPLETO: incluye todo pero no se muestra
        searchText: `${opcion.codigo || ""} ${opcion.nombre || ""} ${
          opcion.tipo || ""
        }`
          .toLowerCase()
          .trim(),
      };
    }, []);

    // Transformar transportadores para UI
    const transportadoresParaUI = useMemo(() => {
      return transportadores.map(crearOpcionAmigable).filter(Boolean);
    }, [transportadores, crearOpcionAmigable]);

    // Transformar conductores para UI
    const conductoresParaUI = useMemo(() => {
      return conductores.map(crearOpcionAmigable).filter(Boolean);
    }, [conductores, crearOpcionAmigable]);

    // Encontrar el transportador seleccionado actual
    const transportadorSeleccionado = useMemo(() => {
      if (!datosGuia.transportador) return null;

      const encontrado = transportadores.find(
        (t) => t.codigo === datosGuia.transportador
      );
      return encontrado ? crearOpcionAmigable(encontrado) : null;
    }, [datosGuia.transportador, transportadores, crearOpcionAmigable]);

    // Encontrar el conductor seleccionado actual
    const conductorSeleccionado = useMemo(() => {
      if (!datosGuia.conductor) return null;

      const encontrado = conductores.find(
        (c) => c.codigo === datosGuia.conductor
      );
      return encontrado ? crearOpcionAmigable(encontrado) : null;
    }, [datosGuia.conductor, conductores, crearOpcionAmigable]);

    // Función genérica para manejar cambios
    const handleChange = useCallback(
      (key) => (e) => {
        setDatosGuia((prev) => ({ ...prev, [key]: e.target.value }));
      },
      [setDatosGuia]
    );

    // Manejar cambio de transportador - guardar solo el código
    const handleTransportadorChange = useCallback(
      (event, nuevoValor) => {
        setDatosGuia((prev) => ({
          ...prev,
          transportador: nuevoValor ? nuevoValor.codigo : "",
        }));
      },
      [setDatosGuia]
    );

    // Manejar cambio de conductor - guardar solo el código
    const handleConductorChange = useCallback(
      (event, nuevoValor) => {
        setDatosGuia((prev) => ({
          ...prev,
          conductor: nuevoValor ? nuevoValor.codigo : "",
        }));
      },
      [setDatosGuia]
    );

    // Manejar código de cliente
    const handleCodigoChange = useCallback(
      (e) => {
        const nuevoCodigo = e.target.value;
        setDatosGuia((prev) => ({ ...prev, codCliente: nuevoCodigo }));
      },
      [setDatosGuia]
    );

    // Función de filtrado avanzado que busca en campos ocultos
    const filterOptions = useCallback((options, { inputValue }) => {
      const inputLower = inputValue.toLowerCase().trim();
      if (!inputLower) return options;

      return options.filter((option) => {
        // 1. Buscar en el texto de búsqueda completo (incluye código y tipo ocultos)
        if (option.searchText && option.searchText.includes(inputLower)) {
          return true;
        }

        // 2. Buscar en el nombre (lo que el usuario ve)
        if (option.nombre && option.nombre.toLowerCase().includes(inputLower)) {
          return true;
        }

        // 3. Búsqueda por coincidencias parciales en cualquier campo
        const searchFields = [option.codigo, option.nombre, option.tipo]
          .filter(Boolean)
          .map((f) => f.toString().toLowerCase());

        return searchFields.some((field) => field.includes(inputLower));
      });
    }, []);

    const toggleDatosExpandidos = () => {
      setDatosExpandidos(!datosExpandidos);
    };

    // Componente para renderizar opciones de transportador (solo nombre)
    const renderTransportadorOption = useCallback((props, option) => {
      // Extraer key para evitar warnings de React
      const { key, ...otherProps } = props;

      return (
        <li
          key={`t-${option.codigo}`}
          {...otherProps}
          style={{
            fontSize: "0.8rem",
            padding: "8px 12px",
            cursor: "pointer",
          }}
        >
          {/* Solo mostramos el nombre - completamente limpio */}
          <Typography variant="body2">{option.nombre}</Typography>

          {/* Campos ocultos completamente del DOM */}
          <div style={{ display: "none" }}>
            <span data-codigo={option.codigo}></span>
            <span data-tipo={option.tipo}></span>
          </div>
        </li>
      );
    }, []);

    // Componente para renderizar opciones de conductor (solo nombre)
    const renderConductorOption = useCallback((props, option) => {
      // Extraer key para evitar warnings de React
      const { key, ...otherProps } = props;

      return (
        <li
          key={`c-${option.codigo}`}
          {...otherProps}
          style={{
            fontSize: "0.8rem",
            padding: "8px 12px",
            cursor: "pointer",
          }}
        >
          {/* Solo mostramos el nombre - completamente limpio */}
          <Typography variant="body2">{option.nombre}</Typography>

          {/* Campos ocultos completamente del DOM */}
          <div style={{ display: "none" }}>
            <span data-codigo={option.codigo}></span>
            <span data-tipo={option.tipo}></span>
          </div>
        </li>
      );
    }, []);

    return (
      <Paper sx={{ p: 2, mb: 2, borderRadius: 2 }}>
        {/* ALERTA DE ERROR */}
        {errorCliente && (
          <Alert
            severity="error"
            sx={{ mb: 2 }}
          >
            {errorCliente}
          </Alert>
        )}

        {/* SISTEMA DE GRID PARA DISPOSICIÓN RESPONSIVE */}
        <Grid
          container
          spacing={1.5}
        >
          {/* --- FILA 1: CÓDIGO CLIENTE Y NÚMERO GUÍA --- */}
          <Grid size={8}>
            <TextField
              label="Cod. Cliente"
              fullWidth
              size="small"
              value={datosGuia.codCliente}
              onChange={handleCodigoChange}
              disabled={cargandoCliente}
              error={!!errorCliente}
              helperText={
                errorCliente ||
                "Ingrese el código del cliente o use la lupa para buscar"
              }
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      {cargandoCliente ? (
                        <CircularProgress size={16} />
                      ) : (
                        <User size={18} />
                      )}
                    </InputAdornment>
                  ),
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton
                        onClick={onAbrirBuscador}
                        disabled={cargandoCliente}
                        title="Buscar cliente"
                        size="small"
                      >
                        <Search size={18} />
                      </IconButton>
                    </InputAdornment>
                  ),
                }
              }}
            />
          </Grid>

          {/* Número de guía */}
          <Grid
            size={4}
            sx={{
              display: "flex",
              alignItems: "center",
              justifyContent: "flex-end",
            }}
          >
            <Box sx={{ textAlign: "right" }}>
              <Typography
                variant="caption"
                sx={{
                  color: "text.secondary"
                }}
              >
                Nro:
              </Typography>
              <Typography
                variant="h5"
                sx={{
                  color: "#d32f2f",
                  fontWeight: 800,
                  lineHeight: 1,
                }}
              >
                {datosGuia.nroGuia}
              </Typography>
            </Box>
          </Grid>

          {/* Botón para expandir/colapsar */}
          <Grid size={12}>
            <Button
              fullWidth
              variant="outlined"
              startIcon={
                datosExpandidos ? (
                  <ChevronUp size={18} />
                ) : (
                  <ChevronDown size={18} />
                )
              }
              onClick={toggleDatosExpandidos}
              sx={{
                justifyContent: "flex-start",
                borderColor: "#d1d5db",
                color: "#374151",
                mb: datosExpandidos ? 0.5 : 0,
                "&:hover": {
                  backgroundColor: "#f3f4f6",
                  borderColor: "#9ca3af",
                },
              }}
            >
              {datosExpandidos
                ? "Ocultar Datos del Cliente"
                : "Mostrar Datos del Cliente"}
            </Button>
          </Grid>

          {/* Sección expandible */}
          <Grid size={12}>
            <Collapse
              in={datosExpandidos}
              timeout="auto"
            >
              <Grid
                container
                spacing={1.5}
                sx={{ mt: 0 }}
              >
                {/* FILA 2: NOMBRE DEL CLIENTE */}
                <Grid size={12}>
                  <TextField
                    label="Nombre Cliente"
                    fullWidth
                    size="small"
                    value={datosGuia.nombreCliente}
                    onChange={handleChange("nombreCliente")}
                    sx={{
                      "& .MuiInputBase-input": {
                        fontWeight: 700,
                        color: "#b71c1c",
                        fontSize: "0.9rem",
                      },
                    }}
                  />
                </Grid>

                {/* FILA 3: CONTACTO Y CIUDAD */}
                <Grid size={6}>
                  <TextField
                    label="Contacto"
                    fullWidth
                    size="small"
                    value={datosGuia.contacto}
                    onChange={handleChange("contacto")}
                  />
                </Grid>
                <Grid size={6}>
                  <TextField
                    label="Ciudad"
                    fullWidth
                    size="small"
                    value={datosGuia.ciudad}
                    onChange={handleChange("ciudad")}
                  />
                </Grid>

                {/* FILA 4: DESTINO Y TELÉFONO */}
                <Grid size={7}>
                  <TextField
                    label="Destino"
                    fullWidth
                    size="small"
                    value={datosGuia.destino}
                    onChange={handleChange("destino")}
                    slotProps={{
                      input: {
                        startAdornment: (
                          <InputAdornment position="start">
                            <MapPin size={18} />
                          </InputAdornment>
                        ),
                      }
                    }}
                  />
                </Grid>
                <Grid size={5}>
                  <TextField
                    label="Teléfonos"
                    fullWidth
                    size="small"
                    value={datosGuia.telefono}
                    onChange={handleChange("telefono")}
                    slotProps={{
                      input: {
                        startAdornment: (
                          <InputAdornment position="start">
                            <Phone size={18} />
                          </InputAdornment>
                        ),
                      }
                    }}
                  />
                </Grid>
              </Grid>
            </Collapse>
          </Grid>

          {/* FILA 5: TRANSPORTADOR CON AUTOCOMPLETE - SOLO NOMBRE VISIBLE */}
          <Grid size={7}>
            <Autocomplete
              id="transportador-autocomplete"
              options={transportadoresParaUI}
              getOptionLabel={(option) => option.displayText || ""}
              value={transportadorSeleccionado}
              onChange={handleTransportadorChange}
              filterOptions={filterOptions}
              disabled={cargandoTransportadores}
              size="small"
              sx={{
                "& .MuiAutocomplete-inputRoot": {
                  fontSize: "0.8rem",
                  height: "40px",
                  padding: "0px 12px",
                },
                "& .MuiInputLabel-root": {
                  fontSize: "0.8rem",
                  transform: "translate(14px, 9px) scale(1)",
                  "&.MuiInputLabel-shrink": {
                    transform: "translate(14px, -9px) scale(0.75)",
                  },
                },
                "& .MuiAutocomplete-input": {
                  fontSize: "0.8rem",
                },
              }}
              renderInput={(params) => (
                <TextField
                  {...params}
                  label="Transportador"
                  placeholder="Buscar transportador..."
                  slotProps={{
                    ...params.slotProps,

                    input: {
                      ...params.slotProps.input,
                      endAdornment: (
                        <React.Fragment>
                          {cargandoTransportadores ? (
                            <CircularProgress
                              color="inherit"
                              size={20}
                            />
                          ) : null}
                          {params.slotProps.input.endAdornment}
                        </React.Fragment>
                      ),
                    }
                  }}
                />
              )}
              renderOption={renderTransportadorOption}
              noOptionsText={
                cargandoTransportadores
                  ? "Cargando transportadores..."
                  : "No se encontraron transportadores"
              }
              isOptionEqualToValue={(option, value) =>
                option.codigo === value.codigo
              }
            />
          </Grid>

          {/* CONDUCTOR CON AUTOCOMPLETE - SOLO NOMBRE VISIBLE */}
          <Grid size={5}>
            <Autocomplete
              id="conductor-autocomplete"
              options={conductoresParaUI}
              getOptionLabel={(option) => option.displayText || ""}
              value={conductorSeleccionado}
              onChange={handleConductorChange}
              filterOptions={filterOptions}
              disabled={cargandoTransportadores}
              size="small"
              sx={{
                "& .MuiAutocomplete-inputRoot": {
                  fontSize: "0.8rem",
                  height: "40px",
                  padding: "0px 12px",
                },
                "& .MuiInputLabel-root": {
                  fontSize: "0.8rem",
                  transform: "translate(14px, 9px) scale(1)",
                  "&.MuiInputLabel-shrink": {
                    transform: "translate(14px, -9px) scale(0.75)",
                  },
                },
                "& .MuiAutocomplete-input": {
                  fontSize: "0.8rem",
                },
              }}
              renderInput={(params) => (
                <TextField
                  {...params}
                  label="Conductor"
                  placeholder="Buscar conductor..."
                  slotProps={{
                    ...params.slotProps,

                    input: {
                      ...params.slotProps.input,
                      endAdornment: (
                        <React.Fragment>
                          {cargandoTransportadores ? (
                            <CircularProgress
                              color="inherit"
                              size={20}
                            />
                          ) : null}
                          {params.slotProps.input.endAdornment}
                        </React.Fragment>
                      ),
                    }
                  }}
                />
              )}
              renderOption={renderConductorOption}
              noOptionsText={
                cargandoTransportadores
                  ? "Cargando conductores..."
                  : "No se encontraron conductores"
              }
              isOptionEqualToValue={(option, value) =>
                option.codigo === value.codigo
              }
            />
          </Grid>

          {/* FILA 6: NOTAS */}
          <Grid size={12}>
            <TextField
              label="Notas"
              fullWidth
              size="small"
              multiline
              rows={2}
              value={datosGuia.notas}
              onChange={handleChange("notas")}
              placeholder="Notas adicionales..."
              sx={{
                "& .MuiInputLabel-root": { fontSize: "0.8rem" },
                "& .MuiInputBase-input": { fontSize: "0.8rem" },
              }}
            />
          </Grid>
        </Grid>
      </Paper>
    );
  }
);

DatosCliente.displayName = "DatosCliente";
export default DatosCliente;
