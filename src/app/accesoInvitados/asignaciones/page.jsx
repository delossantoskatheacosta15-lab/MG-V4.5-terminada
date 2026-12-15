"use client";

import React, { useState, useEffect, useRef } from "react";
import Grid2 from "@mui/material/Grid";
import {
  Box,
  TextField,
  Typography,
  IconButton,
  InputAdornment,
} from "@mui/material";
import { GridClearIcon, GridToolbar } from "@mui/x-data-grid";
import DataGrid from "@/app/components/tablas/DataGridRecordado";
import useEstadoRecordado from "@/app/hooks/useEstadoRecordado";
import Swal from "sweetalert2";
import BannerInvitados from "../bannerInvitados/BannerInvitados";
import { modeloSeleccion, idsSeleccion } from "@/app/utils/seleccionGrid";

function ConsultarAsignacion() {
  const [cargando, setCargando] = useState(true);
  const [pedidosAsignados, setPedidosAsignados] = useState([]);
  const [pedidosFiltrados, setPedidosFiltrados] = useState([]);
  const [errorCarga, setErrorCarga] = useState(false);
  const [selectedRows, setSelectedRows] = useState([]);
  const [busqueda, setBusqueda] = useEstadoRecordado("busqueda", "");
  const busquedaRef = useRef(null);

  // Carga de asignaciones
  useEffect(() => {
    const fetchAsignaciones = async () => {
      try {
        setCargando(true);
        const res = await fetch("/api/asignaciones");
        if (!res.ok) throw new Error("Error en respuesta del servidor");

        const data = await res.json();

        setPedidosAsignados(data);
        setPedidosFiltrados(data);
        setErrorCarga(false);
      } catch (err) {
        console.error("❌ Error al cargar las asignaciones:", err);
        setErrorCarga(true);
        Swal.fire({
          title: "❌ Error al cargar las asignaciones.",
          text: "Por favor, revise su conexión e intente nuevamente.",
          icon: "error",
          confirmButtonColor: "#00796b",
        });
      } finally {
        setCargando(false);
      }
    };
    fetchAsignaciones();
  }, []);

  // Activar buscador cuando cargue
  useEffect(() => {
    if (!cargando && busquedaRef.current) {
      busquedaRef.current.focus();
    }
  }, [cargando]);

  // Filtrado por búsqueda
  useEffect(() => {
    const quitarTildes = (texto) =>
      texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "");

    const palabras = quitarTildes(busqueda.toLowerCase())
      .split(" ")
      .filter(Boolean);

    if (palabras.length === 0) {
      setPedidosFiltrados(pedidosAsignados);
      return;
    }

    const resultados = pedidosAsignados.filter((pedido) => {
      const texto = quitarTildes(
        Object.values(pedido)
          .filter(
            (v) => v != null && (typeof v === "string" || typeof v === "number")
          )
          .map((v) => v.toString().toLowerCase())
          .join(" ")
      );
      return palabras.every((palabra) => texto.includes(palabra));
    });

    setPedidosFiltrados(resultados);
  }, [busqueda, pedidosAsignados]);

  //FORMATO FECHA EDITADO
  // Fecha/hora SIEMPRE en hora local de Bogotá, 24h y sin coma
  const fDate = (value) => {
    if (!value) return "";

    // Normaliza entrada: soporta Date, número (epoch), y strings ISO con o sin zona
    let input = value;

    if (typeof value === "string") {
      // Si no trae 'Z' ni offset +HH:mm/-HH:mm, asumimos que el backend quiso decir UTC
      // y le agregamos 'Z' para que el parseo sea consistente.
      const hasTZ = /Z$|[+-]\d{2}:\d{2}$/.test(value);
      input = hasTZ ? value : value.replace(" ", "T") + "Z";
    }

    const date = new Date(input);

    const fecha = date.toLocaleDateString("es-ES", {
      year: "numeric",
      month: "short",
      day: "numeric",
      timeZone: "America/Bogota",
    });

    const hora = date.toLocaleTimeString("es-ES", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
      timeZone: "America/Bogota",
    });

    return `${fecha} ${hora}`;
  };

  // Columnas DataGrid
  const columns = [
    { field: "ID", headerName: "ID", width: 150 },
    {
      field: "FECHA_GESTION",
      headerName: "FECHA GESTIÓN",
      width: 250,
      renderCell: (params) => fDate(params.value),
    },
    { field: "PEDIDO", headerName: "PEDIDO", width: 150 },
    { field: "GESTION", headerName: "GESTIÓN", width: 150 },
    { field: "NOMBRE", headerName: "RESPONSABLE", width: 330 },
  ];

  // Filas DataGrid
  const rows = pedidosFiltrados.map((item, index) => ({
    id: item.ID ?? `temp-${index}`,
    ...item,
  }));

  return (
    <>
      <BannerInvitados />

      <Box className="container">
        <Box>
          <Grid2
            container
            direction="column"
            sx={{ bgcolor: "#ffffff", padding: 2 }}
          >
            {/* PANEL SUPERIOR */}
            <Box
              sx={{
                display: "flex",
                flexDirection: { xs: "column", md: "row" },
                alignItems: { xs: "flex-start", md: "center" },
                gap: 2,
                mb: 2,
                py: 1,
              }}
            >
              <h2 style={{ margin: 0 }}>
                <strong>CONSULTAR GESTIÓN</strong>
              </h2>

              {/* BUSCADOR */}
              <TextField
                label="Buscar..."
                variant="outlined"
                size="small"
                fullWidth
                value={busqueda}
                inputRef={busquedaRef}
                onChange={(e) => setBusqueda(e.target.value)}
                sx={{
                  minWidth: { xs: "100%", md: "40%" },
                  maxWidth: { xs: "100%", md: "40%" },
                }}
                disabled={cargando}
                slotProps={{
                  input: {
                    endAdornment: busqueda && !cargando && (
                      <InputAdornment position="end">
                        <IconButton
                          size="small"
                          onClick={() => {
                            setBusqueda("");
                            busquedaRef.current?.focus();
                          }}
                        >
                          <GridClearIcon />
                        </IconButton>
                      </InputAdornment>
                    ),
                  }
                }}
              />
            </Box>

            {/* TABLA */}
            <Box sx={{ width: "100%" }}>
              <Typography
                variant="h6"
                gutterBottom
                sx={{
                  fontWeight: "bold",
                  overflow: "hidden"
                }}>
                Gestiones Asignadas
              </Typography>
              <DataGrid
                rows={rows}
                columns={columns}
                loading={cargando}
                initialState={{
                  sorting: {
                    sortModel: [{ field: "ID", sort: "desc" }],
                  },
                  pagination: { paginationModel: { page: 0, pageSize: 12 } },
                  columns: {
                    columnVisibilityModel: {
                      ID: false, // oculta la columna id
                    },
                  },
                }}
                pageSizeOptions={[12, 20, 30]}
                onRowSelectionModelChange={(modelo, detalles) => setSelectedRows(idsSeleccion(modelo, detalles))}
                rowSelectionModel={modeloSeleccion(selectedRows)}
                slots={{
                  toolbar: GridToolbar,
                  noRowsOverlay: () =>
                    errorCarga ? (
                      <Box
                        sx={{
                          height: "100%",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontSize: "1rem",
                          color: "#d32f2f",
                        }}
                      >
                        Error de conexión. No se cargaron los datos
                      </Box>
                    ) : (
                      <Box
                        sx={{
                          height: "100%",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontSize: "1rem",
                          color: "#808080",
                        }}
                      >
                        <h2>No hay asignaciones disponibles</h2>
                      </Box>
                    ),
                }}
                sx={{
                  "& .MuiDataGrid-columnHeaderTitle": { fontWeight: "bold" },
                }}
                showToolbar />
            </Box>
          </Grid2>
        </Box>
      </Box>
    </>
  );
}

export default ConsultarAsignacion;
