"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useAuth } from "@/context/authContext";
import Grid2 from "@mui/material/Grid";
import {
  Box,
  TextField,
  Typography,
  Autocomplete,
  IconButton,
  useMediaQuery,
  InputAdornment,
  Tooltip,
  CircularProgress,
} from "@mui/material";
import { GridClearIcon, GridToolbar } from "@mui/x-data-grid";
import DataGrid from "@/app/components/tablas/DataGridRecordado";
import useEstadoRecordado from "@/app/hooks/useEstadoRecordado";
import CheckIcon from "@mui/icons-material/Check";
import EditIcon from "@mui/icons-material/Edit";
import CloseIcon from "@mui/icons-material/Close";
import Swal from "sweetalert2";
import Banner from "@/app/components/banner/Banner";
import ActualizarAsignacion from "./actualizar_asignacion";
import GuiasModal from "@/app/components/modals/GuiasModal";

function AsignacionesNoRowsOverlay({ cargando, errorCarga }) {
  if (cargando) {
    return (
      <Box
        sx={{
          height: "400px",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexDirection: "column",
          gap: 2,
        }}
      >
        <CircularProgress size={40} />
        <Typography variant="h6" sx={{ color: "#1976d2" }}>
          Cargando asignaciones...
        </Typography>
      </Box>
    );
  }

  return (
    <Box
      sx={{
        height: "400px",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: "1rem",
        color: "#d32f2f",
        fontWeight: errorCarga ? "normal" : "bold",
      }}
    >
      {errorCarga
        ? "Error de conexión. No se cargaron los datos"
        : "No se encontraron resultados"}
    </Box>
  );
}

function AsignacionPedidos() {
  const { auth } = useAuth(); // usuario logeado
  const [cargando, setCargando] = useState(true);
  const [empleados, setEmpleados] = useState([]);
  const [pedidosDisponibles, setPedidosDisponibles] = useState([]);
  const [empleadoSeleccionado, setEmpleadoSeleccionado] = useState(null);
  const [pedido, setPedido] = useState("");
  const [tiposGestion, setTiposGestion] = useState([]);
  const [busqueda, setBusqueda] = useEstadoRecordado("busqueda", "");
  const [pedidosFiltrados, setPedidosFiltrados] = useState([]);
  const [pedidosAsignados, setPedidosAsignados] = useState([]);
  const [errorCarga, setErrorCarga] = useState(false);
  const [errorBusqueda, setErrorBusqueda] = useState(false);
  const [resaltados, setResaltados] = useState([]);
  const [abrirModal, setAbrirModal] = useState(false);
  const [pedidoSeleccionado, setPedidoSeleccionado] = useState(null);
  const [openGuiasModal, setOpenGuiasModal] = useState(false);

  const ultimoIdAsignado = useRef(null);
  const busquedaRef = useRef(null);
  const pedidoInputRef = useRef(null);
  const isSmallScreen = useMediaQuery("(max-width: 600px)");

  // 🔹 Carga inicial
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;

    const fetchData = async () => {
      try {
        const [resEmpleados, resPedidos, resGestion] = await Promise.all([
          fetch("/api/empleadosCedi", { signal }),
          fetch("/api/pedidos", { signal }),
          fetch("/api/tipos_gestion", { signal }),
        ]);

        if (!resEmpleados.ok || !resPedidos.ok) {
          throw new Error("El servidor no devolvió empleados o pedidos");
        }
        const empleadosData = await resEmpleados.json();
        const pedidosData = await resPedidos.json();
        const gestionData = await resGestion.json();
        const tiposGestionLista = Array.isArray(gestionData)
          ? gestionData
          : [
              gestionData?.data,
              gestionData?.items,
              gestionData?.tiposGestion,
              gestionData?.tipos_gestion,
            ].find(Array.isArray) ?? [];

        if (signal.aborted) return;

        setEmpleados(
          (Array.isArray(empleadosData) ? empleadosData : []).sort((a, b) =>
            (a.NOMBRE || "").localeCompare(b.NOMBRE || "")
          )
        );
        setPedidosDisponibles(Array.isArray(pedidosData) ? pedidosData : []);
        setTiposGestion(tiposGestionLista);
      } catch (error) {
        if (signal.aborted) return;
        console.error("❌ Error al cargar datos iniciales:", error);
        Swal.fire({
          title: "❌ Error al cargar los datos iniciales",
          text: "Por favor, revise su conexión e intente nuevamente.",
          icon: "error",
          confirmButtonColor: "#00796b",
        });
      }
    };
    fetchData();
    return () => controller.abort();
  }, []);

  const gestionMap = (Array.isArray(tiposGestion) ? tiposGestion : []).reduce((acc, g) => {
    acc[g.ID] = g.GESTION;
    return acc;
  }, {});

  // 🔹 Recarga de asignaciones
  const fetchAsignaciones = async (signal, refrescar = false) => {
    try {
      setCargando(true);
      const res = await fetch(
        refrescar === true ? "/api/asignaciones?refrescar=1" : "/api/asignaciones",
        { signal }
      );
      if (!res.ok) throw new Error("Error en respuesta del servidor");

      const data = await res.json();
      if (!Array.isArray(data))
        throw new Error("Respuesta inválida del servidor");
      if (signal?.aborted) return;

      const asignacionesFiltradas = data.filter(
        (item) => item.ID_TIPO_GESTION === 1
      );

      setPedidosAsignados(asignacionesFiltradas);
      setPedidosFiltrados(asignacionesFiltradas);
      setErrorCarga(false);
    } catch (err) {
      if (signal?.aborted) return;
      console.error("❌ Error al cargar asignaciones:", err);
      setErrorCarga(true);
      Swal.fire({
        title: "❌ Error al cargar asignaciones.",
        text: "Por favor, revise su conexión e intente nuevamente.",
        icon: "error",
        confirmButtonColor: "#00796b",
      });
    } finally {
      if (!signal?.aborted) setCargando(false);
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    fetchAsignaciones(controller.signal);
    return () => controller.abort();
  }, []);

  // 🔹 Foco del buscador
  useEffect(() => {
    if (!cargando && busquedaRef.current) busquedaRef.current.focus();
  }, [cargando]);

  const quitarTildes = (texto) =>
    texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "");

  // 🔹 Filtrado por búsqueda
  useEffect(() => {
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

  // 🔹 Validaciones antes de asignar pedido
  const validarAsignacion = () => {
    if (!empleadoSeleccionado) {
      Swal.fire({
        title: "⚠️ Debes seleccionar un empleado.",
        icon: "warning",
        confirmButtonColor: "#00796b",
      });
      setPedido("");
      return false;
    }

    if (!pedido.trim()) {
      setErrorBusqueda(true);
      return false;
    } else {
      setErrorBusqueda(false);
    }

    const pedidoValido = pedidosDisponibles.find(
      (p) => p.PEDIDO?.trim().toUpperCase() === pedido.trim().toUpperCase()
    );
    if (!pedidoValido) {
      Swal.fire({
        title: "❌ El pedido no existe.",
        icon: "error",
        confirmButtonColor: "#00796b",
      });
      setPedido("");
      return false;
    }

    const yaAsignado = pedidosAsignados.find(
      (p) =>
        p.PEDIDO?.trim().toUpperCase() === pedido.trim().toUpperCase() &&
        p.ID_TIPO_GESTION === 1
    );
    if (yaAsignado) {
      Swal.fire({
        title: "⚠️ Pedido ya asignado.",
        icon: "warning",
        confirmButtonColor: "#00796b",
      });
      setPedido("");
      return false;
    }

    return true;
  };

  // 🔹 Guardar nueva asignación
  const asignarPedido = async () => {
    const permiso = Number(
      auth?.PERAUTOPED ??
        auth?.perautoped ??
        auth?.PER_AUTOPED ??
        auth?.user?.PERAUTOPED ??
        auth?.user?.perautoped ??
        auth?.user?.PER_AUTOPED ??
        NaN
    );

    if (!Number.isFinite(permiso) || ![2, 4].includes(permiso)) {
      Swal.fire({
        title: "🚫 No autorizado",
        text: "No tienes permiso para asignar pedidos.",
        icon: "error",
        confirmButtonColor: "#00796b",
      });
      return;
    }

    if (!validarAsignacion()) return;

    const nuevaAsignacion = {
      PEDIDO: pedido.trim().toUpperCase(),
      FECHA_GESTION: new Date().toISOString(),
      ID_EMPLEADO: empleadoSeleccionado?.CEDULA ?? "",
      ID_TIPO_GESTION: 1,
      NOTAS: "",
    };

    try {
      const res = await fetch("/api/asignaciones", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(nuevaAsignacion),
      });
      if (!res.ok) throw new Error("Error al guardar en servidor");

      const data = await res.json();
      const nuevoId = data.ID;

      setPedidosAsignados((prev) => [
        ...prev,
        { ...nuevaAsignacion, ID: nuevoId },
      ]);
      setPedidosFiltrados((prev) =>
        [...prev, { ...nuevaAsignacion, ID: nuevoId }].filter(
          (item) => item.ID_TIPO_GESTION === 1
        )
      );

      ultimoIdAsignado.current = nuevoId;
      setResaltados((prev) => [...prev, nuevoId]);
      setTimeout(() => {
        setResaltados((prev) => prev.filter((id) => id !== nuevoId));
      }, 3000);

      setPedido("");
      setBusqueda("");
      pedidoInputRef.current?.focus();
    } catch (error) {
      console.error("❌ Error al asignar pedido:", error);
      Swal.fire({
        title: "❌ Error al guardar la asignación",
        text: "Por favor, intente nuevamente.",
        icon: "error",
        confirmButtonColor: "#00796b",
      });
    }
  };

  // 🔹 Formateo de fecha
  const fDate = (value) => {
    if (!value) return "";
    const input = /Z$|[+-]\d{2}:\d{2}$/.test(value)
      ? value
      : value.replace(" ", "T") + "Z";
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

  // 🔹 Columnas
  const columns = [
    { field: "id", headerName: "ID", width: 150 },
    {
      field: "fechaGestion",
      headerName: "FECHA GESTIÓN",
      width: 250,
      renderCell: (params) => fDate(params.value),
    },
    {
      field: "pedido",
      headerName: "PEDIDO",
      width: 150,
      renderCell: (params) => {
        const numeroPedido = params.value;
        if (!numeroPedido || numeroPedido === "-") return numeroPedido || "";

        const query = new URLSearchParams({
          pedidoId: String(numeroPedido),
          from: "asignacion",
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
    { field: "gestion", headerName: "GESTIÓN", width: 150 },
    { field: "responsable", headerName: "RESPONSABLE", width: 300 },
    {
      field: "acciones",
      headerName: "ACCIONES",
      width: 120,
      sortable: false,
      renderCell: (params) => (
        <Tooltip
          title="Actualizar asignación"
          arrow
        >
          <IconButton
            color="primary"
            onClick={(e) => {
              e.stopPropagation();
              setPedidoSeleccionado(params.row);
              setAbrirModal(true);
            }}
          >
            <EditIcon />
          </IconButton>
        </Tooltip>
      ),
    },
  ];

  const rows = pedidosFiltrados.map((item, index) => {
    const empleadoObj = empleados.find((e) => e.CEDULA === item.ID_EMPLEADO);
    return {
      id: item.ID ?? `temp-${index}`,
      fechaGestion: item.FECHA_GESTION ?? "-",
      pedido: item.PEDIDO ?? "-",
      gestion: gestionMap[item.ID_TIPO_GESTION] ?? "-",
      responsable: empleadoObj?.NOMBRE ?? "-",
      ...item,
    };
  });

  return (
    <>
      <Banner />

      <Box className="container">
        <Grid2
          container
          direction="column"
          sx={{ bgcolor: "#ffffff", p: 2 }}
        >
          {/* Panel superior */}
          <Box sx={{ display: "flex", flexDirection: "column", gap: 1, mb: 2 }}>
            {/* 🔹 Título y botón X en la misma línea */}
            <Box
              sx={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                mb: 2,
                flexWrap: "wrap",
              }}
            >
              <Typography
                component="h2"
                sx={{
                  fontWeight: 700,
                  fontSize: "1rem",
                  flex: 1,
                  minWidth: 200
                }}>
                ASIGNAR PEDIDO
              </Typography>

              <Tooltip title="Informes y Procesos">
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

            {/* Campos */}
            <Box
              sx={{
                display: "flex",
                flexWrap: "wrap",
                gap: 1,
                alignItems: "center",
              }}
            >
              {/* 🟢 Empleado CEDI */}
              <Autocomplete
                size="small"
                disablePortal
                fullWidth
                options={empleados}
                getOptionLabel={(o) => o?.NOMBRE ?? "—"}
                value={empleadoSeleccionado}
                onChange={(e, newValue) => setEmpleadoSeleccionado(newValue)}
                onOpen={() => {
                  // 🧹 Limpia el buscador pero mantiene el foco aquí
                  setBusqueda("");
                }}
                renderInput={(params) => (
                  <TextField
                    {...params}
                    label="Empleados Cedi"
                    fullWidth
                    onClick={() => {
                      // 🧹 Limpia buscador sin cambiar el foco
                      setBusqueda("");
                    }}
                  />
                )}
                sx={{ flex: 2 }}
              />

              {/* 🟢 Pedido */}
              <TextField
                label="Pedido"
                size="small"
                fullWidth
                value={pedido}
                inputRef={pedidoInputRef}
                error={errorBusqueda}
                helperText={errorBusqueda ? "Este valor es requerido" : ""}
                onClick={() => {
                  // 🧹 Limpia buscador pero deja el foco aquí
                  setBusqueda("");
                }}
                onChange={(e) => setPedido(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && asignarPedido()}
                sx={{ flex: 2 }}
              />

              <IconButton
                title="Asignar pedido"
                onClick={asignarPedido}
              >
                <CheckIcon
                  sx={{ fontSize: 45 }}
                  color="success"
                />
              </IconButton>

              {/* Buscador */}
              <TextField
                label="Buscar..."
                variant="outlined"
                size="small"
                value={busqueda}
                inputRef={busquedaRef}
                onChange={(e) => setBusqueda(e.target.value)}
                disabled={cargando}
                sx={{ flex: 2, minWidth: 200 }}
                slotProps={{
                  input: {
                    endAdornment:
                      busqueda && !cargando ? (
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
                      ) : null,
                  }
                }}
              />
            </Box>
          </Box>

          {/* Tabla */}
          <Typography
            variant="h6"
            gutterBottom
            sx={{
              fontWeight: "bold"
            }}
          >
            Pedidos Asignados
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
              initialState={{
                sorting: { sortModel: [{ field: "id", sort: "desc" }] },
                pagination: { paginationModel: { page: 0, pageSize: 12 } },
                columns: { columnVisibilityModel: { id: false } },
              }}
              pageSizeOptions={[12, 20, 30]}
              getRowId={(row) => row.ID ?? row.id}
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
                noRowsOverlay: AsignacionesNoRowsOverlay,
              }}
              slotProps={{ noRowsOverlay: { cargando, errorCarga } }}
              // 🔹 Propiedades para comportamiento responsive
              autoHeight
              disableVirtualization={true}
              getRowClassName={(params) =>
                resaltados.includes(params.id) ? "fila-animada" : ""
              }
              showToolbar />
          </Box>
        </Grid2>
      </Box>

      {/* Modal de actualización */}
      {abrirModal && pedidoSeleccionado && (
        <ActualizarAsignacion
          pedido={pedidoSeleccionado}
          empleados={empleados}
          onUpdated={async (pedidoActualizado) => {
            setAbrirModal(false);
            await fetchAsignaciones(undefined, true);

            // 🧠 Aplica búsqueda automática del pedido actualizado
            if (pedidoActualizado?.PEDIDO) {
              setBusqueda(pedidoActualizado.PEDIDO);
              setTimeout(() => {
                busquedaRef.current?.focus();
              }, 300);
            }
          }}
          onClose={() => setAbrirModal(false)}
          autoOpen={true}
        />
      )}

      {/* Modal de Guías */}
      <GuiasModal
        open={openGuiasModal}
        onClose={() => setOpenGuiasModal(false)}
      />
    </>
  );
}

export default AsignacionPedidos;
