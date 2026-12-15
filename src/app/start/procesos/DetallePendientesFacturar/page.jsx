"use client";

import { Conexion } from "@/conexion";
import Grid2 from "@mui/material/Grid";
import { GridCloseIcon } from "@mui/x-data-grid";
import DataGrid from "@/app/components/tablas/DataGridRecordado";
import useEstadoRecordado from "@/app/hooks/useEstadoRecordado";
import { esES } from "@mui/x-data-grid/locales";
import Banner from "@/app/components/banner/Banner";
import { Fragment, memo, useDeferredValue, useEffect, useMemo, useState, useRef } from "react";
import Link from "next/link";
import {
  Box,
  IconButton,
  InputAdornment,
  LinearProgress,
  Paper,
  TextField,
  Typography,
  CircularProgress,
  Button,
  Tooltip, // 👈 NUEVO: para Tooltip
} from "@mui/material";
import Swal from "sweetalert2";
import { useRouter } from "next/navigation"; // 👈 NUEVO: para navegación
import CloseIcon from "@mui/icons-material/Close"; // 👈 NUEVO: ícono de la X
import PictureAsPdfIcon from "@mui/icons-material/PictureAsPdf";
import TableViewIcon from "@mui/icons-material/TableView";
import { fechaParaArchivo } from "@/app/utils/abrirPdf";

const getPedidoRowId = (row) => row.NUMPED || `${row.FECHA_PEDIDO}-${row.CODCLIENTE}`;

// Se crean una sola vez: armarlos en cada celda es lento
const formatoFecha = new Intl.DateTimeFormat("es-CO", {
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const formatoHora = new Intl.DateTimeFormat("es-CO", {
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});
const formatoDinero = new Intl.NumberFormat("es-CO", {
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

// Fecha compacta en formato 24 horas: "02/12/2026 08:53"
const formatearFechaHora = (value) => {
  if (!value) return "";
  const fecha = new Date(value);
  if (isNaN(fecha)) return "";
  return `${formatoFecha.format(fecha)} ${formatoHora.format(fecha)}`;
};

const formatearValor = (value) => (value == null ? "" : formatoDinero.format(value));

// Muchos clientes vienen con el nombre repetido ("X S.A.S - X S.A.S"):
// en la tabla se muestra una sola vez
const nombreSinRepetir = (nombre) => {
  const texto = String(nombre ?? "").trim();
  for (let i = texto.indexOf("-"); i !== -1; i = texto.indexOf("-", i + 1)) {
    const antes = texto.slice(0, i).trim();
    if (antes && antes === texto.slice(i + 1).trim()) return antes;
  }
  return texto;
};

const normalizar = (valor) =>
  String(valor)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

// El servidor tarda varios segundos en armar este informe. Se guarda la última
// respuesta para mostrarla de una vez al volver de un pedido, mientras se
// consulta de nuevo por detrás.
let ultimaConsulta = null; // { datos, hora }
let consultaEnCurso = null;

const consultarPendientes = () => {
  consultaEnCurso ??= (async () => {
    const response = await fetch(
      `${Conexion.url}/pedidos/informes/detalle_digitados_por_facturar`,
      { method: "GET", headers: { "Content-Type": "application/json" } },
    );
    if (!response.ok) throw new Error(`Error HTTP: ${response.status}`);
    const result = await response.json();

    let datos = [];
    if (Array.isArray(result)) datos = result;
    else if (Array.isArray(result?.data)) datos = result.data;
    else if (result && typeof result === "object") {
      datos = Object.values(result).find(Array.isArray) || [];
    }
    ultimaConsulta = { datos, hora: new Date() };
    return ultimaConsulta;
  })().finally(() => {
    consultaEnCurso = null;
  });
  return consultaEnCurso;
};

const columns = [
  {
    field: "NUMPED",
    headerName: "PEDIDO",
    width: 87,
    renderCell: (params) => {
      const numeroPedido = params.value;
      if (!numeroPedido) return "";

      const query = new URLSearchParams({
        pedidoId: String(numeroPedido),
        from: "digitadosFacturar",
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
  {
    field: "FECHA_PEDIDO",
    headerName: "FECHA",
    width: 86,
    valueFormatter: (value) => formatearFechaHora(value),
  },
  { field: "CODCLIENTE", headerName: "NIT", width: 98 },
  {
    field: "NOMCLIENTE",
    headerName: "CLIENTE",
    width: 150,
    renderCell: (params) => nombreSinRepetir(params.value),
  },
  { field: "CIUDAD", headerName: "CIUDAD", width: 80 },
  { field: "VENDEDOR", headerName: "VEND", width: 47 },
  { field: "NOMVE", headerName: "VENDEDOR", width: 86 },
  {
    field: "TOTAL_PEDIDO",
    headerName: "TOTAL PEDIDO",
    width: 78,
    type: "number",
    valueFormatter: formatearValor,
  },
  {
    field: "TOTAL_DISPONIBLE",
    headerName: "TOTAL DISP",
    width: 78,
    type: "number",
    valueFormatter: formatearValor,
    cellClassName: (params) => {
      if (params.value != null && Number(params.value) <= 0) return "disponible-menor";
      return "";
    },
  },
  {
    field: "FECHA_RECIBIDO_MG",
    headerName: "RECIBIDO MG",
    width: 86,
    valueFormatter: (value) => formatearFechaHora(value),
  },
  { field: "ENTREGADO_POR", headerName: "ENTREGADO POR", width: 84 },
  { field: "ESTADO_WMS", headerName: "ESTADO WMS", width: 82 },
  {
    field: "FECHA_ENTREGA_WMS",
    headerName: "ENTREGA WMS",
    width: 86,
    valueFormatter: (value) => formatearFechaHora(value),
  },
  { field: "USUARIO_PICKING", headerName: "USUARIO PICKING", width: 84 },
  {
    field: "DETALLE_GESTION",
    headerName: "DETALLE GESTIÓN",
    width: 116,
    // Puede pasar a otro renglón después de "*" ("11:00AM*PAULA ANDREA")
    renderCell: (params) => (
      <span>
        {String(params.value ?? "")
          .split(/(?<=\*)(?=[^*\s])/)
          .map((parte, i) => (
            <Fragment key={i}>
              {i > 0 && <wbr />}
              {parte}
            </Fragment>
          ))}
      </span>
    ),
  },
];

// Misma letra, altura y encabezados que la lista de Pedidos
const estiloTabla = {
  fontSize: "0.78rem",
  "& .MuiDataGrid-columnHeaderTitle": { fontWeight: "bold", fontSize: "0.76rem" },
  // Son 15 columnas: los ⋮ salen al pasar el mouse por el título, para que el
  // título se lea completo
  "& .MuiDataGrid-columnHeader:not(:hover):not(:focus-within) .MuiDataGrid-menuIcon": {
    width: 0,
    visibility: "hidden",
  },
  "& .MuiDataGrid-row:hover": { backgroundColor: "rgba(25, 118, 210, 0.04)" },
  "& .disponible-menor": {
    backgroundColor: "#ffebee",
    color: "#c62828",
    fontWeight: "bold",
  },
};

// Los pedidos más viejos primero (se puede cambiar con clic en el encabezado)
const estadoInicial = {
  pagination: { paginationModel: { page: 0, pageSize: 12 } },
  sorting: { sortModel: [{ field: "FECHA_PEDIDO", sort: "asc" }] },
};

// memo: la tabla solo se vuelve a pintar si cambian las filas, no con cada
// letra que se escribe en el buscador
const TablaPendientes = memo(function TablaPendientes({ filas }) {
  return (
    <DataGrid
      rows={filas}
      columns={columns}
      getRowId={getPedidoRowId}
      initialState={estadoInicial}
      pageSizeOptions={[12, 20, 30]}
      localeText={esES.components.MuiDataGrid.defaultProps.localeText}
      disableRowSelectionOnClick
      density="compact"
      sx={estiloTabla}
    />
  );
});

const DetalleDigitadosPorFacturar = () => {
  const router = useRouter(); // 👈 NUEVO: hook de navegación

  const [busqueda, setBusqueda] = useEstadoRecordado("busqueda", "");
  const [consulta, setConsulta] = useState(() => ultimaConsulta);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState(false);
  const inputRef = useRef(null);

  const pedidos = useMemo(() => consulta?.datos ?? [], [consulta]);
  // Primera vez: no hay nada que mostrar mientras responde el servidor
  const sinDatosAun = cargando && !consulta;

  const obtenerPedidos = async () => {
    setCargando(true);
    setErrorCarga(false);
    try {
      setConsulta(await consultarPendientes());
    } catch (error) {
      console.error("❌ Error al cargar datos:", error);
      setErrorCarga(true);
      Swal.fire({
        title: "❌ Error al cargar los datos",
        text: "Por favor, revise su conexión e intente nuevamente.",
        icon: "error",
        confirmButtonColor: "#808080",
        focusConfirm: true,
        customClass: {
          container: "swal-top",
        },
      });
    } finally {
      setCargando(false);
    }
  };

  // Carga inicial
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    obtenerPedidos();
  }, []);

  // Enfocar el buscador cuando ya hay datos
  useEffect(() => {
    if (!sinDatosAun) inputRef.current?.focus();
  }, [sinDatosAun]);

  // Texto de cada pedido ya sin tildes ni mayúsculas, para buscar rápido
  const textosPedidos = useMemo(
    () =>
      pedidos.map((pedido) =>
        Object.values(pedido)
          .filter((valor) => valor !== null && valor !== undefined)
          .map(normalizar),
      ),
    [pedidos],
  );

  // Lo escrito aparece de inmediato y la tabla se filtra enseguida
  const busquedaTabla = useDeferredValue(busqueda);
  const pedidosFiltrados = useMemo(() => {
    if (!busquedaTabla.trim()) return pedidos;
    const termino = normalizar(busquedaTabla);
    return pedidos.filter((_, i) => textosPedidos[i].some((texto) => texto.includes(termino)));
  }, [busquedaTabla, pedidos, textosPedidos]);

  const handleChange = (e) => {
    setBusqueda(e.target.value);
  };

  const handleClear = () => {
    setBusqueda("");
    inputRef.current.focus();
  };

  const generarPdfReporte = async () => {
    if (!pedidosFiltrados.length) return;

    try {
    const [{ default: jsPDF }, { default: autoTable }] = await Promise.all([
      import("jspdf"),
      import("jspdf-autotable"),
    ]);
    const pdf = new jsPDF({ orientation: "landscape", unit: "pt", format: "letter" });
    const ancho = pdf.internal.pageSize.getWidth();
    const fechaGeneracion = formatearFechaHora(new Date());
    const dinero = (valor) => formatoDinero.format(Number(valor) || 0);
    const porVendedor = new Map();

    pedidosFiltrados.forEach((pedido) => {
      const llave = `${pedido.VENDEDOR ?? ""}-${pedido.NOMVE ?? "Sin vendedor"}`;
      if (!porVendedor.has(llave)) porVendedor.set(llave, []);
      porVendedor.get(llave).push(pedido);
    });

    const body = [];
    let totalDigitado = 0;
    let totalDisponible = 0;
    porVendedor.forEach((grupo) => {
      const primero = grupo[0];
      const subtotalDigitado = grupo.reduce((suma, fila) => suma + (Number(fila.TOTAL_PEDIDO) || 0), 0);
      const subtotalDisponible = grupo.reduce((suma, fila) => suma + (Number(fila.TOTAL_DISPONIBLE) || 0), 0);
      totalDigitado += subtotalDigitado;
      totalDisponible += subtotalDisponible;
      body.push([
        { content: `${primero.VENDEDOR ?? ""}   ${primero.NOMVE ?? "Sin vendedor"}`, colSpan: 2, styles: { fontStyle: "bold", fillColor: [239, 246, 245] } },
        { content: dinero(subtotalDigitado), styles: { fontStyle: "bold", halign: "right", fillColor: [239, 246, 245] } },
        { content: dinero(subtotalDisponible), styles: { fontStyle: "bold", halign: "right", fillColor: [239, 246, 245] } },
        // Columnas de gestión (Recibido MG ... Gestión cartera) vacías en la fila del vendedor
        { content: "", colSpan: 6, styles: { fillColor: [239, 246, 245] } },
      ]);
      grupo.forEach((fila) => {
        const fecha = fila.FECHA_PEDIDO ? new Date(fila.FECHA_PEDIDO).toLocaleDateString("es-CO") : "";
        body.push([
          `${fila.NUMPED ?? ""}${fecha ? `\n${fecha}` : ""}`,
          `${fila.CODCLIENTE ?? ""} ${fila.NOMCLIENTE ?? ""}`.trim(),
          dinero(fila.TOTAL_PEDIDO),
          dinero(fila.TOTAL_DISPONIBLE),
          formatearFechaHora(fila.FECHA_RECIBIDO_MG),
          fila.ENTREGADO_POR ?? "",
          fila.ESTADO_WMS ?? "",
          formatearFechaHora(fila.FECHA_ENTREGA_WMS),
          fila.USUARIO_PICKING ?? "",
          fila.DETALLE_GESTION ?? "",
        ]);
      });
    });

    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(13);
    pdf.setTextColor(20, 55, 90);
    pdf.text("DETALLE PEDIDOS DIGITADOS POR VENDEDOR PENDIENTES POR FACTURAR", ancho / 2, 30, { align: "center" });
    autoTable(pdf, {
      startY: 48,
      head: [[
        "N° PEDIDO / FECHA", "CLIENTE", "DIGITADO", "DISPONIBLE",
        "RECIBIDO MG", "ENTREGADO POR", "ESTADO WMS", "ENTREGA WMS",
        "USUARIO PICKING", "GESTIÓN CARTERA",
      ]],
      body,
      foot: [["", "TOTAL", dinero(totalDigitado), dinero(totalDisponible), { content: "", colSpan: 6 }]],
      theme: "grid",
      margin: { left: 24, right: 24 },
      styles: { font: "helvetica", fontSize: 7, cellPadding: 3, textColor: [30, 30, 30], overflow: "linebreak" },
      headStyles: { fillColor: [245, 247, 249], textColor: [20, 55, 90], fontStyle: "bold" },
      footStyles: { fillColor: [245, 247, 249], textColor: [20, 55, 90], fontStyle: "bold" },
      // Carta horizontal: 792 pt - 48 de márgenes = 744 pt de ancho útil
      columnStyles: {
        0: { cellWidth: 60 },
        1: { cellWidth: 150 },
        2: { halign: "right", cellWidth: 56 },
        3: { halign: "right", cellWidth: 56 },
        4: { cellWidth: 54 },
        5: { cellWidth: 76 },
        6: { cellWidth: 48 },
        7: { cellWidth: 54 },
        8: { cellWidth: 60 },
        9: { cellWidth: "auto" },
      },
      didDrawPage: () => {
        pdf.setFontSize(8);
        pdf.setTextColor(100);
        pdf.text(`Generado: ${fechaGeneracion}`, 28, pdf.internal.pageSize.getHeight() - 16);
        pdf.text(`Página ${pdf.internal.getNumberOfPages()}`, ancho - 70, pdf.internal.pageSize.getHeight() - 16);
      },
    });
    pdf.save(`Pendientes por facturar ${fechaParaArchivo()}.pdf`);
    } catch (error) {
      console.error("Error al generar el PDF del reporte:", error);
      Swal.fire("No se pudo generar el PDF", "Intenta nuevamente o informa al equipo de sistemas.", "error");
    }
  };

  const exportarExcelReporte = async () => {
    if (!pedidosFiltrados.length) return;

    try {
    const excelModule = await import("exceljs");
    const ExcelJS = excelModule.default ?? excelModule;
    const libro = new ExcelJS.Workbook();
    const hoja = libro.addWorksheet("Digitados por facturar");
    const encabezados = [
      "Vendedor", "N° Pedido", "Fecha", "Código cliente", "Cliente",
      "Ciudad", "Digitado", "Disponible", "Recibido MG", "Entregado por",
      "Estado WMS", "Entrega WMS", "Usuario picking", "Gestión cartera",
    ];

    hoja.addRow(["DETALLE DIGITADOS POR FACTURAR"]);
    hoja.mergeCells(1, 1, 1, encabezados.length);
    hoja.addRow(encabezados);
    pedidosFiltrados.forEach((fila) => {
      hoja.addRow([
        fila.NOMVE ?? "", fila.NUMPED ?? "", formatearFechaHora(fila.FECHA_PEDIDO),
        fila.CODCLIENTE ?? "", fila.NOMCLIENTE ?? "", fila.CIUDAD ?? "",
        Math.round(Number(fila.TOTAL_PEDIDO) || 0), Math.round(Number(fila.TOTAL_DISPONIBLE) || 0),
        formatearFechaHora(fila.FECHA_RECIBIDO_MG), fila.ENTREGADO_POR ?? "",
        fila.ESTADO_WMS ?? "", formatearFechaHora(fila.FECHA_ENTREGA_WMS),
        fila.USUARIO_PICKING ?? "",
        fila.DETALLE_GESTION ?? "",
      ]);
    });

    hoja.columns = [
      { width: 28 }, { width: 18 }, { width: 22 }, { width: 18 },
      { width: 40 }, { width: 20 }, { width: 16 }, { width: 16 },
      { width: 18 }, { width: 30 }, { width: 14 }, { width: 18 }, { width: 22 },
      { width: 35 },
    ];
    hoja.views = [{ state: "frozen", ySplit: 2 }];
    hoja.autoFilter = { from: { row: 2, column: 1 }, to: { row: 2, column: encabezados.length } };
    hoja.eachRow((fila) => {
      for (let indiceColumna = 1; indiceColumna <= encabezados.length; indiceColumna += 1) {
        const celda = fila.getCell(indiceColumna);
        celda.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFFFFFFF" },
        };
        celda.font = { name: "Arial", color: { argb: "FF000000" } };
      }
    });
    hoja.getRow(1).font = { name: "Arial", bold: true, size: 14, color: { argb: "FF000000" } };
    hoja.getRow(2).font = { name: "Arial", bold: true, color: { argb: "FF000000" } };
    for (let indiceColumna = 1; indiceColumna <= encabezados.length; indiceColumna += 1) {
      hoja.getRow(1).getCell(indiceColumna).fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FF008577" },
      };
      hoja.getRow(1).getCell(indiceColumna).font = {
        name: "Arial",
        bold: true,
        size: 14,
        color: { argb: "FFFFFFFF" },
      };
      hoja.getRow(2).getCell(indiceColumna).fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFE8F5F2" },
      };
      hoja.getRow(2).getCell(indiceColumna).font = {
        name: "Arial",
        bold: true,
        color: { argb: "FF00695C" },
      };
    }
    hoja.getColumn(7).numFmt = "#,##0";
    hoja.getColumn(8).numFmt = "#,##0";

    const contenido = await libro.xlsx.writeBuffer();
    const archivo = new Blob([contenido], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    const url = URL.createObjectURL(archivo);
    const enlace = document.createElement("a");
    enlace.href = url;
    enlace.download = `Pendientes por facturar ${fechaParaArchivo()}.xlsx`;
    enlace.click();
    setTimeout(() => URL.revokeObjectURL(url), 0);
    } catch (error) {
      console.error("Error al exportar el reporte a Excel:", error);
      Swal.fire("No se pudo generar Excel", "Intenta nuevamente o informa al equipo de sistemas.", "error");
    }
  };

  // Determina el contenido del overlay según el estado
  const getOverlayContent = () => {
    if (errorCarga && !consulta) {
      return {
        mensaje: "Error de conexión. No se cargaron los datos",
        color: "#d32f2f",
      };
    }
    // Si la API respondió con un array vacío
    if (pedidos.length === 0) {
      return {
        mensaje: "No hay registros para mostrar",
        color: "#000000",
      };
    }
    // Si el filtro no encontró coincidencias
    if (pedidosFiltrados.length === 0) {
      return {
        mensaje: "No se encontraron resultados",
        color: "#d32f2f",
      };
    }
    return null;
  };

  const overlay = getOverlayContent();

  return (
    <>
      <Banner />

      <Box className="container">
        <Box>
          <Grid2
            container
            direction="column"
            sx={{ backgroundColor: "#ffffff", padding: 2 }}
          >
            {/* Misma barra de la lista de Pedidos: buscador y botones */}
            <Paper
              elevation={1}
              sx={{
                px: 2,
                py: 1.5,
                mb: 2,
                display: "flex",
                alignItems: "center",
                gap: 2,
                flexWrap: "wrap",
              }}
            >
              <Box>
                <Typography component="h2" sx={{ fontWeight: 700, fontSize: "1rem", lineHeight: 1.3 }}>
                  DETALLE DIGITADOS POR FACTURAR
                </Typography>
                {consulta && (
                  <Typography
                    variant="caption"
                    sx={{ display: "block", color: errorCarga ? "#d32f2f" : "#546e7a" }}
                  >
                    {cargando
                      ? `Datos de las ${formatoHora.format(consulta.hora)}, actualizando...`
                      : errorCarga
                        ? `No se pudo actualizar. Datos de las ${formatoHora.format(consulta.hora)}`
                        : `Actualizado a las ${formatoHora.format(consulta.hora)}`}
                  </Typography>
                )}
              </Box>
              <TextField
                placeholder="Buscar..."
                variant="outlined"
                size="small"
                value={busqueda}
                onChange={handleChange}
                disabled={sinDatosAun}
                inputRef={inputRef}
                sx={{ flex: 1, minWidth: 200, maxWidth: 720 }}
                slotProps={{
                  htmlInput: { "aria-label": "Buscar" },
                  input: {
                    endAdornment: busqueda && !sinDatosAun && (
                      <InputAdornment position="end">
                        <IconButton
                          aria-label="Limpiar búsqueda"
                          onClick={handleClear}
                          edge="end"
                          size="small"
                        >
                          <GridCloseIcon fontSize="small" />
                        </IconButton>
                      </InputAdornment>
                    ),
                  },
                }}
              />
              <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, ml: "auto", flexShrink: 0 }}>
                <Button
                  title="Actualizar tabla"
                  variant="outlined"
                  onClick={obtenerPedidos}
                  disabled={cargando}
                  sx={{
                    color: "#1976d2",
                    borderColor: "#1976d2",
                    "&:hover": {
                      backgroundColor: "#1976d222",
                      borderColor: "#115293",
                      color: "#115293",
                    },
                  }}
                >
                  {cargando ? "Cargando..." : "Actualizar"}
                </Button>
                {/* PDF y Excel esperan a que termine de actualizar, para no
                    descargar datos viejos */}
                <Button
                  title="Descargar reporte PDF"
                  variant="outlined"
                  startIcon={<PictureAsPdfIcon />}
                  onClick={generarPdfReporte}
                  disabled={cargando || pedidosFiltrados.length === 0}
                >
                  PDF
                </Button>
                <Button
                  title="Descargar reporte Excel"
                  variant="outlined"
                  color="success"
                  startIcon={<TableViewIcon />}
                  onClick={exportarExcelReporte}
                  disabled={cargando || pedidosFiltrados.length === 0}
                >
                  Excel
                </Button>
                <Tooltip title="Informes y procesos">
                  <IconButton
                    aria-label="Cerrar y volver a Informes y procesos"
                    onClick={() => router.push("/start?abrirModal=guias")}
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
            </Paper>

            <Box sx={{ width: "100%", minHeight: 400, mb: 2 }}>
              {/* Espacio fijo para que la tabla no salte al actualizar */}
              <Box sx={{ height: 3, mb: 0.5 }}>
                {cargando && consulta && <LinearProgress sx={{ height: 3, borderRadius: 3 }} />}
              </Box>
              {sinDatosAun ? (
                <Box sx={{ height: 400, display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 2 }}>
                  <CircularProgress size={40} />
                  <Typography variant="body1" sx={{ color: "#546e7a" }}>
                    Consultando pedidos...
                  </Typography>
                </Box>
              ) : overlay ? (
                <Box sx={{ height: 400, display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <Typography variant="h6" sx={{ color: overlay.color, fontWeight: "bold" }}>
                    {overlay.mensaje}
                  </Typography>
                </Box>
              ) : (
                <TablaPendientes filas={pedidosFiltrados} />
              )}
            </Box>
          </Grid2>
        </Box>
      </Box>
    </>
  );
};

export default DetalleDigitadosPorFacturar;
