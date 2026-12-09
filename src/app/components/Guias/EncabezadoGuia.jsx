"use client";

import React, { forwardRef, useState } from "react";

import {
  Grid,
  Box,
  Button,
  IconButton,
  Typography,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  CircularProgress,
  Alert,
  Tooltip,
} from "@mui/material";

import {
  FileText,
  Trash2,
  FilePlus,
  Save,
  X,
  AlertCircle,
  Printer,
  Download,
} from "lucide-react";
import GuiasModal from "../modals/GuiasModal";

import ExportarPDF from "./ExportarPDF";

import { useRouter } from "next/navigation";
import { useSearchParams } from "next/navigation";
import { useEffect } from "react";

const EncabezadoGuia = forwardRef(
  (
    {
      numeroGuia,
      setNumeroGuia,
      onLimpiarCampos,
      datosGuia,
      facturas,
      empaques,
      onIniciarPDF,
      onPDFCompletado,
      generandoPDF,
      // NUEVAS PROPS: nombres ya calculados
      nombreTransportador = "",
      nombreConductor = "",
      // ✅ NUEVAS PROPS PARA GUARDADO
      onGuardar = null,
      guardando = false,
      errorGuardar = "",
      // NUEVO: Estado de guía guardada
      guiaGuardada = false,
      // NUEVO: Si hay cambios sin guardar
      hayCambiosSinGuardar = false,
    },
    ref
  ) => {
    // HOOKS Y ESTADOS LOCALES:
    const router = useRouter();
    const [openDialog, setOpenDialog] = useState(false);
    const [mostrarErrorGuardar, setMostrarErrorGuardar] = useState(false);
    const [OpenGuia, setOpenGuia] = useState(false);

    // Abre el diálogo de confirmación para regresar al inicio
    const handleRegresarInicio = () => {
      setOpenDialog(true);
    };

    // Confirma la salida y navega al inicio
    const handleConfirmarSalida = () => {
      setOpenDialog(false);
      router.push("/start");
    };

    // Cancela la salida y cierra el diálogo
    const handleCancelarSalida = () => {
      setOpenDialog(false);
    };

    // ✅ NUEVO: Manejar clic en guardar
    const handleGuardarClick = async () => {
      if (!onGuardar) {
        console.warn("⚠️ No hay función onGuardar configurada");
        return;
      }

      try {
        const resultado = await onGuardar();

        if (resultado?.success) {
          // Opcional: Actualizar número de guía en pantalla
          if (resultado.guiaId && setNumeroGuia) {
            setNumeroGuia(resultado.guiaId.toString());
          }

          // Cerrar cualquier error visible
          setMostrarErrorGuardar(false);
        } else if (resultado?.error) {
          // Mostrar error si existe
          setMostrarErrorGuardar(true);
        }
      } catch (error) {
        console.error("❌ Error inesperado al guardar:", error);
        setMostrarErrorGuardar(true);
      }
    };

    const searchParams = useSearchParams();

    useEffect(() => {
      const abrirModal = searchParams.get("abrirModal");
      if (abrirModal === "guias") {
        setOpenGuiasModal(true);
      }
    }, [searchParams]);

    // ✅ NUEVO: Cerrar alerta de error
    const handleCerrarError = () => {
      setMostrarErrorGuardar(false);
    };

    // NUEVO: Calcular si el botón de imprimir debe estar habilitado
    const puedeImprimir = () => {
      // Condiciones para habilitar el botón de imprimir:
      // 1. La guía debe estar guardada (guiaGuardada = true)
      // 2. No debe estar en proceso de guardado
      // 3. No debe estar generando PDF
      // 4. No debe haber cambios sin guardar
      // 5. Debe haber un número de guía válido

      return (
        guiaGuardada &&
        !guardando &&
        !generandoPDF &&
        !hayCambiosSinGuardar &&
        !!numeroGuia &&
        numeroGuia.trim() !== ""
      );
    };

    const imprimirHabilitado = puedeImprimir();

    return (
      <Box sx={{ mb: 2 }}>
        {/* Diálogo de confirmación para salir */}
        <Dialog
          open={openDialog}
          onClose={handleCancelarSalida}
          aria-labelledby="alert-dialog-title"
          aria-describedby="alert-dialog-description"
          slotProps={{
            paper: {
              sx: {
                borderRadius: 2,
                minWidth: 400,
              },
            }
          }}
        >
          <DialogTitle
            id="alert-dialog-title"
            sx={{
              bgcolor: "primary.main",
              color: "white",
              fontWeight: "bold",
              py: 2,
            }}
          >
            Confirmar salida
          </DialogTitle>

          <DialogContent sx={{ py: 3 }}>
            <DialogContentText
              id="alert-dialog-description"
              sx={{ color: "text.primary", fontSize: "1rem" }}
            >
              ¿Estás seguro de que quieres regresar al inicio?
              <Typography
                component="span"
                sx={{
                  color: "error.main",
                  fontWeight: "bold",
                  display: "block",
                  mt: 1,
                }}
              >
                Se perderán los cambios no guardados.
              </Typography>
            </DialogContentText>
          </DialogContent>

          <DialogActions
            sx={{
              px: 3,
              pb: 2,
              gap: 1,
            }}
          >
            <Button
              onClick={handleCancelarSalida}
              variant="outlined"
              color="primary"
              sx={{
                borderRadius: 1,
                px: 3,
              }}
            >
              Cancelar
            </Button>

            <Button
              onClick={handleConfirmarSalida}
              variant="contained"
              color="primary"
              autoFocus
              sx={{
                borderRadius: 1,
                px: 3,
              }}
            >
              Confirmar
            </Button>
          </DialogActions>
        </Dialog>

        {/* ✅ ALERTA DE ERROR DE GUARDADO */}
        {mostrarErrorGuardar && errorGuardar && (
          <Alert
            severity="error"
            onClose={handleCerrarError}
            sx={{ mb: 2 }}
          >
            <Typography variant="body2">
              <strong>Error al guardar:</strong> {errorGuardar}
            </Typography>
          </Alert>
        )}

        {/* Header principal */}
        <Grid
          container
          spacing={2}
          sx={{
            alignItems: "center",
            justifyContent: "space-between"
          }}>
          {/* Sección de título e icono */}
          <Grid
            size={{ xs: 12, md: 6 }}
            sx={{
              display: "flex",
              alignItems: "center",
              gap: 2,
            }}
          >
            {/* ÍCONO DE DOCUMENTO */}
            <FileText
              style={{
                width: 36,
                height: 36,
                color: "#d32f2f",
              }}
            />

            {/* TEXTO DEL TÍTULO */}
            <Box>
              <Typography
                variant="h6"
                sx={{
                  color: "#d32f2f",
                  fontWeight: 700,
                }}
              >
                NUEVA GUIA
              </Typography>

              {/* ✅ MOSTRAR ID DE GUÍA GUARDADA */}
              {numeroGuia && (
                <Typography
                  variant="caption"
                  sx={{
                    color: "#00796b",
                    fontWeight: 600,
                    display: "block",
                    mt: 0.5,
                  }}
                >
                  ID: {numeroGuia}
                  {/* NUEVO: Indicador de estado de guardado */}
                  {guiaGuardada && !hayCambiosSinGuardar && (
                    <Typography
                      component="span"
                      sx={{
                        color: "#00796b",
                        ml: 1,
                        fontSize: "0.7rem",
                        backgroundColor: "#d1fae5",
                        px: 1,
                        py: 0.25,
                        borderRadius: 1,
                      }}
                    >
                      ✓ Guardada
                    </Typography>
                  )}
                  {hayCambiosSinGuardar && (
                    <Typography
                      component="span"
                      sx={{
                        color: "#f59e0b",
                        ml: 1,
                        fontSize: "0.7rem",
                        backgroundColor: "#fef3c7",
                        px: 1,
                        py: 0.25,
                        borderRadius: 1,
                      }}
                    >
                      ⚠️ Cambios sin guardar
                    </Typography>
                  )}
                </Typography>
              )}
            </Box>
          </Grid>

          {/* Botones de acción del lado derecho */}
          <Grid
            size={{ xs: 12, md: 6 }}
            sx={{
              display: "flex",
              alignItems: "center",
              justifyContent: "flex-end",
              gap: 1,
            }}
          >
            {/* Botón "Nueva": deja el formulario en blanco para una guía nueva */}
            <Button
              variant="outlined"
              startIcon={<FilePlus />}
              onClick={onLimpiarCampos}
              disabled={generandoPDF || guardando}
              color="error"
              sx={{
                borderColor: "error.main",
                color: "error.main",
                "&:hover": {
                  backgroundColor: "error.main",
                  color: "white",
                  borderColor: "error.main",
                },
              }}
            >
              Nueva
            </Button>

            {/* ✅ BOTÓN GUARDAR MEJORADO */}
            <Tooltip
              title={errorGuardar ? `Error: ${errorGuardar}` : "Guardar guía"}
              arrow
              placement="top"
            >
              <span>
                {" "}
                {/* Wrapper para deshabilitar tooltip cuando el botón está deshabilitado */}
                <Button
                  variant="contained"
                  startIcon={
                    guardando ? (
                      <CircularProgress
                        size={16}
                        color="inherit"
                      />
                    ) : (
                      <Save />
                    )
                  }
                  onClick={handleGuardarClick}
                  disabled={generandoPDF || guardando}
                  sx={{
                    backgroundColor: guardando ? "#6b7280" : "#1976d2",
                    "&:hover": {
                      backgroundColor: guardando ? "#6b7280" : "#115293",
                    },
                    minWidth: 100,
                    position: "relative",
                    // Estilo cuando hay error
                    ...(errorGuardar && {
                      border: "1px solid #d32f2f",
                    }),
                  }}
                >
                  {guardando ? "Guardando..." : "Guardar"}

                  {/* Indicador visual de error */}
                  {errorGuardar && !guardando && (
                    <AlertCircle
                      size={16}
                      style={{
                        position: "absolute",
                        top: -5,
                        right: -5,
                        color: "#d32f2f",
                        backgroundColor: "white",
                        borderRadius: "50%",
                        padding: "2px",
                      }}
                    />
                  )}
                </Button>
              </span>
            </Tooltip>

            {/* Componente para exportar PDF - AHORA CONTROLADO POR ESTADO */}
            <ExportarPDF
              datosGuia={datosGuia}
              facturas={facturas}
              empaques={empaques}
              numeroGuia={numeroGuia}
              onIniciarPDF={onIniciarPDF}
              onPDFCompletado={onPDFCompletado}
              disabled={!imprimirHabilitado}
              nombreTransportador={nombreTransportador}
              nombreConductor={nombreConductor}
              modoValidacion="estricto" // Activa validaciones estrictas
              requiereGuardado={true} // Requiere que la guía tenga número asignado
              requiereFacturas={true} // Requiere al menos una factura
              mensajeDeshabilitado="Guarde la guía primero para habilitar la impresión"
            />

            {/* 🔁 BOTÓN X – AHORA ABRE EL MODAL DE GUÍAS */}
            <IconButton
              onClick={() => router.push("/start?abrirModal=guias")}
              disabled={generandoPDF || guardando}
              title="Abrir guías"
              aria-label="informes y procesos"
              sx={{
                "&:hover": {
                  backgroundColor: "error.light",
                  color: "error.main",
                },
              }}
            >
              <X />
            </IconButton>
          </Grid>
        </Grid>

        {/* ✅ NOTA SOBRE EL GUARDADO Y ESTADO DE IMPRESIÓN */}
        <Box sx={{ mt: 1 }}>
          {guardando && (
            <Typography
              variant="caption"
              sx={{
                color: "text.secondary",
                display: "block",
                fontStyle: "italic"
              }}>
              Guardando encabezado, facturas y empaques...
            </Typography>
          )}

          {/* NUEVO: Indicador de estado de impresión */}
          {!imprimirHabilitado && numeroGuia && (
            <Typography
              variant="caption"
              sx={{
                color: "text.secondary",
                display: "block",
                fontStyle: "italic"
              }}>
              {hayCambiosSinGuardar
                ? "⚠️ Guarde los cambios antes de imprimir"
                : !guiaGuardada
                ? "💾 Guarde la guía para habilitar la impresión"
                : "⏳ Espere a que termine el proceso actual"}
            </Typography>
          )}

          {imprimirHabilitado && (
            <Typography
              variant="caption"
              sx={{
                color: "success.main",
                display: "block",
                fontWeight: 500
              }}>
              ✓ Guía lista para imprimir
            </Typography>
          )}
        </Box>

        {/* MODAL DE GUÍAS */}
        <GuiasModal
          open={OpenGuia}
          onClose={() => setOpenGuia(false)}
        />
      </Box>
    );
  }
);

EncabezadoGuia.displayName = "EncabezadoGuia";
export default EncabezadoGuia;
