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
  Font,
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

// Las palabras no se parten con guion al final del renglón
// (salía "GALVA-NIZADO"): si no cabe, la palabra entera baja de renglón.
Font.registerHyphenationCallback((palabra) => [palabra]);

// Guía en una sola hoja carta (612 x 792 puntos) con 3 copias iguales para
// recortar. Cada copia mide exactamente un tercio de la hoja (como en el
// formato del sistema anterior): pase lo que pase con los datos (nombres
// largos, muchos empaques, descripciones largas), nunca se pasa a otra hoja.
const MARGEN_X = 18;
const MARGEN_Y = 14;
const ALTO_COPIA = (792 - MARGEN_Y * 2) / 3; // ~254 puntos

const g = StyleSheet.create({
  pagina: {
    paddingTop: MARGEN_Y,
    paddingBottom: MARGEN_Y,
    paddingHorizontal: MARGEN_X,
    fontFamily: "Helvetica",
    fontSize: 7.5,
  },
  copia: {
    height: ALTO_COPIA,
    overflow: "hidden",
    flexDirection: "column",
  },

  // ---- Encabezado: remitente y datos del destinatario + logo ----
  encabezado: { flexDirection: "row" },
  datos: { flex: 1, paddingRight: 8 },
  filaRemitente: { flexDirection: "row", alignItems: "flex-end", height: 13, marginBottom: 1 },
  remitenteEtiqueta: { fontSize: 5.5, fontFamily: "Helvetica-Bold", width: 92 },
  remitenteEmpresa: { fontSize: 7, fontFamily: "Helvetica-Bold", marginRight: 10 },
  remitenteTelefonos: { fontSize: 5.5, marginRight: 12 },
  remitenteDigitador: { fontSize: 8, fontFamily: "Helvetica-Bold", flex: 1 },
  fila: { flexDirection: "row", alignItems: "center", height: 10.5 },
  etiqueta: { fontSize: 5.5, fontFamily: "Helvetica-Bold", width: 92 },
  valor: {
    flex: 1,
    height: 10,
    fontSize: 6.5,
    paddingHorizontal: 2,
    paddingTop: 1.5,
    borderWidth: 0.5,
    borderColor: "#888",
    borderBottomWidth: 0,
  },
  valorUltimo: { borderBottomWidth: 0.5 },
  logoBloque: { width: 118, alignItems: "center", justifyContent: "center" },
  logo: { width: 62, height: 36 },
  guiaTitulo: { fontSize: 6, fontFamily: "Helvetica-Bold", marginTop: 3 },
  guiaNumero: {
    marginTop: 2,
    borderWidth: 0.7,
    borderColor: "#000",
    paddingVertical: 2,
    paddingHorizontal: 10,
    fontSize: 8.5,
    fontFamily: "Helvetica-Bold",
  },

  // ---- Cuerpo: empaques, facturas y firmas ----
  cuerpo: { flexDirection: "row", flex: 1, marginTop: 5 },
  tabla: { width: 262, borderWidth: 0.7, borderColor: "#000", flexDirection: "column" },
  tablaTitulos: {
    flexDirection: "row",
    backgroundColor: "#eeeeee",
    borderBottomWidth: 0.7,
    borderColor: "#000",
    height: 12,
    alignItems: "center",
  },
  tablaFilas: { flex: 1, overflow: "hidden" },
  // flexShrink 0: las filas nunca se aprietan una encima de otra
  tablaFila: { flexDirection: "row", paddingVertical: 1.2, flexShrink: 0 },
  tablaTotal: {
    flexDirection: "row",
    borderTopWidth: 0.7,
    borderColor: "#000",
    backgroundColor: "#eeeeee",
    height: 11,
    alignItems: "center",
  },
  colCant: { width: 28, textAlign: "center" },
  colEmpaque: { width: 48, textAlign: "center" },
  colDescripcion: { flex: 1, paddingHorizontal: 3 },
  colKilos: { width: 30, textAlign: "center" },
  titulo: { fontSize: 6, fontFamily: "Helvetica-Bold" },
  negrita: { fontFamily: "Helvetica-Bold" },

  facturas: {
    width: 104,
    marginLeft: 5,
    borderWidth: 0.7,
    borderColor: "#000",
    flexDirection: "column",
  },
  facturasTitulo: {
    backgroundColor: "#eeeeee",
    borderBottomWidth: 0.7,
    borderColor: "#000",
    height: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  facturasLista: { flex: 1, overflow: "hidden", alignItems: "center", paddingTop: 2 },
  facturaTexto: { fontSize: 7, fontFamily: "Helvetica-Bold", marginBottom: 1.5 },
  valorTitulo: {
    backgroundColor: "#eeeeee",
    borderTopWidth: 0.7,
    borderBottomWidth: 0.7,
    borderColor: "#000",
    paddingVertical: 2,
    alignItems: "center",
  },
  valorTexto: { fontSize: 8, fontFamily: "Helvetica-Bold", textAlign: "center", paddingVertical: 4 },

  firmas: { flex: 1, marginLeft: 6, flexDirection: "column" },
  fechasTitulos: { flexDirection: "row", marginLeft: 66, marginBottom: 1 },
  fechaTitulo: { width: 26, fontSize: 5.2, fontFamily: "Helvetica-Bold", textAlign: "center" },
  fechaFila: { flexDirection: "row", alignItems: "center", marginBottom: 2 },
  fechaEtiqueta: { width: 66, fontSize: 5.3, fontFamily: "Helvetica-Bold" },
  fechaCelda: { width: 26, height: 13, borderWidth: 0.5, borderColor: "#000", borderLeftWidth: 0 },
  fechaCeldaPrimera: { borderLeftWidth: 0.5 },
  conformidad: {
    flex: 1,
    marginTop: 3,
    borderWidth: 0.7,
    borderColor: "#000",
    padding: 4,
    flexDirection: "column",
    justifyContent: "space-between",
  },
  conformidadTitulo: { fontSize: 6, fontFamily: "Helvetica-Bold" },
  conformidadPie: { flexDirection: "row", alignItems: "flex-end" },
  conformidadNit: { fontSize: 5.5, width: 60 },
  conformidadNombre: { fontSize: 5.5, fontFamily: "Helvetica-Bold", flex: 1, textAlign: "center", marginRight: 30 },
  fechaImpresion: { fontSize: 5.3, marginTop: 2 },

  // ---- Pie: aviso y línea para recortar ----
  pie: { height: 17, justifyContent: "center", alignItems: "center" },
  aviso: { fontSize: 5.5, fontFamily: "Helvetica-Bold", textAlign: "center" },
  lineaCorte: { width: "100%", borderBottomWidth: 0.7, borderStyle: "dashed", borderColor: "#000", marginTop: 3 },
});

// Una línea de texto que, si no cabe, se corta en vez de bajar de renglón
const Linea = ({ style, children }) => (
  <Text style={style} maxLines={1}>
    {children}
  </Text>
);

const PaginaOriginal = ({
  datosGuia,
  facturas,
  empaques,
  numeroGuia,
  nombreTransportador = "",
  nombreConductor = "",
}) => {
  const empaquesValidos = empaques.filter(
    (emp) => emp.cantidad || emp.tipo || emp.descripcion || emp.kilos,
  );
  const facturasValidas = facturas.filter((f) => f.FACTURA);
  const totalUnidades = empaquesValidos.reduce(
    (sum, emp) => sum + (parseFloat(emp.cantidad) || 0),
    0,
  );
  const totalKilos = empaquesValidos.reduce(
    (sum, emp) => sum + (parseFloat(emp.kilos) || 0),
    0,
  );
  const valorTotal = facturasValidas.reduce(
    (sum, f) => sum + (parseFloat(f.PRECIO_TOTAL) || 0),
    0,
  );

  // Con muchos empaques la letra de la tabla baja un poco para que quepan.
  // Si con las descripciones en varios renglones la tabla no alcanza (~124
  // puntos para filas), cada descripción va en un solo renglón y las muy
  // largas se cortan con "…" (antes que tapar o perder empaques).
  const letraTabla = empaquesValidos.length > 7 ? 5.8 : 6.4;
  const ESPACIO_FILAS = 124;
  // (en mayúsculas cada letra mide ~0.7 del tamaño de la letra)
  const letrasPorRenglon = Math.floor(156 / (letraTabla * 0.7));
  const altoRenglon = letraTabla * 1.2;
  const altoConRenglones = empaquesValidos.reduce(
    (suma, emp) =>
      suma +
      Math.max(1, Math.ceil(String(emp.descripcion || "").length / letrasPorRenglon)) *
        altoRenglon +
      2.4,
    0,
  );
  const unRenglon = altoConRenglones > ESPACIO_FILAS;
  const descripcionTabla = (texto = "") =>
    unRenglon && texto.length > letrasPorRenglon
      ? texto.slice(0, letrasPorRenglon - 1) + "…"
      : texto;

  const ahora = new Date();
  const fechaImpresion = `${ahora.toLocaleDateString("es-ES")} ${ahora.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" })}`;

  const camposDestinatario = [
    ["DESTINATARIO:", datosGuia?.nombreCliente || "", { color: "red" }],
    ["TELÉFONOS:", datosGuia?.telefono || ""],
    ["DIRECCIÓN DESTINATARIO:", datosGuia?.destino || ""],
    [
      "CIUDAD Y DEPARTAMENTO:",
      [datosGuia?.ciudad, datosGuia?.departamento]
        .filter(Boolean)
        .join("-")
        .toUpperCase(),
    ],
    ["OBSERVACIONES:", datosGuia?.notas || ""],
    ["TRANSPORTADOR:", nombreTransportador || datosGuia?.transportador || ""],
    ["CONDUCTOR:", nombreConductor || datosGuia?.conductor || ""],
  ];

  const copia = (numero) => (
    <View style={g.copia} key={numero} wrap={false}>
      <View style={g.encabezado}>
        <View style={g.datos}>
          <View style={g.filaRemitente}>
            <Text style={g.remitenteEtiqueta}>REMITENTE:</Text>
            <Text style={g.remitenteEmpresa}>MIGUEL GOMEZ Y CIA S.A.S</Text>
            <Text style={g.remitenteTelefonos}>PBX: 444 15 99   FAX: 288 55 86</Text>
            <Linea style={g.remitenteDigitador}>{datosGuia?.vendedor || ""}</Linea>
          </View>
          {camposDestinatario.map(([etiqueta, valor, extra], i) => (
            <View style={g.fila} key={etiqueta}>
              <Text style={g.etiqueta}>{etiqueta}</Text>
              <Linea
                style={[
                  g.valor,
                  i === camposDestinatario.length - 1 ? g.valorUltimo : null,
                  valor && extra ? extra : null,
                ]}
              >
                {valor || " "}
              </Linea>
            </View>
          ))}
        </View>
        <View style={g.logoBloque}>
          {/* eslint-disable-next-line jsx-a11y/alt-text -- Image de react-pdf no usa alt */}
          <Image style={g.logo} src="/logo3_factura.png" />
          <Text style={g.guiaTitulo}>GUÍA DE TRANSPORTE N°</Text>
          <Text style={g.guiaNumero}>{numeroGuia || ""}</Text>
        </View>
      </View>

      <View style={g.cuerpo}>
        <View style={g.tabla}>
          <View style={g.tablaTitulos}>
            <Text style={[g.colCant, g.titulo]}>CANT.</Text>
            <Text style={[g.colEmpaque, g.titulo]}>EMPAQUE</Text>
            <Text style={[g.colDescripcion, g.titulo, { textAlign: "center" }]}>DESCRIPCIÓN</Text>
            <Text style={[g.colKilos, g.titulo]}>KILOS</Text>
          </View>
          <View style={g.tablaFilas}>
            {empaquesValidos.map((emp, i) => (
              <View style={[g.tablaFila, { fontSize: letraTabla }]} key={i}>
                <Text style={g.colCant}>{emp.cantidad || ""}</Text>
                <Text style={g.colEmpaque}>{emp.tipo || ""}</Text>
                <Text style={g.colDescripcion}>{descripcionTabla(emp.descripcion || "")}</Text>
                <Text style={g.colKilos}>{emp.kilos || ""}</Text>
              </View>
            ))}
          </View>
          <View style={g.tablaTotal}>
            <Text style={[g.colCant, g.negrita]}>{totalUnidades || ""}</Text>
            <Text style={g.colEmpaque}></Text>
            <Text style={[g.colDescripcion, g.negrita, { textAlign: "right" }]}>TOTAL:</Text>
            <Text style={[g.colKilos, g.negrita]}>{totalKilos.toFixed(2)}</Text>
          </View>
        </View>

        <View style={g.facturas}>
          <View style={g.facturasTitulo}>
            <Text style={g.titulo}>FACTURAS</Text>
          </View>
          <View style={g.facturasLista}>
            {facturasValidas.map((f, i) => (
              <Text style={g.facturaTexto} key={i}>
                {f.FACTURA}
              </Text>
            ))}
          </View>
          <View style={g.valorTitulo}>
            <Text style={g.titulo}>VALOR DECLARADO</Text>
            <Text style={g.titulo}>MCIA</Text>
          </View>
          <Text style={g.valorTexto}>{valorTotal > 0 ? formatoDinero(valorTotal) : ""}</Text>
        </View>

        <View style={g.firmas}>
          <View style={g.fechasTitulos}>
            {["Día", "Mes", "Año", "Hora", "Min"].map((t) => (
              <Text style={g.fechaTitulo} key={t}>
                {t}
              </Text>
            ))}
          </View>
          {["FECHA DE ENVÍO:", "FECHA Y HRA DE RECIBO:"].map((etiqueta) => (
            <View style={g.fechaFila} key={etiqueta}>
              <Text style={g.fechaEtiqueta}>{etiqueta}</Text>
              {[0, 1, 2, 3, 4].map((c) => (
                <View style={[g.fechaCelda, c === 0 ? g.fechaCeldaPrimera : null]} key={c} />
              ))}
            </View>
          ))}
          <View style={g.conformidad}>
            <Text style={g.conformidadTitulo}>RECIBÍ A CONFORMIDAD</Text>
            <View style={g.conformidadPie}>
              <Text style={g.conformidadNit}>C.C o NIT:</Text>
              <Text style={g.conformidadNombre}>NOMBRE Y SELLO</Text>
            </View>
          </View>
          <Text style={g.fechaImpresion}>FECHA IMPRESIÓN: {fechaImpresion}</Text>
        </View>
      </View>

      <View style={g.pie}>
        <Text style={g.aviso}>
          IMPORTANTE: A PARTIR DE LA FECHA DE RECIBIDA LA MERCANCIA, SOLO SE ACEPTARÁN RECLAMOS HASTA LOS 3 DIAS SIGUIENTES.
        </Text>
        <View style={g.lineaCorte} />
      </View>
    </View>
  );

  return (
    <Page size="LETTER" style={g.pagina} wrap={false}>
      {copia(1)}
      {copia(2)}
      {copia(3)}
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
