"use client";

import jsPDF from "jspdf";
// Letra de los PDF: sin esto salen en otra si se entra directo aquí
import "@/fonts/Sora-normal";
import { format } from "date-fns";
import JsBarcode from "jsbarcode";
import QRCode from "qrcode";
import { abrirPdf } from "@/app/utils/abrirPdf";

const generarFacturaDIAN = async (
  fac,
  productos,
  totales,
  clienteDatos,
  abrirEnEstaPestana = false,
) => {
  const pdf = new jsPDF("portrait", "pt", "letter");
  // Helvetica: fuente estándar de PDF (normal y negrita, con tildes y ñ).
  // No usar "Sora": es una fuente variable que jsPDF incrusta mal y el PDF
  // se ve dañado; además no existe en negrita.
  const FUENTE = "helvetica";
  pdf.setFont(FUENTE, "normal");

  // Generar código de barras - MODIFICADO
  const generarCodigoBarras = () => {
    try {
      // Función para procesar el NIT según las condiciones
      const procesarNITParaCodigoBarras = (nitReceptor) => {
        // 1. Remover cualquier caracter que no sea número
        const soloNumeros = nitReceptor
          ? nitReceptor.toString().replace(/\D/g, "")
          : "";

        // 2. Tomar solo los primeros 12 dígitos (si hay más)
        const primeros12Digitos = soloNumeros.substring(0, 12);

        // 3. Rellenar con ceros a la izquierda hasta completar 12 caracteres
        const nitCompleto = primeros12Digitos.padStart(12, "0");

        // 4. Construir el código completo
        return `(415)7709998067837(8020)${nitCompleto}`;
      };

      const textoCodigoBarras = procesarNITParaCodigoBarras(fac.NIT_RECEPTOR);

      const canvas = document.createElement("canvas");
      JsBarcode(canvas, textoCodigoBarras, {
        format: "CODE128",
        width: 2,
        height: 50,
        displayValue: false,
        background: "#ffffff",
        lineColor: "#000000",
        margin: 5,
      });
      return {
        dataURL: canvas.toDataURL("image/png"),
        texto: textoCodigoBarras,
      };
    } catch (error) {
      console.error("Error generando código de barras:", error);
      return null;
    }
  };

  // Enlace de validación DIAN a partir del SELLOSAT (CUFE)
  const obtenerEnlaceQR = () => {
    const sello = String(fac.SELLOSAT || "");
    const enlace = sello.match(/https?:\/\/catalogo-vpfe\.dian\.gov\.co\/\S+/i)?.[0];
    if (enlace) return enlace;
    const cufe = sello.match(/documentkey=([0-9a-f]{40,})/i)?.[1] || sello.match(/\b[0-9a-f]{96}\b/i)?.[0];
    if (cufe) return `https://catalogo-vpfe.dian.gov.co/document/searchqr?documentkey=${cufe}`;
    return sello; // último recurso: el texto completo
  };

  // Extraer información de la factura
  // Cambiamos la llamada a generarCodigoBarras, ahora no recibe parámetro
  const resultadoCodigoBarras = generarCodigoBarras();
  const barcodeDataURL = resultadoCodigoBarras?.dataURL || null;
  const textoCodigoBarras =
    resultadoCodigoBarras?.texto || "(415)7709998067837(8020)000000000000";

  // Usar valores de la API
  const subtotal = parseFloat(fac.TOTAL_MERCADERIA) || 0;
  const iva = parseFloat(fac.TOTAL_IMPUESTO1) || 0;
  const total = parseFloat(fac.TOTAL_FACTURA) || 0;
  const neto = subtotal;

  // Proporción del logo (200 x 115 px)
  const ratio = 115 / 200;

  let qrModulos = null; // matriz del QR (se calcula una sola vez)

  async function encabezado() {
    pdf.addImage("/logo3_factura.png", "PNG", 20, 22, 118, 118 * ratio);

    pdf.setFontSize(9);
    pdf.setFont(FUENTE, "bold");
    pdf.text("MIGUEL GOMEZ Y CIA S.A.S", 150, 30);
    pdf.setFont(FUENTE, "normal");
    pdf.setFontSize(8);
    pdf.text(`NIT: ${fac.NIT_EMISOR || "890900137"}-1`, 150, 40);
    pdf.text("Tel (4)6043380 - 3203509705", 150, 55);
    pdf.text("Calle 100 sur No. 45-345", 150, 64);
    pdf.text("Parque logístico Quality Center", 150, 73);
    pdf.text("La Estrella, Antioquia", 150, 82);
    pdf.text("www.miguelgomez.com.co", 150, 98);

    pdf.setFontSize(6.8);
    pdf.text("IVA régimen común No. 11-00-05", 300, 28);
    pdf.text("No somos grandes contribuyentes", 300, 36);
    pdf.setFont(FUENTE, "bold");
    pdf.text("Somos autorretenedores del impuesto sobre la renta", 300, 44);
    pdf.setFont(FUENTE, "normal");
    pdf.text("Resolución 010997 de 17/12/2013", 300, 52);
    pdf.text("No somos retenedores del impuesto sobre las ventas", 300, 60);

    pdf.text("Documento Oficial de Autorización Numeración de", 300, 72);
    pdf.text(`Facturación Electrónica No. ${fac.RESOLUCION || ""}`, 300, 80);
    pdf.text(
      `de ${
        fac.FECHA_RESOLUCION
          ? format(new Date(fac.FECHA_RESOLUCION), "yyyy-MM-dd HH:mm:ss")
          : ""
      }`,
      300,
      88,
    );

    // Rango autorizado según la resolución vigente (datos del backend).
    // Antes estaba fijo "FE36001 al FE440000": facturas nuevas (p. ej.
    // FE474021) quedaban fuera del rango impreso.
    const rangoDesde = fac.RES_VL_INI || "";
    const rangoHasta = fac.RES_VL_MAX || "";
    pdf.text(
      rangoDesde && rangoHasta
        ? `autoriza del No. ${rangoDesde} al ${rangoHasta}`
        : "autoriza del No. FE440001 al FE590000",
      300,
      96,
    );
    // La vigencia no viene en los datos; Softland imprime 24 meses para la
    // resolución 18764109215197 (antes decía 12, de la resolución anterior).
    pdf.text("vigencia 24 meses", 300, 104);

    // CÓDIGO QR DIAN (vectorial: cada módulo es un rectángulo nítido,
    // se escanea bien en pantalla e impreso; sin recuadro alrededor)
    try {
      // El QR lleva solo el enlace de validación de la DIAN: al escanearlo
      // se abre la factura en catalogo-vpfe.dian.gov.co. (Antes llevaba todo
      // el texto del SELLOSAT: al escanear salía texto y no un enlace.)
      if (!qrModulos) {
        qrModulos = QRCode.create(obtenerEnlaceQR(), { errorCorrectionLevel: "M" }).modules;
      }
      const qrSize = 100;
      const qrX = 480;
      const qrY = 10;
      const zonaSilencio = 2; // módulos blancos alrededor (requeridos para leerlo)
      const modulo = qrSize / (qrModulos.size + zonaSilencio * 2);

      pdf.setFillColor(255, 255, 255);
      pdf.rect(qrX, qrY, qrSize, qrSize, "F");
      pdf.setFillColor(0, 0, 0);
      for (let fila = 0; fila < qrModulos.size; fila++) {
        for (let col = 0; col < qrModulos.size; col++) {
          if (qrModulos.get(fila, col)) {
            pdf.rect(
              qrX + (col + zonaSilencio) * modulo,
              qrY + (fila + zonaSilencio) * modulo,
              modulo + 0.05, // pequeño solape para que no queden líneas blancas
              modulo + 0.05,
              "F",
            );
          }
        }
      }
    } catch (error) {
      console.error("Error generando QR:", error);
    }
  }

  function dibujarTitulo() {
    pdf.setFont(FUENTE, "bold");
    pdf.setFontSize(12);
    pdf.setTextColor(0, 0, 0);
    pdf.text(`FACTURA ELECTRÓNICA DE VENTA  No. ${fac.FACTURA}`, 590, 134, {
      align: "right",
    });
    pdf.setFont(FUENTE, "normal");
  }

  pdf.line(20, 120, 590, 120);
  await encabezado();
  dibujarTitulo();

  // Info cliente
  function infoCliente() {
    pdf.setFontSize(8);
    pdf.setDrawColor(0, 0, 0);
    pdf.setLineWidth(0.7);

    // Lineas para el recuadro de la info de cliente
    pdf.line(20, 140, 590, 140);
    pdf.line(20, 140, 20, 210);
    pdf.line(360, 140, 360, 210);
    pdf.line(20, 210, 590, 210);
    pdf.line(590, 140, 590, 210);

    const filasCliente = [
      ["Cliente:", fac.NOMBRE],
      ["Razón Social:", fac.ALIAS],
      ["Nit / Cédula:", fac.NIT_RECEPTOR],
      ["Teléfono:", fac.TEL1],
      ["Dirección:", fac.DIR_EMBAR || fac.DIR_FAC],
      ["Municipio:", fac.CIUDEPT],
    ];
    filasCliente.forEach(([etiqueta, valor], i) => {
      const y = 151 + i * 10;
      pdf.setFont(FUENTE, "bold");
      pdf.text(etiqueta, 25, y);
      pdf.setFont(FUENTE, "normal");
      const texto = pdf.splitTextToSize(String(valor || "N/D"), 270)[0];
      pdf.text(texto, 85, y);
    });
  }

  infoCliente();

  function infoFactura() {
    pdf.setFontSize(7);
    pdf.setDrawColor(0, 0, 0);
    pdf.setLineWidth(0.45);

    const fechaExpedicion = fac.FECHA
      ? format(new Date(fac.FECHA), "dd-MM-yyyy")
      : "N/D";

    // Calcular fecha de vencimiento basada en días neto
    let fechaVencimiento = "N/D";
    if (fac.FECHA && fac.DIAS_NETO) {
      const fechaExp = new Date(fac.FECHA);
      fechaExp.setDate(fechaExp.getDate() + parseInt(fac.DIAS_NETO));
      fechaVencimiento = format(fechaExp, "dd-MM-yyyy");
    }

    // Cada valor va justo después de su etiqueta (según el ancho real del texto)
    // y se reduce de tamaño si no cabe antes del límite indicado.
    const campo = (etiqueta, valor, x, y, limiteX) => {
      pdf.setFont(FUENTE, "normal");
      pdf.setFontSize(7);
      pdf.text(etiqueta, x, y);
      const xValor = x + pdf.getTextWidth(etiqueta) + 4;
      pdf.setFont(FUENTE, "bold");
      pdf.setFontSize(8);
      const texto = String(valor ?? "");
      const disponible = limiteX - xValor;
      const ancho = pdf.getTextWidth(texto);
      if (ancho > disponible && disponible > 0) {
        pdf.setFontSize(Math.max(5.5, (disponible / ancho) * 8));
      }
      pdf.text(texto, xValor, y);
      pdf.setFontSize(8);
    };

    campo("Fecha de Expedición:", fechaExpedicion, 365, 150, 474);
    campo("Fecha Vencimiento:", fechaVencimiento, 478, 150, 588);
    campo("Vendedor:", `${fac.VENDEDOR || ""} - ${fac.NOM_VEN || "N/D"}`, 365, 165, 518);
    campo("Plazo en días:", String(fac.DIAS_NETO || "0"), 522, 165, 585);
    campo("Facturación:", fac.CreatedBy || "N/D", 365, 180, 474);
    campo("Forma Pago:", fac.FORMA_PAGO || "", 478, 180, 588);
    campo("Pedido:", fac.PEDIDO || "N/D", 365, 195, 588);
    pdf.setFont(FUENTE, "normal");

    pdf.line(365, 155, 580, 155);
    pdf.line(365, 170, 580, 170);
    pdf.line(365, 185, 580, 185);
  }

  infoFactura();

  const columnas = [
    { nombre: "REF.", ancho: 55, alineacion: "left", posX: 20 },
    { nombre: "CANT.", ancho: 45, alineacion: "right", posX: 75 },
    { nombre: "UND", ancho: 40, alineacion: "center", posX: 120 },
    { nombre: "DESCRIPCIÓN", ancho: 190, alineacion: "left", posX: 160 },
    { nombre: "IVA", ancho: 40, alineacion: "right", posX: 350 },
    { nombre: "DCTO %", ancho: 45, alineacion: "right", posX: 390 },
    { nombre: "VALOR UNITARIO", ancho: 75, alineacion: "right", posX: 435 },
    { nombre: "VALOR TOTAL", ancho: 80, alineacion: "right", posX: 510 },
  ];

  function dibujarEncabezadosTabla(startY) {
    pdf.setFontSize(7);
    pdf.setFont(FUENTE, "bold");

    const alturaFondo = 14;

    // Fondo gris con un solo borde y separadores de columna
    pdf.setFillColor(225, 225, 225);
    pdf.setDrawColor(0, 0, 0);
    pdf.setLineWidth(0.75);
    pdf.rect(20, startY, 570, alturaFondo, "FD");
    pdf.setLineWidth(0.5);
    [75, 120, 160, 350, 390, 435, 510].forEach((x) => {
      pdf.line(x, startY, x, startY + alturaFondo);
    });
    pdf.setTextColor(0, 0, 0);

    columnas.forEach((col) => {
      const textY = startY + alturaFondo / 2 + 2.5;
      let textoMostrar = col.nombre;

      if (col.nombre === "VALOR UNITARIO") {
        textoMostrar = "V. UNIT.";
      } else if (col.nombre === "VALOR TOTAL") {
        textoMostrar = "V. TOTAL";
      } else if (col.nombre === "DESCRIPCIÓN") {
        textoMostrar = "DESCRIPCIÓN";
      }

      if (col.alineacion === "right") {
        const posXTexto = col.posX + col.ancho - 3;
        pdf.text(textoMostrar, posXTexto, textY, { align: "right" });
      } else if (col.alineacion === "center") {
        const textWidth = pdf.getTextWidth(textoMostrar);
        const centeredX = col.posX + (col.ancho - textWidth) / 2;
        pdf.text(textoMostrar, centeredX, textY);
      } else {
        pdf.text(textoMostrar, col.posX + 2, textY);
      }
    });

    pdf.setFont(FUENTE, "normal");
    return startY + alturaFondo;
  }

  // =====================================================================
  // FORMATO POR HOJA (igual que la factura de Softland)
  // Cada hoja: cabecera completa + artículos de esa hoja + pie completo
  // (totales, firmas, observaciones, CUFE, código de barras y cupones).
  // =====================================================================

  const formatearCantidad = (valor) => {
    const num = parseFloat(valor) || 0;
    return num.toLocaleString("es-CO", { maximumFractionDigits: 2 });
  };

  const formatearDecimal = (valor) => {
    const num = parseFloat(valor) || 0;
    return num.toLocaleString("es-CO", { maximumFractionDigits: 1 });
  };

  const formatearValor = (valor) => {
    const num = parseFloat(valor) || 0;
    return Math.round(num).toLocaleString("es-CO");
  };

  const formatearNumeroColombiano = (valor) => {
    const num = parseFloat(valor) || 0;
    return num.toLocaleString("es-CO", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    });
  };

  // ---------- Medidas de las filas de artículos ----------
  const ALTURA_MINIMA_POR_FILA = 13;
  const INTERLINEA_DESC = 8.5;
  const altoFila = (numLineas) =>
    Math.max(ALTURA_MINIMA_POR_FILA, numLineas * INTERLINEA_DESC + 4.5);
  const baseDescripcion = (topeFila, alto, numLineas) =>
    topeFila + (alto - numLineas * INTERLINEA_DESC) / 2 + 6.3;
  const baseColumna = (topeFila, alto) => topeFila + alto / 2 + 2.5;

  const columnaDesc = columnas[3];
  const columnaIva = columnas[4];
  const anchoDisponible = columnaIva.posX - columnaDesc.posX - 6;

  // ---------- Filas ya calculadas (texto y alto) ----------
  pdf.setFont(FUENTE, "normal");
  pdf.setFontSize(7);
  const filas = productos.map((producto) => {
    const descripcion = String(producto.DESCRIPCION || "")
      .replace(/[\x00-\x1F\x7F-\x9F]/g, "")
      .replace(/\s+/g, " ")
      .trim();

    let descuentoValor = "0";
    if (
      producto.DESC_TOT_LINEA != null &&
      producto.CANTIDAD != null &&
      producto.PRECIO_UNITARIO != null
    ) {
      const descuentoTotalLinea = parseFloat(producto.DESC_TOT_LINEA) || 0;
      const totalSinDescuento =
        (parseFloat(producto.CANTIDAD) || 0) * (parseFloat(producto.PRECIO_UNITARIO) || 0);
      if (totalSinDescuento > 0) {
        descuentoValor = formatearDecimal((descuentoTotalLinea / totalSinDescuento) * 100);
      }
    } else if (producto.PORDESC) {
      descuentoValor = formatearDecimal(producto.PORDESC);
    }

    let lineasDescripcion = [descripcion];
    try {
      lineasDescripcion = pdf.splitTextToSize(descripcion, anchoDisponible);
    } catch {
      lineasDescripcion = [descripcion.length > 50 ? descripcion.substring(0, 47) + "..." : descripcion];
    }

    return {
      datos: [
        producto.ARTICULO || "",
        formatearCantidad(producto.CANTIDAD),
        producto.UNIDAD_VENTA || "UND",
        "",
        formatearDecimal(producto.ART_IMP_POR || "0"),
        descuentoValor,
        formatearValor(producto.PRECIO_UNITARIO || 0),
        formatearValor(producto.PRECIO_TOTAL || 0),
      ],
      lineasDescripcion,
      alto: altoFila(lineasDescripcion.length),
    };
  });

  // ---------- Textos del pie (se miden una vez) ----------
  const observacionesIzq = [
    "*No practicar retención en la Fuente, Somos Autorretenedores",
    "*No se admiten reclamos después de 3 días de recibida la mercancía",
    "*La presente Factura de venta es un título valor (Ley 1231 de Jul 17/2008)",
    "*Los intereses moratorios serán a la tasa máxima certificada por la SUPERBANCARIA",
  ];
  const observacionesDer = [
    "*Autorizo expresamente para que la información suministrada sea consultada o verificada con terceras personas, bancos o bases de datos. También autorizo que por incumplimiento de la(s) obligación(es) sea reportado a FENALCO, Data Crédito o cualquier otro banco de datos.",
    "*El cliente acepta expresamente que las personas que firman la presente factura tienen autorización y la facultad para ello y por lo tanto son en este acto representantes del cliente, el cual se hace directamente responsable de la cancelación de la presente factura como lo dispone el Art. 640 del Código de Comercio.",
  ];
  pdf.setFontSize(6.8);
  const lineasIzq = observacionesIzq.flatMap((t) => pdf.splitTextToSize(t, 272));
  pdf.setFontSize(6.2);
  const lineasDer = observacionesDer.flatMap((t) => pdf.splitTextToSize(t, 272));
  const INTERLINEA_OBS = 7.6;
  const ALTO_OBSERVACIONES =
    Math.max(lineasIzq.length + 1, lineasDer.length) * INTERLINEA_OBS + 8;

  pdf.setFontSize(6.3);
  const lineasSellosat = fac.SELLOSAT
    ? pdf.splitTextToSize(
        fac.SELLOSAT.replace(/\r/g, "").replace(/\t/g, " ").replace(/\n/g, " ").replace(/\s+/g, " ").trim(),
        570,
      )
    : [];
  const INTERLINEA_SELLOSAT = 7.5;

  // ---------- Alturas del pie ----------
  const ALTO_FIRMAS = 70;
  const ALTO_CODIGO_BARRAS = 30;
  const ALTO_PANEL_PAGO = 98;
  const SEPARACION = 5;
  const ALTO_PIE =
    ALTO_FIRMAS + SEPARACION +
    ALTO_OBSERVACIONES + SEPARACION +
    lineasSellosat.length * INTERLINEA_SELLOSAT + 4 + // CUFE
    4 + // línea de corte
    ALTO_CODIGO_BARRAS + 12 + // código de barras y su texto
    ALTO_PANEL_PAGO;
  const LIMITE_INFERIOR = 782;
  const Y_PIE = LIMITE_INFERIOR - ALTO_PIE;

  // ---------- Tabla de artículos ----------
  const Y_ENCABEZADO_TABLA = 220;
  const Y_INICIO_FILAS = Y_ENCABEZADO_TABLA + 14;
  const Y_FIN_TABLA = Y_PIE - 8;
  const CAPACIDAD_TABLA = Y_FIN_TABLA - Y_INICIO_FILAS;

  // Repartir las filas en hojas según el espacio disponible
  const paginas = [];
  let paginaActual = [];
  let altoUsado = 0;
  filas.forEach((fila) => {
    if (paginaActual.length > 0 && altoUsado + fila.alto > CAPACIDAD_TABLA) {
      paginas.push(paginaActual);
      paginaActual = [];
      altoUsado = 0;
    }
    paginaActual.push(fila);
    altoUsado += fila.alto;
  });
  paginas.push(paginaActual); // al menos una hoja, aunque no haya artículos

  function dibujarFilas(filasPagina) {
    // Recuadro de la tabla hasta el pie (alto fijo en todas las hojas)
    pdf.setDrawColor(0, 0, 0);
    pdf.setLineWidth(0.75);
    pdf.rect(20, Y_INICIO_FILAS, 570, Y_FIN_TABLA - Y_INICIO_FILAS);

    pdf.setFont(FUENTE, "normal");
    pdf.setFontSize(7);
    pdf.setTextColor(0, 0, 0);
    let y = Y_INICIO_FILAS;
    filasPagina.forEach((fila) => {
      fila.datos.forEach((texto, colIndex) => {
        const col = columnas[colIndex];
        if (colIndex === 3) {
          fila.lineasDescripcion.forEach((linea, i) => {
            pdf.text(
              linea,
              col.posX + 2,
              baseDescripcion(y, fila.alto, fila.lineasDescripcion.length) + i * INTERLINEA_DESC,
            );
          });
          return;
        }
        const textoStr = String(texto);
        const textY = baseColumna(y, fila.alto);
        if (col.alineacion === "right") {
          pdf.text(textoStr, col.posX + col.ancho - 3, textY, { align: "right" });
        } else if (col.alineacion === "center") {
          pdf.text(textoStr, col.posX + col.ancho / 2, textY, { align: "center" });
        } else {
          pdf.text(textoStr, col.posX + 2, textY);
        }
      });
      y += fila.alto;
    });
  }

  // ---------- Pie de cada hoja ----------
  function dibujarFirmasYTotales(y0) {
    pdf.setDrawColor(0, 0, 0);
    pdf.setLineWidth(0.75);
    pdf.rect(20, y0, 570, ALTO_FIRMAS);
    [220, 350, 445, 510].forEach((x) => pdf.line(x, y0, x, y0 + ALTO_FIRMAS));
    pdf.line(25, y0 + 55, 210, y0 + 55);
    pdf.line(225, y0 + 55, 340, y0 + 55);
    pdf.line(445, y0 + 55, 590, y0 + 55);

    pdf.setFont(FUENTE, "normal");
    pdf.setTextColor(0, 0, 0);
    pdf.setFontSize(7);
    pdf.text(
      pdf.splitTextToSize(
        "Acepto la presente factura y declaro haber recibido real y materialmente los artículos arriba descritos.",
        188,
      ),
      25,
      y0 + 10,
      { lineHeightFactor: 1.3 },
    );
    pdf.text("Cliente", 25, y0 + 40);
    pdf.setFontSize(8);
    pdf.text("Firma y sello", 25, y0 + 65);
    pdf.text("Firma Emisor", 225, y0 + 65);
    pdf.setFontSize(7.5);
    pdf.text(
      pdf.splitTextToSize(
        "Descuente el 0% cancelado antes de 10 días, fecha factura sobre el valor antes del IVA.",
        86,
      ),
      355,
      y0 + 14,
      { lineHeightFactor: 1.35 },
    );

    const filaTotal = (etiqueta, valor, y, tamano = 7.5) => {
      pdf.setFontSize(tamano);
      pdf.text(etiqueta, 450, y);
      pdf.text(valor, 585, y, { align: "right" });
    };
    filaTotal("Subtotal:", formatearNumeroColombiano(subtotal), y0 + 11);
    filaTotal("Descuento:", "0", y0 + 21);
    filaTotal("Neto:", formatearNumeroColombiano(neto), y0 + 31);
    filaTotal("IVA:", formatearNumeroColombiano(iva), y0 + 41);
    filaTotal("Imp. al consumo:", "0", y0 + 50, 6.5);

    pdf.setFillColor(225, 225, 225);
    pdf.setLineWidth(0.75);
    pdf.rect(445, y0 + 55, 145, 15, "FD");
    pdf.setFont(FUENTE, "bold");
    pdf.setFontSize(9);
    pdf.text("Valor Total:", 450, y0 + 65.5);
    pdf.text(formatearNumeroColombiano(total), 585, y0 + 65.5, { align: "right" });
    pdf.setFont(FUENTE, "normal");
  }

  function dibujarObservaciones(y0) {
    pdf.setDrawColor(0, 0, 0);
    pdf.setLineWidth(0.75);
    pdf.rect(20, y0, 570, ALTO_OBSERVACIONES);
    pdf.line(305, y0, 305, y0 + ALTO_OBSERVACIONES);
    pdf.setTextColor(0, 0, 0);
    pdf.setFont(FUENTE, "bold");
    pdf.setFontSize(7);
    pdf.text("Observaciones:", 25, y0 + 9);
    pdf.setFont(FUENTE, "normal");
    pdf.setFontSize(6.8);
    lineasIzq.forEach((linea, i) => pdf.text(linea, 25, y0 + 9 + (i + 1) * INTERLINEA_OBS));
    pdf.setFontSize(6.2);
    lineasDer.forEach((linea, i) => pdf.text(linea, 311, y0 + 9 + i * INTERLINEA_OBS));
  }

  function dibujarLineaPunteada(y) {
    pdf.setDrawColor(0, 0, 0);
    pdf.setLineWidth(0.5);
    pdf.setLineDashPattern([3, 2], 0);
    pdf.line(20, y, 590, y);
    pdf.setLineDashPattern([], 0);
  }

  function dibujarCodigoBarras(y0) {
    if (!barcodeDataURL) return;
    const ancho = 300;
    const x = 305 - ancho / 2;
    pdf.addImage(barcodeDataURL, "PNG", x, y0, ancho, ALTO_CODIGO_BARRAS);
    pdf.setFont(FUENTE, "normal");
    pdf.setFontSize(6.5);
    pdf.setTextColor(0, 0, 0);
    const textoX = x + ancho + 14;
    const textoY = y0 + ALTO_CODIGO_BARRAS / 2;
    pdf.text("Proveedor Tecnológico: SOFTLAND -", textoX, textoY);
    pdf.text(" NIT: 8000909634", textoX, textoY + 7);
    pdf.link(textoX, textoY - 8, 110, 16, { url: "http://www.softland.com/co/" });
    pdf.setFont(FUENTE, "bold");
    pdf.setFontSize(7);
    pdf.text(textoCodigoBarras, 305, y0 + ALTO_CODIGO_BARRAS + 8, { align: "center" });
    pdf.setFont(FUENTE, "normal");
  }

  const bancos = [
    ["Bancolombia", "CTA CTE 00103618653", "10978"],
    ["Bancolombia", "CTA AHO 00120760734", "46271"],
    ["Banco de Bogotá", "CTA CTE 250005147", "8479 EFECTY"],
    ["BBVA", "CTA CTE 567024971", "3140"],
    ["Davivienda", "CTA CTE 396169999598", "1007947"],
    ["Agrario", "CTA CTE 0-1303-060202-6", "17087"],
  ];

  function dibujarCuponesPago(y0) {
    const ancho = 282;
    const efectivoX = 20;
    const chequeX = 308;
    const alto = ALTO_PANEL_PAGO;

    const panel = (x, titulo) => {
      pdf.setFillColor(255, 255, 255);
      pdf.setDrawColor(0, 0, 0);
      pdf.setLineWidth(0.8);
      pdf.rect(x, y0, ancho, alto, "FD");
      pdf.setFillColor(238, 241, 245);
      pdf.rect(x, y0, ancho, 13, "F");
      pdf.setLineWidth(0.5);
      pdf.line(x, y0 + 13, x + ancho, y0 + 13);
      pdf.setFont(FUENTE, "bold");
      pdf.setFontSize(7.5);
      pdf.setTextColor(25, 35, 50);
      pdf.text(titulo, x + 6, y0 + 9.5);
      // Número de factura y cliente en cada cupón (como Softland)
      pdf.setFont(FUENTE, "normal");
      pdf.setFontSize(6);
      pdf.text(`Factura ${fac.FACTURA} · NIT ${fac.NIT_RECEPTOR || ""}`, x + ancho - 6, y0 + 9.5, {
        align: "right",
      });
    };

    // --- Efectivo / bancos ---
    panel(efectivoX, "PAGO EN EFECTIVO / BANCOS");
    pdf.setFont(FUENTE, "bold");
    pdf.setFontSize(6.2);
    pdf.setTextColor(60, 70, 80);
    pdf.text("BANCO", efectivoX + 6, y0 + 21);
    pdf.text("CUENTA", efectivoX + 90, y0 + 21);
    pdf.text("CONVENIO", efectivoX + 205, y0 + 21);
    pdf.setDrawColor(0, 0, 0);
    pdf.setLineWidth(0.4);
    pdf.line(efectivoX + 5, y0 + 23.5, efectivoX + ancho - 5, y0 + 23.5);
    pdf.setFont(FUENTE, "normal");
    pdf.setTextColor(0, 0, 0);
    bancos.forEach(([banco, cuenta, convenio], i) => {
      const y = y0 + 31 + i * 8.3;
      pdf.text(banco, efectivoX + 6, y);
      pdf.text(cuenta, efectivoX + 90, y);
      pdf.text(convenio, efectivoX + 205, y);
    });
    pdf.setFillColor(238, 241, 245);
    pdf.rect(efectivoX + 1, y0 + alto - 17, ancho - 2, 16, "F");
    pdf.setFont(FUENTE, "bold");
    pdf.setFontSize(7);
    pdf.text("TOTAL EFECTIVO", efectivoX + 6, y0 + alto - 6);
    pdf.setLineWidth(0.6);
    pdf.rect(efectivoX + 150, y0 + alto - 15, 124, 12);

    // --- Cheque ---
    panel(chequeX, "PAGO CON CHEQUE");
    pdf.setFont(FUENTE, "bold");
    pdf.setFontSize(6.2);
    pdf.setTextColor(60, 70, 80);
    pdf.text("BANCO", chequeX + 6, y0 + 21);
    pdf.text("NÚMERO DE CHEQUE", chequeX + 92, y0 + 21);
    pdf.text("VALOR", chequeX + 220, y0 + 21);
    pdf.setDrawColor(0, 0, 0);
    pdf.setLineWidth(0.4);
    [23.5, 36, 48.5, 61].forEach((d) => pdf.line(chequeX + 5, y0 + d, chequeX + ancho - 5, y0 + d));
    [86, 212].forEach((d) => pdf.line(chequeX + d, y0 + 13, chequeX + d, y0 + 61));
    pdf.setFont(FUENTE, "normal");
    pdf.setTextColor(0, 0, 0);
    pdf.setFontSize(6.8);
    pdf.text("No. de cheques:", chequeX + 6, y0 + 72);
    pdf.line(chequeX + 60, y0 + 73.5, chequeX + 140, y0 + 73.5);
    pdf.text("Total cheques:", chequeX + 150, y0 + 72);
    pdf.line(chequeX + 200, y0 + 73.5, chequeX + ancho - 6, y0 + 73.5);
    pdf.setFillColor(238, 241, 245);
    pdf.rect(chequeX + 1, y0 + alto - 17, ancho - 2, 16, "F");
    pdf.setFont(FUENTE, "bold");
    pdf.setFontSize(7.5);
    pdf.text("TOTAL A PAGAR", chequeX + 6, y0 + alto - 6);
    pdf.setLineWidth(0.6);
    pdf.rect(chequeX + 150, y0 + alto - 15, 124, 12);
    pdf.setFont(FUENTE, "normal");
  }

  function dibujarPie() {
    let y = Y_PIE;
    dibujarFirmasYTotales(y);
    y += ALTO_FIRMAS + SEPARACION;
    dibujarObservaciones(y);
    y += ALTO_OBSERVACIONES + SEPARACION;

    pdf.setFont(FUENTE, "normal");
    pdf.setFontSize(6.3);
    pdf.setTextColor(0, 0, 0);
    lineasSellosat.forEach((linea) => {
      y += INTERLINEA_SELLOSAT;
      pdf.text(linea, 20, y - 1.5);
    });
    y += 4;
    dibujarLineaPunteada(y);
    y += 4;
    dibujarCodigoBarras(y);
    y += ALTO_CODIGO_BARRAS + 12;
    dibujarCuponesPago(y);
  }

  function dibujarNumeroPagina(numero, totalHojas) {
    pdf.setFont(FUENTE, "bold");
    pdf.setFontSize(9);
    pdf.setTextColor(0, 0, 0);
    pdf.text(`Página: ${numero}/${totalHojas}`, 20, 134);
    pdf.setFont(FUENTE, "normal");
  }

  // ---------- Dibujar todas las hojas ----------
  for (let indice = 0; indice < paginas.length; indice++) {
    if (indice > 0) {
      pdf.addPage();
      pdf.setDrawColor(0, 0, 0);
      pdf.setLineWidth(0.75);
      pdf.setTextColor(0, 0, 0);
      pdf.line(20, 120, 590, 120);
      await encabezado();
      dibujarTitulo();
      infoCliente();
      infoFactura();
    }
    dibujarNumeroPagina(indice + 1, paginas.length);
    dibujarEncabezadosTabla(Y_ENCABEZADO_TABLA);
    dibujarFilas(paginas[indice]);
    dibujarPie();
  }

  await abrirPdf(pdf, `Factura ${fac.FACTURA || ""}`, { enEstaPestana: abrirEnEstaPestana });
};

export default generarFacturaDIAN;
