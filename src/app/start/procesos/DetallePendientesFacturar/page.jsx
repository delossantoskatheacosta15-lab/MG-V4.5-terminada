"use client";

import { Conexion } from "@/conexion";
import Grid2 from "@mui/material/Grid";
import { GridCloseIcon, GridToolbar } from "@mui/x-data-grid";
import DataGrid from "@/app/components/tablas/DataGridRecordado";
import useEstadoRecordado from "@/app/hooks/useEstadoRecordado";
import { esES } from "@mui/x-data-grid/locales";
import Banner from "@/app/components/banner/Banner";
import { useEffect, useState, useRef } from "react";
import Link from "next/link";
import {
  Box,
  IconButton,
  InputAdornment,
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

// Fecha compacta en formato 24 horas: "02/12/2026 08:53"
const formatearFechaHora = (value) => {
  if (!value) return "";
  const fecha = new Date(value);
  if (isNaN(fecha)) return "";
  const fechaTexto = fecha.toLocaleDateString("es-CO", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const horaTexto = fecha.toLocaleTimeString("es-CO", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  return `${fechaTexto} ${horaTexto}`;
};

const columns = [
  {
    field: "NUMPED",
    headerName: "N° PEDIDO",
    width: 130,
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
    headerName: "FECHA PEDIDO",
    width: 180,
    valueFormatter: (value) => formatearFechaHora(value),
  },
  { field: "CODCLIENTE", headerName: "COD. CLIENTE", width: 140, minWidth: 75 },
  { field: "NOMCLIENTE", headerName: "CLIENTE", width: 250 },
  { field: "CIUDAD", headerName: "CIUDAD", width: 130, minWidth: 75 },
  { field: "VENDEDOR", headerName: "VEND.", width: 65 },
  { field: "NOMVE", headerName: "VENDEDOR", width: 180 },
  {
    field: "TOTAL_PEDIDO",
    headerName: "TOTAL PEDIDO",
    width: 120,
    type: "number",
    valueFormatter: (value) => {
      if (value == null) return "";
      return new Intl.NumberFormat("es-CO", {
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
      }).format(value);
    },
  },
  {
    field: "TOTAL_DISPONIBLE",
    headerName: "TOTAL DISPONIBLE",
    width: 150,
    type: "number",
    valueFormatter: (value) => {
      if (value == null) return "";
      return new Intl.NumberFormat("es-CO", {
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
      }).format(value);
    },
    cellClassName: (params) => {
      if (params.value != null && Number(params.value) <= 0) return "disponible-menor";
      return "";
    },
  },
  {
    field: "FECHA_RECIBIDO_MG",
    headerName: "RECIBIDO MG",
    width: 150,
    valueFormatter: (value) => formatearFechaHora(value),
  },
  { field: "ENTREGADO_POR", headerName: "ENTREGADO POR", width: 150 },
  { field: "ESTADO_WMS", headerName: "ESTADO WMS", width: 130, minWidth: 75 },
  {
    field: "FECHA_ENTREGA_WMS",
    headerName: "FECHA ENTREGA WMS",
    width: 170,
    valueFormatter: (value) => formatearFechaHora(value),
  },
  { field: "USUARIO_PICKING", headerName: "USUARIO PICKING", width: 150 },
  { field: "DETALLE_GESTION", headerName: "DETALLE GESTIÓN", width: 300 },
];

const DetalleDigitadosPorFacturar = () => {
  const router = useRouter(); // 👈 NUEVO: hook de navegación

  const [busqueda, setBusqueda] = useEstadoRecordado("busqueda", "");
  const [pedidos, setPedidos] = useState([]);
  const [pedidosFiltrados, setPedidosFiltrados] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState(false);

  const inputRef = useRef(null);

  const obtenerPedidos = async () => {
    setCargando(true);
    setErrorCarga(false);
    try {
      const response = await fetch(
        `${Conexion.url}/pedidos/informes/detalle_digitados_por_facturar`,
        {
          method: "GET",
          headers: { "Content-Type": "application/json" },
        }
      );

      if (!response.ok) throw new Error(`Error HTTP: ${response.status}`);

      const result = await response.json();

      // Adaptación flexible de la respuesta (igual que en el original)
      let data = [];
      if (Array.isArray(result)) {
        data = result;
      } else if (result?.data && Array.isArray(result.data)) {
        data = result.data;
      } else if (result && typeof result === "object") {
        const possibleArray = Object.values(result).find(Array.isArray);
        data = possibleArray || [];
      } else {
        data = [];
      }

      setPedidos(data);
      setPedidosFiltrados(data);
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
    obtenerPedidos();
  }, []);

  // Enfocar input después de cargar
  useEffect(() => {
    if (!cargando && inputRef.current) {
      inputRef.current.focus();
    }
  }, [cargando]);

  // Filtrado local (insensible a mayúsculas y tildes)
  useEffect(() => {
    if (!busqueda.trim()) {
      setPedidosFiltrados(pedidos);
      return;
    }

    const termino = busqueda
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
    const filtrados = pedidos.filter((pedido) => {
      return Object.values(pedido).some((valor) => {
        if (valor === null || valor === undefined) return false;
        const texto = String(valor)
          .toLowerCase()
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "");
        return texto.includes(termino);
      });
    });
    setPedidosFiltrados(filtrados);
  }, [busqueda, pedidos]);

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
    const dinero = (valor) =>
      new Intl.NumberFormat("es-CO", {
        minimumFractionDigits: 0,
        maximumFractionDigits: 0,
      }).format(Number(valor) || 0);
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
    if (cargando) {
      return {
        mensaje: "Cargando detalle...",
        color: "#000000",
        icono: <CircularProgress size={40} />,
      };
    }
    if (errorCarga) {
      return {
        mensaje: "Error de conexión. No se cargaron los datos",
        color: "#d32f2f",
        icono: null,
      };
    }
    // Si la API respondió con un array vacío
    if (pedidos.length === 0) {
      return {
        mensaje: "No hay registros para mostrar",
        color: "#000000",
        icono: null,
      };
    }
    // Si el filtro no encontró coincidencias
    if (pedidosFiltrados.length === 0) {
      return {
        mensaje: "No se encontraron resultados",
        color: "#d32f2f",
        icono: null,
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
            <Grid2
              container
              spacing={2}
              sx={{
                alignItems: "center",
                justifyContent: "space-between",
                mb: 2,
                width: "100%"
              }}>
              {/* Bloque 1: Título */}
              <Grid2 sx={{ flexGrow: 1 }}>
                <h2 style={{ margin: 0, overflow: "hidden" }}>
                  <strong>DETALLE DIGITADOS POR FACTURAR</strong>
                </h2>
              </Grid2>

              {/* Bloque 2: Botones */}
              <Grid2 sx={{ flexGrow: 1 }}>
                <Grid2
                  container
                  spacing={2}
                  sx={{
                    justifyContent: "flex-end"
                  }}
                >
                  <Grid2>
                    <Button
                      title="Actualizar tabla"
                      aria-label="Actualizar tabla"
                      variant="outlined"
                      fullWidth
                      onClick={obtenerPedidos}
                      disabled={cargando}
                      sx={{
                        color: "#1976d2",
                        borderColor: "#1976d2",
                        "&:hover": {
                          bgcolor: "#1976d222",
                          borderColor: "#115293",
                          color: "#115293",
                        },
                        whiteSpace: "normal",
                        wordBreak: "break-word",
                      }}
                    >
                      {cargando ? "Cargando..." : "Actualizar"}
                    </Button>
                  </Grid2>

                  <Grid2>
                    <Button
                      title="Descargar reporte PDF"
                      aria-label="Descargar reporte PDF"
                      variant="outlined"
                      fullWidth
                      startIcon={<PictureAsPdfIcon />}
                      onClick={generarPdfReporte}
                      disabled={cargando || pedidosFiltrados.length === 0}
                      sx={{ whiteSpace: "nowrap" }}
                    >
                      PDF
                    </Button>
                  </Grid2>

                  <Grid2>
                    <Button
                      title="Descargar reporte Excel"
                      aria-label="Descargar reporte Excel"
                      variant="outlined"
                      fullWidth
                      color="success"
                      startIcon={<TableViewIcon />}
                      onClick={exportarExcelReporte}
                      disabled={cargando || pedidosFiltrados.length === 0}
                      sx={{ whiteSpace: "nowrap" }}
                    >
                      Excel
                    </Button>
                  </Grid2>

                  {/* 👇 BOTÓN DE LA "X" AGREGADO */}
                  <Grid2 sx={{ display: "flex", justifyContent: "flex-end" }}>
                    <Tooltip title="Informes y procesos">
                      <IconButton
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
                  </Grid2>
                </Grid2>
              </Grid2>

              {/* Bloque 3: Buscador */}
              <Grid2 sx={{ flexGrow: 1 }}>
                <TextField
                  variant="outlined"
                  label="Buscar..."
                  value={busqueda}
                  onChange={handleChange}
                  fullWidth
                  autoFocus
                  disabled={cargando}
                  inputRef={inputRef}
                  size="small"
                  slotProps={{
                    input: {
                      endAdornment: busqueda && !cargando && (
                        <InputAdornment position="end">
                          <IconButton
                            aria-label="Limpiar búsqueda"
                            onClick={handleClear}
                            edge="end"
                          >
                            <GridCloseIcon />
                          </IconButton>
                        </InputAdornment>
                      ),
                    }
                  }}
                />
              </Grid2>
            </Grid2>

            <Grid2 sx={{ flexGrow: 1, marginBottom: 2, width: "100%" }}>
              {/* Contenedor con altura mínima para garantizar visibilidad del overlay */}
              <Box sx={{ width: "100%", minHeight: "400px" }}>
                {cargando ? (
                  <Box sx={{ height: 400, display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 2 }}>
                    <CircularProgress size={40} />
                    <Typography variant="h6">Consultando pedidos...</Typography>
                  </Box>
                ) : pedidosFiltrados.length === 0 ? (
                  <Box sx={{ height: 400, display: "flex", alignItems: "center", justifyContent: "center", gap: 2 }}>
                    {overlay?.icono}
                    <Typography variant="h6" sx={{ color: overlay?.color ?? "#000000", fontWeight: "bold" }}>
                      {overlay?.mensaje ?? "No hay registros para mostrar"}
                    </Typography>
                  </Box>
                ) : (
                  <DataGrid
                    rows={pedidosFiltrados}
                    columns={columns}
                    getRowId={getPedidoRowId}
                    initialState={{
                      pagination: {
                        paginationModel: { page: 0, pageSize: 12 },
                      },
                      // Los pedidos más viejos primero (se puede cambiar con
                      // clic en el encabezado)
                      sorting: {
                        sortModel: [{ field: "FECHA_PEDIDO", sort: "asc" }],
                      },
                    }}
                    pageSizeOptions={[12, 20, 30]}
                    localeText={esES.components.MuiDataGrid.defaultProps.localeText}
                    sx={{
                      "& .MuiDataGrid-columnHeaderTitle": { fontWeight: "bold" },
                      "& .MuiDataGrid-root": { display: "flex", flexDirection: "column" },
                      "& .disponible-menor": {
                        backgroundColor: "#ffebee",
                        color: "#c62828",
                        fontWeight: "bold",
                      },
                    }}
                    slots={{ toolbar: GridToolbar }}
                    showToolbar />
                )}
              </Box>
            </Grid2>
          </Grid2>
        </Box>
      </Box>
    </>
  );
};

export default DetalleDigitadosPorFacturar;
