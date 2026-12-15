"use client";

import { Conexion } from "@/conexion";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import "../../../fonts/Sora-normal";
import Grid from "@mui/material/Grid";
import { useRouter } from "next/navigation";
import Banner from "@/app/components/banner/Banner";
import BotonExcel from "../../hooks/useExportoExcel";
import { GridCloseIcon, GridDeleteIcon, GridToolbar } from "@mui/x-data-grid";
import DataGrid from "@/app/components/tablas/DataGridRecordado";
import useEstadoRecordado from "@/app/hooks/useEstadoRecordado";
import { esES } from "@mui/x-data-grid/locales";
import { useCallback, useEffect, useState, useRef } from "react";
import {
  Box,
  Button,
  IconButton,
  InputAdornment,
  TextField,
  Typography,
  useMediaQuery,
} from "@mui/material";
import Swal from "sweetalert2";
import {
  descuentoFinancieroLinea,
  ivaLinea,
  ivaParaImprimir,
  netoLinea,
} from "@/app/utils/descuentoFinanciero";
import EditIcon from "@mui/icons-material/Edit";
import PrintIcon from "@mui/icons-material/Print";
import { format } from "date-fns";
import SendIcon from "@mui/icons-material/Send";
import { modeloSeleccion, idsSeleccion } from "@/app/utils/seleccionGrid";
import { ordenarPorFechaDesc } from "@/app/utils/ordenarPorFecha";
import { abrirPdf } from "@/app/utils/abrirPdf";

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

const Cotizaciones = () => {
  const router = useRouter();
  const [selectedClient, setSelectedClient] = useState(null);
  const [selectedArticles, setSelectedArticles] = useState([]);
  const [notas, setNotas] = useState("");
  const [selectedOrderType, setSelectedOrderType] = useState("");
  const [selectedOrderTypeData, setSelectedOrderTypeData] = useState(null);
  const [subTotal, setSubTotal] = useState(0);
  const [total, setTotal] = useState(0);
  const [isSendButtonDisabled, setIsSendButtonDisabled] = useState(true);
  const [busqueda, setBusqueda] = useEstadoRecordado("busqueda", []);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState(false);
  const [tablaCotizacion, setTablaCotizacion] = useState([]);
  const [cotizacionesFiltradas, setCotizacionesFiltradas] = useState([]);
  const [selectedRows, setSelectedRows] = useState([]);
  const [cotizacionesLocales, setCotizacionesLocales] = useState([]);
  const isSmallScreen = useMediaQuery("(max-width: 600px)");
  const inputRef = useRef(null);
  const [cotizacion, setCotizacion] = useState(null);

  const handleNuevaCotizacion = () => {
    localStorage.removeItem("clienteTemp");
    localStorage.removeItem("cotizacionTemp");
    setCotizacion(null);
    setSelectedClient(null);
    setSelectedArticles([]);
    setNotas("");
    setSelectedOrderType("");
    setSelectedOrderTypeData(null);
    setSubTotal(0);
    setTotal(0);
    setIsSendButtonDisabled(true);
    router.push("/start/cotizaciones/crearCotizacion");
  };

  // Abre la cotización guardada (la original, sin los campos de la tabla)
  const abrirCotizacion = (fila) => {
    if (!fila) return;
    const guardadas = JSON.parse(localStorage.getItem("cotizaciones") || "[]");
    const original =
      guardadas.find((c) => c && fila.id != null && c.id === fila.id) || fila;
    localStorage.setItem("cotizacionTemp", JSON.stringify(original));
    router.push("/start/cotizaciones/crearCotizacion");
  };

  const handleEditarCotizacion = (fila) => abrirCotizacion(fila);

  // El pedido se crea desde la cotización: allí se escoge el tipo de pedido
  // y con GUARDAR se crea el pedido y se abre
  const handleGenerarPedidoDesdeCotizacion = (fila) => {
    if (!fila) return;
    Swal.fire({
      title: "¿Generar pedido desde la cotización?",
      text: "Se abrirá la cotización: escoge el tipo de pedido y dale GUARDAR para crear el pedido.",
      icon: "question",
      showCancelButton: true,
      confirmButtonColor: "#1976d2",
      cancelButtonColor: "#d32f2f",
      confirmButtonText: "Sí, abrir",
      cancelButtonText: "Cancelar",
    }).then((result) => {
      if (result.isConfirmed) abrirCotizacion(fila);
    });
  };

  const columns = [
    { field: "numero", headerName: "NÚMERO", width: 220 },
    {
      field: "fecha_pedido",
      headerName: "FECHA",
      width: 180,
      renderCell: (params) => fDate(params.value),
    },
    { field: "nit", headerName: "NIT", width: 140 },
    { field: "nombre_razon", headerName: "NOMBRE O RAZÓN SOCIAL", width: 500 },
    {
      field: "imprimir",
      headerName: "IMPRIMIR",
      width: 120,
      sortable: false,
      renderCell: (params) => (
        <IconButton
          title="Generar pdf cotización"
          aria-label="Generar pdf cotización"
          sx={{ color: "#36454F" }}
          onClick={() => generarPDFCotizacion(params.row)}
        >
          <PrintIcon />
        </IconButton>
      ),
    },
    {
      field: "editar",
      headerName: "EDITAR",
      width: 110,
      sortable: false,
      renderCell: (params) => (
        <IconButton
          title="Editar cotización"
          aria-label="Editar cotización"
          sx={{ color: "#0549f5" }}
          onClick={() => handleEditarCotizacion(params.row)}
        >
          <EditIcon />
        </IconButton>
      ),
    },
    {
      field: "eliminar",
      headerName: "ELIMINAR",
      width: 120,
      sortable: false,
      renderCell: (params) => (
        <IconButton
          title="Eliminar cotización"
          aria-label="Eliminar cotización"
          sx={{ color: "#d32f2f" }}
          onClick={() => handleEliminarCotizacion(params.row.ID)}
        >
          <GridDeleteIcon />
        </IconButton>
      ),
    },
    {
      field: "pedido",
      headerName: "PEDIDO",
      width: 120,
      sortable: false,
      renderCell: (params) => (
        <IconButton
          title="Generar pedido desde esta cotización"
          color="primary"
          onClick={() => handleGenerarPedidoDesdeCotizacion(params.row)}
        >
          <SendIcon />
        </IconButton>
      ),
    },
  ];

  useEffect(() => {
    try {
      setCargando(true);
      const cotizacionesLocales = localStorage.getItem("cotizaciones");

      if (!cotizacionesLocales) {
        console.warn("No hay datos en localStorage con clave 'cotizaciones'");
        setTablaCotizacion([]);
        setCotizacionesFiltradas([]);
        setCargando(false);
        return;
      }

      let datos = JSON.parse(cotizacionesLocales);

      datos = datos
        .filter((item) => item)
        .map((item, index) => ({
          ...item,
          ID: item.ID ?? item.COTIZACION ?? `CTZ-${index}`,
          numero: item.numero ?? item.ID ?? `CTZ-${index}`,
          fecha_pedido: item.fecha,
          nit: item.cliente?.CLIENTE || "Sin NIT",
          nombre_razon: item.cliente?.NOMBREALIAS || "Sin nombre",
          descuentoFinanciero: Number(item.descuentoFinanciero) || 0,
          subTotalRaw: Number(item.subTotal) || 0,
          totalRaw: Number(item.total) || 0,
          descuentoTotal: Number(item.descuentoTotal) || 0,
          ivaTotal: Number(item.ivaTotal) || 0,
        }));

      setTablaCotizacion(datos);
      setCotizacionesLocales(datos);
      setCotizacionesFiltradas(datos);
      setErrorCarga(false);
    } catch (error) {
      console.error("Error al leer cotizaciones del localStorage:", error);
      setTablaCotizacion([]);
      setCotizacionesFiltradas([]);
      setErrorCarga(true);
      Swal.fire({
        title: "Error al cargar los datos iniciales",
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
  }, []);

  const handleChange = (e) => {
    e.preventDefault();
    setBusqueda(e.target.value);
    filtrar(e.target.value);
  };

  useEffect(() => {
    if (!cargando && inputRef.current) {
      inputRef.current.focus();
    }
  }, [cargando]);

  const handleClear = () => {
    setBusqueda("");
    filtrar("");
    inputRef.current.focus();
  };

  const filtrar = (terminoBusqueda) => {
    const palabras = quitarTildes(terminoBusqueda.toLowerCase())
      .split(" ")
      .filter(Boolean);

    const resultadosBusqueda = tablaCotizacion.filter((elemento) => {
      const texto = quitarTildes(
        Object.values(elemento)
          .map((value) => (value ? value.toString().toLowerCase() : ""))
          .join(" "),
      );

      return palabras.every((palabra) => texto.includes(palabra));
    });

    setCotizacionesFiltradas(resultadosBusqueda);
  };

  const quitarTildes = (texto) =>
    texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "");

  const handleSelection = useCallback(
    (selectionModel) => {
      setSelectedRows(selectionModel);
      if (selectionModel.length > 0) {
        const seleccionados = tablaCotizacion.filter((row) =>
          selectionModel.includes(row.ID),
        );
        localStorage.setItem("cotizacionTemp", JSON.stringify(seleccionados));
        setCotizacion(seleccionados);
      }
    },
    [tablaCotizacion],
  );

  const generarPDFCotizacion = (cotizacion) => {
    const pdf = new jsPDF("portrait", "pt", "letter");
    const {
      cliente,
      articulos,
      notas,
      id,
      fecha,
      descuentoFinanciero = 0,
      subTotalRaw = 0,
      totalRaw = 0,
      descuentoTotal = 0,
    } = cotizacion;

    // Se calcula aquí (no se usa el guardado) para que también cuadre en las
    // cotizaciones viejas, que guardaron el IVA sin restar el financiero
    const ivaTotal = (articulos || []).reduce(
      (suma, item) => suma + ivaLinea(item, descuentoFinanciero),
      0,
    );

    //Calcular subtotal con descuentos comerciales (sin descuento financiero)
    let subTotalConDescuentos = 0;

    articulos?.forEach((item) => {
      const precioUnitario = Number(item.PRECIO || 0);
      const cantidad = Number(item.cantped || 0);
      const porcDescuento = Number(item.PORC_DCTO || 0);

      const valorBruto = precioUnitario * cantidad;
      const valorConDescuento = valorBruto * (1 - porcDescuento / 100);
      subTotalConDescuentos += valorConDescuento;
    });

    // Usar subTotalConDescuentos para calcular el descuento financiero
    // Cada línea tiene su descuento financiero (las viejas, el general)
    const descuentoFinancieroValor = (articulos || []).reduce((suma, item) => {
      const bruto = Number(item.PRECIO || 0) * Number(item.cantped || 0);
      const conDescuento = bruto * (1 - Number(item.PORC_DCTO || 0) / 100);
      return (
        suma +
        conDescuento *
          (descuentoFinancieroLinea(item, descuentoFinanciero) / 100)
      );
    }, 0);

    const columnsParaPDF = [
      { field: "ARTICULO", headerName: "CODIGO" },
      { field: "cantped", headerName: "CANT" },
      { field: "UNIDAD_EMPAQUE", headerName: "UND" },
      { field: "DESCRIPCION", headerName: "DESCRIPCIÓN" },
      { field: "PORC_IMPUESTO", headerName: "%IVA" },
      { field: "PORC_DCTO", headerName: "%DTO" },
      { field: "DESC_FINANCIERO", headerName: "%DTO FIN" },
      { field: "PRECIO", headerName: "VALOR UNI" },
      { field: "Total", headerName: "TOTAL" },
    ];

    const styles = {
      theme: "plain",
      tableWidth: "auto",
      lineColor: [200, 200, 200],
      lineWidth: 0.1,
      font: "Sora",
      fontStyle: "normal",
      textColor: [0, 0, 0],
      display: "flex",
      fontSize: 7,
    };

    const formatearConDecimales = (valor) => {
      const num = Number(valor) || 0;
      return num.toLocaleString("es-ES", {
        minimumFractionDigits: num % 1 === 0 ? 0 : 1,
        maximumFractionDigits: 1,
      });
    };

    const formatearMiles = (valor) => {
      const num = Math.round(Number(valor) || 0);
      return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    };

    function formatearMilesYDecimales(valor) {
      if (valor === null || valor === undefined || valor === "") return "";
      const numero = Number(valor);
      return numero.toLocaleString("es-CO", {
        minimumFractionDigits: 0,
        maximumFractionDigits: 1,
      });
    }

    const dataToPrint =
      articulos?.map((row) => {
        const precioUnitario = Number(row.PRECIO || 0);
        const cantidad = Number(row.cantped || 0);
        // Con los dos descuentos e IVA: la suma de las líneas da el TOTAL
        const totalLinea =
          netoLinea(row, descuentoFinanciero) +
          ivaLinea(row, descuentoFinanciero);

        return columnsParaPDF.map((col) => {
          const raw = row[col.field];

          if (col.field === "Total") {
            return formatearMiles(totalLinea);
          }
          if (col.field === "PRECIO") {
            return formatearMiles(precioUnitario);
          }
          if (col.field === "cantped") {
            return formatearMilesYDecimales(cantidad);
          }
          if (col.field === "DESC_FINANCIERO") {
            return formatearConDecimales(
              descuentoFinancieroLinea(row, descuentoFinanciero),
            );
          }
          if (["PORC_DCTO", "PORC_IMPUESTO"].includes(col.field)) {
            return formatearConDecimales(raw);
          }

          return raw !== undefined && raw !== null ? String(raw) : "";
        });
      }) || [];

    const fechaFormateada = fecha
      ? format(new Date(fecha), "dd/MM/yyyy HH:mm:ss")
      : "";

    const width = 70;
    const ratio = 115 / 200;
    const height = width * ratio;

    function encabezado() {
      pdf.setFontSize(8);
      pdf.setFont("Sora");
      pdf.text(
        "Calle 100 Sur #45-345, Bodega 105, La Estrella - Antioquia. Tel: (604) 604 3380 - 320 350 9705",
        115,
        17,
      );
      pdf.setFontSize(12);
      pdf.text(
        "______________________________________________________________________________________",
        8,
        20,
      );
      pdf.setFontSize(12);
      pdf.addImage("/logo3_factura.png", "PNG", 59, 20, width, height);
      pdf.setFontSize(12);
      pdf.text(`COTIZACIÓN N°:   ${id}`, 300, 45);
      pdf.setFontSize(8);
      pdf.text(` ${fechaFormateada}`, 338, 62);
      pdf.setFontSize(10);
      pdf.text("FECHA:", 300, 62);
      pdf.text("MIGUEL GÓMEZ Y CÍA S.A.S", 25, 62);
      pdf.text("NIT: 890.900.137-1", 47, 74);
      pdf.setFontSize(8);
      pdf.text(`CLIENTE:    ${cliente?.NOMBREALIAS || ""}`, 12, 105);
      pdf.text(`NIT/CEDULA:    ${cliente?.CLIENTE || ""}`, 12, 118);
      pdf.text(`TEL:    ${cliente?.TELEFONO1 || ""}`, 300, 118);
      pdf.text(
        `VENDEDOR: ${
          cliente?.VENDEDOR
            ? cliente.VENDEDOR + " - " + (cliente.NOMVENDEDOR || "")
            : "No asignado"
        }`,
        410,
        118,
      );
      pdf.text(
        `MUNICIPIO:    ${cliente?.CIUDAD || ""}-${cliente?.DEPARTAMENTO || ""}`,
        12,
        131,
      );
      pdf.text(`DIRECCION:    ${cliente?.DIRECCION || ""}`, 12, 144);
      if (notas) pdf.text(`Observaciones:   ${notas}`, 12, 157);
    }

    encabezado();

    const result = autoTable(pdf, {
      head: [columnsParaPDF.map((c) => c.headerName)],
      body: dataToPrint,
      startY: 165,
      theme: "plain",
      columnStyles: {
        0: { cellWidth: "auto" },
        1: { cellWidth: 40, halign: "right" },
        2: { cellWidth: 40 },
        3: { cellWidth: "auto" },
        4: { cellWidth: 32, halign: "right" },
        5: { cellWidth: 32, halign: "right" },
        6: { cellWidth: 46, halign: "right" },
        7: { cellWidth: 55, halign: "right" },
        8: { cellWidth: 55, halign: "right" },
      },
      styles,
      tableWidth: pdf.internal.pageSize.width - 30,
      margin: { left: 12, right: 12 },
    });

    function agregarContenido() {
      pdf.setFontSize(9);
      pdf.setFont("Sora");
      const y = result?.finalY ?? pdf.lastAutoTable?.finalY ?? 165;

      const marginRight = 580;
      const marginLeft = 471;
      const textRight = (text, x, y) => {
        const width = pdf.getTextWidth(text);
        pdf.text(text, x - width, y);
      };
      pdf.text(`TOTAL ITEMS:    ${articulos?.length || 0}`, 370, y + 20);
      pdf.text(`SubTotal:`, marginLeft, y + 20);
      textRight(`${formatearMiles(subTotalRaw)}`, marginRight, y + 20);
      pdf.text(`Desc:`, marginLeft, y + 35);
      textRight(`${formatearMiles(descuentoTotal)}`, marginRight, y + 35);
      pdf.text(`IVA:`, marginLeft, y + 50);
      textRight(
        `${formatearMiles(ivaParaImprimir(ivaTotal, subTotalRaw, totalRaw))}`,
        marginRight,
        y + 50,
      );
      pdf.text(`Desc Finan:`, marginLeft, y + 65);
      textRight(
        `${formatearMiles(descuentoFinancieroValor)}`,
        marginRight,
        y + 65,
      );
      pdf.setFontSize(9);
      pdf.text(`TOTAL:`, marginLeft, y + 80);
      textRight(`${formatearMiles(totalRaw)}`, marginRight, y + 80);

      pdf.setFontSize(10);
      pdf.text(
        "Este documento constituye una propuesta comercial no vinculante. \nLos valores, condiciones y disponibilidad están sujetos a cambios \nsin previo aviso y dependiendo de las condiciones del mercado. \nAgradecemos su interés en nuestros productos y servicios.",
        14,
        y + 20,
      );
      pdf.text(
        `IMP: ${format(new Date(), "dd/MM/yyyy HH:mm:ss")}`,
        14,
        y + 107,
      );

      pdf.rect(12, y + 9, 452, 88);
      pdf.rect(469, y + 9, 125, 88);
    }

    const totalPages = pdf.internal.getNumberOfPages();
    for (let i = 1; i <= totalPages; i++) {
      pdf.setPage(i);
      const pageSize = pdf.internal.pageSize;
      const pageHeight = pageSize.height
        ? pageSize.height
        : pageSize.getHeight();
      const pageWidth = pageSize.width ? pageSize.width : pageSize.getWidth();
      pdf.setFontSize(8);
      pdf.setFont("Sora");
      pdf.text(`Página ${i} de ${totalPages}`, pageWidth - 80, pageHeight - 10);
    }

    agregarContenido();
    abrirPdf(pdf, `Cotización ${id ?? ""}`);
  };

  const handleEliminarCotizacion = (id) => {
    Swal.fire({
      title: "¿Estás seguro?",
      text: "Esta cotización será eliminada permanentemente.",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#1976d2",
      cancelButtonColor: "#d32f2f",
      confirmButtonText: "Sí, eliminar",
      cancelButtonText: "Cancelar",
      focusCancel: true,
    }).then((result) => {
      if (result.isConfirmed) {
        const nuevasCotizaciones = tablaCotizacion.filter((c) => c.ID !== id);
        setTablaCotizacion(nuevasCotizaciones);
        setCotizacionesFiltradas(nuevasCotizaciones);
        localStorage.setItem(
          "cotizaciones",
          JSON.stringify(nuevasCotizaciones),
        );
        Swal.fire({
          icon: "success",
          title: "¡Eliminado!",
          text: "La cotización ha sido eliminada.",
        });
      }
    });
  };

  return (
    <>
      <Banner />

      <Box className="container">
        <Box>
          <Grid
            container
            direction="column"
            sx={{ backgroundColor: "#ffffff", padding: 2 }}
          >
            <Grid
              container
              spacing={2}
              sx={{
                alignItems: "center",
                justifyContent: "space-between",
                mb: 2,
                width: "100%"
              }}>
              <Grid sx={{ flexGrow: 1 }}>
                <h2 style={{ margin: 0, overflow: "hidden" }}>
                  <strong>COTIZACIONES</strong>
                </h2>
              </Grid>

              <Grid sx={{ flexGrow: 1 }}>
                <Grid container spacing={2} sx={{
                  justifyContent: "flex-end"
                }}>
                  <Grid>
                    <Button
                      title="Actualizar tabla cotizaciones"
                      aria-label="Actualizar tabla cotizaciones"
                      variant="outlined"
                      fullWidth
                      sx={{
                        color: "#1976d2",
                        borderColor: "#1976d2",
                        "&:hover": {
                          backgroundColor: "#1976d222",
                          borderColor: "#115293",
                          color: "#115293",
                        },
                        whiteSpace: "normal",
                        wordBreak: "break-word",
                      }}
                    >
                      Actualizar
                    </Button>
                  </Grid>
                  <Grid>
                    <Button
                      title="Crear nueva cotización"
                      aria-label="Crear nueva cotización"
                      variant="outlined"
                      fullWidth
                      onClick={handleNuevaCotizacion}
                      sx={{
                        whiteSpace: "normal",
                        wordBreak: "break-word",
                      }}
                    >
                      Nuevo
                    </Button>
                  </Grid>
                  <Grid>
                    <BotonExcel datos={cotizacionesFiltradas} />
                  </Grid>
                </Grid>
              </Grid>

              <Grid sx={{ flexGrow: 1 }}>
                <TextField
                  label="Buscar..."
                  variant="outlined"
                  value={busqueda}
                  onChange={handleChange}
                  fullWidth
                  autoFocus
                  disabled={cargando}
                  inputRef={inputRef}
                  slotProps={{
                    input: {
                      endAdornment: busqueda && !cargando && (
                        <InputAdornment position="end">
                          <IconButton onClick={handleClear} edge="end">
                            <GridCloseIcon />
                          </IconButton>
                        </InputAdornment>
                      ),
                    }
                  }}
                />
              </Grid>
            </Grid>

            <Grid
              size={12}
              sx={{ flexGrow: 1, marginBottom: 2, width: "100%" }}
            >
              <Box
                sx={{
                  width: "100%",
                  height: "100%",
                }}
              >
                <DataGrid
                  rows={ordenarPorFechaDesc(cotizacionesFiltradas, "fecha_pedido")}
                  columns={columns}
                  localeText={esES.components.MuiDataGrid.defaultProps.localeText}
                  loading={cargando}
                  initialState={{
                    pagination: {
                      paginationModel: { page: 0, pageSize: 12 },
                    },
                  }}
                  pageSizeOptions={[12, 20, 30]}
                  onRowSelectionModelChange={(modelo, detalles) => handleSelection(idsSeleccion(modelo, detalles))}
                  slots={{
                    toolbar: GridToolbar,
                    noRowsOverlay: errorCarga
                      ? () => (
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
                        )
                      : undefined,
                  }}
                  rowSelectionModel={modeloSeleccion(selectedRows)}
                  getRowId={(row) => row.ID}
                  sx={{
                    "& .MuiDataGrid-columnHeaderTitle": {
                      fontWeight: "bold",
                    },
                  }}
                  showToolbar />
              </Box>
            </Grid>
          </Grid>
        </Box>
      </Box>
    </>
  );
};

export default Cotizaciones;
