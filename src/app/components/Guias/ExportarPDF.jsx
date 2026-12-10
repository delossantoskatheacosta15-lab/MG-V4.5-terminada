"use client";

import { useCallback, memo } from "react";
import { Button, Tooltip } from "@mui/material";
import { Printer } from "lucide-react";
import {
  pdf,
  Document,
  Page,
  Text,
  View,
  StyleSheet,
  Image,
} from "@react-pdf/renderer";
import { formatoDinero } from "@/app/utils/formatoDinero";

/**
 * Componente para exportar guías de despacho a PDF
 *
 * @param {Object} props
 * @param {Object} props.datosGuia - Datos de la guía
 * @param {Array} props.facturas - Lista de facturas
 * @param {Array} props.empaques - Lista de empaques
 * @param {string} props.numeroGuia - Número de guía (opcional)
 * @param {Function} props.onIniciarPDF - Callback al iniciar generación
 * @param {Function} props.onPDFCompletado - Callback al completar
 * @param {boolean} props.disabled - Si el botón está deshabilitado
 * @param {string} props.nombreTransportador - Nombre del transportador
 * @param {string} props.nombreConductor - Nombre del conductor
 *
 * @param {('normal'|'estricto')} [props.modoValidacion='normal']
 *    - 'normal': Solo valida nombre de cliente (compatibilidad hacia atrás)
 *    - 'estricto': Valida nombre, número de guía y facturas
 * @param {boolean} [props.requiereGuardado=false] - Si requiere que la guía tenga número asignado
 * @param {boolean} [props.requiereFacturas=false] - Si requiere al menos 1 factura
 * @param {string} [props.mensajeDeshabilitado='Exportar PDF'] - Mensaje para tooltip cuando deshabilitado
 *
 * @example
 * // Uso básico (compatibilidad hacia atrás)
 * <ExportarPDF datosGuia={datos} facturas={facturas} />
 *
 * @example
 * // Uso para creación de guías (requiere guardado)
 * <ExportarPDF
 *   datosGuia={datos}
 *   facturas={facturas}
 *   modoValidacion="estricto"
 *   requiereGuardado={true}
 *   requiereFacturas={true}
 * />
 */

// Estilos para conservar las tres copias de la guía con texto legible.
const styles = StyleSheet.create({
  page: {
    flexDirection: "column",
    padding: 5,
    paddingHorizontal: 8,
    fontSize: 10,
    fontFamily: "Helvetica",
    // Las 3 copias deben caber en una sola hoja carta: margen arriba fijo en
    // vez de correr todo 20 puntos hacia abajo (eso empujaba la 3ra copia a
    // una segunda hoja)
    paddingTop: 8,
    paddingBottom: 2,
    marginLeft: 1,
    marginRight: 1,
  },
  headerContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingBottom: 2,
    alignItems: "flex-start",
    marginTop: 2,
  },
  remitenteSection: {
    width: "60%",
    marginTop: 1,
    marginBottom: 2,
  },
  remitenteTitle: {
    fontSize: 8,
    marginBottom: 1,
    lineHeight: 1.15,
    fontWeight: "normal",
  },
  companyName: {
    fontSize: 9,
    fontWeight: "bold",
    marginBottom: 0,
  },
  companyInfo: {
    fontSize: 7,
    marginBottom: 1,
    lineHeight: 1.15,
  },
  imageContainer: {
    width: 100,
    alignItems: "center",
    marginTop: -10,
    marginRight: 10,
  },
  guiaTransporteText: {
    fontSize: 8,
    fontWeight: "bold",
    textAlign: "center",
    marginTop: 0,
    top: -5,
  },
  numeroGuiaContainer: {
    border: "0.5px solid #000",
    padding: 2,
    marginTop: 0,
    fontSize: 8,
    minWidth: 50,
    alignItems: "center",
    bottom: 4,
  },
  numeroGuiaText: {
    fontSize: 9,
    fontWeight: "bold",
    textAlign: "center",
  },
  fieldRow: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 11,
    marginBottom: 1,
    marginTop: 0,
  },
  fieldLabel: {
    fontSize: 8,
    fontWeight: "bold",
    width: 110,
  },
  fieldValue: {
    fontSize: 8,
    // 58% para que el cuadro termine antes del logo MG (con 68% quedaba debajo)
    width: "58%",
    border: "0.5px solid #666",
    padding: 1.5,
  },
  observacionesFieldRow: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 12,
    marginBottom: 1,
    marginTop: 0,
  },
  observacionesFieldLabel: {
    fontSize: 8,
    fontWeight: "bold",
    width: 110,
  },
  observacionesFieldValue: {
    fontSize: 8,
    // 58% para que el cuadro termine antes del logo MG (con 68% quedaba debajo)
    width: "58%",
    border: "0.5px solid #666",
    padding: 1.5,
  },
  transportadorTitle: {
    fontSize: 8,
    fontWeight: "bold",
  },
  transportadorRow: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: 11,
    marginBottom: 1,
    marginTop: 0,
  },
  transportadorLabel: {
    fontSize: 8,
    fontWeight: "bold",
    width: 110,
  },
  transportadorValue: {
    fontSize: 8,
    // 58% para que el cuadro termine antes del logo MG (con 68% quedaba debajo)
    width: "58%",
    border: "0.5px solid #666",
    padding: 1.5,
  },
  mainContainer: {
    flexDirection: "row",
    top: 6,
    marginBottom: 5,
    gap: 5,
    marginTop: 0,
  },
  tableContainer: {
    width: "78%",
    flexDirection: "row",
    gap: 5,
    alignSelf: "stretch",
  },
  empaquesSection: {
    width: "100%",
  },
  empaquesContainer: {
    width: 340,
    border: "0.5px solid #000",
    height: "100",
    minHeight: 150,
    flexDirection: "column",
  },
  empaquesContainerSinBordeInferior: {
    width: "75%",
    border: "0.5px solid #000",
    borderBottom: "0px solid #000",
    borderLeft: "0.5px solid #000",
    height: "100%",
    minHeight: 150,
    flexDirection: "column",
  },
  empaquesRowsContainer: {
    flex: 1,
    flexDirection: "column",
  },
  tableTotalRowFixed: {
    flexDirection: "row",
    borderTop: "1 px solid #000",
    backgroundColor: "#f0f0f0",
    minHeight: 6,
    marginTop: "auto",
  },
  facturasSection: {
    width: "100%",
    fontSize: 8,
  },
  facturasContainer: {
    width: "25%",
    maxWidth: 72,
    border: "1px solid #000",
    fontSize: 8,
    minHeight: 135,
  },
  facturasContainerSinBordeInferior: {
    width: "25%",
    maxWidth: 72,
    borderTop: "1px solid #000",
    borderRight: "1px solid #000",
    borderBottom: "1px solid #000",
    borderLeft: "1px solid #000",
    height: "100%",
    maxHeight: 127,
  },
  tableRow: {
    flexDirection: "row",
    borderBottom: "1px solid #000",
    minHeight: 10,
  },
  tableTotalRow: {
    flexDirection: "row",
    borderBottom: "1px solid #000",
    backgroundColor: "#f0f0f0",
    minHeight: 12,
  },
  tableColHeader: {
    width: "15%",
    borderRight: "1px solid #000",
    padding: 3,
    backgroundColor: "#f0f0f0",
    justifyContent: "center",
    alignItems: "center",
  },
  tableColHeaderDesc: {
    width: "55%",
    borderRight: "1px solid #000",
    padding: 3,
    backgroundColor: "#f0f0f0",
    justifyContent: "center",
    alignItems: "center",
  },
  tableCol: {
    width: "15%",
    borderRight: "1px solid #000",
    padding: 3,
    justifyContent: "center",
    alignItems: "center",
  },
  tableColDesc: {
    width: "55%",
    borderRight: "1px solid #000",
    padding: 3,
  },
  tableColKilos: {
    width: "15%",
    padding: 2,
    justifyContent: "center",
    alignItems: "center",
  },
  facturasHeader: {
    borderBottom: "1px solid #000",
    padding: 3,
    backgroundColor: "#f0f0f0",
    justifyContent: "center",
    alignItems: "center",
    minHeight: 12,
  },
  facturasContent: {
    padding: 3,
    justifyContent: "flex-start",
    alignItems: "center",
    minHeight: 30,
  },
  facturasList: {
    width: "100%",
    justifyContent: "center",
    alignItems: "center",
  },
  facturaItem: {
    marginBottom: 3,
  },
  valorDeclaradoHeader: {
    borderBottom: "1px solid #000",
    padding: 3,
    backgroundColor: "#f0f0f0",
    justifyContent: "center",
    alignItems: "center",
    minHeight: 12,
    fontSize: 8,
  },
  valorDeclaradoContent: {
    padding: 3,
    justifyContent: "center",
    alignItems: "center",
    minHeight: 18,
    fontSize: 8,
  },
  valorDeclaradoText: {
    fontSize: 8,
    fontWeight: "bold",
    textAlign: "center",
  },
  tableCell: {
    fontSize: 8,
    textAlign: "left",
  },
  tableCellCenter: {
    fontSize: 8,
    textAlign: "center",
  },
  tableCellHeader: {
    fontSize: 8,
    fontWeight: "bold",
    textAlign: "center",
  },
  tableTotalCell: {
    fontSize: 8,
    fontWeight: "bold",
    textAlign: "center",
  },
  tableTotalLabel: {
    fontSize: 8,
    fontWeight: "bold",
    textAlign: "right",
    paddingRight: 6,
  },
  facturasText: {
    fontSize: 8,
    fontWeight: "bold",
    textAlign: "center",
  },
  facturaItemText: {
    fontSize: 8,
    fontWeight: "bold",
    textAlign: "center",
    lineHeight: 1.2,
  },
  firmasPanel: {
    width: "30%",
    marginLeft: -45,
    flexDirection: "column",
    gap: 2,
    marginTop: -10,
  },
  imagePanel: {
    width: "100%",
    alignItems: "center",
    marginBottom: 0,
    marginTop: -60,
  },
  fechaSection: {
    marginBottom: 2,
  },
  fechasContainer: {
    marginBottom: 2,
  },
  fechaRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 0,
    gap: 3,
  },
  fechaLabel: {
    fontSize: 7,
    fontWeight: "bold",
    marginBottom: 1,
    width: 70,
  },
  fechaTitulosContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    width: "80%",
    marginBottom: 2,
  },
  fechaTitulo1: {
    fontSize: 6,
    fontWeight: "bold",
    textAlign: "center",
    flex: 1,
    width: "20%",
    left: 57,
  },
  fechaTitulo2: {
    fontSize: 6,
    fontWeight: "bold",
    textAlign: "center",
    flex: 1,
    width: "20%",
    left: 53,
  },
  fechaTitulo3: {
    fontSize: 6,
    fontWeight: "bold",
    textAlign: "center",
    flex: 1,
    width: "20%",
    left: 47,
  },
  fechaTitulo4: {
    fontSize: 6,
    fontWeight: "bold",
    textAlign: "center",
    flex: 1,
    width: "20%",
    left: 43,
  },
  fechaTitulo5: {
    fontSize: 6,
    fontWeight: "bold",
    textAlign: "center",
    flex: 1,
    width: "20%",
    left: 35,
  },
  fechaTexto: {
    fontSize: 6,
    textAlign: "center",
  },
  fechaTabla: {
    width: "80%",
    border: "1px solid #000",
    marginTop: -1,
  },
  fechaFila: {
    flexDirection: "row",
    minHeight: 10,
  },
  fechaCelda: {
    flex: 1,
    borderRight: "1px solid #000",
    padding: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  fechaCeldaUltima: {
    flex: 1,
    padding: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  fechaHeader: {
    fontSize: 6,
    fontWeight: "bold",
    textAlign: "center",
  },
  firmaContainer: {
    marginTop: 2,
  },
  conformidadBox: {
    border: "1px solid #000",
    padding: 5,
    minHeight: 50,
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginTop: -3,
    flexDirection: "column",
  },
  conformidadLabel: {
    fontSize: 8,
    fontWeight: "bold",
    marginBottom: 2,
    textAlign: "left",
    width: "100%",
    top: -3,
  },
  conformidadBottom: {
    flexDirection: "row",
    width: "100%",
    justifyContent: "space-between",
    alignItems: "flex-end",
    bottom: 1,
    left: 0,
    paddingHorizontal: 5,
  },
  ccContainer: {
    flex: 1,
    alignItems: "flex-start",
    top: 5,
    left: -10,
  },
  nombreContainer: {
    flex: 1,
    alignItems: "center",
    fontSize: 7,
  },
  centerContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "flex-end",
  },
  rightContainer: {
    flex: 1,
    alignItems: "flex-end",
  },
  conformidadLeft: {
    alignItems: "flex-start",
  },
  conformidadCenter: {
    fontSize: 7,
    alignItems: "center",
    position: "absolute",
    left: "50%",
    bottom: 0,
    transform: "translateX(-50%)",
  },
  conformidadText: {
    fontSize: 7,
    textAlign: "center",
    marginBottom: 0,
    top: 1,
    left: 3,
  },
  footer: {
    position: "relative",
    left: 15,
    right: 15,
    textAlign: "center",
    fontSize: 7,
    fontWeight: "bold",
    marginBottom: 2,
    marginTop: 2,
  },
  fechaImpresion: {
    justifyContent: "space-between",
    textAlign: "center",
    left: -26,
    bottom: 3,
    fontSize: 7,
    marginTop: 2,
  },
  lineasCorte: {
    flexDirection: "column",
    alignItems: "center",
    marginBottom: 3,
    marginTop: -2,
  },
  lineaCorte: {
    width: "80%",
    borderBottom: "1px dashed #000",
    marginBottom: 5,
  },
  textoCorte: {
    fontSize: 6,
    color: "#666",
    textAlign: "center",
    marginBottom: 2,
  },
  nombreText: {
    fontSize: 7,
    fontWeight: "bold",
    textAlign: "center",
    top: -3,
    width: 150,
  },
});

const PaginaOriginal = ({
  datosGuia,
  facturas,
  empaques,
  numeroGuia,
  nombreTransportador = "",
  nombreConductor = "",
}) => {
  const empaquesValidos = empaques.filter(
    (emp) => emp.cantidad || emp.tipo || emp.descripcion || emp.kilos
  );

  const facturasValidas = facturas.filter((f) => f.FACTURA);

  const totalUnidades = empaquesValidos.reduce(
    (sum, emp) => sum + (parseFloat(emp.cantidad) || 0),
    0
  );

  const totalKilos = empaquesValidos.reduce(
    (sum, emp) => sum + (parseFloat(emp.kilos) || 0),
    0
  );

  const valorTotal = facturasValidas.reduce(
    (sum, f) => sum + (parseFloat(f.PRECIO_TOTAL) || 0),
    0
  );

  // Las 3 copias van en una sola hoja carta (792 puntos): cada copia tiene
  // unos 255 y la tabla de empaques como mucho ~108. Se calcula cuánto mide
  // la tabla con cada tamaño de letra (contando los renglones que ocupa cada
  // descripción) y se usa la letra más grande con la que cabe. Si ni con la
  // más pequeña cabe, las descripciones largas se cortan con "…".
  const ESPACIO_TABLA = 108;
  const ANCHO_DESCRIPCION = 180; // puntos útiles de la columna DESCRIPCIÓN
  const medirTabla = (fuente) => {
    const compacta = fuente < 8;
    const letrasPorRenglon = Math.floor(ANCHO_DESCRIPCION / (fuente * 0.62));
    // (medido en el PDF: con letra 8 cada fila mide ~13.5 puntos)
    const altoRenglon = fuente * (compacta ? 1.1 : 0.95);
    const relleno = compacta ? 0.5 : 3;
    // títulos (CANT., EMPAQUE...) y fila de TOTAL: más bajitos si es compacta
    const titulosYTotal = compacta ? 12 + 11 : 17 + 15;
    const alto = empaquesValidos.reduce((suma, emp) => {
      const renglones = Math.max(
        1,
        Math.ceil(String(emp.descripcion || "").length / letrasPorRenglon),
      );
      return suma + renglones * altoRenglon + relleno * 2 + 1;
    }, titulosYTotal);
    return { fuente, letrasPorRenglon, relleno, alto };
  };
  const medidaTabla =
    [8, 7.5, 7, 6.5, 6].map(medirTabla).find((m) => m.alto <= ESPACIO_TABLA) ||
    { ...medirTabla(6), cortar: true };
  const filasCompactas = medidaTabla.fuente < 8 || medidaTabla.cortar;
  const descripcionTabla = (texto = "") =>
    medidaTabla.cortar && texto.length > medidaTabla.letrasPorRenglon
      ? texto.slice(0, medidaTabla.letrasPorRenglon - 1) + "…"
      : texto;
  const alturaTabla = Math.min(
    ESPACIO_TABLA,
    Math.max(100, Math.ceil(medidaTabla.alto) + 2),
  );
  const alturaFinal = alturaTabla;

  // Estilos dinámicos para altura
  const estilosDinamicos = StyleSheet.create({
    ...styles,
    empaquesContainer: {
      width: 340,
      border: "0.5px solid #000",
      height: alturaFinal,
      minHeight: alturaFinal,
      flexDirection: "column",
    },
    empaquesContainerSinBordeInferior: {
      width: "75%",
      border: "0.5px solid #000",
      borderBottom: "0px solid #000",
      borderLeft: "0.5px solid #000",
      height: alturaFinal,
      minHeight: alturaFinal,
      flexDirection: "column",
    },
    facturasContainer: {
      width: "25%",
      maxWidth: 72,
      border: "1px solid #000",
      fontSize: 8,
      height: alturaFinal,
      minHeight: alturaFinal,
    },
    facturasContainerSinBordeInferior: {
      width: "25%",
      maxWidth: 72,
      borderTop: "1px solid #000",
      borderRight: "1px solid #000",
      borderBottom: "1px solid #000",
      borderLeft: "1px solid #000",
      height: alturaFinal,
      minHeight: alturaFinal,
    },
    mainContainer: {
      flexDirection: "row",
      top: 6,
      marginBottom: 5,
      gap: 5,
      marginTop: 0,
      alignItems: "stretch",
    },
    page: styles.page,
    // Filas más bajitas cuando hay muchos empaques
    // Las filas no se encogen (si no, se montan una sobre otra)
    tableRow: { ...styles.tableRow, flexShrink: 0 },
    tableTotalRow: { ...styles.tableTotalRow, flexShrink: 0 },
    // Letra más pequeña cuando hay muchos empaques o descripciones largas
    ...(filasCompactas
      ? {
          tableRow: { ...styles.tableRow, flexShrink: 0, minHeight: 0 },
          tableCol: { ...styles.tableCol, padding: medidaTabla.relleno },
          tableColDesc: { ...styles.tableColDesc, padding: medidaTabla.relleno, paddingLeft: 3 },
          tableColKilos: { ...styles.tableColKilos, padding: medidaTabla.relleno },
          tableCell: { ...styles.tableCell, fontSize: medidaTabla.fuente, lineHeight: 1.1 },
          tableCellCenter: { ...styles.tableCellCenter, fontSize: medidaTabla.fuente, lineHeight: 1.1 },
          tableColHeader: { ...styles.tableColHeader, padding: 1.5 },
          tableColHeaderDesc: { ...styles.tableColHeaderDesc, padding: 1.5 },
          tableCellHeader: { ...styles.tableCellHeader, fontSize: 7 },
          tableTotalRow: { ...styles.tableTotalRow, flexShrink: 0, minHeight: 0 },
          tableTotalCell: { ...styles.tableTotalCell, fontSize: 7 },
          tableTotalLabel: { ...styles.tableTotalLabel, fontSize: 7 },
        }
      : {}),
  });

  // Determinar si mostrar borde inferior (solo cuando hay exactamente 10 filas como en la lógica original)
  const esMaximoProductos = empaquesValidos.length === 10;

  const renderCopiaCompleta = (numeroCopia) => (
    <>
      {/*En esta parte se puede ver el encabezado del pdf*/}
      <View style={estilosDinamicos.headerContainer}>
        <View style={estilosDinamicos.remitenteSection}>
          <Text style={estilosDinamicos.remitenteTitle}>
            REMITENTE:
            <Text style={estilosDinamicos.companyName}>
              {" "}
              MIGUEL GOMEZ Y CIA S.A.S
            </Text>
            <Text style={estilosDinamicos.remitenteTitle}>
              {/*Esta parte "\u00A0\" es para darle cierta separacion entre el nombre de la empresa
              y el PBX, lo mismo pasa  y se aplica con la parte donde sale el nombre
              de la persona que digita la guia*/}
              {"\u00A0\u00A0\u00A0\u00A0\u00A0\u00A0\u00A0"}PBX: 444 15 99 FAX:
              288 55 86
              {"\u00A0\u00A0\u00A0\u00A0\u00A0\u00A0\u00A0"}
            </Text>
            <Text style={estilosDinamicos.companyName}>
              {datosGuia?.digitadoPor || "CARLOS MARIO GOMEZ"}
            </Text>
          </Text>
        </View>
      </View>

      {/*El problema aqui es que cada dato tiene su boder de la tabla,
        estan tipo unidos todos, entonces si se le borra el bordertop se le borra a todos,
        menos a observacion y tranportador, que ellos tienen sus tablas separadas
        si mas adelante lo puedes arrglar, pero suerte*/}
      <View style={estilosDinamicos.datosSection}>
        <View style={estilosDinamicos.fieldRow}>
          <Text style={estilosDinamicos.fieldLabel}>DESTINATARIO:</Text>
          <Text
            style={[
              estilosDinamicos.fieldValue,
              datosGuia?.nombreCliente ? { color: "red" } : null,
            ]}
          >
            {datosGuia?.nombreCliente || ""}
          </Text>
        </View>
        <View style={estilosDinamicos.fieldRow}>
          <Text style={estilosDinamicos.fieldLabel}>TELEFONOS:</Text>
          <Text style={estilosDinamicos.fieldValue}>
            {datosGuia?.telefono || ""}
          </Text>
        </View>
        <View style={estilosDinamicos.fieldRow}>
          <Text style={estilosDinamicos.fieldLabel}>
            DIRECCIÓN DESTINATARIO:
          </Text>
          <Text style={estilosDinamicos.fieldValue}>
            {datosGuia?.destino || ""}
          </Text>
        </View>
        <View style={estilosDinamicos.fieldRow}>
          <Text style={estilosDinamicos.fieldLabel}>
            CIUDAD Y DEPARTAMENTO:
          </Text>
          <Text style={estilosDinamicos.fieldValue}>
            {datosGuia?.ciudad || ""}
          </Text>
        </View>
      </View>

      <View style={estilosDinamicos.observacionesSection}>
        <View style={estilosDinamicos.observacionesFieldRow}>
          <Text style={estilosDinamicos.observacionesFieldLabel}>
            OBSERVACIONES:
          </Text>
          <Text style={estilosDinamicos.observacionesFieldValue}>
            {datosGuia.notas || "\u00A0"}
          </Text>
        </View>
      </View>

      {/* MODIFICACIÓN: Usamos directamente los nombres pasados */}
      <View style={estilosDinamicos.transportadorSection}>
        <View style={estilosDinamicos.transportadorRow}>
          <Text style={estilosDinamicos.transportadorLabel}>
            TRANSPORTADOR:
          </Text>
          <Text style={estilosDinamicos.transportadorValue}>
            {nombreTransportador || datosGuia?.transportador || "\u00A0"}
          </Text>
        </View>
        <View style={estilosDinamicos.transportadorRow}>
          <Text style={estilosDinamicos.transportadorLabel}>CONDUCTOR:</Text>
          <Text style={estilosDinamicos.transportadorValue}>
            {nombreConductor || datosGuia?.conductor || "\u00A0"}
          </Text>
        </View>
      </View>

      {/*Aqui comienza la parte de las tablas, empaque, facturas y la parte de firmas*/}
      {/*Esta primera es la tabla de empaque, con cant-descripcion y kilos*/}
      <View style={estilosDinamicos.mainContainer}>
        <View style={estilosDinamicos.tableContainer}>
          <View
            style={
              esMaximoProductos
                ? estilosDinamicos.empaquesContainerSinBordeInferior
                : estilosDinamicos.empaquesContainer
            }
          >
            <View style={estilosDinamicos.empaquesSection}>
              <View style={estilosDinamicos.tableRow}>
                <View style={estilosDinamicos.tableColHeader}>
                  <Text style={estilosDinamicos.tableCellHeader}>CANT.</Text>
                </View>
                <View style={estilosDinamicos.tableColHeader}>
                  <Text style={estilosDinamicos.tableCellHeader}>EMPAQUE</Text>
                </View>
                <View style={estilosDinamicos.tableColHeaderDesc}>
                  <Text style={estilosDinamicos.tableCellHeader}>
                    DESCRIPCIÓN
                  </Text>
                </View>
                <View style={estilosDinamicos.tableColKilos}>
                  <Text style={estilosDinamicos.tableCellHeader}>KILOS</Text>
                </View>
              </View>

              {/* MOSTRAR TODOS los empaques - MODIFICACIÓN */}
              {empaquesValidos.map((emp, index) => (
                <View
                  style={estilosDinamicos.tableRow}
                  key={index}
                >
                  <View style={estilosDinamicos.tableCol}>
                    <Text style={estilosDinamicos.tableCellCenter}>
                      {emp.cantidad || ""}
                    </Text>
                  </View>
                  <View style={estilosDinamicos.tableCol}>
                    <Text style={estilosDinamicos.tableCellCenter}>
                      {emp.tipo || ""}
                    </Text>
                  </View>
                  <View style={estilosDinamicos.tableColDesc}>
                    <Text style={estilosDinamicos.tableCell}>
                      {descripcionTabla(emp.descripcion || "")}
                    </Text>
                  </View>
                  <View style={estilosDinamicos.tableColKilos}>
                    <Text style={estilosDinamicos.tableCellCenter}>
                      {emp.kilos || ""}
                    </Text>
                  </View>
                </View>
              ))}

              {(totalUnidades > 0 || totalKilos > 0) && (
                <View style={estilosDinamicos.tableTotalRow}>
                  <View style={estilosDinamicos.tableCol}>
                    <Text style={estilosDinamicos.tableTotalCell}>
                      {totalUnidades}
                    </Text>
                  </View>
                  <View style={estilosDinamicos.tableCol}>
                    <Text style={estilosDinamicos.tableTotalCell}></Text>
                  </View>
                  <View style={estilosDinamicos.tableColDesc}>
                    <Text style={estilosDinamicos.tableTotalLabel}>TOTAL:</Text>
                  </View>
                  <View style={estilosDinamicos.tableColKilos}>
                    <Text style={estilosDinamicos.tableTotalCell}>
                      {totalKilos.toFixed(2)}
                    </Text>
                  </View>
                </View>
              )}
            </View>
          </View>

          {/*Esta es la tabla de facturas y valor declarado*/}
          <View
            style={
              esMaximoProductos
                ? estilosDinamicos.facturasContainerSinBordeInferior
                : estilosDinamicos.facturasContainer
            }
          >
            <View style={estilosDinamicos.facturasSection}>
              <View style={estilosDinamicos.facturasHeader}>
                <Text style={estilosDinamicos.facturasText}>FACTURAS</Text>
              </View>
              <View style={estilosDinamicos.facturasContent}>
                <View style={estilosDinamicos.facturasList}>
                  {facturasValidas.map((f, index) => (
                    <View
                      style={estilosDinamicos.facturaItem}
                      key={index}
                    >
                      <Text style={estilosDinamicos.facturaItemText}>
                        {f.FACTURA}
                      </Text>
                    </View>
                  ))}
                  {facturasValidas.length === 0 && (
                    <Text style={estilosDinamicos.facturasText}></Text>
                  )}
                </View>
              </View>
              <View style={estilosDinamicos.valorDeclaradoHeader}>
                <Text style={estilosDinamicos.facturasText}>
                  VALOR DECLARADO
                </Text>
                <Text style={estilosDinamicos.facturasText}>MCIA</Text>
              </View>
              <View style={estilosDinamicos.valorDeclaradoContent}>
                <Text style={estilosDinamicos.valorDeclaradoText}>
                  {valorTotal > 0
                    ? formatoDinero(valorTotal)
                    : ""}
                </Text>
              </View>
            </View>
          </View>
        </View>

        {/*Parte de las firmas, fechas y demas, al principio aparece la parte de imagenes
de imagen o logo, esto es asi para que esten en tipo la misma columna*/}
        <View style={estilosDinamicos.firmasPanel}>
          <View style={estilosDinamicos.imagePanel}>
            <View style={estilosDinamicos.imageContainer}>
              <Image
                style={{ width: 80, height: 60 }}
                src="/logo3_factura.png"
              />
              <Text style={estilosDinamicos.guiaTransporteText}>
                Guía de transporte
              </Text>
              <View style={estilosDinamicos.numeroGuiaContainer}>
                <Text style={estilosDinamicos.numeroGuiaText}>
                  {numeroGuia || "180980"}
                </Text>
              </View>
            </View>
          </View>

          <View style={estilosDinamicos.fechasContainer}>
            {/* TÍTULOS ENCIMA DEL CUADRO - ALINEADOS PERFECTAMENTE, COSTO MUCHO, OJO CON LO QUE HACEN*/}
            <View style={estilosDinamicos.fechaTitulosContainer}>
              <Text style={estilosDinamicos.fechaTitulo1}>Día</Text>
              <Text style={estilosDinamicos.fechaTitulo2}>Mes</Text>
              <Text style={estilosDinamicos.fechaTitulo3}>Año</Text>
              <Text style={estilosDinamicos.fechaTitulo4}>Hora</Text>
              <Text style={estilosDinamicos.fechaTitulo5}>Min</Text>
            </View>

            <View style={estilosDinamicos.fechaRow}>
              <Text style={estilosDinamicos.fechaLabel}>FECHA DE ENVÍO:</Text>
              <View style={estilosDinamicos.fechaTabla}>
                <View style={estilosDinamicos.fechaFila}>
                  <View style={estilosDinamicos.fechaCelda}>
                    <Text style={estilosDinamicos.fechaTexto}></Text>
                  </View>
                  <View style={estilosDinamicos.fechaCelda}>
                    <Text style={estilosDinamicos.fechaTexto}></Text>
                  </View>
                  <View style={estilosDinamicos.fechaCelda}>
                    <Text style={estilosDinamicos.fechaTexto}></Text>
                  </View>
                  <View style={estilosDinamicos.fechaCelda}>
                    <Text style={estilosDinamicos.fechaTexto}></Text>
                  </View>
                  <View style={estilosDinamicos.fechaCeldaUltima}>
                    <Text style={estilosDinamicos.fechaTexto}></Text>
                  </View>
                </View>
              </View>
            </View>

            <View style={estilosDinamicos.fechaRow}>
              <Text style={estilosDinamicos.fechaLabel}>
                FECHA Y HRA DE RECIBO:
              </Text>
              <View style={estilosDinamicos.fechaTabla}>
                <View style={estilosDinamicos.fechaFila}>
                  <View style={estilosDinamicos.fechaCelda}>
                    <Text style={estilosDinamicos.fechaTexto}></Text>
                  </View>
                  <View style={estilosDinamicos.fechaCelda}>
                    <Text style={estilosDinamicos.fechaTexto}></Text>
                  </View>
                  <View style={estilosDinamicos.fechaCelda}>
                    <Text style={estilosDinamicos.fechaTexto}></Text>
                  </View>
                  <View style={estilosDinamicos.fechaCelda}>
                    <Text style={estilosDinamicos.fechaTexto}></Text>
                  </View>
                  <View style={estilosDinamicos.fechaCeldaUltima}>
                    <Text style={estilosDinamicos.fechaTexto}></Text>
                  </View>
                </View>
              </View>
            </View>
          </View>

          <View style={estilosDinamicos.firmaContainer}>
            <View style={estilosDinamicos.conformidadBox}>
              <Text style={estilosDinamicos.conformidadLabel}>
                RECIBÍ A CONFORMIDAD
              </Text>

              <View style={estilosDinamicos.conformidadBottom}>
                <View style={estilosDinamicos.ccContainer}>
                  <Text style={estilosDinamicos.conformidadText}>
                    C.C O NIT:
                  </Text>
                </View>

                <View style={estilosDinamicos.centerContainer}>
                  <Text style={estilosDinamicos.nombreText}>
                    NOMBRE Y SELLO
                  </Text>
                </View>

                <View style={estilosDinamicos.rightContainer}></View>
              </View>
            </View>
          </View>
          <Text style={estilosDinamicos.fechaImpresion}>
            FECHA IMPRESIÓN: {new Date().toLocaleDateString("es-ES")}{" "}
            {new Date().toLocaleTimeString("es-ES", {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </Text>
        </View>
      </View>
      {/*Parte para las lineas de corte*/}
      <View>
        <Text style={estilosDinamicos.footer}>
          IMPORTANTE: A PARTIR DE LA FECHA DE RECIBIDA LA MERCANCIA, SOLO SE
          ACEPTARÁN RECLAMOS HASTA LOS 3 DIAS SIGUIENTES.
        </Text>

        <View style={estilosDinamicos.lineasCorte}>
          <View style={estilosDinamicos.lineaCorte}></View>
        </View>
      </View>
    </>
  );

  return (
    <Page
      size="LETTER"
      style={estilosDinamicos.page}
    >
      {renderCopiaCompleta(1)}
      {renderCopiaCompleta(2)}
      {renderCopiaCompleta(3)}
    </Page>
  );
};

const GuiaPDF = (props) => (
  <Document>
    <PaginaOriginal {...props} />
  </Document>
);

const ExportarPDF = memo(
  ({
    datosGuia,
    facturas,
    empaques,
    numeroGuia,
    onIniciarPDF,
    onPDFCompletado,
    disabled,

    // NUEVAS PROPS: nombres ya calculados
    nombreTransportador = "",
    nombreConductor = "",

    // NUEVAS PROPS OPCIONALES PARA CONTROL AVANZADO (compatibilidad hacia atrás)
    modoValidacion = "normal", // "normal" | "estricto" (por defecto: normal)
    requiereGuardado = false, // Si true, valida que la guía tenga número asignado
    requiereFacturas = false, // Si true, valida que haya al menos una factura
    mensajeDeshabilitado = "Imprimir", // Mensaje personalizado cuando está deshabilitado
  }) => {
    const validarDatos = useCallback(() => {
      // Validación básica que siempre se aplica (compatibilidad hacia atrás)
      if (!datosGuia?.nombreCliente?.trim()) {
        return "Complete el nombre del cliente antes de exportar";
      }

      // Validaciones adicionales SOLO si se especifican
      if (modoValidacion === "estricto" || requiereGuardado) {
        // Validación adicional: asegurarse que la guía tenga un número válido
        if (!numeroGuia || numeroGuia.trim() === "") {
          return "La guía no tiene un número asignado. Guarde la guía primero.";
        }
      }

      if (requiereFacturas) {
        // Validar que haya al menos una factura
        const facturasValidas =
          facturas?.filter((f) => f.FACTURA && f.FACTURA.trim()) || [];
        if (facturasValidas.length === 0) {
          return "Debe agregar al menos una factura antes de exportar";
        }
      }

      return null;
    }, [
      datosGuia,
      facturas,
      numeroGuia,
      modoValidacion,
      requiereGuardado,
      requiereFacturas,
    ]);

    const generarYDescargarPDF = useCallback(async () => {
      try {
        if (onIniciarPDF) onIniciarPDF();

        const errorValidacion = validarDatos();
        if (errorValidacion) {
          throw new Error(errorValidacion);
        }

        const blob = await pdf(
          <GuiaPDF
            datosGuia={datosGuia || {}}
            facturas={facturas || []}
            empaques={empaques || []}
            numeroGuia={numeroGuia || "180980"}
            // Pasar los nombres directamente al PDF
            nombreTransportador={nombreTransportador}
            nombreConductor={nombreConductor}
          />
        ).toBlob();

        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `Guía ${numeroGuia || "sin número"}.pdf`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);

        setTimeout(() => URL.revokeObjectURL(url), 60_000);

        if (onPDFCompletado) {
          onPDFCompletado(true, "PDF generado correctamente");
        }
      } catch (error) {
        if (onPDFCompletado) {
          onPDFCompletado(false, error.message);
        }
      }
    }, [
      datosGuia,
      facturas,
      empaques,
      numeroGuia,
      validarDatos,
      onIniciarPDF,
      onPDFCompletado,
      nombreTransportador,
      nombreConductor,
    ]);

    // Determinar si debemos mostrar tooltip con mensaje de error
    const errorValidacion = validarDatos();
    const tieneErrorValidacion = !!errorValidacion;

    // El botón está deshabilitado si:
    // 1. La prop disabled es true (control externo) O
    // 2. Hay error de validación en modo estricto
    const estaDeshabilitado =
      disabled || (modoValidacion === "estricto" && tieneErrorValidacion);

    // Tooltip personalizado basado en el estado
    const textoTooltip = estaDeshabilitado
      ? errorValidacion || mensajeDeshabilitado
      : "Imprimir la guía (genera el PDF)";

    return (
      <Tooltip
        title={textoTooltip}
        arrow
        placement="top"
      >
        <span>
          {" "}
          {/* Wrapper para deshabilitar tooltip cuando el botón está deshabilitado */}
          <Button
            variant="contained"
            startIcon={<Printer size={18} />}
            onClick={generarYDescargarPDF}
            disabled={estaDeshabilitado}
            sx={{
              backgroundColor: estaDeshabilitado ? "#d1d5db" : "#00796b",
              "&:hover": {
                backgroundColor: estaDeshabilitado ? "#d1d5db" : "#00493b",
              },
              "&:disabled": {
                backgroundColor: "#d1d5db",
                color: "#9ca3af",
                cursor: "not-allowed",
              },
              // Estilo cuando está habilitado
              ...(!estaDeshabilitado && {
                boxShadow: "0 2px 4px rgba(5, 150, 105, 0.3)",
              }),
              // Estilo cuando hay error de validación (modo estricto)
              ...(tieneErrorValidacion &&
                modoValidacion === "estricto" && {
                  border: "1px solid #d32f2f",
                }),
            }}
          >
            Imprimir
          </Button>
        </span>
      </Tooltip>
    );
  }
);

ExportarPDF.displayName = "ExportarPDF";
export default ExportarPDF;
