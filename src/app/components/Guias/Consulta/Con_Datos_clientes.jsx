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
  User,
  MapPin,
  Phone,
  ChevronDown,
  ChevronUp,
  Search,
} from "lucide-react";

// En consulta los campos están deshabilitados y MUI los pinta gris claro;
// así se leen como texto normal (la caja sigue sin dejar escribir).
const textoLegible = {
  "& .MuiInputBase-input.Mui-disabled": {
    color: "rgba(0, 0, 0, 0.87)",
    WebkitTextFillColor: "rgba(0, 0, 0, 0.87)",
  },
  "& .MuiInputLabel-root.Mui-disabled": { color: "rgba(0, 0, 0, 0.6)" },
  "& .MuiInputBase-root.Mui-disabled svg": { color: "rgba(0, 0, 0, 0.54)" },
};

const DatosCliente = React.memo(
  ({
    datosGuia,
    setDatosGuia,
    cargandoCliente,
    errorCliente,
    onAbrirBuscador,
    transportadores = [],
    conductores = [],
    todosTransportadores = [],
    cargandoTransportadores = false,
    modoEdicion = false,
  }) => {
    // Estado para controlar si el acordeon esta extendido o cerrado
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

    // El transportador/conductor que tiene la guía. Si no está en la lista
    // para elegir (guías viejas: un conductor PROPIO guardado como
    // transportador, o uno que ya está inactivo), se busca en la lista
    // completa para mostrar su nombre igual.
    const buscarGuardado = useCallback(
      (codigo, lista) => {
        if (!codigo) return null;
        const encontrado =
          lista.find((t) => t.codigo === codigo) ||
          todosTransportadores.find((t) => t.codigo === codigo);
        return encontrado ? crearOpcionAmigable(encontrado) : null;
      },
      [todosTransportadores, crearOpcionAmigable]
    );

    const transportadorSeleccionado = useMemo(
      () => buscarGuardado(datosGuia.transportador, transportadores),
      [datosGuia.transportador, transportadores, buscarGuardado]
    );

    const conductorSeleccionado = useMemo(
      () => buscarGuardado(datosGuia.conductor, conductores),
      [datosGuia.conductor, conductores, buscarGuardado]
    );

    // Opciones para elegir; la que ya tiene la guía va incluida aunque no
    // esté en la lista (si no, el selector la deja en blanco).
    const conOpcionGuardada = useCallback(
      (lista, guardada) => {
        const opciones = lista.map(crearOpcionAmigable).filter(Boolean);
        if (guardada && !opciones.some((o) => o.codigo === guardada.codigo)) {
          opciones.unshift(guardada);
        }
        return opciones;
      },
      [crearOpcionAmigable]
    );

    const transportadoresParaUI = useMemo(
      () => conOpcionGuardada(transportadores, transportadorSeleccionado),
      [transportadores, transportadorSeleccionado, conOpcionGuardada]
    );

    const conductoresParaUI = useMemo(
      () => conOpcionGuardada(conductores, conductorSeleccionado),
      [conductores, conductorSeleccionado, conOpcionGuardada]
    );

    // Función genérica para manejar cambios en los campos de texto
    const handleChange = useCallback(
      (key) => (e) => {
        setDatosGuia((prev) => ({ ...prev, [key]: e.target.value }));
      },
      [setDatosGuia]
    );

    // Maneja el cambio de transportador en el componente Autocomplete
    const handleTransportadorChange = useCallback(
      (event, nuevoValor) => {
        setDatosGuia((prev) => ({
          ...prev,
          transportador: nuevoValor ? nuevoValor.codigo : "",
        }));
      },
      [setDatosGuia]
    );

    // Maneja el cambio de conductor en el componente Autocomplete
    const handleConductorChange = useCallback(
      (event, nuevoValor) => {
        setDatosGuia((prev) => ({
          ...prev,
          conductor: nuevoValor ? nuevoValor.codigo : "",
        }));
      },
      [setDatosGuia]
    );

    // Maneja el cambio en el campo de código de cliente
    const handleCodigoChange = useCallback(
      (e) => {
        const nuevoCodigo = e.target.value;
        setDatosGuia((prev) => ({ ...prev, codCliente: nuevoCodigo }));
      },
      [setDatosGuia]
    );

    // Alterna entre expandir y o cerrar el acordeon de clientes
    const toggleDatosExpandidos = () => {
      setDatosExpandidos(!datosExpandidos);
    };

    // Función de filtrado avanzada que busca en campos ocultos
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

    // Componente para renderizar opciones de transportador (solo nombre)
    const renderTransportadorOption = useCallback(
      (props, option) => {
        // Extraer key para evitar warnings de React
        const { key, ...otherProps } = props;

        return (
          <li
            key={`t-${option.codigo}`}
            {...otherProps}
            style={{
              fontSize: "0.8rem",
              padding: "8px 12px",
              cursor: modoEdicion ? "pointer" : "default",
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
      },
      [modoEdicion]
    );

    // Componente para renderizar opciones de conductor (solo nombre)
    const renderConductorOption = useCallback(
      (props, option) => {
        // Extraer key para evitar warnings de React
        const { key, ...otherProps } = props;

        return (
          <li
            key={`c-${option.codigo}`}
            {...otherProps}
            style={{
              fontSize: "0.8rem",
              padding: "8px 12px",
              cursor: modoEdicion ? "pointer" : "default",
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
      },
      [modoEdicion]
    );

    return (
      <Paper sx={{ p: 2, mb: 2, borderRadius: 2, ...textoLegible }}>
        {/* Alerta para mostrar errores relacionados con el cliente */}
        {errorCliente && (
          <Alert
            severity="error"
            sx={{ mb: 2 }}
          >
            {errorCliente}
          </Alert>
        )}

        <Grid
          container
          spacing={1.5}
        >
          <Grid size={8}>
            <TextField
              label="Cod. Cliente"
              fullWidth
              size="small"
              value={datosGuia.codCliente || ""}
              onChange={handleCodigoChange}
              disabled={true}
              error={!!errorCliente}
              helperText={
                errorCliente ||
                "Ingrese el código del cliente o use la lupa para buscar"
              }
              slotProps={{
                input: {
                  readOnly: true,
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
                        disabled={modoEdicion || cargandoCliente}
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

          {/* Número de guía (solo es visualización) */}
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
                {datosGuia.nroGuia || "---"}
              </Typography>
            </Box>
          </Grid>

          {/* Botón para expandir/colapsar acordeon de datos del cliente */}
          <Grid size={12}>
            <Button
              fullWidth
              variant="contained"
              color="neutro"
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
                mb: datosExpandidos ? 0.5 : 0,
              }}
            >
              {datosExpandidos
                ? "Ocultar Datos del Cliente"
                : "Mostrar Datos del Cliente"}
            </Button>
          </Grid>

          {/* Sección expandible con los datos detallados del cliente */}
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
                {/* Nombre del cliente (solo lectura) */}
                <Grid size={12}>
                  <TextField
                    label="Nombre Cliente"
                    fullWidth
                    size="small"
                    value={datosGuia.nombreCliente || ""}
                    onChange={handleChange("nombreCliente")}
                    disabled={true}
                    sx={{
                      "& .MuiInputBase-input": {
                        fontWeight: 700,
                        color: "#b71c1c",
                        fontSize: "0.9rem",
                      },
                    }}
                  />
                </Grid>

                {/* Contacto y ciudad (solo lectura) */}
                <Grid size={6}>
                  <TextField
                    label="Contacto"
                    fullWidth
                    size="small"
                    value={datosGuia.contacto || ""}
                    onChange={handleChange("contacto")}
                    disabled={true}
                  />
                </Grid>
                <Grid size={6}>
                  <TextField
                    label="Ciudad"
                    fullWidth
                    size="small"
                    value={datosGuia.ciudad || ""}
                    onChange={handleChange("ciudad")}
                    disabled={true}
                  />
                </Grid>

                {/* Destino y teléfono (solo lectura) */}
                <Grid size={7}>
                  <TextField
                    label="Destino"
                    fullWidth
                    size="small"
                    value={datosGuia.destino || ""}
                    onChange={handleChange("destino")}
                    disabled={true}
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
                    value={datosGuia.telefono || ""}
                    onChange={handleChange("telefono")}
                    disabled={true}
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

          {/* Componente Autocomplete para seleccionar transportador - CÓDIGOS OCULTOS */}
          <Grid size={7}>
            <Autocomplete
              id="transportador-autocomplete"
              options={transportadoresParaUI}
              getOptionLabel={(option) => option.displayText || ""}
              value={transportadorSeleccionado}
              onChange={handleTransportadorChange}
              filterOptions={filterOptions}
              disabled={cargandoTransportadores || !modoEdicion}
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
                  sx={{
                    "& .MuiOutlinedInput-root": {
                      "& fieldset": {
                        borderColor: !modoEdicion ? "transparent" : undefined,
                      },
                      "&:hover fieldset": {
                        borderColor: !modoEdicion ? "transparent" : undefined,
                      },
                      "&.Mui-focused fieldset": {
                        borderColor: !modoEdicion ? "transparent" : undefined,
                      },
                    },
                  }}
                  slotProps={{
                    ...params.slotProps,

                    input: {
                      ...params.slotProps.input,
                      readOnly: !modoEdicion,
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

          {/* Componente Autocomplete para seleccionar conductor - CÓDIGOS OCULTOS */}
          <Grid size={5}>
            <Autocomplete
              id="conductor-autocomplete"
              options={conductoresParaUI}
              getOptionLabel={(option) => option.displayText || ""}
              value={conductorSeleccionado}
              onChange={handleConductorChange}
              filterOptions={filterOptions}
              disabled={cargandoTransportadores || !modoEdicion}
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
                  sx={{
                    "& .MuiOutlinedInput-root": {
                      "& fieldset": {
                        borderColor: !modoEdicion ? "transparent" : undefined,
                      },
                      "&:hover fieldset": {
                        borderColor: !modoEdicion ? "transparent" : undefined,
                      },
                      "&.Mui-focused fieldset": {
                        borderColor: !modoEdicion ? "transparent" : undefined,
                      },
                    },
                  }}
                  slotProps={{
                    ...params.slotProps,

                    input: {
                      ...params.slotProps.input,
                      readOnly: !modoEdicion,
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

          {/* Campo de notas (editables en modo edición) */}
          <Grid size={12}>
            <TextField
              label="Notas"
              fullWidth
              size="small"
              multiline
              rows={2}
              value={datosGuia.notas || ""}
              onChange={handleChange("notas")}
              disabled={!modoEdicion}
              sx={{
                "& .MuiOutlinedInput-root": {
                  "& fieldset": {
                    borderColor: !modoEdicion ? "transparent" : undefined,
                  },
                  "&:hover fieldset": {
                    borderColor: !modoEdicion ? "transparent" : undefined,
                  },
                  "&.Mui-focused fieldset": {
                    borderColor: !modoEdicion ? "transparent" : undefined,
                  },
                },
              }}
              placeholder={modoEdicion ? "Notas adicionales..." : ""}
              slotProps={{
                input: {
                  readOnly: !modoEdicion,
                  sx: {
                    fontSize: "0.8rem",
                    backgroundColor: !modoEdicion ? "transparent" : "inherit",
                    "&.Mui-disabled": {
                      color: "text.primary",
                      WebkitTextFillColor: "unset",
                    },
                  },
                },

                inputLabel: {
                  sx: { fontSize: "0.8rem" },
                }
              }} />
          </Grid>
        </Grid>
      </Paper>
    );
  }
);

DatosCliente.displayName = "DatosCliente";
export default DatosCliente;
