"use client";
import "jspdf-autotable";
import jsPDF from "jspdf";
// Letra de los PDF: sin esto salen en otra si se entra directo aquí
import "@/fonts/Sora-normal";
import autoTable from "jspdf-autotable";
import { useState, useRef, useEffect, useCallback } from "react";
import { useForm } from "@/app/hooks/useForm";
import Banner from "@/app/components/banner/Banner";
import generarFacturaDIAN from "@/app/components/facturasGrid/DIANfactura";
import {
  Box,
  Button,
  Typography,
  Paper,
  TextField,
  InputAdornment,
  IconButton,
  Stack,
} from "@mui/material";
import { GridCloseIcon } from "@mui/x-data-grid";
import Swal from "sweetalert2";
import { format } from "date-fns";
import { abrirPdf } from "@/app/utils/abrirPdf";
import PrintIcon from "@mui/icons-material/Print";

const noExiste = () => {
  Swal.fire({
    title: "Factura Solicitada No Existe!",
    text: "Por favor, intente nuevamente.",
    icon: "info",
    confirmButtonColor: "#00796b",
    focusConfirm: true,
    customClass: {
      container: "swal-top",
    },
  });
};

const errorCarga = (mensaje) => {
  Swal.fire({
    title: "❌ Error al cargar los datos",
    text:
      mensaje ||
      "No se pudieron cargar los datos. Por favor, revise su conexión e intente nuevamente.",
    icon: "error",
    confirmButtonColor: "#00796b",
    focusConfirm: true,
    customClass: {
      container: "swal-top",
    },
  });
};

const obtenerFactura = async (factura_, cliente) => {
  try {
    const query = cliente ? `?cliente=${encodeURIComponent(cliente)}` : "";
    const response = await fetch(
      `/internal-api/clientes/factura_electronica/${encodeURIComponent(factura_)}${query}`,
      { cache: "no-store" },
    );

    if (!response.ok) {
      throw new Error(`Error ${response.status}: ${response.statusText}`);
    }

    return await response.json();
  } catch (error) {
    console.warn("No se pudieron cargar los datos para el PDF:", error);
    throw error;
  }
};

// Función para extraer información del SELLOSAT
const extraerInfoSellosat = (sellosat) => {
  if (!sellosat) return {};

  const info = {};
  const lineas = sellosat.split("\n");

  lineas.forEach((linea) => {
    if (linea.includes(":")) {
      const partes = linea.split(":");
      const clave = partes[0].trim();
      const valor = partes.slice(1).join(":").trim();
      info[clave] = valor;
    }
  });

  return info;
};

// Función para calcular fecha de vencimiento
const calcularFechaVencimiento = (fechaExpedicion, diasNeto) => {
  if (!fechaExpedicion || !diasNeto) return null;

  try {
    const fecha = new Date(fechaExpedicion);
    fecha.setDate(fecha.getDate() + parseInt(diasNeto));
    return fecha;
  } catch (error) {
    console.error("Error calculando fecha de vencimiento:", error);
    return null;
  }
};

const Factura = () => {
  const [fac, setFac] = useState(null);
  const { form, changed, setForm } = useForm({});
  const [totales, setTotales] = useState({});
  const [productos, setProductos] = useState([]);
  const [fecha] = useState(format(new Date(), "dd/MM/yyyy HH:mm:ss"));
  const facturaInputRef = useRef(null);
  const [tipoPDF, setTipoPDF] = useState("");
  const [cargandoRemision, setCargandoRemision] = useState(false);
  const [cargandoDIAN, setCargandoDIAN] = useState(false);
  const autoPdfRef = useRef(false);
  const autoFacturaProcesadaRef = useRef(false);

  const limpiarFactura = () => {
    changed({ target: { name: "factura", value: "" } });
    setTimeout(() => {
      facturaInputRef.current?.focus();
    }, 0);
  };

  const buscarFactura = useCallback(async (tipo = "normal", numeroFactura, cliente) => {
    const factura_ = numeroFactura ?? form.factura;

    if (!factura_ || factura_.trim() === "") {
      Swal.fire({
        title: "Campo vacío",
        text: "Por favor, ingrese un número de factura",
        icon: "warning",
        confirmButtonColor: "#00796b",
      });
      return;
    }

    // Configurar estado de carga según el tipo
    if (tipo === "normal") {
      setCargandoRemision(true);
    } else if (tipo === "dian") {
      setCargandoDIAN(true);
    }

    try {
      const datos = await obtenerFactura(factura_, cliente);

      if (!datos || (Array.isArray(datos) && datos.length === 0)) {
        noExiste();
        // Limpiar ambos estados de carga
        setCargandoRemision(false);
        setCargandoDIAN(false);
        return;
      }

      if (!Array.isArray(datos)) {
        noExiste();
        // Limpiar ambos estados de carga
        setCargandoRemision(false);
        setCargandoDIAN(false);
        return;
      }

      // Tomar el primer registro para información general
      const primerRegistro = datos[0];
      setFac(primerRegistro);

      // Extraer información del SELLOSAT
      const infoSellosat = extraerInfoSellosat(primerRegistro.SELLOSAT);

      // Formatear valores numéricos
      const formatearEntero = (valor) => {
        if (valor === null || valor === undefined || valor === "") return 0;
        const num = parseFloat(valor) || 0;
        return Math.round(num);
      };

      const formatearPorcentaje = (valor) => {
        if (valor === null || valor === undefined || valor === "") return "0";
        const num = parseFloat(valor) || 0;
        return num.toLocaleString("es-ES", {
          minimumFractionDigits: 1,
          maximumFractionDigits: 1,
        });
      };

      const formatearMilesYDecimales = (valor) => {
        if (valor === null || valor === undefined || valor === "") return "";
        const numero = parseFloat(valor) || 0;
        return numero.toLocaleString("es-CO", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        });
      };

      const formatearMilesSinDecimales = (valor) => {
        if (valor === null || valor === undefined || valor === "") return "";
        const numero = parseFloat(valor) || 0;
        return numero.toLocaleString("es-CO", {
          minimumFractionDigits: 0,
          maximumFractionDigits: 0,
        });
      };

      const porcentajeDescuento = (producto) => {
        const bruto =
          (parseFloat(producto.CANTIDAD) || 0) *
          (parseFloat(producto.PRECIO_UNITARIO) || 0);
        const descuento = parseFloat(producto.DESC_TOT_LINEA) || 0;
        return bruto > 0
          ? (descuento / bruto) * 100
          : parseFloat(producto.PORDESC) || 0;
      };

      // Procesar productos
      const productosFiltrados = datos.map((producto) => {
        // Determinar unidad a mostrar
        let unidad = producto.UNIDAD_VENTA || producto.UNIDAD_ALMACEN || "UND";

        return {
          // Campos para la tabla
          ARTICULO: producto.ARTICULO || "",
          CANTIDAD: formatearMilesYDecimales(producto.CANTIDAD),
          UNIDAD_EMPAQUE: unidad,
          DESCRIPCION: producto.DESCRIPCION || "",
          PORCIVA: formatearPorcentaje(producto.ART_IMP_POR || "0"),
          PRECIO_UNITARIO: formatearMilesSinDecimales(producto.PRECIO_UNITARIO),
          PRECIO_TOTAL: formatearEntero(producto.PRECIO_TOTAL),
          TOTAL_IMPUESTO1: formatearEntero(producto.TOTAL_IMP1_LINE),
          DESC_TOT_LINEA: formatearEntero(producto.DESC_TOT_LINEA),

          // Todos los datos originales de la API para la factura DIAN
          ...producto,

          // %DTO: la API manda PORDESC vacío, se saca del valor del descuento
          // de la línea (igual que en la factura DIAN)
          PORDESC: formatearPorcentaje(porcentajeDescuento(producto)),
        };
      });

      setProductos(productosFiltrados);

      // Calcular totales usando los datos de la API
      const totalMercaderia = parseFloat(primerRegistro.TOTAL_MERCADERIA) || 0;
      const totalImpuesto = parseFloat(primerRegistro.TOTAL_IMPUESTO1) || 0;
      const totalFactura = parseFloat(primerRegistro.TOTAL_FACTURA) || 0;

      // Sumar descuentos por línea
      const descuentoTotal = datos.reduce((sum, prod) => {
        return sum + (parseFloat(prod.DESC_TOT_LINEA) || 0);
      }, 0);

      // Calcular bases de IVA desde la API
      const baseIva19 = datos.reduce((sum, prod) => {
        return sum + (parseFloat(prod.BASEIVA_19) || 0);
      }, 0);

      const baseIva5 = datos.reduce((sum, prod) => {
        return sum + (parseFloat(prod.BASEIVA_5) || 0);
      }, 0);

      const baseExenta = datos.reduce((sum, prod) => {
        return sum + (parseFloat(prod.BASEIVA_0) || 0);
      }, 0);

      // Calcular descuentos generales de la factura
      const descuento1 = parseFloat(primerRegistro.MONTO_DESCUENTO1) || 0;
      const descuento2 = parseFloat(primerRegistro.MONTO_DESCUENTO2) || 0;
      const totalDescGeneral = descuento1 + descuento2;

      // Calcular subtotal base (neto)
      const subtotalBase = totalMercaderia - totalDescGeneral;

      setTotales({
        // Totales generales
        totalMercaderia: Math.round(totalMercaderia),
        totalImpuesto: Math.round(totalImpuesto),
        totalFactura: Math.round(totalFactura),
        descuentoTotal: Math.round(descuentoTotal),
        totalDescGeneral: Math.round(totalDescGeneral),
        subtotalBase: Math.round(subtotalBase),

        // Bases de IVA
        baseIva19: Math.round(baseIva19),
        baseIva5: Math.round(baseIva5),
        baseExenta: Math.round(baseExenta),

        // Para compatibilidad
        sumatotal: Math.round(totalMercaderia).toLocaleString("es-CO", { useGrouping: "always" }),
        descuento: Math.round(descuentoTotal).toLocaleString("es-CO", { useGrouping: "always" }),
        impuesto: Math.round(totalImpuesto).toLocaleString("es-CO", { useGrouping: "always" }),
        totalConImpuesto: Math.round(totalFactura).toLocaleString("es-CO", { useGrouping: "always" }),

        // Información del SELLOSAT
        infoSellosat: infoSellosat,
      });

      setTipoPDF(tipo);
    } catch (error) {
      console.warn("No se pudo generar el PDF de la factura:", error);
      errorCarga(error.message);
      // Limpiar ambos estados de carga en caso de error
      setCargandoRemision(false);
      setCargandoDIAN(false);
    }
  }, [form.factura]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const facturaAutomatica = params.get("factura")?.trim();
    const tipo = params.get("tipo") || "normal";
    let cliente = params.get("cliente")?.trim();

    if (!cliente) {
      try {
        const clienteGuardado = JSON.parse(
          localStorage.getItem("clienteTemp") || "null",
        );
        const datosCliente = Array.isArray(clienteGuardado)
          ? clienteGuardado[0]
          : clienteGuardado;
        cliente = datosCliente?.CLIENTE?.toString().trim() || "";
      } catch {
        cliente = "";
      }
    }

    if (
      !facturaAutomatica ||
      params.get("auto") !== "1" ||
      !["normal", "dian"].includes(tipo) ||
      autoFacturaProcesadaRef.current
    ) {
      return;
    }

    autoFacturaProcesadaRef.current = true;
    autoPdfRef.current = true;
    setForm((prev) => ({ ...prev, factura: facturaAutomatica }));
    void buscarFactura(tipo, facturaAutomatica, cliente);
  }, [buscarFactura, setForm]);

  useEffect(() => {
    if (fac && productos.length > 0 && tipoPDF) {
      // Crear objeto cliente con TODOS los datos de la API
      const clienteCompleto = {
        // Información básica del cliente
        NOMBRE: fac.NOMBRE || "",
        ALIAS: fac.ALIAS || "",
        NOMBREALIAS: fac.NOMBRE || fac.ALIAS || "Cliente",
        CLIENTE: fac.CONTRIBUYENTE || fac.COD_CLIE || "",
        CONTRIBUYENTE: fac.CONTRIBUYENTE || "",
        COD_CLIE: fac.COD_CLIE || "",
        NIT_RECEPTOR: fac.NIT_RECEPTOR || "",

        // Información de contacto
        TELEFONO1: fac.TEL1 || "",
        DIRECCION: fac.DIRECCION || fac.DIR_FAC || "",
        DIR_EMBAR: fac.DIR_EMBAR || "",
        CIUDAD: fac.CIUDAD || "",
        DEPARTAMENTO: fac.DEPARTAMENTO || "",
        CIUDEPT: fac.CIUDEPT || "",

        // Información comercial
        VENDEDOR: fac.VENDEDOR || "",
        NOM_VEN: fac.NOM_VEN || "",
        VEND_COD_NOM: `${fac.VENDEDOR || ""} - ${fac.NOM_VEN || ""}`.trim(),

        // Información de pago
        FORMA_PAGO: fac.FORMA_PAGO || "CONTADO",
        CONDICION_PAGO: fac.CONDICION_PAGO || "",
        DIAS_NETO: fac.DIAS_NETO || 0,
      };

      // Calcular fecha de vencimiento
      const fechaVencimiento = calcularFechaVencimiento(
        fac.FECHA,
        fac.DIAS_NETO
      );

      // Agregar información adicional al objeto fac
      const facConInfo = {
        ...fac,
        // Información del SELLOSAT
        SELLOSAT: fac.SELLOSAT || "",
        FECHATIMBRADO: fac.FECHATIMBRADO,
        RESOLUCION: fac.RESOLUCION || "",
        RES_VL_INI: fac.RES_VL_INI || "",
        RES_VL_MAX: fac.RES_VL_MAX || "",
        RES_PREFIJO: fac.RES_PREFIJO || "",

        // Información fiscal
        NIT_EMISOR: fac.NIT_EMISOR || "890900137",
        CUFE: fac.SELLOSAT ? extraerInfoSellosat(fac.SELLOSAT).CUFE : null,

        // Información de fechas
        FECHA_DESPACHO: fac.FECHA,
        FECHA_VENCIMIENTO: fechaVencimiento,

        // Información comercial
        FORN: fac.FORMA_PAGO || "CONTADO", // Alias para compatibilidad
        RUBRO1: fac.RUBRO1 || "",
        OBSERVACIONES: fac.OBSERVACIONES || "",
        ORDEN_COMPRA: fac.ORDEN_COMPRA || "",

        // Totales
        TOTAL_MERCADO: fac.TOTAL_MERCADERIA,
        TotalDescGeneral: (
          parseFloat(fac.MONTO_DESCUENTO1 || 0) +
          parseFloat(fac.MONTO_DESCUENTO2 || 0)
        ).toString(),
        SUBTOTAL_BASE: (
          parseFloat(fac.TOTAL_MERCADERIA || 0) -
          (parseFloat(fac.MONTO_DESCUENTO1 || 0) +
            parseFloat(fac.MONTO_DESCUENTO2 || 0))
        ).toString(),
      };

      const abrirEnEstaPestana = autoPdfRef.current;
      autoPdfRef.current = false;

      if (tipoPDF === "normal") {
        generarPDF(clienteCompleto, facConInfo, abrirEnEstaPestana);
      } else if (tipoPDF === "dian") {
        generarFacturaDIAN(
          facConInfo,
          productos,
          totales,
          clienteCompleto,
          abrirEnEstaPestana,
        );
      }

      // Limpiar estados
      setFac(null);
      setProductos([]);
      setTipoPDF("");
      // Limpiar ambos estados de carga
      setCargandoRemision(false);
      setCargandoDIAN(false);
    }
  }, [fac, productos, tipoPDF]);

  // FUNCIÓN GENERARPDF CON BORDES SUAVES
  const generarPDF = (clienteDatos, facInfo, abrirEnEstaPestana = false) => {
    const pdf = new jsPDF("portrait", "pt", "letter");

    // ESTABLECER FUENTE SORA AL INICIO
    pdf.setFont("Sora");

    // Usar facInfo que viene del useEffect
    const fechaFormateada = facInfo.FECHA_DESPACHO
      ? format(new Date(facInfo.FECHA_DESPACHO), "dd/MM/yyyy HH:mm:ss")
      : "";

    const columnsParaPDF = [
      { field: "ARTICULO", headerName: "CODIGO" },
      { field: "CANTIDAD", headerName: "CANT" },
      { field: "UNIDAD_EMPAQUE", headerName: "UND" },
      { field: "DESCRIPCION", headerName: "DESCRIPCIÓN" },
      { field: "PORCIVA", headerName: "%IVA" },
      { field: "PORDESC", headerName: "%DTO" },
      { field: "PRECIO_UNITARIO", headerName: "V. UNIT" },
      { field: "PRECIO_TOTAL", headerName: "TOTAL" },
    ];

    // ESTILOS COMPRIMIDOS - BORDES GRISES SUAVES
    const styles = {
      theme: "grid",
      tableWidth: "auto",
      lineColor: [200, 200, 200], // GRIS CLARO
      lineWidth: 0.1,
      font: "Sora",
      fontStyle: "normal",
      textColor: [0, 0, 0],
      fontSize: 6,
      cellPadding: 2,
      lineHeight: 1.2,
      halign: "left",
      valign: "middle",
    };

    const dataToPrint = productos.map((row) => {
      const rowData = [];
      columnsParaPDF.forEach((column) => {
        let value = row[column.field];

        if (column.field === "CANTIDAD") {
          // REMOVER DECIMALES PARA CANTIDAD
          const num = parseFloat(value) || 0;
          value = Math.round(num).toString();
        } else if (
          column.field === "PRECIO_UNITARIO" ||
          column.field === "PRECIO_TOTAL"
        ) {
          const precioRedondeado = Number(value).toFixed(0);
          value = parseFloat(precioRedondeado).toLocaleString("es-CO", { useGrouping: "always" });
        }
        rowData.push(value);
      });
      return rowData;
    });

    // PROPORCIONES DE LA IMAGEN DEL LOGO EN LA FACTURA
    const width = 70;
    const originalWidth = 200;
    const originalHeight = 115;
    const ratio = originalHeight / originalWidth;
    const height = width * ratio;

    function encabezado() {
      // FORZAR FUENTE SORA EN TODO EL ENCABEZADO
      pdf.setFont("Sora");

      pdf.setFontSize(8);
      pdf.text(
        "Calle 100 Sur #45-345, Bodega 105, La Estrella - Antioquia. Tel: (604) 604 3380 - 320 350 9705",
        115,
        17
      );

      // LÍNEA QUE VA HASTA EL EXTREMO DERECHO
      pdf.setDrawColor(0, 0, 0);
      pdf.setLineWidth(0.5);
      pdf.line(8, 20, 590, 20); // Desde x=8 hasta x=590 (casi el borde derecho)

      pdf.addImage("/logo3_factura.png", "PNG", 59, 20, width, height);

      pdf.setFontSize(12);
      pdf.text(`REMISIÓN N°:   ${facInfo.FACTURA}`, 350, 45);

      pdf.setFontSize(8);
      pdf.text(` ${fechaFormateada}`, 388, 62);

      pdf.setFontSize(9);
      pdf.text("FECHA:", 350, 62);
      pdf.text("MIGUEL GÓMEZ Y CÍA S.A.S", 25, 62);
      pdf.text("NIT: 890.900.137-1", 47, 74);

      pdf.setFontSize(8);
      pdf.text(`CLIENTE:    ${clienteDatos?.NOMBREALIAS || ""}`, 12, 105);
      pdf.text(`NIT/CEDULA:    ${clienteDatos?.CLIENTE || ""}`, 12, 118);
      pdf.text(`TEL:    ${clienteDatos?.TELEFONO1 || "N/D"}`, 300, 118);
      pdf.text(`VENDEDOR:    ${clienteDatos?.VENDEDOR || ""}`, 440, 118);
      pdf.text(
        `MUNICIPIO:    ${clienteDatos?.CIUDAD || ""}-${
          clienteDatos?.DEPARTAMENTO || ""
        }`,
        12,
        131
      );
      pdf.text(`PEDIDO:    ${facInfo.PEDIDO || ""}`, 300, 131);
      pdf.text(`CREADO:    ${facInfo.CreatedBy || ""}`, 440, 131);
      pdf.text(`DIRECCION:    ${clienteDatos?.DIRECCION || "N/D"}`, 12, 144);
      pdf.text(`NOTA:   ${facInfo.OBSERVACIONES || ""}`, 12, 157);
    }

    encabezado();

    // ANCHO TOTAL DE LA PÁGINA (612 puntos para tamaño letter)
    const pageWidth = 612; // Ancho de página letter en puntos
    const leftMargin = 12;
    const rightMargin = 12;
    const tableWidth = pageWidth - leftMargin - rightMargin; // 612 - 12 - 12 = 588

    // DEFINIR ANCHOS DE COLUMNAS BASADOS EN LA IMAGEN
    const columnWidths = [45, 30, 35, 270, 30, 30, 45, 55];

    // Distribuir el espacio sobrante en la columna DESCRIPCIÓN
    columnWidths[3] = 270 + (588 - columnWidths.reduce((a, b) => a + b, 0));

    // TABLA COMPRIMIDA - BORDES SUAVES
    const result = autoTable(pdf, {
      head: [columnsParaPDF.map((column) => column.headerName)],
      body: dataToPrint,
      startY: 165,
      theme: "grid",
      headStyles: {
        fillColor: [240, 240, 240],
        textColor: [0, 0, 0],
        fontStyle: "bold",
        fontSize: 8,
        font: "Sora",
        cellPadding: 1,
        lineWidth: 0.1,
        lineColor: [200, 200, 200], // BORDES GRISES SUAVES
      },
      bodyStyles: {
        fontSize: 8,
        font: "Sora",
        cellPadding: 1,
        lineWidth: 0.1,
        textColor: [0, 0, 0],
        lineColor: [200, 200, 200], // BORDES GRISES SUAVES
      },
      columnStyles: {
        0: {
          cellWidth: columnWidths[0],
          halign: "left",
          lineColor: [200, 200, 200],
        },
        1: {
          cellWidth: columnWidths[1],
          halign: "right",
          lineColor: [200, 200, 200],
        },
        2: {
          cellWidth: columnWidths[2],
          halign: "center",
          lineColor: [200, 200, 200],
        },
        3: {
          cellWidth: columnWidths[3],
          halign: "left",
          cellPadding: 2,
          lineColor: [200, 200, 200],
        },
        4: {
          cellWidth: columnWidths[4],
          halign: "right",
          lineColor: [200, 200, 200],
        },
        5: {
          cellWidth: columnWidths[5],
          halign: "right",
          lineColor: [200, 200, 200],
        },
        6: {
          cellWidth: columnWidths[6],
          halign: "right",
          lineColor: [200, 200, 200],
        },
        7: {
          cellWidth: columnWidths[7],
          halign: "right",
          lineColor: [200, 200, 200],
        },
      },
      styles: styles,
      tableWidth: tableWidth,
      // Abajo queda el espacio de "Página X de Y" para que la tabla no lo tape
      margin: { left: leftMargin, right: rightMargin, top: 0, bottom: 18 },
      tableLineWidth: 0.1, // LÍNEAS DELGADAS
      tableLineColor: [200, 200, 200], // BORDES GRISES SUAVES
      showHead: "everyPage",
      showFoot: "never",
    });

    function agregarContenido() {
      // FORZAR FUENTE SORA
      pdf.setFont("Sora");

      pdf.setFontSize(8);
      let y = result?.finalY ?? pdf.lastAutoTable?.finalY ?? 165;

      // Si el cuadro de totales y firma no cabe en la hoja, va en la siguiente
      // (el cuadro termina en y + 89)
      if (y + 89 > pdf.internal.pageSize.getHeight() - 18) {
        pdf.addPage();
        y = 12;
      }

      // Ajustar las posiciones X para alinearlas con la tabla
      const rightSectionX = leftMargin + tableWidth - 125; // 12 + 588 - 125 = 475
      const totalLabelX = rightSectionX - 70; // Para "TOTAL ITEMS"

      pdf.text(`TOTAL ITEMS: ${productos.length}`, totalLabelX, y + 15);

      // Etiquetas a la izquierda y valores alineados a la derecha del cuadro,
      // uno debajo del otro (con espacios no cuadraban: la letra Sora no
      // tiene todas las letras del mismo ancho).
      // El descuento no va aquí: el SubTotal ya lo tiene restado (el de cada
      // producto sale en %DTO), así SubTotal + IVA = TOTAL
      const etiquetaX = rightSectionX + 10;
      const valorX = rightSectionX + 125 - 8;
      const filaTotal = (etiqueta, valor, filaY) => {
        pdf.text(etiqueta, etiquetaX, filaY);
        pdf.text(String(valor), valorX, filaY, { align: "right" });
      };
      filaTotal(
        "SubTotal:",
        Math.round(totales.totalMercaderia || 0).toLocaleString("es-CO", { useGrouping: "always" }),
        y + 15
      );
      filaTotal("IVA:", totales.impuesto || "0", y + 30);
      pdf.setFontSize(10);
      filaTotal("TOTAL:", totales.totalConImpuesto || "0", y + 46);
      pdf.setFontSize(8);

      pdf.setFontSize(9);
      pdf.text(
        "ACEPTO este documento y declaro haber recibido real y \nmaterialmente los articulos arriba descritos ",
        14,
        y + 15
      );

      pdf.text(`FECHA RECIBIDO_____________`, 280, y + 60);
      pdf.text(`FIRMA Y SELLO`, 14, y + 75);
      pdf.text(`HORA:_____:_____`, 280, y + 70);

      pdf.setFontSize(7);
      pdf.text(`IMP: ${fecha}`, 14, y + 95);

      // Rectángulos que van hasta el extremo derecho
      const leftRectWidth = tableWidth - 125; // 588 - 125 = 463
      pdf.rect(leftMargin, y + 7, leftRectWidth, 82);
      pdf.rect(rightSectionX, y + 7, 125, 82);
    }

    agregarContenido();

    const totalPages = pdf.internal.getNumberOfPages();
    for (let i = 1; i <= totalPages; i++) {
      pdf.setPage(i);
      const pageSize = pdf.internal.pageSize;
      const pageHeight = pageSize.height
        ? pageSize.height
        : pageSize.getHeight();
      const pageWidth = pageSize.width ? pageSize.width : pageSize.getWidth();
      pdf.setFontSize(7);
      pdf.setFont("Sora");
      pdf.text(`Página ${i} de ${totalPages}`, pageWidth - 80, pageHeight - 10);
    }

    abrirPdf(pdf, `Remisión ${facInfo.FACTURA || ""}`, { enEstaPestana: abrirEnEstaPestana });
  };

  return (
    <>
      <Banner />

      <Box className="container">
        <Box
          sx={{
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            mx: 2,
            my: 8,
            py: 2,
          }}
        >
          <Paper
            sx={{
              marginTop: 8,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              bgcolor: "#eeeeee",
              boxShadow: 4,
              px: 2,
              py: 2,
            }}
          >
            <Box sx={{ width: "100%", maxWidth: 400 }}>
              <Typography
                component="h1"
                variant="h5"
              >
                Digite el número de la Factura
              </Typography>

              <Box
                component="form"
                noValidate
                sx={{ mt: 2 }}
              >
                <TextField
                  required
                  fullWidth
                  id="factura"
                  name="factura"
                  autoComplete="factura"
                  autoFocus
                  value={form.factura || ""}
                  onChange={changed}
                  inputRef={facturaInputRef}
                  placeholder="digite una factura"
                  slotProps={{
                    input: {
                      endAdornment: form.factura && (
                        <InputAdornment position="end">
                          <IconButton
                            aria-label="Limpiar campo de factura"
                            onClick={limpiarFactura}
                            edge="end"
                          >
                            <GridCloseIcon />
                          </IconButton>
                        </InputAdornment>
                      ),
                    }
                  }}
                />

                <Stack
                  direction="row"
                  spacing={2}
                  sx={{ mt: 2 }}
                >
                  <Button
                    title="Generar pdf factura"
                    aria-label="Generar pdf factura"
                    type="button"
                    fullWidth
                    variant="contained"
                    startIcon={<PrintIcon />}
                    onClick={() => buscarFactura("normal")}
                    disabled={cargandoRemision}
                  >
                    {cargandoRemision ? "Buscando..." : "Imprimir Remision"}
                  </Button>
                </Stack>
                <Stack
                  direction="row"
                  spacing={2}
                  sx={{ mt: 2 }}
                >
                  <Button
                    title="Generar pdf DIAN"
                    aria-label="Generar pdf DIAN"
                    type="button"
                    fullWidth
                    variant="contained"
                    startIcon={<PrintIcon />}
                    onClick={() => buscarFactura("dian")}
                    disabled={cargandoDIAN}
                  >
                    {cargandoDIAN ? "Generando..." : "Imprimir DIAN"}
                  </Button>
                </Stack>
              </Box>
            </Box>
          </Paper>
        </Box>
      </Box>
    </>
  );
};

export default Factura;
