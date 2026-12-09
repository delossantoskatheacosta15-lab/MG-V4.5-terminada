"use client";

import React, {
  useRef,
  useEffect,
  useCallback,
  useState,
  useMemo,
} from "react";
import {
  Box,
  CircularProgress,
  Snackbar,
  Alert,
  Typography,
} from "@mui/material";
import Banner from "@/app/components/banner/Banner";

// Componentes
import EncabezadoGuia from "@/app/components/Guias/EncabezadoGuia";
import DatosCliente from "@/app/components/Guias/DatosCliente";
import TabsGuia from "@/app/components/Guias/TabsGuia";
import PieGuia from "@/app/components/Guias/PieGuia";
import DialogoConfirmacion from "@/app/components/Guias/DialogoConfirmacion";
import BuscadorClientesDialog from "@/app/components/Guias/BuscadorClientesDialog";

// Hooks
import { useGuiaDespacho } from "@/app/hooks/useGuiaDespacho";

export default function GuiaDespachoModerna() {
  // Referencia para enfocar el input de número de guía al cargar
  const guiaInputRef = useRef(null);
  // Estado para controlar la generación del PDF
  const [generandoPDF, setGenerandoPDF] = useState(false);
  // Estado para mostrar notificaciones al usuario
  const [notificacion, setNotificacion] = useState({
    open: false,
    mensaje: "",
    tipo: "success",
  });
  // NUEVO: Estado para rastrear si la guía ha sido guardada
  const [guiaGuardada, setGuiaGuardada] = useState(false);

  // Hook personalizado que maneja toda la lógica de la guía de despacho
  const guiaHook = useGuiaDespacho();

  // Calcula el nombre del transportador basado en el código seleccionado
  const nombreTransportador = useMemo(() => {
    if (!guiaHook.datosGuia.transportador || !guiaHook.transportadores.length)
      return "";
    const encontrado = guiaHook.transportadores.find(
      (t) => t.codigo.toString() === guiaHook.datosGuia.transportador.toString()
    );
    return encontrado ? encontrado.nombre : guiaHook.datosGuia.transportador;
  }, [guiaHook.datosGuia.transportador, guiaHook.transportadores]);

  // Calcula el nombre del conductor basado en el código seleccionado
  const nombreConductor = useMemo(() => {
    if (!guiaHook.datosGuia.conductor || !guiaHook.conductores.length)
      return "";
    const encontrado = guiaHook.conductores.find(
      (c) => c.codigo.toString() === guiaHook.datosGuia.conductor.toString()
    );
    return encontrado ? encontrado.nombre : guiaHook.datosGuia.conductor;
  }, [guiaHook.datosGuia.conductor, guiaHook.conductores]);

  // Función para mostrar notificaciones
  const mostrarNotificacion = useCallback((mensaje, tipo = "success") => {
    setNotificacion({ open: true, mensaje, tipo });
  }, []);

  // Función para cerrar notificaciones
  const cerrarNotificacion = useCallback(() => {
    setNotificacion((prev) => ({ ...prev, open: false }));
  }, []);

  // Inicia el proceso de generación de PDF
  const handleIniciarPDF = useCallback(() => {
    setGenerandoPDF(true);
  }, []);

  // Maneja el resultado de la generación de PDF (éxito o error)
  const handlePDFCompletado = useCallback(
    (exitoso = true, mensaje = "") => {
      setGenerandoPDF(false);
      if (exitoso) {
        mostrarNotificacion("PDF generado correctamente", "success");
      } else {
        mostrarNotificacion(mensaje, "error");
      }
    },
    [mostrarNotificacion]
  );

  // Procesa el resultado de guardar la guía y muestra notificación correspondiente
  const manejarResultadoGuardado = useCallback(
    (resultado) => {
      if (resultado?.success) {
        mostrarNotificacion(
          `Guía guardada exitosamente${
            resultado.guiaId ? ` (ID: ${resultado.guiaId})` : ""
          }`,
          "success"
        );

        // Actualiza el número de guía en pantalla si se obtuvo un ID
        if (resultado.guiaId) {
          guiaHook.setNumeroGuia(resultado.guiaId.toString());
        }

        // NUEVO: Marcar que la guía ha sido guardada exitosamente
        setGuiaGuardada(true);
      } else if (resultado?.error) {
        mostrarNotificacion(`Error al guardar: ${resultado.error}`, "error");
        // NUEVO: Si hay error, la guía no está guardada
        setGuiaGuardada(false);
      }

      return resultado;
    },
    [mostrarNotificacion, guiaHook]
  );

  // Función principal para guardar la guía, llama al hook y maneja el resultado
  const handleGuardar = useCallback(async () => {
    // Usar la función del hook para crear una nueva guía desde cero
    const resultado = await guiaHook.crearNuevaGuiaDesdeCero();

    // Procesar el resultado y mostrar notificación
    return manejarResultadoGuardado(resultado);
  }, [guiaHook, manejarResultadoGuardado]);

  // NUEVO: Resetear el estado de guía guardada cuando se limpian los campos
  const handleLimpiarCampos = useCallback(() => {
    guiaHook.limpiarCampos();
    setGuiaGuardada(false);
  }, [guiaHook]);

  // NUEVO: Efecto para detectar cuando se carga una guía existente
  useEffect(() => {
    // Si hay un número de guía (se cargó una guía existente), considerar que está guardada
    if (guiaHook.numeroGuia && guiaHook.numeroGuia.trim() !== "") {
      setGuiaGuardada(true);
    } else {
      setGuiaGuardada(false);
    }
  }, [guiaHook.numeroGuia]);

  // Efecto: Si hay cambios sin guardar (snapshotOriginal), la guía no está completamente guardada
  useEffect(() => {
    if (guiaHook.snapshotOriginal) {
      setGuiaGuardada(false);
    }
  }, [guiaHook.snapshotOriginal]);

  // Enfocar el input de número de guía al cargar el componente
  useEffect(() => {
    if (guiaInputRef.current) {
      guiaInputRef.current.focus();
    }
  }, []);

  return (
    <Box sx={{ minHeight: "100vh", backgroundColor: "#F8FAFC" }}>
      <Banner />

      <Box
        sx={{
          maxWidth: 1200,
          mx: "auto",
          backgroundColor: "#ffffff",
          borderRadius: 2,
          boxShadow: 3,
          p: 3,
          mt: 3,
          mb: 6,
          position: "relative",
        }}
      >
        {/* Overlay de carga que aparece al generar PDF o guardar */}
        {(generandoPDF || guiaHook.guardando) && (
          <Box
            sx={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: "rgba(255, 255, 255, 0.8)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              zIndex: 1000,
              borderRadius: 2,
            }}
          >
            <Box sx={{ textAlign: "center" }}>
              <CircularProgress
                size={60}
                thickness={4}
              />
              <Box sx={{ mt: 2 }}>
                <Typography
                  variant="h6"
                  color="primary"
                >
                  {guiaHook.guardando
                    ? "Guardando guía..."
                    : "Generando PDF..."}
                </Typography>
                <Typography
                  variant="body2"
                  sx={{
                    color: "text.secondary"
                  }}
                >
                  Por favor espere
                </Typography>
              </Box>
            </Box>
          </Box>
        )}

        {/* Componente de encabezado con todas las props necesarias */}
        <EncabezadoGuia
          ref={guiaInputRef}
          numeroGuia={guiaHook.numeroGuia}
          setNumeroGuia={guiaHook.setNumeroGuia}
          buscarGuia={() => {}} // Función placeholder
          onLimpiarCampos={handleLimpiarCampos} // MODIFICADO: usar nueva función
          datosGuia={guiaHook.datosGuia}
          facturas={guiaHook.facturasEnTabla}
          empaques={guiaHook.empaques}
          onIniciarPDF={handleIniciarPDF}
          onPDFCompletado={handlePDFCompletado}
          generandoPDF={generandoPDF || guiaHook.guardando}
          nombreTransportador={nombreTransportador}
          nombreConductor={nombreConductor}
          onGuardar={handleGuardar}
          guardando={guiaHook.guardando}
          errorGuardar={guiaHook.errorGuardar}
          // NUEVO: Pasar el estado de guía guardada
          guiaGuardada={guiaGuardada}
          // NUEVO: Pasar si hay cambios sin guardar
          hayCambiosSinGuardar={!!guiaHook.snapshotOriginal}
        />

        {/* Componente de datos del cliente */}
        <DatosCliente
          datosGuia={guiaHook.datosGuia}
          setDatosGuia={guiaHook.setDatosGuia}
          cargandoCliente={guiaHook.cargandoCliente}
          errorCliente={guiaHook.errorCliente}
          onAbrirBuscador={() => guiaHook.setBuscadorAbierto(true)}
          transportadores={guiaHook.transportadores}
          conductores={guiaHook.transportadores}
          cargandoTransportadores={guiaHook.cargandoTransportadores}
        />

        {/* Componente de pestañas (facturas y empaques) */}
        <TabsGuia
          tabActivo={guiaHook.tabActivo}
          setTabActivo={guiaHook.setTabActivo}
          facturas={guiaHook.facturasEnTabla}
          onBuscarPorFactura={guiaHook.buscarPorFactura}
          onAgregarFila={guiaHook.agregarFilaFactura}
          onEliminarFila={guiaHook.eliminarFilaFactura}
          cargandoFactura={guiaHook.cargandoFactura}
          errorFactura={guiaHook.errorFactura}
          empaques={guiaHook.empaques}
          onEmpaquesChange={guiaHook.setEmpaques}
          onAgregarFilaEmpaque={guiaHook.agregarFilaEmpaque}
          onEliminarFilaEmpaque={guiaHook.eliminarFilaEmpaque}
          facturasDisponibles={guiaHook.facturasDisponibles}
          cargandoFacturasDisponibles={guiaHook.cargandoFacturasDisponibles}
          errorFacturasDisponibles={guiaHook.errorFacturasDisponibles}
          tiposEmpaque={guiaHook.tiposEmpaque || []}
        />

        {/* Componente de pie de página de la guía */}
        <PieGuia
          datosGuia={guiaHook.datosGuia}
          setDatosGuia={guiaHook.setDatosGuia}
        />
      </Box>

      {/* Diálogo de búsqueda de clientes */}
      <BuscadorClientesDialog
        open={guiaHook.buscadorAbierto}
        onClose={() => guiaHook.setBuscadorAbierto(false)}
        todosLosClientes={guiaHook.todosLosClientes}
        onSeleccionarCliente={guiaHook.seleccionarCliente}
        cargandoClientes={guiaHook.cargandoCliente}
      />

      {/* Diálogo de confirmación para limpiar el formulario */}
      <DialogoConfirmacion
        open={guiaHook.dialogoConfirmacionAbierto}
        onClose={guiaHook.cerrarDialogoConfirmacion}
        onConfirm={guiaHook.limpiarCamposConfirmado}
        titulo="Nueva guía"
        mensaje="¿Desea empezar una guía nueva? Se borrarán los datos que no estén guardados."
        textoConfirmar="Sí, nueva"
        textoCancelar="Cancelar"
        tipo="advertencia"
      />

      {/* Sistema de notificaciones (Snackbar) */}
      <Snackbar
        open={notificacion.open}
        autoHideDuration={6000}
        onClose={cerrarNotificacion}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
      >
        <Alert
          onClose={cerrarNotificacion}
          severity={notificacion.tipo}
          variant="filled"
        >
          {notificacion.mensaje}
        </Alert>
      </Snackbar>

      {/* Notificación específica para errores de transportadores */}
      {guiaHook.errorTransportadores && (
        <Snackbar
          open={!!guiaHook.errorTransportadores}
          autoHideDuration={6000}
          onClose={() => guiaHook.setErrorTransportadores("")}
          anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
        >
          <Alert
            onClose={() => guiaHook.setErrorTransportadores("")}
            severity="warning"
            variant="filled"
          >
            {guiaHook.errorTransportadores}
          </Alert>
        </Snackbar>
      )}
    </Box>
  );
}
