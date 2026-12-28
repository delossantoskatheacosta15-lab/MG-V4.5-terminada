"use client";

import React, { useState, useEffect, useRef } from "react";
import { useAuth } from "@/context/authContext";
import {
  Box,
  TextField,
  Typography,
  Autocomplete,
  IconButton,
  Tooltip,
  useMediaQuery,
  useTheme,
  CircularProgress,
  InputAdornment,
} from "@mui/material";
import Grid2 from "@mui/material/Grid";
import DataGrid from "@/app/components/tablas/DataGridRecordado";
import CheckIcon from "@mui/icons-material/Check";
import EditIcon from "@mui/icons-material/Edit";
import Swal from "sweetalert2";
import Banner from "@/app/components/banner/Banner";
import SearchIcon from "@mui/icons-material/Search";
import CloseIcon from "@mui/icons-material/Close";
import GuiasModal from "@/app/components/modals/GuiasModal";

import { Conexion } from "@/conexion";
import ActualizarSeguimiento from "@/app/start/procesos/seguimiento_pedidos/actualizar_segui";
import { ordenarPorFechaDesc } from "@/app/utils/ordenarPorFecha";

export default function SeguimientoPedidos() {
  const { auth } = useAuth();
  const [empleados, setEmpleados] = useState([]);
  const [empleadoSeleccionado, setEmpleadoSeleccionado] = useState(null);
  const [chequeadorSeleccionado, setChequeadorSeleccionado] = useState(null);
  const [pedido, setPedido] = useState("");
  const [pedidosFiltrados, setPedidosFiltrados] = useState([]);
  const [tiposGestion, setTiposGestion] = useState([]);
  const [cargando, setCargando] = useState(false);
  const [abrirModal, setAbrirModal] = useState(false);
  const [pedidoSeleccionado, setPedidoSeleccionado] = useState(null);
  const pedidoInputRef = useRef(null);
  const [openGuiasModal, setOpenGuiasModal] = useState(false);

  // 🔹 Responsividad
  const theme = useTheme();
  const isSmall = useMediaQuery(theme.breakpoints.down("sm"));

  // 🔹 Permisos
  const permiso = Number(
    auth?.PERAUTOPED ??
      auth?.perautoped ??
      auth?.PER_AUTOPED ??
      auth?.user?.PERAUTOPED ??
      auth?.user?.perautoped ??
      auth?.user?.PER_AUTOPED ??
      NaN
  );
  const autorizado = Number.isFinite(permiso) && [2, 4].includes(permiso);

  // 🔹 Auto focus inicial
  useEffect(() => {
    pedidoInputRef.current?.focus();
  }, []);

  // 🔹 Cargar empleados y tipos de gestión
  useEffect(() => {
    const fetchBase = async () => {
      try {
        const [resCedi, resAdmin, resGestion] = await Promise.all([
          fetch("/api/empleadosCedi"),
          fetch("/api/empleadosAdmin"),
          fetch("/api/tipos_gestion"),
        ]);

        const empleadosCedi = await resCedi.json();
        const empleadosAdmin = await resAdmin.json();
        const gestionData = await resGestion.json();

        const empleadosCombinados = [
          ...empleadosCedi,
          ...empleadosAdmin.filter(
            (admin) =>
              !empleadosCedi.some((cedi) => cedi.CEDULA === admin.CEDULA)
          ),
        ].sort((a, b) => (a.NOMBRE || "").localeCompare(b.NOMBRE || ""));

        setEmpleados(empleadosCombinados);
        setTiposGestion(gestionData);
      } catch (error) {
        Swal.fire(
          "❌ Error",
          "No se pudieron cargar los datos iniciales",
          "error"
        );
      }
    };

    fetchBase();
  }, []);

  // 🔍 Buscar pedido
  // refrescar === true: ignora el caché del servidor (ya no hace falta después
  // de editar: el servidor le aplica el cambio a su copia)
  const buscarPedido = async (refrescar = false) => {
    if (!autorizado) {
      Swal.fire(
        "🚫 No autorizado",
        "No tienes permiso para consultar pedidos.",
        "error"
      );
      return;
    }

    if (!pedido.trim()) {
      Swal.fire("⚠️ Ingresa un pedido para consultar", "", "warning");
      return;
    }

    setCargando(true);
    const pedidoMayus = pedido.trim().toUpperCase();

    try {
      const res = await fetch(
        `/api/asignaciones?pedidoId=${encodeURIComponent(pedidoMayus)}` +
          (refrescar === true ? "&refrescar=1" : "")
      );
      const data = await res.json();

      const filtrado = data.filter(
        (p) =>
          p?.PEDIDO?.toUpperCase() === pedidoMayus &&
          [1, 4, 5, 6].includes(p?.ID_TIPO_GESTION)
      );

      if (filtrado.length > 0) {
        setPedidosFiltrados(filtrado);
      } else {
        setPedidosFiltrados([]);
        Swal.fire(
          "⚠️ Pedido no cumple criterios",
          "El pedido no tiene un tipo de gestión válido.",
          "info"
        );
      }
    } catch (error) {
      console.error("❌ Error al buscar pedido:", error);
      Swal.fire("❌ Error", "No se pudo consultar el pedido", "error");
    } finally {
      setCargando(false);
    }
  };

  // 🟢 Asignar pedido
  const asignarPedido = async () => {
    if (!autorizado) {
      Swal.fire(
        "🚫 No autorizado",
        "No tienes permiso para asignar pedidos.",
        "error"
      );
      return;
    }

    if (!empleadoSeleccionado || !chequeadorSeleccionado) {
      Swal.fire("⚠️ Selecciona empacador y chequeador.", "", "warning");
      return;
    }
    if (!pedido.trim()) {
      Swal.fire("⚠️ Ingresa un pedido para asignar.", "", "warning");
      return;
    }

    const pedidoMayus = pedido.trim().toUpperCase();
    const baseAsignacion = {
      PEDIDO: pedidoMayus,
      FECHA_GESTION: new Date().toISOString(),
      NOTAS: "",
    };

    const asignacionEmpacador = {
      ...baseAsignacion,
      ID_EMPLEADO: empleadoSeleccionado?.CEDULA,
      ID_TIPO_GESTION: 4,
    };
    const asignacionChequeador = {
      ...baseAsignacion,
      ID_EMPLEADO: chequeadorSeleccionado?.CEDULA,
      ID_TIPO_GESTION: 6,
    };

    Swal.fire({
      title: "Guardando asignaciones...",
      text: "Por favor, espera un momento.",
      allowOutsideClick: false,
      didOpen: () => Swal.showLoading(),
    });

    try {
      const [res1, res2] = await Promise.all([
        fetch("/api/asignaciones", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(asignacionEmpacador),
        }),
        fetch("/api/asignaciones", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(asignacionChequeador),
        }),
      ]);

      if (!res1.ok || !res2.ok)
        throw new Error("Error al guardar alguna asignación");

      Swal.fire("✅ Pedido asignado correctamente", "", "success");
      setPedido("");
      setPedidosFiltrados([]);
      pedidoInputRef.current?.focus();
    } catch (err) {
      console.error("❌ Error al asignar pedido:", err);
      Swal.fire("❌ Error", "No se pudo guardar la asignación.", "error");
    }
  };

  // 🔹 Formato de fecha
  const fDate = (value) => {
    if (!value) return "-";
    try {
      const date = new Date(value);
      const fecha = date.toLocaleDateString("es-CO", {
        year: "numeric",
        month: "short",
        day: "numeric",
      });
      const hora = date.toLocaleTimeString("es-CO", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
      });
      return `${fecha} ${hora}`;
    } catch {
      return "-";
    }
  };

  const gestionMap = tiposGestion.reduce((acc, g) => {
    acc[g.ID] = g.GESTION;
    return acc;
  }, {});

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

  const columns = [
    { field: "id", headerName: "ID", width: 90 },
    {
      field: "fechaGestion",
      headerName: "FECHA GESTIÓN",
      width: 200,
      renderCell: (p) => fDate(p.value),
    },
    { field: "pedido", headerName: "PEDIDO", width: 150 },
    { field: "gestion", headerName: "GESTIÓN", width: 150 },
    { field: "responsable", headerName: "RESPONSABLE", width: 250 },
    {
      field: "acciones",
      headerName: "ACCIONES",
      width: 120,
      align: "right",
      headerAlign: "right",
      renderCell: (params) => {
        const tipo = params.row.ID_TIPO_GESTION;
        const editable = tipo === 4 || tipo === 6;

        return (
          <Tooltip
            title={
              editable
                ? "Actualizar asignación"
                : "Solo editable si la gestión es Empacador o Chequeador"
            }
          >
            <span>
              <IconButton
                color="primary"
                disabled={!editable}
                sx={{
                  opacity: editable ? 1 : 0.4,
                  cursor: editable ? "pointer" : "not-allowed",
                  transition: "opacity 0.3s ease",
                }}
                onClick={(e) => {
                  if (!editable) return;
                  e.stopPropagation();
                  setPedidoSeleccionado(params.row);
                  setAbrirModal(true);
                }}
              >
                <EditIcon />
              </IconButton>
            </span>
          </Tooltip>
        );
      },
    },
  ];

  return (
    <>
      <Banner />
      <Box sx={{ bgcolor: "#fff", p: { xs: 1, sm: 2 } }}>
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
              textAlign: isSmall ? "center" : "left",
              flex: 1,
              minWidth: 200
            }}>
            SEGUIMIENTO PEDIDOS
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

        {/* 🔹 Controles principales — versión compacta alineada a la izquierda */}
        <Box
          sx={{
            display: "flex",
            flexDirection: "column",
            gap: 1.5,
            mb: 2,
            p: 2,
            borderRadius: 3,
            boxShadow: "0 5px 8px rgba(0,0,0,0.05)",
            background: "linear-gradient(135deg, #ffffff 0%, #ff ffff 100%)",
            maxWidth: 900,
            ml: 0,
            border: "1px solid #e0e0e0",
          }}
        >
          {/* 🔸 Fila superior: búsqueda */}
          <Box
            sx={{
              display: "flex",
              flexDirection: isSmall ? "column" : "row",
              alignItems: "center",
              justifyContent: "flex-start",
              gap: 1.5,
            }}
          >
            <TextField
              label="Consultar Pedido"
              placeholder="Ej: 100234 o 001A-57"
              size="small"
              value={pedido}
              inputRef={pedidoInputRef}
              onChange={(e) => setPedido(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && buscarPedido()}
              sx={{
                flex: isSmall ? "1 1 100%" : "1 1 60%",
                "& .MuiOutlinedInput-root": {
                  borderRadius: 2,
                  "&:hover fieldset": { borderColor: "#00493b" },
                },
              }}
              slotProps={{
                input: {
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton
                        onClick={buscarPedido}
                        edge="end"
                        sx={{
                          color: "#00796b",
                          "&:hover": {
                            color: "#1b5e20",
                            transform: "scale(1.08)",
                          },
                          transition: "all 0.2s ease",
                        }}
                      >
                        {cargando ? (
                          <CircularProgress
                            size={20}
                            color="success"
                          />
                        ) : (
                          <SearchIcon />
                        )}
                      </IconButton>
                    </InputAdornment>
                  ),
                }
              }}
            />
          </Box>

          {/* 🔸 Fila inferior: asignación — más ancha */}
          <Box
            sx={{
              display: "flex",
              flexDirection: isSmall ? "column" : "row",
              alignItems: "center",
              justifyContent: "flex-start",
              gap: 1.5,
              width: isSmall ? "100%" : "98%", // 🔹 hace que ocupe más espacio horizontal
            }}
          >
            <Autocomplete
              size="small"
              disablePortal
              options={empleados}
              getOptionLabel={(o) => o?.NOMBRE ?? "—"}
              value={empleadoSeleccionado}
              onChange={(e, v) => setEmpleadoSeleccionado(v)}
              renderInput={(p) => (
                <TextField
                  {...p}
                  label="Empacador"
                  placeholder="Selecciona empacador"
                />
              )}
              sx={{
                flex: isSmall ? "1 1 100%" : "1 1 42%", // 🔹 antes 38%
              }}
            />

            <Autocomplete
              size="small"
              disablePortal
              options={empleados}
              getOptionLabel={(o) => o?.NOMBRE ?? "—"}
              value={chequeadorSeleccionado}
              onChange={(e, v) => setChequeadorSeleccionado(v)}
              renderInput={(p) => (
                <TextField
                  {...p}
                  label="Chequeador"
                  placeholder="Selecciona chequeador"
                />
              )}
              sx={{
                flex: isSmall ? "1 1 100%" : "1 1 42%", // 🔹 antes 38%
              }}
            />

            <Tooltip
              title={
                autorizado
                  ? "Asignar pedido"
                  : "No tienes permiso para asignar pedidos"
              }
            >
              <span>
                <IconButton
                  onClick={asignarPedido}
                  disabled={!autorizado}
                  sx={{
                    p: 1.1,
                    borderRadius: 2.5,
                    bgcolor: autorizado ? "#00796b" : "#c8c8c8",
                    color: "#fff",
                    "&:hover": autorizado
                      ? { bgcolor: "#1b5e20", transform: "scale(1.05)" }
                      : {},
                    transition: "all 0.25s ease",
                    boxShadow: autorizado
                      ? "0 2px 5px rgba(46,125,50,0.35)"
                      : "none",
                  }}
                >
                  <CheckIcon sx={{ fontSize: 22 }} /> {/* 🔹 más pequeño aún */}
                </IconButton>
              </span>
            </Tooltip>
          </Box>
        </Box>

        <Typography
          variant="h6"
          sx={{
            fontWeight: "bold",
            mb: 1,
            textAlign: isSmall ? "center" : "left"
          }}>
          Resultados de la búsqueda
        </Typography>

        <DataGrid
          rows={ordenarPorFechaDesc(rows, "fechaGestion")}
          columns={columns}
          getRowId={(row) => row.id}
          autoHeight
          loading={cargando}
          pageSizeOptions={[10]}
          initialState={{
            pagination: { paginationModel: { page: 0, pageSize: 10 } },
          }}
          sx={{
            "& .MuiDataGrid-columnHeaderTitle": { fontWeight: "bold" },
            fontSize: isSmall ? "0.8rem" : "0.9rem",
            width: "100%",
            overflowX: "auto",
          }}
          slots={{
            noRowsOverlay: () => (
              <Box
                sx={{
                  height: "100%",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "#808080",
                }}
              >
                <h3>No hay datos para mostrar</h3>
              </Box>
            ),
          }}
        />
      </Box>

      {abrirModal && pedidoSeleccionado && (
        <ActualizarSeguimiento
          pedido={pedidoSeleccionado}
          empleados={empleados}
          onUpdated={() => {
            setAbrirModal(false);
            buscarPedido(); // la copia del servidor ya tiene el cambio
          }}
          onClose={() => setAbrirModal(false)}
          autoOpen
        />
      )}
      <GuiasModal
        open={openGuiasModal}
        onClose={() => setOpenGuiasModal(false)}
      />
    </>
  );
}
