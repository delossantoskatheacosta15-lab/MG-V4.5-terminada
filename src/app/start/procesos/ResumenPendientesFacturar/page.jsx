"use client";

// RESUMEN pedidos DIGITADOS por vendedor PENDIENTES POR FACTURAR
//
// Una fila por vendedor: cuántos pedidos tiene digitados sin facturar, cuánto
// suman y cuánto hay disponible. Al hacer clic en un vendedor se ven sus
// pedidos abajo. Usa la misma consulta que el DETALLE
// (/pedidos/informes/detalle_digitados_por_facturar, ~17 s en el servidor):
// useInforme la comparte, así que abrir las dos pantallas no la pide dos veces.
import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Box,
  Button,
  CircularProgress,
  IconButton,
  LinearProgress,
  Paper,
  Tooltip,
  Typography,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import RefreshIcon from "@mui/icons-material/Refresh";
import Banner from "@/app/components/banner/Banner";
import DataGrid from "@/app/components/tablas/DataGridRecordado";
import HoraDatos from "@/app/components/tablas/HoraDatos";
import useInforme from "@/app/hooks/useInforme";
import BotonExcel from "@/app/hooks/useExportoExcel";
import { formatoDinero } from "@/app/utils/formatoDinero";
import { modeloSeleccion } from "@/app/utils/seleccionGrid";

const RUTA = "/pedidos/informes/detalle_digitados_por_facturar";
const TOTAL_ID = "__total__";

const fecha = (valor, conHora = false) => {
  if (!valor) return "";
  const d = new Date(valor);
  if (Number.isNaN(d.getTime())) return String(valor);
  return d.toLocaleString("es-CO", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    ...(conHora ? { hour: "2-digit", minute: "2-digit", hour12: true } : {}),
  });
};

// Días desde una fecha hasta hoy
const diasDesde = (valor) => {
  const d = new Date(valor);
  if (Number.isNaN(d.getTime())) return null;
  return Math.max(0, Math.floor((Date.now() - d.getTime()) / (24 * 60 * 60 * 1000)));
};

const porcentaje = (parte, total) => (total > 0 ? Math.round((parte / total) * 1000) / 10 : 0);

function resumirPorVendedor(pedidos) {
  const porVendedor = new Map();
  for (const p of pedidos) {
    const codigo = String(p.VENDEDOR ?? "").trim();
    let fila = porVendedor.get(codigo);
    if (!fila) {
      fila = {
        id: codigo || "sin-vendedor",
        VENDEDOR: codigo,
        NOMBRE: String(p.NOMVE ?? "").trim() || "Sin vendedor",
        PEDIDOS: 0,
        CLIENTES: new Set(),
        RECIBIDOS_MG: 0,
        TOTAL_PEDIDO: 0,
        TOTAL_DISPONIBLE: 0,
        MAS_ANTIGUO: "",
      };
      porVendedor.set(codigo, fila);
    }
    fila.PEDIDOS += 1;
    if (p.CODCLIENTE) fila.CLIENTES.add(String(p.CODCLIENTE).trim());
    if (p.FECHA_RECIBIDO_MG) fila.RECIBIDOS_MG += 1;
    fila.TOTAL_PEDIDO += Number(p.TOTAL_PEDIDO) || 0;
    fila.TOTAL_DISPONIBLE += Number(p.TOTAL_DISPONIBLE) || 0;
    const f = String(p.FECHA_PEDIDO ?? "");
    if (f && (!fila.MAS_ANTIGUO || f < fila.MAS_ANTIGUO)) fila.MAS_ANTIGUO = f;
  }
  return [...porVendedor.values()]
    .map((f) => ({
      ...f,
      CLIENTES: f.CLIENTES.size,
      PORC_DISPONIBLE: porcentaje(f.TOTAL_DISPONIBLE, f.TOTAL_PEDIDO),
      DIAS: f.MAS_ANTIGUO ? diasDesde(f.MAS_ANTIGUO) : null,
    }))
    .sort((a, b) => b.TOTAL_PEDIDO - a.TOTAL_PEDIDO);
}

function filaTotal(filas, pedidos) {
  const total = {
    id: TOTAL_ID,
    VENDEDOR: "",
    NOMBRE: "TOTAL",
    PEDIDOS: 0,
    CLIENTES: 0,
    RECIBIDOS_MG: 0,
    TOTAL_PEDIDO: 0,
    TOTAL_DISPONIBLE: 0,
    MAS_ANTIGUO: "",
  };
  for (const f of filas) {
    total.PEDIDOS += f.PEDIDOS;
    total.RECIBIDOS_MG += f.RECIBIDOS_MG;
    total.TOTAL_PEDIDO += f.TOTAL_PEDIDO;
    total.TOTAL_DISPONIBLE += f.TOTAL_DISPONIBLE;
    if (f.MAS_ANTIGUO && (!total.MAS_ANTIGUO || f.MAS_ANTIGUO < total.MAS_ANTIGUO)) {
      total.MAS_ANTIGUO = f.MAS_ANTIGUO;
    }
  }
  // Un cliente puede tener pedidos con dos vendedores: se cuenta una vez
  total.CLIENTES = new Set(
    pedidos.map((p) => String(p.CODCLIENTE ?? "").trim()).filter(Boolean),
  ).size;
  total.PORC_DISPONIBLE = porcentaje(total.TOTAL_DISPONIBLE, total.TOTAL_PEDIDO);
  total.DIAS = total.MAS_ANTIGUO ? diasDesde(total.MAS_ANTIGUO) : null;
  return total;
}

const dinero = { type: "number", valueFormatter: (v) => formatoDinero(v) };

// La fila TOTAL siempre queda de última, aunque se ordene por otra columna y
// en cualquier sentido (con sortComparator la tabla solo invierte el
// resultado al ordenar de mayor a menor, y el TOTAL quedaría de primero)
const conTotalAlFinal = (comparar) => (direccion) => {
  const signo = direccion === "desc" ? -1 : 1;
  return (a, b, pa, pb) => {
    if (pa.id === TOTAL_ID) return pb.id === TOTAL_ID ? 0 : 1;
    if (pb.id === TOTAL_ID) return -1;
    return signo * comparar(a, b);
  };
};
const porNumero = conTotalAlFinal((a, b) => (Number(a) || 0) - (Number(b) || 0));
const porTexto = conTotalAlFinal((a, b) => String(a ?? "").localeCompare(String(b ?? "")));

const columnasResumen = [
  { field: "VENDEDOR", headerName: "VEND", width: 80, getSortComparator: porTexto },
  { field: "NOMBRE", headerName: "VENDEDOR", width: 240, getSortComparator: porTexto },
  { field: "PEDIDOS", headerName: "PEDIDOS", width: 100, type: "number", getSortComparator: porNumero },
  { field: "CLIENTES", headerName: "CLIENTES", width: 100, type: "number", getSortComparator: porNumero },
  {
    field: "RECIBIDOS_MG",
    headerName: "RECIBIDOS MG",
    width: 130,
    type: "number",
    getSortComparator: porNumero,
  },
  { field: "TOTAL_PEDIDO", headerName: "TOTAL DIGITADO", width: 150, ...dinero, getSortComparator: porNumero },
  {
    field: "TOTAL_DISPONIBLE",
    headerName: "TOTAL DISPONIBLE",
    width: 160,
    ...dinero,
    getSortComparator: porNumero,
  },
  {
    field: "PORC_DISPONIBLE",
    headerName: "% DISP",
    width: 90,
    type: "number",
    valueFormatter: (v) => `${String(v ?? 0).replace(".", ",")} %`,
    getSortComparator: porNumero,
  },
  {
    field: "MAS_ANTIGUO",
    headerName: "PEDIDO MÁS VIEJO",
    width: 160,
    valueFormatter: (v) => fecha(v),
    getSortComparator: porTexto,
  },
  {
    field: "DIAS",
    headerName: "DÍAS",
    width: 80,
    type: "number",
    getSortComparator: porNumero,
  },
];

const columnasPedidos = [
  {
    field: "NUMPED",
    headerName: "PEDIDO",
    width: 110,
    renderCell: (params) =>
      params.value ? (
        <Link
          href={`/start/pedidos/pedidosC?${new URLSearchParams({
            pedidoId: String(params.value),
            from: "digitadosFacturar",
          })}`}
          onClick={(e) => e.stopPropagation()}
          style={{ color: "#00796b", fontWeight: 600, textDecoration: "underline" }}
        >
          {params.value}
        </Link>
      ) : (
        ""
      ),
  },
  { field: "FECHA_PEDIDO", headerName: "FECHA", width: 190, valueFormatter: (v) => fecha(v, true) },
  { field: "CODCLIENTE", headerName: "NIT", width: 130 },
  { field: "NOMCLIENTE", headerName: "CLIENTE", width: 320 },
  { field: "CIUDAD", headerName: "CIUDAD", width: 150 },
  { field: "TOTAL_PEDIDO", headerName: "TOTAL DIGITADO", width: 150, ...dinero },
  { field: "TOTAL_DISPONIBLE", headerName: "TOTAL DISPONIBLE", width: 160, ...dinero },
  {
    field: "FECHA_RECIBIDO_MG",
    headerName: "RECIBIDO MG",
    width: 190,
    valueFormatter: (v) => fecha(v, true),
  },
  { field: "ESTADO_WMS", headerName: "ESTADO WMS", width: 130 },
];

export default function ResumenDigitadosPorFacturar() {
  const router = useRouter();
  const { datos: pedidos, hora, cargando, error, actualizar } = useInforme(RUTA);
  const [vendedor, setVendedor] = useState(null);

  const resumen = useMemo(() => resumirPorVendedor(pedidos), [pedidos]);
  const filas = useMemo(
    () => (resumen.length ? [...resumen, filaTotal(resumen, pedidos)] : []),
    [resumen, pedidos],
  );
  const elegido = resumen.find((f) => f.id === vendedor) || null;
  const pedidosVendedor = useMemo(
    () =>
      elegido
        ? pedidos
            .filter((p) => String(p.VENDEDOR ?? "").trim() === elegido.VENDEDOR)
            .sort((a, b) => String(a.FECHA_PEDIDO).localeCompare(String(b.FECHA_PEDIDO)))
        : [],
    [pedidos, elegido],
  );

  const sinDatosAun = cargando && !hora;
  const seleccion = useMemo(() => modeloSeleccion(vendedor), [vendedor]);

  const paraExcel = () =>
    filas.map((f) => ({
      VEND: f.VENDEDOR,
      VENDEDOR: f.NOMBRE,
      PEDIDOS: f.PEDIDOS,
      CLIENTES: f.CLIENTES,
      "RECIBIDOS MG": f.RECIBIDOS_MG,
      "TOTAL DIGITADO": f.TOTAL_PEDIDO,
      "TOTAL DISPONIBLE": f.TOTAL_DISPONIBLE,
      "% DISP": f.PORC_DISPONIBLE,
      "PEDIDO MÁS VIEJO": fecha(f.MAS_ANTIGUO),
      DÍAS: f.DIAS,
    }));

  return (
    <>
      <Banner />
      <Box sx={{ bgcolor: "#fff", p: 2 }}>
        <Paper
          elevation={1}
          sx={{ px: 2, py: 1.5, mb: 2, display: "flex", alignItems: "center", gap: 2, flexWrap: "wrap" }}
        >
          <Box sx={{ mr: "auto" }}>
            <Typography component="h2" sx={{ fontWeight: 700, fontSize: "1rem", lineHeight: 1.3 }}>
              RESUMEN DIGITADOS POR FACTURAR POR VENDEDOR
            </Typography>
            <HoraDatos hora={hora} cargando={cargando} error={error} />
          </Box>
          <Button
            title="Actualizar tabla"
            variant="contained"
            color="neutro"
            startIcon={<RefreshIcon />}
            onClick={actualizar}
            disabled={cargando}
          >
            {cargando ? "Cargando..." : "Actualizar"}
          </Button>
          <BotonExcel datos={paraExcel} comoTabla disabled={cargando || !filas.length} />
          <Tooltip title="Informes y procesos">
            <IconButton
              aria-label="Cerrar y volver a Informes y procesos"
              onClick={() => router.push("/start?abrirModal=guias")}
              sx={{ color: "#b71c1c" }}
              size="small"
            >
              <CloseIcon />
            </IconButton>
          </Tooltip>
        </Paper>

        <Box sx={{ height: 3, mb: 0.5 }}>
          {cargando && hora && <LinearProgress sx={{ height: 3, borderRadius: 3 }} />}
        </Box>

        {sinDatosAun ? (
          <Box sx={{ height: 400, display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 2 }}>
            <CircularProgress size={40} />
            <Typography sx={{ color: "#546e7a" }}>Consultando pedidos...</Typography>
          </Box>
        ) : error && !filas.length ? (
          <Box sx={{ height: 300, display: "flex", alignItems: "center", justifyContent: "center" }}>
            <Typography variant="h6" sx={{ color: "#d32f2f", fontWeight: "bold" }}>
              Error de conexión. No se cargaron los datos
            </Typography>
          </Box>
        ) : (
          <>
            <Paper elevation={3} sx={{ boxShadow: 4, mb: 2 }}>
              <DataGrid
                recordarComo="resumenVendedores"
                density="compact"
                rows={filas}
                columns={columnasResumen}
                autoHeight
                hideFooter
                disableColumnFilter
                onRowClick={(p) => p.id !== TOTAL_ID && setVendedor(p.id === vendedor ? null : p.id)}
                rowSelectionModel={seleccion}
                getRowClassName={(p) => (p.id === TOTAL_ID ? "fila-total" : "fila-vendedor")}
                localeText={{ noRowsLabel: "No hay pedidos digitados pendientes por facturar" }}
                sx={{
                  "& .MuiDataGrid-columnHeaderTitle": { fontWeight: "bold" },
                  "& .fila-vendedor": { cursor: "pointer" },
                  "& .fila-total": { fontWeight: "bold", bgcolor: "#f5f5f5" },
                  "& .fila-total:hover": { bgcolor: "#f5f5f5" },
                }}
              />
            </Paper>

            <Typography variant="body2" sx={{ color: "text.secondary", mb: 1 }}>
              {elegido
                ? `Pedidos de ${elegido.NOMBRE} (${elegido.PEDIDOS}). Haga clic de nuevo en el vendedor para cerrar.`
                : "Haga clic en un vendedor para ver sus pedidos."}
            </Typography>

            {elegido && (
              <Paper elevation={3} sx={{ boxShadow: 4 }}>
                <DataGrid
                  recordarComo="resumenVendedoresPedidos"
                  density="compact"
                  rows={pedidosVendedor}
                  columns={columnasPedidos}
                  getRowId={(p) => p.NUMPED}
                  autoHeight
                  pageSizeOptions={[25, 50, 100]}
                  initialState={{ pagination: { paginationModel: { pageSize: 25 } } }}
                  disableRowSelectionOnClick
                  sx={{ "& .MuiDataGrid-columnHeaderTitle": { fontWeight: "bold" } }}
                />
              </Paper>
            )}
          </>
        )}
      </Box>
    </>
  );
}
