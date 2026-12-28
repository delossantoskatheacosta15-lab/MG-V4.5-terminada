"use client";

// Pestaña "Adicionales" del pedido (como en el sistema viejo): facturas,
// ruteros, guías y autorización de cartera. Los datos los arma
// src/app/api/pedidos/adicionales/route.js.
//
// Pedido -> factura -> guía: el número de factura abre su remisión y el de
// guía abre la guía en Consultar Guía. La guía de cada factura se busca solo
// al hacer clic en "Ver guía" (api/pedidos/guia_factura), porque el backend
// tiene que revisar las guías del cliente una por una.
import React, { useCallback, useEffect, useMemo, useState } from "react";
import PropTypes from "prop-types";
import { Box, Button, CircularProgress, Grid, Link as MuiLink, Paper, Typography } from "@mui/material";
import RefreshIcon from "@mui/icons-material/Refresh";
import DataGrid from "@/app/components/tablas/DataGridRecordado";
import { formatoDinero } from "@/app/utils/formatoDinero";

const AUTORIZACION = { S: "APROBADO", F: "RETENIDO", N: "NO TIENE" };
const SI_NO = { S: "SI", N: "NO" };

// "2026-12-18T14:24:35" -> "18/12/2026 02:24 p. m."
const fechaHora = (valor, conHora = true) => {
  if (!valor) return "";
  const fecha = new Date(valor);
  if (Number.isNaN(fecha.getTime())) return String(valor);
  return fecha.toLocaleString("es-CO", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    ...(conHora ? { hour: "2-digit", minute: "2-digit", hour12: true } : {}),
  });
};

// "15:18:07" -> "03:18 p. m."
const hora = (valor) => {
  if (!valor) return "";
  const fecha = new Date(`2000-01-01T${valor}`);
  return Number.isNaN(fecha.getTime())
    ? valor
    : fecha.toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit", hour12: true });
};

const dinero = { type: "number", valueFormatter: (v) => formatoDinero(v) };

// Número de factura que abre su remisión (PDF) en otra pestaña, igual que en
// la tabla de facturas del cliente (FacturasGrid).
function EnlaceFactura({ factura, cliente }) {
  if (!factura) return null;
  const href =
    `/start/facturas/?factura=${encodeURIComponent(factura)}&tipo=normal&auto=1` +
    (cliente ? `&cliente=${encodeURIComponent(cliente)}` : "");
  return (
    <MuiLink
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      underline="hover"
      title="Abrir la factura (remisión en PDF)"
      sx={{ fontWeight: 500, whiteSpace: "nowrap" }}
    >
      {factura}
    </MuiLink>
  );
}

EnlaceFactura.propTypes = {
  factura: PropTypes.string,
  cliente: PropTypes.string,
};

// Número de guía que abre la guía en Consultar Guía (otra pestaña).
function EnlaceGuia({ guia }) {
  if (!guia) return null;
  return (
    <MuiLink
      href={`/start/Guias/Consultar_guia/?guia=${encodeURIComponent(guia)}`}
      target="_blank"
      rel="noopener noreferrer"
      underline="hover"
      title="Abrir la guía"
      sx={{ fontWeight: 500, whiteSpace: "nowrap" }}
    >
      {guia}
    </MuiLink>
  );
}

EnlaceGuia.propTypes = {
  guia: PropTypes.string,
};

const columnaFactura = (cliente) => ({
  field: "FACTURA",
  headerName: "FACTURA",
  width: 120,
  renderCell: (p) => <EnlaceFactura factura={p.value} cliente={cliente} />,
});

// celdaGuia(fila): botón "Ver guía", "Buscando…" o la(s) guía(s) encontrada(s)
const columnasFacturas = (cliente, celdaGuia) => [
  columnaFactura(cliente),
  {
    field: "GUIA",
    headerName: "GUÍA",
    width: 130,
    sortable: false,
    disableColumnMenu: true,
    renderCell: (p) => celdaGuia(p.row),
  },
  { field: "FECHA", headerName: "FECHA", width: 190, valueFormatter: (v) => fechaHora(v) },
  { field: "LINEAS", headerName: "LÍNEAS", width: 90, type: "number" },
  { field: "UNIDADES", headerName: "UNIDADES", width: 110, type: "number" },
  { field: "SUBTOTAL", headerName: "SUBTOTAL", width: 130, ...dinero },
  { field: "IVA", headerName: "IVA", width: 120, ...dinero },
  { field: "TOTAL", headerName: "TOTAL", width: 130, ...dinero },
  { field: "FACTURADO_POR", headerName: "FACTURADO POR", width: 170 },
  {
    field: "ANULADA",
    headerName: "ANULADA",
    width: 100,
    renderCell: (p) =>
      p.value ? (
        <Box component="span" sx={{ color: "#c62828", fontWeight: "bold" }}>SI</Box>
      ) : (
        "NO"
      ),
  },
];

const columnasRuteros = (cliente) => [
  { field: "RUTERO", headerName: "RUTERO", width: 110 },
  columnaFactura(cliente),
  { field: "FECHA", headerName: "FECHA", width: 130, valueFormatter: (v) => fechaHora(v, false) },
  { field: "HORA", headerName: "HORA", width: 110 },
  { field: "GUIA", headerName: "GUÍA", width: 120, renderCell: (p) => <EnlaceGuia guia={p.value} /> },
  { field: "TRANSPORTADOR", headerName: "TRANSPORTADOR", width: 240 },
];

const columnasGuias = (cliente) => [
  { field: "GUIA", headerName: "GUÍA", width: 100, renderCell: (p) => <EnlaceGuia guia={p.value} /> },
  { field: "FECHA", headerName: "FECHA", width: 120, valueFormatter: (v) => fechaHora(v, false) },
  { field: "HORA", headerName: "HORA", width: 110, valueFormatter: (v) => hora(v) },
  { field: "TRANSPORTADOR", headerName: "TRANSPORTADOR", width: 240 },
  {
    field: "FACTURAS",
    headerName: "FACTURAS",
    width: 130,
    valueGetter: (v) => (v || []).join(", "),
    renderCell: (p) =>
      (p.row.FACTURAS || []).map((f, i) => (
        <React.Fragment key={f}>
          {i > 0 && ", "}
          <EnlaceFactura factura={f} cliente={cliente} />
        </React.Fragment>
      )),
  },
  {
    field: "EMPAQUES",
    headerName: "EMPAQUES",
    width: 320,
    valueGetter: (v) =>
      (v || [])
        .map((e) => `${e.CANTIDAD} ${e.DESCRIPCION}${e.KILOS ? ` (${e.KILOS} kg)` : ""}`)
        .join(" · "),
  },
  { field: "DIGITADA_POR", headerName: "DIGITADA POR", width: 160 },
  { field: "DIRECCION", headerName: "DIRECCIÓN", width: 240 },
  { field: "NOTAS", headerName: "NOTAS", width: 240 },
];

function Tabla({ titulo, recordarComo, filas, columnas, idFila, vacio, accion = null }) {
  return (
    <Paper elevation={3} sx={{ p: 2, boxShadow: 4 }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 2, mb: 1 }}>
        <Typography variant="subtitle1" sx={{ fontWeight: "bold" }}>
          {titulo}
        </Typography>
        {accion}
      </Box>
      {filas.length ? (
        <DataGrid
          recordarComo={recordarComo}
          density="compact"
          rows={filas}
          columns={columnas}
          getRowId={idFila}
          autoHeight
          hideFooter={filas.length <= 10}
          pageSizeOptions={[10, 25]}
          initialState={{ pagination: { paginationModel: { pageSize: 10 } } }}
          disableRowSelectionOnClick
          sx={{ "& .MuiDataGrid-columnHeaderTitle": { fontWeight: "bold" } }}
        />
      ) : (
        <Typography variant="body2" sx={{ color: "text.secondary" }}>
          {vacio}
        </Typography>
      )}
    </Paper>
  );
}

function Dato({ etiqueta, valor, color }) {
  return (
    <Grid size={{ xs: 12, sm: 6, md: 4 }}>
      <Typography variant="caption" sx={{ color: "text.secondary", display: "block" }}>
        {etiqueta}
      </Typography>
      <Typography variant="body2" sx={{ fontWeight: 600, color, wordBreak: "break-word" }}>
        {valor || "—"}
      </Typography>
    </Grid>
  );
}

const AdicionalesPedido = ({ pedidoId, active = false }) => {
  const [datos, setDatos] = useState(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState("");
  const [cargadoPara, setCargadoPara] = useState("");
  // Guías buscadas con "Ver guía": "PEDIDO|FACTURA" -> { estado, guias, completas, error }
  const [guiasDe, setGuiasDe] = useState({});

  // conActualizar: el botón Actualizar (vuelve a pedir todo al backend)
  const cargar = useCallback(async (conActualizar = false) => {
    if (!pedidoId) return;
    setCargando(true);
    setError("");
    if (conActualizar === true) setGuiasDe({});
    try {
      const res = await fetch(
        `/api/pedidos/adicionales/?pedido=${encodeURIComponent(pedidoId)}` +
          (conActualizar === true ? "&refrescar=1" : ""),
        { cache: "no-store" },
      );
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || `Error HTTP ${res.status}`);
      setDatos(json);
      setCargadoPara(pedidoId);
    } catch (e) {
      setError(e.message || "No se pudieron cargar los adicionales");
    } finally {
      setCargando(false);
    }
  }, [pedidoId]);

  // Se carga al abrir la pestaña (y de nuevo si cambia el pedido)
  useEffect(() => {
    if (active && pedidoId && cargadoPara !== pedidoId) cargar();
  }, [active, pedidoId, cargadoPara, cargar]);

  const cliente = datos?.CLIENTE ? String(datos.CLIENTE) : "";
  const pedidoNormal = String(pedidoId ?? "").trim().toUpperCase();
  const claveGuia = useCallback((factura) => `${pedidoNormal}|${factura}`, [pedidoNormal]);

  const verGuia = useCallback(
    async (factura) => {
      if (!cliente || !factura?.FACTURA) return;
      const clave = claveGuia(factura.FACTURA);
      setGuiasDe((prev) => ({ ...prev, [clave]: { estado: "cargando" } }));
      try {
        const params = new URLSearchParams({ cliente, factura: factura.FACTURA });
        const dia = String(factura.FECHA ?? "").slice(0, 10);
        if (/^\d{4}-\d{2}-\d{2}$/.test(dia)) params.set("desde", dia);
        const res = await fetch(`/api/pedidos/guia_factura/?${params}`, { cache: "no-store" });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(json.error || `Error HTTP ${res.status}`);
        setGuiasDe((prev) => ({
          ...prev,
          [clave]: { estado: "listo", guias: json.guias || [], completas: json.completas !== false },
        }));
      } catch (e) {
        setGuiasDe((prev) => ({
          ...prev,
          [clave]: { estado: "error", error: e.message || "No se pudo buscar la guía" },
        }));
      }
    },
    [cliente, claveGuia],
  );

  const celdaGuia = useCallback(
    (factura) => {
      const g = guiasDe[claveGuia(factura.FACTURA)];
      if (!g || g.estado === "error") {
        return (
          <Button
            size="small"
            variant="outlined"
            color={g ? "error" : "primary"}
            title={g?.error}
            onClick={() => verGuia(factura)}
            sx={{ py: 0, minWidth: 0, whiteSpace: "nowrap" }}
          >
            {g ? "Reintentar" : "Ver guía"}
          </Button>
        );
      }
      if (g.estado === "cargando") {
        return (
          <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
            <CircularProgress size={14} />
            <Typography variant="body2">Buscando…</Typography>
          </Box>
        );
      }
      if (!g.guias.length) {
        return (
          <Typography variant="body2" sx={{ color: "text.secondary" }}>
            Sin guía
          </Typography>
        );
      }
      return g.guias.map((guia, i) => (
        <React.Fragment key={guia.GUIA}>
          {i > 0 && ", "}
          <EnlaceGuia guia={guia.GUIA} />
        </React.Fragment>
      ));
    },
    [guiasDe, claveGuia, verGuia],
  );

  const columnas = useMemo(
    () => ({
      facturas: columnasFacturas(cliente, celdaGuia),
      ruteros: columnasRuteros(cliente),
      guias: columnasGuias(cliente),
    }),
    [cliente, celdaGuia],
  );

  if (!pedidoId) {
    return <Typography sx={{ p: 2 }}>Abra un pedido para ver sus adicionales.</Typography>;
  }

  // Al pasar a otro pedido no se muestran los datos del anterior mientras carga
  const datosDelPedido =
    datos && String(datos.PEDIDO ?? "").trim().toUpperCase() === String(pedidoId).trim().toUpperCase()
      ? datos
      : null;

  if (!datosDelPedido && (cargando || cargadoPara !== pedidoId) && !error) {
    return (
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 2, minHeight: 200 }}>
        <CircularProgress size={32} />
        <Typography sx={{ color: "#1976d2" }}>Cargando facturas y cartera…</Typography>
      </Box>
    );
  }

  if (error && !datosDelPedido) {
    return (
      <Box sx={{ p: 2, display: "flex", alignItems: "center", gap: 2 }}>
        <Typography sx={{ color: "#d32f2f" }}>{error}</Typography>
        <Button size="small" variant="outlined" onClick={() => cargar()} startIcon={<RefreshIcon />}>
          Reintentar
        </Button>
      </Box>
    );
  }

  if (!datosDelPedido) return null;

  const { facturas = [], ruteros = [], cartera = {}, faltaron = [] } = datosDelPedido;

  // Guías ya buscadas de las facturas de este pedido (sin repetir)
  const buscadas = facturas.map((f) => ({ f, g: guiasDe[claveGuia(f.FACTURA)] }));
  const guias = [];
  for (const { g } of buscadas) {
    for (const guia of g?.guias || []) if (!guias.some((x) => x.GUIA === guia.GUIA)) guias.push(guia);
  }
  const sinBuscar = buscadas.filter(({ g }) => !g || g.estado === "error").map(({ f }) => f);
  const buscando = buscadas.some(({ g }) => g?.estado === "cargando");
  const sinGuia = buscadas.filter(({ g }) => g?.estado === "listo" && !g.guias.length);
  const mensajeGuias = !facturas.length
    ? "Sin guías: el pedido aún no se ha facturado."
    : buscando
      ? "Buscando la guía…"
      : sinGuia.length && !sinBuscar.length
        ? `No se encontró guía para ${sinGuia.map(({ f }) => f.FACTURA).join(", ")}` +
          (sinGuia.some(({ g }) => !g.completas)
            ? " (puede estar en una guía más vieja que las últimas 100 del cliente)."
            : ".")
        : "Haga clic en «Ver guía» de una factura para buscar su guía.";
  const autorizacion = AUTORIZACION[cartera.AUTORIZADO] || cartera.AUTORIZADO;
  const colorAutorizacion =
    cartera.AUTORIZADO === "S" ? "#2e7d32" : cartera.AUTORIZADO === "F" ? "#c62828" : undefined;

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
      <Box sx={{ display: "flex", justifyContent: "flex-end", alignItems: "center", gap: 1 }}>
        {faltaron.length > 0 && (
          <Typography variant="body2" sx={{ color: "#d32f2f", mr: "auto" }}>
            No respondió la consulta de {faltaron.join(", ")}; intente actualizar.
          </Typography>
        )}
        <Button
          size="small"
          variant="outlined"
          onClick={() => cargar(true)}
          disabled={cargando}
          startIcon={cargando ? <CircularProgress size={14} /> : <RefreshIcon />}
        >
          Actualizar
        </Button>
      </Box>

      <Tabla
        titulo="Facturas del pedido"
        recordarComo="adicionalesFacturas"
        filas={facturas}
        columnas={columnas.facturas}
        idFila={(f) => f.FACTURA}
        vacio="El pedido aún no tiene facturas."
      />

      <Tabla
        titulo="Ruteros"
        recordarComo="adicionalesRuteros"
        filas={ruteros}
        columnas={columnas.ruteros}
        idFila={(r) => `${r.FACTURA}-${r.RUTERO}`}
        vacio="Sin ruteros registrados para las facturas del pedido."
      />

      <Tabla
        titulo="Guías"
        recordarComo="adicionalesGuias"
        filas={guias}
        columnas={columnas.guias}
        idFila={(g) => g.GUIA}
        vacio={mensajeGuias}
        accion={
          sinBuscar.length > 1 && !buscando ? (
            <Button size="small" variant="outlined" onClick={() => sinBuscar.forEach((f) => verGuia(f))}>
              Ver guías de todas las facturas
            </Button>
          ) : null
        }
      />

      <Paper elevation={3} sx={{ p: 2, boxShadow: 4 }}>
        <Typography variant="subtitle1" sx={{ fontWeight: "bold", mb: 1 }}>
          Autorización de cartera
        </Typography>
        <Grid container spacing={2}>
          <Dato etiqueta="Estado" valor={autorizacion} color={colorAutorizacion} />
          <Dato etiqueta="Comentario de cartera" valor={cartera.COMENTARIO_CXC || cartera.COMENTARIO} />
          <Dato etiqueta="Enviado a cartera por" valor={cartera.ENVIADO_POR} />
          <Dato etiqueta="Autorizado por" valor={cartera.AUTORIZADO_POR} />
          <Dato etiqueta="Fecha de autorización" valor={fechaHora(cartera.FECHA_AUTORIZACION)} />
          {cartera.enSeguimiento && (
            <>
              <Dato etiqueta="Documentos vencidos" valor={SI_NO[cartera.DOC_VENCIDO] || cartera.DOC_VENCIDO} />
              <Dato etiqueta="Límite de crédito" valor={SI_NO[cartera.LIM_CREDITO] || cartera.LIM_CREDITO} />
              <Dato etiqueta="Moroso" valor={SI_NO[cartera.MOROSO] || cartera.MOROSO} />
            </>
          )}
        </Grid>
        {!cartera.enSeguimiento && (
          <Typography variant="caption" sx={{ color: "text.secondary", display: "block", mt: 1 }}>
            Quién autorizó y cuándo solo se conoce mientras el pedido está pendiente.
          </Typography>
        )}
      </Paper>
    </Box>
  );
};

AdicionalesPedido.propTypes = {
  pedidoId: PropTypes.string,
  active: PropTypes.bool,
};

export default AdicionalesPedido;
