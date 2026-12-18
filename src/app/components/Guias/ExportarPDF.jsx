"use client";

import { useCallback, memo } from "react";
import { Button, Tooltip } from "@mui/material";
import { Printer } from "lucide-react";
// El PDF se arma en GuiaPDFDocumento, que se descarga solo al imprimir
const cargarPDF = () => import("./GuiaPDFDocumento");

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

        const { crearPDFGuia } = await cargarPDF();
        const blob = await crearPDFGuia({
          datosGuia: datosGuia || {},
          facturas: facturas || [],
          empaques: empaques || [],
          numeroGuia: numeroGuia || "180980",
          // Pasar los nombres directamente al PDF
          nombreTransportador,
          nombreConductor,
        });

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
            color="pdf"
            startIcon={<Printer size={18} />}
            onClick={generarYDescargarPDF}
            disabled={estaDeshabilitado}
            sx={{
              "&:disabled": {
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
