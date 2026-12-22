"use client";

import { useEffect } from "react";
import { format } from "date-fns";
import { useAuth } from "@/context/authContext";
import { abrirPdf } from "@/app/utils/abrirPdf";
import { cargarPDF, precargarPDF } from "@/app/utils/cargarPDF";

// Código de barras del número de pedido. La librería se descarga al
// imprimir y el código se genera solo entonces (antes se generaba cada vez
// que la pantalla se redibujaba).
const generarCodigoBarras = async (texto) => {
  if (typeof window === "undefined" || !texto) return null;
  try {
    const { default: JsBarcode } = await import("jsbarcode");
    const canvas = document.createElement("canvas");
    JsBarcode(canvas, texto, {
      format: "CODE128",
      height: 30,
      fontSize: 30,
    });
    return canvas.toDataURL("image/png");
  } catch (error) {
    console.warn("No se pudo generar el código de barras:", error);
    return null;
  }
};

const useGenerarPDF = (
  clienteP = {},
  productosP = [],
  sumaSaldoTotalDESC = {},
  datosImpresion = []
) => {
  const { auth } = useAuth();
  // La librería del PDF se descarga por detrás al rato de abrir el pedido
  useEffect(() => precargarPDF(), []);
  // Fechas como en la impresión anterior: 18/12/2026 11:03:29 AM
  const FORMATO_FECHA = "dd/MM/yyyy hh:mm:ss a";

  const obtenerUsuario = () => {
    if (!auth) return "Usuario";
    const authData = typeof auth === "string" ? JSON.parse(auth) : auth;
    return authData?.PER_Nom || "Usuario";
  };

  const fechaPedidoFormateada = clienteP.FECHA_PEDIDO
    ? format(new Date(clienteP.FECHA_PEDIDO), FORMATO_FECHA)
    : "";
  const prepararDatosParaTabla = (datosPedido) => {
    if (!datosPedido || datosPedido.length === 0) {
      console.warn("No hay datos de impresión disponibles");
      return [];
    }

    return datosPedido.map((item) => {
      const productoCompleto = productosP.find(
        (prod) =>
          prod.ARTICULO === item.articulo || prod.ARTICULO === item.ARTICULO
      );

      return {
        ARTICULO: item.articulo || item.ARTICULO || "",
        DESCRIPCION:
          item.referencia ||
          item.DESCRIPCION ||
          productoCompleto?.DESCRIPCION ||
          "",
        UB: item.u_ubicacion || item.UB || "",
        LIN: item.linea || item.pedido_linea || item.LIN || "",
        CANT: item.cantdesp || item.CDesp || item.cantped || item.CPED || 0,
        DESP: "",
        Em: item.wEmpa || item.Em || productoCompleto?.Em || "",
        CHECK: "",
        PRECIO: item.precio_unitario || productoCompleto?.PRECIO || 0,
        CPed: item.cantped || productoCompleto?.CPed || 0,
        AFACT: item.cantped || productoCompleto?.AFACT || 0,
      };
    });
  };

  const generarPDF = async (datosImpresionOverride = datosImpresion) => {
    const datosPedido = Array.isArray(datosImpresionOverride)
      ? datosImpresionOverride
      : [];
    if (typeof window === "undefined") return;
    // Hora en que se imprime (no la de cuando se abrió la pantalla)
    const fecha = format(new Date(), FORMATO_FECHA);
    if (datosPedido.length === 0) {
      console.error("No hay datos de impresión para generar el PDF");
      alert(
        "No hay datos de impresión disponibles. Por favor, cargue los datos primero."
      );
      return;
    }

    let telefono = "";
    let usuario_credito = "";
    let nomvende = "";
    let fecha_hora_credito = "";
    let fecha_hora_credito_formatiada = "";
    let direcembarque = "";
    let RUBRO1 = "";
    let RUBRO2 = "";
    // Pedido original (P.ORI): al separar o pasar pendientes a un pedido
    // nuevo, el número del pedido del que salió queda en RUBRO3. El servicio
    // de impresión no lo trae, por eso se toma del encabezado del pedido.
    let RUBRO3 = String(clienteP?.RUBRO3 || "").trim();
    let pendiente = "";

    if (datosPedido.length > 0) {
      telefono = datosPedido[0].telefono1 || "";
      usuario_credito = datosPedido[0].usuario_credito || "";
      nomvende = datosPedido[0].nomvende || "";
      fecha_hora_credito = datosPedido[0].fecha_hora_credito || "";
      RUBRO1 = datosPedido[0].rubro1 || "";
      RUBRO2 = datosPedido[0].rubro2 || "";
      RUBRO3 = String(datosPedido[0].rubro3 || RUBRO3 || "").trim();
      direcembarque = datosPedido[0].direcembarque || "";
      pendiente = datosPedido[0].pendiente || "";

      if (fecha_hora_credito) {
        try {
          const fechaParseada = new Date(fecha_hora_credito);

          if (isNaN(fechaParseada.getTime())) {
            fecha_hora_credito_formatiada = fecha_hora_credito;
          } else {
            fecha_hora_credito_formatiada = format(
              fechaParseada,
              FORMATO_FECHA
            );
          }
        } catch (error) {
          fecha_hora_credito_formatiada = fecha_hora_credito;
        }
      }
    }

    const [{ jsPDF, autoTable }, codigoBarras] = await Promise.all([
      cargarPDF(),
      generarCodigoBarras(clienteP?.PEDIDO),
    ]);
    const pdf = new jsPDF("portrait", "pt", "letter");

    const columnsParaPDF = [
      { field: "ARTICULO", headerName: "CODIGO" },
      { field: "DESCRIPCION", headerName: "DESCRIPCION" },
      { field: "UB", headerName: "Ub." },
      { field: "LIN", headerName: "Lin." },
      { field: "CANT", headerName: "Cant", type: "number" },
      { field: "DESP", headerName: "Desp", type: "number" },
      { field: "Em", headerName: "EMPA", type: "number" },
      { field: "CHECK", headerName: "" },
    ];

    const pageWidth = pdf.internal.pageSize.getWidth();
    const margin = { left: 10, right: 12 };
    const tableWidth = pageWidth - margin.left - margin.right;

    const wCodigo = 62;
    const wDescripcion = 318;
    const wUb = 45;
    const wLin = 35;
    const wCant = 35;
    const wDesp = 35;
    const wEmpa = 40;
    const wCheck = 20;

    function formatearMilesYDecimales(valor) {
      if (valor === null || valor === undefined || valor === "") return "";
      const numero = Number(valor);
      return numero.toLocaleString("es-CO", {
        minimumFractionDigits: 0,
        maximumFractionDigits: 1,
      });
    }
    const datosParaImprimir = prepararDatosParaTabla(datosPedido);

    const dataToPrint = datosParaImprimir.map((row) => {
      return columnsParaPDF.map((column) => {
        let value;

        switch (column.field) {
          case "CANT":
            value = formatearMilesYDecimales(row[column.field] || 0);
            break;

          case "DESP":
            value = "";
            break;

          case "Em":
            value = row[column.field] || "";
            break;

          default:
            value =
              row[column.field] !== undefined && row[column.field] !== null
                ? String(row[column.field])
                : "";
        }
        return value;
      });
    });

    // Título en negrita y el dato en letra normal, uno al lado del otro
    const campo = (etiqueta, valor, x, y, tam = 10) => {
      pdf.setFontSize(tam);
      pdf.setFont("helvetica", "bold");
      pdf.text(etiqueta, x, y);
      const ancho = pdf.getTextWidth(etiqueta) + 4;
      pdf.setFont("helvetica", "normal");
      // Si el dato es muy largo, se achica la letra para que no se salga
      const texto = String(valor ?? "");
      const espacio = pageWidth - 14 - (x + ancho);
      let tamDato = tam;
      while (tamDato > 6 && pdf.getTextWidth(texto) > espacio) {
        tamDato -= 0.5;
        pdf.setFontSize(tamDato);
      }
      pdf.text(texto, x + ancho, y);
      pdf.setFontSize(tam);
      return x + ancho;
    };

    // Raya para llenar a mano (SEPARADO POR, HR INICIO, ...)
    const raya = (etiqueta, x, y, hasta) => {
      const desde = campo(etiqueta, "", x, y);
      pdf.setLineWidth(0.6);
      pdf.line(desde, y + 1, hasta, y + 1);
    };

    const lineaSeparadora = (y) => {
      pdf.setLineWidth(1);
      pdf.line(12, y, pageWidth - 14, y);
    };

    function encabezado() {
      if (codigoBarras) {
        pdf.addImage(codigoBarras, 200, 3, 160, 60);
      }
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(15);
      pdf.text("PREFACTURA", 12, 22);

      if (clienteP.IMPRESO === "S") {
        pdf.text("DUPLICADO", 12, 46);
        pdf.setLineWidth(0.8);
        pdf.line(12, 48, 12 + pdf.getTextWidth("DUPLICADO"), 48);
      }

      pdf.setFontSize(13);
      pdf.text("FACTURA N°", 420, 22);
      pdf.setLineWidth(0.6);
      pdf.line(420 + pdf.getTextWidth("FACTURA N° "), 23, pageWidth - 14, 23);
      campo("FECHA", "", 420, 46, 13);
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(10);
      pdf.text(`${fechaPedidoFormateada}`, pageWidth - 14, 46, { align: "right" });
      lineaSeparadora(58);

      campo("CLIENTE:", clienteP.NOMBRE_RAZON || "", 12, 74, 11);
      campo("NIT/CEDULA:", clienteP.CLIENTE || "", 12, 89);
      campo("DOC2:", RUBRO1, 290, 89);
      campo("P.ORI:", RUBRO3, 450, 89);
      campo(
        "CIUDAD PPAL:",
        `${clienteP.CIUDAD || ""}--${clienteP.DEPTO || ""}`,
        12,
        103
      );
      campo("TEL:", telefono, 290, 103);
      campo("D'UNA:", RUBRO2, 450, 103);
      campo("DIRECCION Y CIUDAD DE DESPACHO:", direcembarque, 12, 117);

      const observaciones = clienteP.OBSERVACIONES?.trim();
      if (observaciones) {
        campo("OBSERVACIONES:", observaciones, 12, 131);
      }

      if (pendiente) {
        pdf.setFont("helvetica", "bold");
        pdf.setFontSize(11);
        pdf.text(`${pendiente}`, 500, 131);
      }
    }

    encabezado();

    const result = autoTable(pdf, {
      head: [columnsParaPDF.map((c) => c.headerName)],
      body: dataToPrint,
      startY: clienteP.OBSERVACIONES?.trim() ? 138 : 126,
      theme: "plain",
      margin,
      tableWidth,
      styles: {
        font: "helvetica",
        fontStyle: "normal",
        fontSize: 9,
        cellPadding: { top: 3, right: 4, bottom: 3, left: 4 },
        lineColor: [200, 200, 200],
        lineWight: 0.1,
        overflow: "linebreak",
      },
      headStyles: {
        font: "helvetica",
        fontStyle: "bold",
        fontSize: 11,
      },
      columnStyles: {
        0: { cellWidth: wCodigo },
        1: { cellWidth: wDescripcion },
        2: { cellWidth: wUb },
        3: { cellWidth: wLin },
        4: { cellWidth: wCant, halign: "right" },
        5: { cellWidth: wDesp, halign: "center" },
        6: { cellWidth: wEmpa, halign: "right" },
        7: { cellWidth: wCheck },
      },
      didDrawCell: function (data) {
        if (data.column.index === 5 && data.section === "body") {
          const { x, y, width, height } = data.cell;
          const lineSpacing = 5;
          const lineCount = Math.floor(height / lineSpacing) - 1;

          for (let i = 1; i <= lineCount; i++) {
            const lineY = y + height / 2 + 3;
            data.doc.setDrawColor(0, 0, 0);
            data.doc.setLineWidth(0.5);
            data.doc.line(x + 2, lineY, x + width - 2, lineY);
          }
        }

        if (data.column.index === 7 && data.section === "body") {
          const { x, y, height } = data.cell;
          const boxSize = 14;
          const boxX = x + 10;
          const boxY = y + (height - boxSize) / 2 - 2;
          data.doc.setDrawColor(0);
          data.doc.rect(boxX, boxY, boxSize, boxSize);
        }
      },
    });

    function agregarContenido() {
      const y = result?.finalY ?? pdf.lastAutoTable?.finalY ?? 150;
      const y1 = y + 22;
      const y2 = y + 42;
      const y3 = y + 60;
      const y4 = y + 74;

      raya("SEPARADO POR:", 12, y1, 170);
      raya("HR INICIO:", 180, y1, 330);
      const num1 = datosPedido.length.toString();
      const xItems = campo("TOTAL ITEMS:", "", 345, y1);
      pdf.setFont("helvetica", "normal");
      pdf.text(num1, xItems + 4, y1);
      pdf.setLineWidth(0.6);
      pdf.line(xItems, y1 + 1, xItems + 8 + pdf.getTextWidth(num1), y1 + 1);

      const num2 =
        clienteP?.TOTAL_A_FACTURAR != null
          ? Math.round(clienteP.TOTAL_A_FACTURAR).toLocaleString("es-CO")
          : "";
      const xValor = campo("VALOR:", "", 455, y1);
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(11);
      pdf.text(num2, pageWidth - 14, y1, { align: "right" });
      pdf.line(xValor, y1 + 2, pageWidth - 14, y1 + 2);

      raya("REVISADO POR:", 12, y2, 170);
      raya("HR FIN:", 180, y2, 330);
      raya("DESPACHADO POR:", 345, y2, pageWidth - 14);

      campo(
        "VENDEDOR:",
        `${clienteP.VENDEDOR ?? ""} - ${nomvende}`,
        12,
        y3
      );
      campo("MODIFICADO POR:", clienteP.U_EDITADOPOR || "", 315, y3);
      campo("AUTORIZADO EN CARTERA POR:", usuario_credito, 12, y4);
      campo("FECHA AUTORIZADO:", fecha_hora_credito_formatiada, 315, y4);
      lineaSeparadora(y4 + 8);

      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(10);
      pdf.text(`${fecha}`, 12, y4 + 22);
      campo("IMPRESO POR:", obtenerUsuario().toUpperCase(), 315, y4 + 22);
    }

    const totalPages = pdf.internal.getNumberOfPages();
    for (let i = 1; i <= totalPages; i++) {
      pdf.setPage(i);
      const pageSize = pdf.internal.pageSize;
      const pageHeight = pageSize.height
        ? pageSize.height
        : pageSize.getHeight();
      const pageWidth = pageSize.width ? pageSize.width : pageSize.getWidth();
      pdf.setFontSize(9);
      pdf.setFont("helvetica", "bold");
      pdf.text(`Página ${i} de ${totalPages}`, pageWidth - 80, pageHeight - 10);
    }

    agregarContenido();
    abrirPdf(pdf, `Pedido ${clienteP?.PEDIDO || ""}`);
  };

  return { generarPDF };
};

export default useGenerarPDF;
