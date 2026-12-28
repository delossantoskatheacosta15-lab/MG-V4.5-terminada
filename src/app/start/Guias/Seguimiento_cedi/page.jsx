"use client";

// Digitar facturas para seguimiento CEDI (como en el sistema viejo):
// por cada factura se anota quién SEPARÓ, quién CHEQUEÓ y quién EMPACÓ, y
// cuándo se preparó. Se guarda como 3 gestiones del pedido
// (/pedidos_gestion/crear): 2 Separado, 6 Chequeado y 3 Empacado. En las
// NOTAS va la factura, los ítems y quién digitó, así se pueden listar después.
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Autocomplete,
  Box,
  Button,
  CircularProgress,
  IconButton,
  InputAdornment,
  Paper,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import Grid from "@mui/material/Grid";
import SearchIcon from "@mui/icons-material/Search";
import SaveIcon from "@mui/icons-material/Save";
import CleaningServicesIcon from "@mui/icons-material/CleaningServices";
import RefreshIcon from "@mui/icons-material/Refresh";
import CloseIcon from "@mui/icons-material/Close";
import Swal from "sweetalert2";
import Banner from "@/app/components/banner/Banner";
import GuiasModal from "@/app/components/modals/GuiasModal";
import DataGrid from "@/app/components/tablas/DataGridRecordado";
import { useAuth } from "@/context/authContext";

const TIPOS = { SEPARADOR: 2, CHEQUEADOR: 6, EMPACADOR: 3 };
const ROLES = [
  ["SEPARADOR", "Separador"],
  ["CHEQUEADOR", "Chequeador"],
  ["EMPACADOR", "Empacador"],
];
const ROL_DE_TIPO = { 2: "SEPARADOR", 6: "CHEQUEADOR", 3: "EMPACADOR" };

// Las notas se guardan cortas (la nota más larga que hay en la base tiene 36
// letras y no se sabe el límite): "FAC FE481263 IT 4 POR juan"
const MAX_NOTAS = 36;
const armarNotas = (factura, items, usuario) =>
  `FAC ${factura} IT ${items}${usuario ? ` POR ${usuario}` : ""}`.slice(0, MAX_NOTAS).trim();
const leerNotas = (notas) => {
  const m = /^FAC\s+(\S+)\s+IT\s+(\d+)(?:\s+POR\s+(.*))?$/i.exec(String(notas ?? "").trim());
  return m ? { factura: m[1].toUpperCase(), items: Number(m[2]), digito: (m[3] || "").trim() } : null;
};

// Fecha para <input type="datetime-local"> en la hora del equipo
const ahoraLocal = () => {
  const d = new Date();
  d.setSeconds(0, 0);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
const haceDias = (dias) => {
  const d = new Date(Date.now() - dias * 24 * 60 * 60 * 1000);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

// Las gestiones se guardan en UTC (como en el resto de la app)
const fechaHora = (valor) => {
  if (!valor) return "";
  const texto = String(valor);
  const fecha = new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(texto) ? texto : `${texto}Z`);
  return Number.isNaN(fecha.getTime())
    ? texto
    : fecha.toLocaleString("es-CO", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      });
};

// Agrupa las gestiones por factura: una fila con los 3 responsables.
// Si una factura se digitó más de una vez (corrección), vale la más reciente:
// la de ID más alto (las recién guardadas aún no tienen ID: son las últimas).
// No se puede confiar en el orden: el servidor las manda de la más nueva a la
// más vieja.
const orden = (g) => (g.ID == null ? Infinity : Number(g.ID) || 0);

function agruparPorFactura(gestiones, nombreDe) {
  const porFactura = new Map();
  for (const g of gestiones) {
    const notas = leerNotas(g.NOTAS);
    const rol = ROL_DE_TIPO[Number(g.ID_TIPO_GESTION)];
    if (!notas || !rol) continue;
    let grupo = porFactura.get(notas.factura);
    if (!grupo) {
      grupo = { ultima: null, notas: null, porRol: {} };
      porFactura.set(notas.factura, grupo);
    }
    if (!grupo.ultima || orden(g) > orden(grupo.ultima)) {
      grupo.ultima = g;
      grupo.notas = notas;
    }
    if (!grupo.porRol[rol] || orden(g) > orden(grupo.porRol[rol])) grupo.porRol[rol] = g;
  }
  const nombre = (g) =>
    g ? nombreDe(g.ID_EMPLEADO) || String(g.NOMBRE ?? "").trim() || String(g.ID_EMPLEADO ?? "") : "";
  return [...porFactura.entries()]
    .map(([factura, { ultima, notas, porRol }]) => ({
      FACTURA: factura,
      PEDIDO: String(ultima.PEDIDO ?? "").trim(),
      ITEMS: notas.items,
      SEPARADOR: nombre(porRol.SEPARADOR),
      CHEQUEADOR: nombre(porRol.CHEQUEADOR),
      EMPACADOR: nombre(porRol.EMPACADOR),
      FECHA_PREPARACION: ultima.FECHA_GESTION,
      DIGITO: notas.digito,
    }))
    .sort((x, y) => String(y.FECHA_PREPARACION).localeCompare(String(x.FECHA_PREPARACION)));
}

const columnas = [
  { field: "FACTURA", headerName: "FACTURA", width: 120 },
  { field: "PEDIDO", headerName: "PEDIDO", width: 120 },
  { field: "ITEMS", headerName: "ITEMS", width: 80, type: "number" },
  { field: "SEPARADOR", headerName: "SEPARADOR", width: 230 },
  { field: "CHEQUEADOR", headerName: "CHEQUEADOR", width: 230 },
  { field: "EMPACADOR", headerName: "EMPACADOR", width: 230 },
  {
    field: "FECHA_PREPARACION",
    headerName: "FECHA PREPARACIÓN",
    width: 190,
    valueFormatter: (v) => fechaHora(v),
  },
  { field: "DIGITO", headerName: "DIGITADO POR", width: 140 },
];

export default function SeguimientoCedi() {
  const { auth } = useAuth();
  const usuario = String(auth?.PER_Usuario || auth?.USUARIO || "").trim();

  const [empleados, setEmpleados] = useState([]);
  const [factura, setFactura] = useState("");
  const [datosFactura, setDatosFactura] = useState(null); // { FACTURA, PEDIDO, ITEMS, CLIENTE }
  const [buscando, setBuscando] = useState(false);
  const [responsables, setResponsables] = useState({ SEPARADOR: null, CHEQUEADOR: null, EMPACADOR: null });
  const [fecha, setFecha] = useState(ahoraLocal);
  const [guardando, setGuardando] = useState(false);
  const [gestiones, setGestiones] = useState([]);
  const [cargandoLista, setCargandoLista] = useState(false);
  const [errorLista, setErrorLista] = useState("");
  const [desde, setDesde] = useState(() => haceDias(7));
  const [openGuiasModal, setOpenGuiasModal] = useState(false);
  const facturaRef = useRef(null);

  useEffect(() => {
    facturaRef.current?.focus();
    fetch("/api/empleadosCedi/")
      .then((r) => (r.ok ? r.json() : []))
      .then((lista) =>
        setEmpleados(
          (Array.isArray(lista) ? lista : [])
            .filter((e) => String(e.ACTIVO ?? "S").toUpperCase() !== "N")
            .sort((a, b) => String(a.NOMBRE).localeCompare(String(b.NOMBRE))),
        ),
      )
      .catch(() => setEmpleados([]));
  }, []);

  const nombreDe = useCallback(
    (cedula) => empleados.find((e) => String(e.CEDULA) === String(cedula))?.NOMBRE || "",
    [empleados],
  );

  const cargarLista = useCallback(async () => {
    setCargandoLista(true);
    setErrorLista("");
    try {
      // Las gestiones se guardan en UTC: el día desde las 00:00 de aquí
      const desdeUtc = new Date(`${desde}T00:00:00`).toISOString().slice(0, 19);
      const params = new URLSearchParams({ tipos: "2,3,6", desde: desdeUtc });
      const res = await fetch(`/api/asignaciones/?${params}`, { cache: "no-store" });
      if (!res.ok) throw new Error(`Error HTTP ${res.status}`);
      const datos = await res.json();
      setGestiones(Array.isArray(datos) ? datos : []);
    } catch (e) {
      setErrorLista(e.message || "No se pudo cargar la lista");
    } finally {
      setCargandoLista(false);
    }
  }, [desde]);

  useEffect(() => {
    cargarLista();
  }, [cargarLista]);

  const filas = useMemo(() => agruparPorFactura(gestiones, nombreDe), [gestiones, nombreDe]);

  const limpiar = () => {
    setFactura("");
    setDatosFactura(null);
    setResponsables({ SEPARADOR: null, CHEQUEADOR: null, EMPACADOR: null });
    setFecha(ahoraLocal());
    facturaRef.current?.focus();
  };

  const buscarFactura = async () => {
    const numero = factura.trim().toUpperCase();
    if (!numero) return;
    setBuscando(true);
    setDatosFactura(null);
    try {
      const res = await fetch(`/api/clientes/factura_lineas/${encodeURIComponent(numero)}/`, {
        cache: "no-store",
      });
      const lineas = res.ok ? await res.json().catch(() => []) : [];
      if (!Array.isArray(lineas) || !lineas.length) {
        await Swal.fire({
          icon: "warning",
          title: "Factura no encontrada",
          text: `No se encontró la factura ${numero}. Revise el número.`,
        });
        facturaRef.current?.select();
        return;
      }
      const pedido = String(lineas.find((l) => l.PEDIDO)?.PEDIDO ?? "").trim();
      setFactura(numero);
      setDatosFactura({
        FACTURA: numero,
        PEDIDO: /^0+$/.test(pedido) ? "" : pedido,
        ITEMS: lineas.length,
        CLIENTE: String(lineas[0].CLIENTE ?? "").trim(),
        ANULADA: String(lineas[0].ANULADA ?? "").toUpperCase() === "S",
      });
    } catch {
      await Swal.fire({ icon: "error", title: "Error", text: "No se pudo consultar la factura." });
    } finally {
      setBuscando(false);
    }
  };

  const guardar = async () => {
    if (!datosFactura) {
      await Swal.fire({ icon: "warning", title: "Falta la factura", text: "Busque primero la factura." });
      return;
    }
    if (!datosFactura.PEDIDO) {
      await Swal.fire({
        icon: "warning",
        title: "Factura sin pedido",
        text: "Esta factura no tiene pedido; no se puede registrar el seguimiento.",
      });
      return;
    }
    if (datosFactura.ANULADA) {
      const { isConfirmed } = await Swal.fire({
        icon: "warning",
        title: "Factura anulada",
        text: `La factura ${datosFactura.FACTURA} está anulada. ¿Registrar el seguimiento de todas formas?`,
        showCancelButton: true,
        confirmButtonText: "Sí, registrar",
        cancelButtonText: "No",
      });
      if (!isConfirmed) return;
    }
    const faltan = ROLES.filter(([clave]) => !responsables[clave]).map(([, nombre]) => nombre);
    if (faltan.length) {
      await Swal.fire({ icon: "warning", title: "Faltan datos", text: `Seleccione: ${faltan.join(", ")}.` });
      return;
    }
    const fechaElegida = new Date(fecha);
    if (!fecha || Number.isNaN(fechaElegida.getTime())) {
      await Swal.fire({ icon: "warning", title: "Falta la fecha", text: "Escriba la fecha de preparación." });
      return;
    }
    if (fechaElegida.getTime() > Date.now() + 5 * 60 * 1000) {
      await Swal.fire({
        icon: "warning",
        title: "Fecha en el futuro",
        text: "La fecha de preparación no puede ser posterior a hoy.",
      });
      return;
    }

    setGuardando(true);
    try {
      // ¿Ya se digitó? (se revisan todas las gestiones del pedido, no solo las de la lista)
      const resPrevias = await fetch(
        `/api/asignaciones/?pedidoId=${encodeURIComponent(datosFactura.PEDIDO)}`,
        { cache: "no-store" },
      );
      const previas = resPrevias.ok ? await resPrevias.json().catch(() => []) : [];
      const yaDigitada = (Array.isArray(previas) ? previas : []).some(
        (g) => ROL_DE_TIPO[Number(g.ID_TIPO_GESTION)] && leerNotas(g.NOTAS)?.factura === datosFactura.FACTURA,
      );
      if (yaDigitada) {
        const { isConfirmed } = await Swal.fire({
          icon: "question",
          title: "Factura ya digitada",
          text: `La factura ${datosFactura.FACTURA} ya tiene seguimiento. ¿Guardarla otra vez con estos datos?`,
          showCancelButton: true,
          confirmButtonText: "Sí, guardar",
          cancelButtonText: "No",
        });
        if (!isConfirmed) return;
      }

      const notas = armarNotas(datosFactura.FACTURA, datosFactura.ITEMS, usuario);
      const nuevas = ROLES.map(([clave]) => ({
        PEDIDO: datosFactura.PEDIDO,
        FECHA_GESTION: fechaElegida.toISOString(),
        ID_TIPO_GESTION: TIPOS[clave],
        ID_EMPLEADO: String(responsables[clave].CEDULA),
        NOTAS: notas,
      }));
      // Una por una: si alguna falla se sabe cuál
      const guardadas = [];
      for (const gestion of nuevas) {
        const res = await fetch("/api/asignaciones/", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(gestion),
        });
        if (!res.ok) {
          const rol = ROLES.find(([c]) => TIPOS[c] === gestion.ID_TIPO_GESTION)?.[1];
          throw new Error(
            guardadas.length
              ? `Se guardó a medias: falló el ${rol}. Revise la lista y vuelva a intentar.`
              : "No se pudo guardar el seguimiento.",
          );
        }
        guardadas.push(gestion);
      }

      // Se muestra de una vez; la lista completa se recarga por detrás
      setGestiones((prev) => [...guardadas, ...prev]);
      Swal.fire({
        icon: "success",
        title: "Guardado",
        text: `Factura ${datosFactura.FACTURA} (pedido ${datosFactura.PEDIDO}) registrada.`,
        timer: 1800,
        showConfirmButton: false,
      });
      limpiar();
      cargarLista();
    } catch (e) {
      await Swal.fire({ icon: "error", title: "Error", text: e.message || "No se pudo guardar." });
      cargarLista();
    } finally {
      setGuardando(false);
    }
  };

  return (
    <>
      <Banner />
      <Box sx={{ bgcolor: "#fff", p: { xs: 1, sm: 2 } }}>
        <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", mb: 2 }}>
          <Typography component="h2" sx={{ fontWeight: 700, fontSize: "1rem" }}>
            DIGITAR FACTURAS PARA SEGUIMIENTO CEDI
          </Typography>
          <Tooltip title="Informes y Procesos">
            <IconButton onClick={() => setOpenGuiasModal(true)} sx={{ color: "#b71c1c" }} size="small">
              <CloseIcon />
            </IconButton>
          </Tooltip>
        </Box>

        <Paper elevation={3} sx={{ p: 2, mb: 2, maxWidth: 1000, boxShadow: 4 }}>
          <Grid container spacing={2} sx={{ alignItems: "center" }}>
            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <TextField
                label="Factura"
                placeholder="Ej: FE481263"
                size="small"
                fullWidth
                value={factura}
                inputRef={facturaRef}
                onChange={(e) => {
                  setFactura(e.target.value.toUpperCase());
                  if (datosFactura) setDatosFactura(null);
                }}
                onKeyDown={(e) => e.key === "Enter" && buscarFactura()}
                disabled={guardando}
                slotProps={{
                  input: {
                    endAdornment: (
                      <InputAdornment position="end">
                        <IconButton
                          size="small"
                          aria-label="Buscar factura"
                          onClick={buscarFactura}
                          disabled={buscando || !factura.trim()}
                        >
                          {buscando ? <CircularProgress size={18} /> : <SearchIcon />}
                        </IconButton>
                      </InputAdornment>
                    ),
                  },
                }}
              />
            </Grid>
            <Grid size={{ xs: 6, sm: 3, md: 2 }}>
              <TextField label="Pedido" size="small" fullWidth value={datosFactura?.PEDIDO || ""} disabled />
            </Grid>
            <Grid size={{ xs: 6, sm: 3, md: 2 }}>
              <TextField label="Ítems" size="small" fullWidth value={datosFactura?.ITEMS ?? ""} disabled />
            </Grid>
            <Grid size={{ xs: 12, md: 4 }}>
              {datosFactura?.ANULADA && (
                <Typography sx={{ color: "#c62828", fontWeight: "bold" }}>FACTURA ANULADA</Typography>
              )}
              {datosFactura?.CLIENTE && (
                <Typography variant="body2" sx={{ color: "text.secondary" }}>
                  Cliente: {datosFactura.CLIENTE}
                </Typography>
              )}
            </Grid>

            {ROLES.map(([clave, nombre]) => (
              <Grid key={clave} size={{ xs: 12, sm: 6, md: 4 }}>
                <Autocomplete
                  size="small"
                  options={empleados}
                  value={responsables[clave]}
                  onChange={(_, valor) => setResponsables((prev) => ({ ...prev, [clave]: valor }))}
                  getOptionLabel={(e) => String(e?.NOMBRE ?? "")}
                  isOptionEqualToValue={(a, b) => String(a.CEDULA) === String(b.CEDULA)}
                  getOptionKey={(e) => String(e.CEDULA)}
                  disabled={guardando}
                  renderInput={(params) => <TextField {...params} label={nombre} />}
                />
              </Grid>
            ))}

            <Grid size={{ xs: 12, sm: 6, md: 4 }}>
              <TextField
                label="Fecha preparación"
                type="datetime-local"
                size="small"
                fullWidth
                value={fecha}
                onChange={(e) => setFecha(e.target.value)}
                disabled={guardando}
                slotProps={{ inputLabel: { shrink: true }, htmlInput: { max: ahoraLocal() } }}
              />
            </Grid>
            <Grid size={{ xs: 12, sm: 6, md: 8 }} sx={{ display: "flex", gap: 1, justifyContent: "flex-end" }}>
              <Button
                variant="contained"
                color="neutro"
                startIcon={<CleaningServicesIcon />}
                onClick={limpiar}
                disabled={guardando}
                sx={{ textTransform: "none" }}
              >
                Limpiar
              </Button>
              <Button
                variant="contained"
                color="primary"
                startIcon={guardando ? <CircularProgress size={16} color="inherit" /> : <SaveIcon />}
                onClick={guardar}
                disabled={guardando || !datosFactura}
                sx={{ textTransform: "none" }}
              >
                Guardar
              </Button>
            </Grid>
          </Grid>
        </Paper>

        <Paper elevation={3} sx={{ p: 2, boxShadow: 4 }}>
          <Box sx={{ display: "flex", alignItems: "center", gap: 2, mb: 1, flexWrap: "wrap" }}>
            <Typography variant="subtitle1" sx={{ fontWeight: "bold", mr: "auto" }}>
              Facturas digitadas
            </Typography>
            <TextField
              label="Desde"
              type="date"
              size="small"
              value={desde}
              onChange={(e) => e.target.value && setDesde(e.target.value)}
              slotProps={{ inputLabel: { shrink: true } }}
            />
            <Button
              variant="contained"
              color="neutro"
              startIcon={cargandoLista ? <CircularProgress size={16} color="inherit" /> : <RefreshIcon />}
              onClick={cargarLista}
              disabled={cargandoLista}
              sx={{ textTransform: "none" }}
            >
              Actualizar
            </Button>
          </Box>
          {errorLista && (
            <Typography variant="body2" sx={{ color: "#d32f2f", mb: 1 }}>
              {errorLista}
            </Typography>
          )}
          <DataGrid
            recordarComo="seguimientoCedi"
            density="compact"
            rows={filas}
            columns={columnas}
            getRowId={(f) => f.FACTURA}
            loading={cargandoLista && !filas.length}
            autoHeight
            pageSizeOptions={[10, 25, 50]}
            initialState={{ pagination: { paginationModel: { pageSize: 25 } } }}
            disableRowSelectionOnClick
            localeText={{ noRowsLabel: "No hay facturas digitadas desde esa fecha" }}
            sx={{ "& .MuiDataGrid-columnHeaderTitle": { fontWeight: "bold" } }}
          />
        </Paper>
      </Box>

      <GuiasModal open={openGuiasModal} onClose={() => setOpenGuiasModal(false)} />
    </>
  );
}
