"use client";

import React, { useState, useEffect, useRef, useMemo } from "react";
import Link from "next/link";
import Grid2 from "@mui/material/Grid";
import {
  Box,
  TextField,
  Typography,
  IconButton,
  InputAdornment,
  Tooltip,
  CircularProgress,
} from "@mui/material";
import { GridClearIcon, GridToolbar } from "@mui/x-data-grid";
import DataGrid from "@/app/components/tablas/DataGridRecordado";
import useEstadoRecordado from "@/app/hooks/useEstadoRecordado";
import { esES } from "@mui/x-data-grid/locales";
import EditIcon from "@mui/icons-material/Edit";
import Swal from "sweetalert2";
import Banner from "@/app/components/banner/Banner";
import ActualizarAsignacion from "./actualizar_consulta";
import CloseIcon from "@mui/icons-material/Close";
import GuiasModal from "@/app/components/modals/GuiasModal";
import { modeloSeleccion, idsSeleccion } from "@/app/utils/seleccionGrid";

function ConsultarGestion() {
  const [cargando, setCargando] = useState(true);
  const [pedidosAsignados, setPedidosAsignados] = useState([]);
  const [errorCarga, setErrorCarga] = useState(false);
  const [selectedRows, setSelectedRows] = useState([]);
  const [busqueda, setBusqueda] = useEstadoRecordado("busqueda", "");
  const [busquedaAplicada, setBusquedaAplicada] = useState("");
  const [pedidoSeleccionado, setPedidoSeleccionado] = useState(null); // 🆕 Pedido que se edita
  const [autoOpen, setAutoOpen] = useState(false); // 🆕 Control de apertura modal
  const [empleados, setEmpleados] = useState([]); // 🧑‍💼 Lista empleados
  const busquedaRef = useRef(null);
  const [openGuiasModal, setOpenGuiasModal] = useState(false);

  // 🟢 Cargar asignaciones
  const fetchAsignaciones = async (refrescar = false) => {
    try {
      setCargando(true);
      const res = await fetch(
        refrescar === true ? "/api/asignaciones?refrescar=1" : "/api/asignaciones"
      );
      if (!res.ok) throw new Error("Error en respuesta del servidor");

      const data = await res.json();
      setPedidosAsignados(data);
      setErrorCarga(false);
    } catch (err) {
      console.error("❌ Error al cargar las asignaciones:", err);
      setErrorCarga(true);
      Swal.fire({
        title: "❌ Error al cargar las asignaciones.",
        text: "Por favor, revise su conexión e intente nuevamente.",
        icon: "error",
        confirmButtonColor: "#808080",
      });
    } finally {
      setCargando(false);
    }
  };

  // 🟣 Cargar empleados (si tu API ya los tiene en otro endpoint)
  const fetchEmpleados = async () => {
    try {
      const res = await fetch("/api/empleadosCedi");
      if (res.ok) {
        const data = await res.json();
        setEmpleados(data);
      }
    } catch (error) {
      console.warn("⚠️ No se pudieron cargar los empleados:", error);
    }
  };

  useEffect(() => {
    fetchAsignaciones();
    fetchEmpleados();
  }, []);

  // 🧭 Activar buscador al cargar
  useEffect(() => {
    if (!cargando && busquedaRef.current) {
      busquedaRef.current.focus();
    }
  }, [cargando]);

  // Espera a que el usuario termine de escribir antes de filtrar listas grandes.
  useEffect(() => {
    const timer = setTimeout(() => setBusquedaAplicada(busqueda), 250);
    return () => clearTimeout(timer);
  }, [busqueda]);

  // El conjunto puede contener muchas gestiones; el filtrado se calcula solo
  // cuando cambia la búsqueda aplicada o se recargan los datos.
  const pedidosFiltrados = useMemo(() => {
    const quitarTildes = (texto) =>
      texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const palabras = quitarTildes(busquedaAplicada.toLowerCase())
      .split(/\s+/)
      .filter(Boolean);

    if (palabras.length === 0) return pedidosAsignados;

    return pedidosAsignados.filter((pedido) => {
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
  }, [busquedaAplicada, pedidosAsignados]);

  // 📅 Formateo fecha
  const fDate = (value) => {
    if (!value) return "";
    let input = value;
    if (typeof value === "string") {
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

  // 🧩 Columnas DataGrid con botón editar que abre el modal
  const columns = [
    { field: "ID", headerName: "ID", width: 150 },
    {
      field: "FECHA_GESTION",
      headerName: "FECHA GESTIÓN",
      width: 250,
      renderCell: (params) => fDate(params.value),
    },
    {
      field: "PEDIDO",
      headerName: "PEDIDO",
      width: 150,
      renderCell: (params) => {
        const numeroPedido = params.value;
        if (!numeroPedido) return "";

        const query = new URLSearchParams({
          pedidoId: String(numeroPedido),
          from: "consultarGestion",
        }).toString();

        return (
          <Link
            href={`/start/pedidos/pedidosC?${query}`}
            onClick={(event) => event.stopPropagation()}
            style={{ color: "#00796b", fontWeight: 600, textDecoration: "underline" }}
          >
            {numeroPedido}
          </Link>
        );
      },
    },
    { field: "GESTION", headerName: "GESTIÓN", width: 150 },
    { field: "NOMBRE", headerName: "RESPONSABLE", width: 330 },
    {
      field: "ACCIONES",
      headerName: "ACCIONES",
      width: 120,
      sortable: false,
      renderCell: (params) => (
        <Tooltip
          title="Actualizar gestión"
          arrow
        >
          <IconButton
            color="primary"
            onClick={(e) => {
              e.stopPropagation();
              setPedidoSeleccionado(params.row);
              setAutoOpen(true); // 🆕 Abrir modal
            }}
          >
            <EditIcon />
          </IconButton>
        </Tooltip>
      ),
    },
  ];

  const rows = useMemo(
    () =>
      pedidosFiltrados.map((item, index) => ({
        ...item,
        id: item.ID ?? `temp-${index}`,
      })),
    [pedidosFiltrados]
  );

  // 🟢 Al actualizar, recargar tabla y enfocar búsqueda
  const handleUpdated = async (pedidoActualizado) => {
    await fetchAsignaciones(true); // recarga toda la data (sin caché)
    setBusqueda(pedidoActualizado.PEDIDO || pedidoActualizado.pedido || "");
    setAutoOpen(false);
    setTimeout(() => {
      busquedaRef.current?.focus();
    }, 300);
  };

  return (
    <>
      <Banner />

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
              <Tooltip title="informes y procesos">
                <IconButton
                  onClick={() => setOpenGuiasModal(true)}
                  sx={{
                    color: "#b71c1c",
                    "&:hover": {
                      backgroundColor: "rgba(182, 15, 15, 0.747)",
                      transform: "scale(1.1)",
                    },
                    transition: "all 0.2s ease",
                  }}
                  size="small"
                >
                  <CloseIcon />
                </IconButton>
              </Tooltip>
            </Box>

            {/* TABLA */}
            <Box sx={{ width: "100%" }}>
              <Typography
                variant="h6"
                gutterBottom
                sx={{
                  fontWeight: "bold"
                }}
              >
                Gestiones Asignadas
              </Typography>
              <Box
                sx={{
                  width: "100%",
                  // 🔹 REMOVIDA la altura fija - la tabla se adapta al contenido
                }}
              >
                <DataGrid
                  rows={cargando ? [] : rows || []}
                  columns={columns}
                  loading={cargando}
                  localeText={esES.components.MuiDataGrid.defaultProps.localeText}
                  initialState={{
                    sorting: { sortModel: [{ field: "ID", sort: "desc" }] },
                    pagination: { paginationModel: { page: 0, pageSize: 12 } },
                    columns: { columnVisibilityModel: { ID: false } },
                  }}
                  pageSizeOptions={[12, 20, 30]}
                  onRowSelectionModelChange={(modelo, detalles) => setSelectedRows(idsSeleccion(modelo, detalles))}
                  rowSelectionModel={modeloSeleccion(selectedRows)}
                  sx={{
                    "& .MuiDataGrid-columnHeaderTitle": { fontWeight: "bold" },
                    // 🔹 Estilos para altura automática
                    "& .MuiDataGrid-virtualScroller": {
                      overflow: "hidden !important",
                    },
                    "& .MuiDataGrid-root": {
                      display: "flex",
                      flexDirection: "column",
                    },
                  }}
                  slots={{
                    toolbar: GridToolbar,
                    noRowsOverlay: () => {
                      if (cargando) {
                        return (
                          <Box
                            sx={{
                              height: "400px", // 🔹 Altura mínima para loading
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              flexDirection: "column",
                              gap: 2,
                            }}
                          >
                            <CircularProgress size={40} />
                            <Typography
                              variant="h6"
                              sx={{ color: "#1976d2" }}
                            >
                              Cargando gestiones...
                            </Typography>
                          </Box>
                        );
                      }
                      if (errorCarga) {
                        return (
                          <Box
                            sx={{
                              height: "400px", // 🔹 Altura mínima para error
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              fontSize: "1rem",
                              color: "#d32f2f",
                            }}
                          >
                            Error de conexión. No se cargaron los datos
                          </Box>
                        );
                      }
                      return (
                        <Box
                          sx={{
                            height: "400px", // 🔹 Altura mínima para sin resultados
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            fontSize: "1rem",
                            color: "#d32f2f",
                            fontWeight: "bold",
                          }}
                        >
                          No se encontraron resultados
                        </Box>
                      );
                    },
                  }}
                  // 🔹 Propiedades para comportamiento responsive
                  autoHeight
                  showToolbar />
              </Box>
            </Box>
          </Grid2>
        </Box>
      </Box>

      {/* 🧩 Modal ActualizarAsignacion */}
      {pedidoSeleccionado && (
        <ActualizarAsignacion
          pedido={pedidoSeleccionado}
          empleados={empleados}
          autoOpen={autoOpen}
          onUpdated={handleUpdated}
        />
      )}

      <GuiasModal
        open={openGuiasModal}
        onClose={() => setOpenGuiasModal(false)}
      />
    </>
  );
}

export default ConsultarGestion;
