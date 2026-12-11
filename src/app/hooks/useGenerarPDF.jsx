"use client";

import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import { useState } from "react";
import JsBarcode from "jsbarcode";
import { format } from "date-fns";
import "../../fonts/Sora-normal";
import { useAuth } from "@/context/authContext";
import { abrirPdf } from "@/app/utils/abrirPdf";

const generarCodigoBarras = (texto) => {
  if (typeof window !== "undefined") {
    const canvas = document.createElement("canvas");
    JsBarcode(canvas, texto, {
      format: "CODE128",
      height: 30,
      fontSize: 30,
    });
    return canvas.toDataURL("image/png");
  }
  return null;
};

const useGenerarPDF = (
  clienteP = {},
  productosP = [],
  sumaSaldoTotalDESC = {},
  datosImpresion = []
) => {
  const { auth } = useAuth();
  const codigoBarras = generarCodigoBarras(clienteP?.PEDIDO);
  const [fecha] = useState(format(new Date(), "dd/MM/yyyy hh:mm:ss")); // <-- CAMBIO: HH → hh

  const obtenerUsuario = () => {
    if (!auth) return "Usuario";
    const authData = typeof auth === "string" ? JSON.parse(auth) : auth;
    return authData?.PER_Nom || "Usuario";
  };

  const fechaPedidoFormateada = clienteP.FECHA_PEDIDO
    ? format(new Date(clienteP.FECHA_PEDIDO), "dd/MM/yyyy hh:mm:ss") // <-- CAMBIO: HH → hh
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

  const generarPDF = (datosImpresionOverride = datosImpresion) => {
    const datosPedido = Array.isArray(datosImpresionOverride)
      ? datosImpresionOverride
      : [];
    if (typeof window === "undefined") return;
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
              "dd/MM/yyyy hh:mm:ss"
            );
          }
        } catch (error) {
          fecha_hora_credito_formatiada = fecha_hora_credito;
        }
      }
    }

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

    const wCodigo = 55;
    const wDescripcion = 320;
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

    function encabezado() {
      pdf.setFontSize(20);
      if (codigoBarras) {
        pdf.addImage(codigoBarras, 200, 3, 160, 60);
      }
      pdf.setFont("Sora");
      pdf.setFontSize(13);
      pdf.text("PREFACTURA", 12, 20);

      if (clienteP.IMPRESO === "S") {
        pdf.text("DUPLICADO", 12, 45);
        const text = "DUPLICADO";
        const textWidth =
          (pdf.getStringUnitWidth(text) * pdf.internal.getFontSize()) /
          pdf.internal.scaleFactor;
        pdf.setLineWidth(0.5);
        pdf.line(12, 47, 12 + textWidth, 47);
      }

      pdf.setFontSize(13);
      pdf.text("FACTURA N°__________", 438, 20);
      pdf.setFontSize(9);
      pdf.text(`${fechaPedidoFormateada}`, 494, 45);
      pdf.setFontSize(13);
      pdf.text("FECHA:", 438, 45);
      pdf.text(
        "______________________________________________________________________________",
        12,
        60
      );

      pdf.setFontSize(9);
      pdf.text(`CLIENTE:  ${clienteP.NOMBRE_RAZON || ""}`, 12, 75);
      pdf.text(`NIT/CEDULA:  ${clienteP.CLIENTE || ""}`, 12, 89);

      pdf.setFontSize(8);
      pdf.text(`DOC2:  ${RUBRO1}`, 290, 89);
      pdf.text(`P.ORI:  ${RUBRO3}`, 450, 89);
      pdf.text(
        `CIUDAD PPAL:  ${clienteP.CIUDAD || ""}--${clienteP.DEPTO || ""}`,
        12,
        103
      );
      pdf.text(`TEL:  ${telefono}`, 290, 103);
      pdf.text(`D'UNA:  ${RUBRO2}`, 450, 103);
      pdf.setFontSize(9);
      pdf.text(`DIRECCION Y CIUDAD DE DESPACHO:  ${direcembarque}`, 12, 117);
      const observaciones = clienteP.OBSERVACIONES?.trim();
      const yObservaciones = 130;

      if (observaciones && observaciones !== "") {
        pdf.text(`OBSERVACIONES:  ${observaciones}`, 12, yObservaciones);
      }

      pdf.setFontSize(10);
      pdf.text(`${pendiente}`, 500, 120);
    }

    encabezado();

    const result = autoTable(pdf, {
      head: [columnsParaPDF.map((c) => c.headerName)],
      body: dataToPrint,
      startY: 135,
      theme: "plain",
      margin,
      tableWidth,
      styles: {
        font: "Sora",
        fontStyle: "normal",
        fontSize: 7,
        cellPadding: { top: 3, right: 4, bottom: 3, left: 4 },
        lineColor: [200, 200, 200],
        lineWight: 0.1,
        overflow: "linebreak",
      },
      headStyles: {
        fontSize: 10,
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
      pdf.setFontSize(9);
      const yPos = y + 20;
      const calc = (t) =>
        (pdf.getStringUnitWidth(t) * 12) / pdf.internal.scaleFactor;
      const num1 = datosPedido.length.toString();
      pdf.text(`TOTAL ITEMS: ${num1}`, 349, yPos);
      pdf.line(
        325 + calc("TOTAL ITEMS: "),
        yPos + 2,
        330 + calc(`TOTAL ITEMS: ${num1}`),
        yPos + 2
      );
      const num2 =
        clienteP?.TOTAL_A_FACTURAR != null
          ? Math.round(clienteP.TOTAL_A_FACTURAR).toLocaleString("es-CO")
          : "";
      pdf.text(`VALOR: ${num2}`, 454, yPos);
      pdf.line(
        442 + calc("VALOR: "),
        yPos + 2,
        430 + calc(`VALOR: ${num2}`),
        yPos + 2
      );

      pdf.setFontSize(9);
      pdf.text("SEPARADO POR:_________________", 12, y + 20);
      pdf.text("HR INICIO:_________________", 180, y + 20);
      pdf.text("REVISADO POR:__________________", 12, y + 39);
      pdf.text("HR FIN:____________________", 180, y + 39);
      pdf.text("DESPACHADO POR:______________________________", 349, y + 39);
      pdf.text(`VENDEDOR:  ${clienteP.VENDEDOR} - ${nomvende}`, 12, y + 55);
      pdf.text(`MODIFICADO POR:  ${clienteP.U_EDITADOPOR || ""}`, 315, y + 55);
      pdf.text(`AUTORIZADO EN CARTERA POR: ${usuario_credito}`, 12, y + 67);
      pdf.text(
        `FECHA AUTORIZADO:  ${fecha_hora_credito_formatiada} `,
        315,
        y + 67
      );
      pdf.setFontSize(13);
      pdf.text(
        "______________________________________________________________________________",
        12,
        y + 71
      );
      pdf.setFontSize(9);
      pdf.text(`${fecha}`, 12, y + 84);
      pdf.text(`IMPRESO POR:  ${obtenerUsuario()}`, 315, y + 84);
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
    abrirPdf(pdf, `Pedido ${clienteP?.PEDIDO || ""}`);
  };

  return { generarPDF };
};

export default useGenerarPDF;
