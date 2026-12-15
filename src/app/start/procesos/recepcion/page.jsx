"use client";

import React, { useState, useEffect, useRef, useMemo } from "react";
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
import Swal from "sweetalert2";
import Banner from "@/app/components/banner/Banner";
import ActualizarEntrega from "@/app/start/procesos/recepcion/actualizarEntrega";
import GuiasModal from "@/app/components/modals/GuiasModal";
import CloseIcon from "@mui/icons-material/Close";
import { ordenarPorFechaDesc } from "@/app/utils/ordenarPorFecha";

// Aviso visible mientras se cargan los pedidos recibidos
function RecepcionCargando() {
  return (
    <Box
      sx={{
        // Debe caber en el espacio del aviso de la tabla (~100 px de alto)
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 2,
        bgcolor: "rgba(255, 255, 255, 0.85)",
      }}
    >
      <CircularProgress size={28} />
      <Typography variant="h6" sx={{ color: "#00796b" }}>
        Cargando pedidos recibidos...
      </Typography>
    </Box>
  );
}

// Tabla vacía: diferencia entre "no hay datos" y "falló la carga"
function RecepcionSinFilas({ errorCarga }) {
  return (
    <Box
      sx={{
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        color: errorCarga ? "#d32f2f" : "text.secondary",
        fontWeight: 600,
      }}
    >
      {errorCarga
        ? "Error de conexión. No se cargaron los datos."
        : "No se encontraron pedidos recibidos."}
    </Box>
  );
}

function RecepcionPedidos() {
  const { auth } = useAuth();

  // --- Estados de Control ---
  const [isClient, setIsClient] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState(false);
  const [idResaltado, setIdResaltado] = useState(null); // 👇 NUEVO ESTADO

  // --- Estados de Datos ---
  const [empleados, setEmpleados] = useState([]);
  const [pedidosDisponibles, setPedidosDisponibles] = useState([]);
  const [tiposGestion, setTiposGestion] = useState([]);
  const [pedidosAsignados, setPedidosAsignados] = useState([]);

  // --- Estados de Formulario y UI ---
  const [empleadoSeleccionado, setEmpleadoSeleccionado] = useState(null);
  const [pedido, setPedido] = useState("");
  const [busqueda, setBusqueda] = useEstadoRecordado("busqueda", "");
  const [errorBusqueda, setErrorBusqueda] = useState(false);
  const [abrirModal, setAbrirModal] = useState(false);
  const [pedidoSeleccionado, setPedidoSeleccionado] = useState(null);
  const [abrirGuiasModal, setAbrirGuiasModal] = useState(false);

  const busquedaRef = useRef(null);
  const pedidoInputRef = useRef(null);

  // 1. Guardia de Hidratación (Evita errores al dar F5)
  useEffect(() => {
    setIsClient(true);
  }, []);

  // 2. Carga Inicial Unificada con AbortController
  const fetchData = async (signal, refrescar = false) => {
    try {
      setCargando(true);
      const [resEmp, resPed, resGest, resAsig] = await Promise.all([
        fetch("/api/empleadosAdmin", { signal }),
        fetch("/api/pedidos", { signal }),
        fetch("/api/tipos_gestion", { signal }),
        fetch(
          refrescar === true ? "/api/asignaciones?refrescar=1" : "/api/asignaciones",
          { signal }
        ),
      ]);

      const dataEmp = await resEmp.json();
      const dataPed = await resPed.json();
      const dataGest = await resGest.json();
      const dataAsig = await resAsig.json();

      setEmpleados(dataEmp.sort((a, b) => (a.NOMBRE || "").localeCompare(b.NOMBRE || "")));
      setPedidosDisponibles(dataPed);
      setTiposGestion(dataGest);

      // Filtrar solo gestión 5 (Recepción)
      setPedidosAsignados(dataAsig.filter((item) => item.ID_TIPO_GESTION === 5));
      setErrorCarga(false);
    } catch (error) {
      if (error.name === "AbortError") return; // Ignorar si el usuario refrescó
      console.error("❌ Error al cargar datos:", error);
      setErrorCarga(true);
    } finally {
      // Si esta carga se canceló (p. ej. React la repite al montar), otra
      // sigue en curso: no apagar el indicador de "cargando".
      if (!signal?.aborted) setCargando(false);
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    fetchData(controller.signal);
    return () => controller.abort();
  }, []);

  // 3. Lógica de Filtrado (MEMORIZADA - Reemplaza el useEffect de búsqueda)
  const quitarTildes = (texto) =>
    texto ? texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "") : "";

  const pedidosFiltrados = useMemo(() => {
    const palabras = quitarTildes(busqueda.toLowerCase()).split(" ").filter(Boolean);
    if (palabras.length === 0) return pedidosAsignados;

    return pedidosAsignados.filter((p) => {
      const contenido = quitarTildes(
        Object.values(p)
          .filter((v) => v != null && (typeof v === "string" || typeof v === "number"))
          .map((v) => v.toString().toLowerCase())
          .join(" ")
      );
      return palabras.every((palabra) => contenido.includes(palabra));
    });
  }, [busqueda, pedidosAsignados]);

  // 4. Mapeo de Gestiones (MEMORIZADO)
  const gestionMap = useMemo(() => {
    return tiposGestion.reduce((acc, g) => {
      acc[g.ID] = g.GESTION;
      return acc;
    }, {});
  }, [tiposGestion]);

  // 5. Preparación de Filas (MEMORIZADO)
  const rows = useMemo(() => {
    return pedidosFiltrados.map((item, index) => {
      const emp = empleados.find((e) => e.CEDULA === item.ID_EMPLEADO);
      return {
        id: item.ID ?? `temp-${index}`,
        fechaGestion: item.FECHA_GESTION ?? "-",
        pedido: item.PEDIDO ?? "-",
        gestion: gestionMap[item.ID_TIPO_GESTION] ?? "-",
        entregado: emp?.NOMBRE ?? "-",
      };
    });
  }, [pedidosFiltrados, empleados, gestionMap]);

  // --- Funciones de Formato y Validación ---
  const fDate = (value) => {
    if (!value) return "";
    const date = new Date(value.includes("Z") ? value : value.replace(" ", "T") + "Z");
    return `${date.toLocaleDateString("es-ES", { year: "numeric", month: "short", day: "numeric", timeZone: "America/Bogota" })} ${date.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "America/Bogota" })}`;
  };

  const asignarPedido = async (e) => {
    if (e) e.preventDefault();

    // Validaciones básicas
    if (!empleadoSeleccionado || !pedido.trim()) {
      setErrorBusqueda(!pedido.trim());
      Swal.fire({ title: "⚠️ Datos incompletos", icon: "warning", confirmButtonColor: "#00796b" });
      return;
    }

    const yaAsignado = pedidosAsignados.some(p => p.PEDIDO?.trim().toUpperCase() === pedido.trim().toUpperCase());
    if (yaAsignado) {
      Swal.fire({ title: "⚠️ Pedido ya recibido", icon: "warning", confirmButtonColor: "#00796b" });
      setPedido("");
      return;
    }

    const nuevaRecepcion = {
      PEDIDO: pedido.trim().toUpperCase(),
      FECHA_GESTION: new Date().toISOString(),
      ID_TIPO_GESTION: 5,
      ID_EMPLEADO: empleadoSeleccionado?.CEDULA,
      NOTAS: "---",
    };

    try {
      const res = await fetch("/api/asignaciones", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(nuevaRecepcion),
      });
      if (!res.ok) throw new Error("Error en servidor");

      const data = await res.json();
      // IMPORTANTE: El objeto debe tener el ID que devuelve el server
      const registroConId = { ...nuevaRecepcion, ID: data.ID };

      // Actualizamos el estado principal. 
      // Al ser un array nuevo, useMemo SE DISPARARÁ obligatoriamente.
      setPedidosAsignados((prev) => [registroConId, ...prev]);

      // Resaltado visual
      setIdResaltado(data.ID);
      setTimeout(() => setIdResaltado(null), 5000);

      setPedido("");
      if (pedidoInputRef.current) pedidoInputRef.current.focus();

    } catch (error) {
      Swal.fire({ title: "❌ Error", text: "No se pudo guardar", icon: "error" });
    }
    // 👆 FIN DE LA NUEVA LÓGICA 👆


  };

  const columns = [
    { field: "fechaGestion", headerName: "FECHA GESTIÓN", width: 250, renderCell: (p) => fDate(p.value) },
    {
      field: "pedido",
      headerName: "PEDIDO",
      width: 150,
      renderCell: (params) => {
        const numeroPedido = params.value;
        if (!numeroPedido || numeroPedido === "-") return numeroPedido || "";

        const query = new URLSearchParams({
          pedidoId: String(numeroPedido),
          from: "recepcion",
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
    { field: "entregado", headerName: "ENTREGADO POR", width: 330 },
    {
      field: "acciones",
      headerName: "ACCIONES",
      width: 100,
      renderCell: (params) => (
        <IconButton color="primary" onClick={() => { setPedidoSeleccionado(params.row); setAbrirModal(true); }}>
          <EditIcon />
        </IconButton>
      ),
    },
  ];

  // Si no está montado en el cliente, no renderizamos para evitar errores de F5
  if (!isClient) return null;

  return (
    <>
      <Banner />
      <Box className="container">
        <Grid2 container direction="column" sx={{ bgcolor: "#fff", p: 2 }}>
          <Box sx={{ display: "flex", flexDirection: { xs: "column", md: "row" }, gap: 1, mb: 2, alignItems: "center" }}>
            <Typography component="h2" sx={{ fontWeight: 700, fontSize: "1rem" }}>
              RECIBIR PEDIDO DE
            </Typography>

            <Box component="form" onSubmit={asignarPedido} sx={{ display: "flex", gap: 1, flex: 1 }}>
              <Autocomplete
                size="small"
                fullWidth
                options={empleados}
                getOptionLabel={(o) => o?.NOMBRE ?? ""}
                value={empleadoSeleccionado}
                // Modificamos el onChange 👇
                onChange={(_, newValue) => {
                  setEmpleadoSeleccionado(newValue);

                  // Si se seleccionó un empleado, movemos el foco al campo Pedido
                  if (newValue) {
                    // Usamos un pequeño timeout de 0ms para asegurar que el 
                    // Autocomplete termine de cerrarse antes de mover el foco
                    setTimeout(() => {
                      pedidoInputRef.current?.focus();
                    }, 0);
                  }
                }}
                renderInput={(params) => (
                  <TextField {...params} label="Empleados Cedi" />
                )}
              />
              <TextField
                label="Pedido"
                size="small"
                value={pedido}
                inputRef={pedidoInputRef}
                error={errorBusqueda}
                onChange={(e) => setPedido(e.target.value)}
              />
              <IconButton type="submit"><CheckIcon color="success" /></IconButton>
            </Box>

            <TextField
              label="Buscar..."
              size="small"
              value={busqueda}
              inputRef={busquedaRef}
              onChange={(e) => setBusqueda(e.target.value)}
              slotProps={{
                input: {
                  endAdornment: busqueda && (
                    <IconButton size="small" onClick={() => setBusqueda("")}><GridClearIcon /></IconButton>
                  ),
                }
              }}
            />
            <IconButton onClick={() => setAbrirGuiasModal(true)} sx={{ color: "#b71c1c" }}><CloseIcon /></IconButton>
          </Box>

          <Box sx={{ width: "100%" }}>
            <DataGrid
              rows={ordenarPorFechaDesc(rows, "fechaGestion")}
              columns={columns}
              loading={cargando}
              slots={{
                loadingOverlay: RecepcionCargando,
                noRowsOverlay: RecepcionSinFilas,
              }}
              slotProps={{ noRowsOverlay: { errorCarga } }}
              autoHeight
              // Quitamos el bloque 'sorting' para respetar el orden del backend
              initialState={{
                pagination: {
                  paginationModel: { pageSize: 12 }
                },
                columns: {
                  columnVisibilityModel: { id: false }
                }
              }}
              pageSizeOptions={[12, 20]}
              disableColumnSorting={false}

              // 👇 NUEVA PROPIEDAD PARA EL COLOR 👇
              getRowClassName={(params) => {
                // Si el ID de la fila coincide con el ID resaltado, aplicamos la clase
                return params.row.id === idResaltado ? 'fila-recien-recibida' : '';
              }}
            // 👆 FIN DE LA NUEVA PROPIEDAD 👆
            />
          </Box>
        </Grid2>
      </Box>

      {abrirModal && pedidoSeleccionado && (
        <ActualizarEntrega
          pedido={pedidoSeleccionado}
          empleados={empleados}
          onUpdated={() => { setAbrirModal(false); fetchData(undefined, true); }}
          autoOpen={true}
        />
      )}
      <GuiasModal open={abrirGuiasModal} onClose={() => setAbrirGuiasModal(false)} />
    </>
  );
}

export default RecepcionPedidos;