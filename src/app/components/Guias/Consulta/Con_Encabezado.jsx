"use client";

import React, {
  forwardRef,
  useState,
  useMemo,
  useCallback,
  useRef,
  useEffect,
} from "react";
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
  TextField,
  InputAdornment,
  CircularProgress,
  Paper,
  Alert,
} from "@mui/material";
import {
  FileText,
  Trash2,
  Save,
  X,
  Search,
  MapPin,
  Phone,
  User,
  Edit,
  Check,
  AlertCircle,
  Clear,
  ChevronLeft,
  ChevronRight,
  MoreHorizontal,
  FilePlus,
} from "lucide-react";
import { useSearchParams } from "next/navigation";

import ExportarPDF from "../ExportarPDF";
import { useRouter } from "next/navigation";
import { Conexion } from "@/conexion";
import ManageSearchIcon from "@mui/icons-material/ManageSearch";
import GuiasModal from "../../modals/GuiasModal";

// Componente de diálogo para confirmar la cancelación de edición
const DialogoCancelarEdicion = React.memo(
  ({ open, onClose, onConfirm, onCancelar }) => {
    // Define los colores utilizados en el diálogo
    const getColorsByType = () => {
      return {
        primary: "#b91c1c",
        light: "#fee2e2",
        border: "#f3e9d2",
        gradient: "linear-gradient(135deg, #FFFDF8, #FFF9F0)",
      };
    };

    const colors = getColorsByType();

    return (
      <Dialog
        open={open}
        onClose={onClose}
        maxWidth="xs"
        fullWidth
        slotProps={{
          paper: {
            sx: {
              borderRadius: 3,
              overflow: "hidden",
              boxShadow: "0 8px 32px rgba(0, 0, 0, 0.08)",
              border: "1px solid #e5e7eb",
            },
          }
        }}
      >
        <DialogTitle
          sx={{
            py: 2.5,
            px: 3,
            display: "flex",
            alignItems: "center",
            gap: 2,
            backgroundColor: "#f9fafb",
            borderBottom: "1px solid #e5e7eb",
          }}
        >
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: 40,
              height: 40,
              borderRadius: "50%",
              backgroundColor: colors.light, // Usa el color light del esquema
              color: colors.primary, // Usa el color primary (#b91c1c)
            }}
          >
            <AlertCircle size={20} />
          </Box>
          <Typography
            sx={{
              color: "#111827",
              fontWeight: 600,
              fontSize: "1.125rem",
            }}
          >
            Cancelar edición
          </Typography>
        </DialogTitle>

        <DialogContent sx={{ py: 3, px: 3 }}>
          <DialogContentText
            sx={{
              color: "#374151",
              fontSize: "0.95rem",
              lineHeight: 1.6,
              textAlign: "center", // Mantenemos el centrado original
            }}
          >
            ¿Está seguro de que desea cancelar la edición?
          </DialogContentText>

          <Box
            sx={{
              mt: 2,
              p: 2,
              backgroundColor: "#fef2f2",
              borderRadius: 1.5,
              borderLeft: `3px solid ${colors.primary}`, // Usa el color primary
            }}
          >
            <Typography
              sx={{
                color: "#991b1b",
                fontWeight: 500,
                fontSize: "0.9rem",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 0.75,
              }}
            >
              <AlertCircle size={16} />
              Se perderán todos los cambios no guardados.
            </Typography>
          </Box>
        </DialogContent>

        <DialogActions
          sx={{
            px: 3,
            pb: 3,
            display: "flex",
            justifyContent: "center",
            gap: 1.5,
          }}
        >
          <Button
            onClick={onCancelar}
            variant="outlined"
            sx={{
              borderRadius: 2,
              px: 3,
              py: 0.75,
              borderColor: "#d1d5db",
              color: "#6b7280",
              fontWeight: 500,
              textTransform: "none",
              "&:hover": {
                borderColor: "#9ca3af",
                backgroundColor: "#f9fafb",
              },
            }}
          >
            Continuar editando
          </Button>

          <Button
            onClick={onConfirm}
            variant="contained"
            sx={{
              borderRadius: 2,
              px: 3,
              py: 0.75,
              backgroundColor: colors.primary, // Usa el color primary (#b91c1c)
              fontWeight: 500,
              textTransform: "none",
              boxShadow: "0 1px 3px rgba(185, 28, 28, 0.3)",
              "&:hover": {
                backgroundColor: "#991b1b",
                boxShadow: "0 2px 5px rgba(185, 28, 28, 0.4)",
              },
            }}
          >
            Cancelar edición
          </Button>
        </DialogActions>
      </Dialog>
    );
  }
);
DialogoCancelarEdicion.displayName = "DialogoCancelarEdicion";

// Componente de paginación reutilizable para el modal de búsqueda
const PaginacionModal = React.memo(
  ({
    paginaActual,
    totalPaginas,
    onCambiarPagina,
    numerosPagina = [],
    cargando = false,
  }) => {
    // No renderizar si solo hay una página
    if (totalPaginas <= 1) return null;

    return (
      <Box
        sx={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          gap: 1,
          p: 2,
          borderTop: "1px solid #e0e0e0",
          backgroundColor: "#fafafa",
        }}
      >
        {/* Botón para ir a la página anterior */}
        <IconButton
          size="small"
          onClick={() => onCambiarPagina(paginaActual - 1)}
          disabled={paginaActual <= 1 || cargando}
          sx={{
            "&:disabled": { opacity: 0.5 },
            "&:hover": { backgroundColor: "rgba(25, 118, 210, 0.04)" },
          }}
        >
          <ChevronLeft size={18} />
        </IconButton>

        {/* Renderiza los números de página con posible indicador de elipsis */}
        {numerosPagina.map((numero, index, array) => {
          // Muestra "..." cuando hay un salto entre números de página consecutivos
          const mostrarElipsis = index > 0 && numero - array[index - 1] > 1;

          return (
            <React.Fragment key={numero}>
              {mostrarElipsis && (
                <Box sx={{ px: 1 }}>
                  <MoreHorizontal
                    size={16}
                    color="#666"
                  />
                </Box>
              )}

              <Button
                size="small"
                onClick={() => onCambiarPagina(numero)}
                disabled={cargando}
                sx={{
                  minWidth: 32,
                  height: 32,
                  borderRadius: "50%",
                  fontWeight: paginaActual === numero ? "bold" : "normal",
                  backgroundColor:
                    paginaActual === numero ? "#1976d2" : "transparent",
                  color: paginaActual === numero ? "white" : "#1976d2",
                  "&:hover": {
                    backgroundColor:
                      paginaActual === numero
                        ? "#1565c0"
                        : "rgba(25, 118, 210, 0.04)",
                  },
                  "&.Mui-disabled": {
                    color: paginaActual === numero ? "white" : "#1976d2",
                  },
                }}
              >
                {numero}
              </Button>
            </React.Fragment>
          );
        })}

        {/* Botón para ir a la página siguiente */}
        <IconButton
          size="small"
          onClick={() => onCambiarPagina(paginaActual + 1)}
          disabled={paginaActual >= totalPaginas || cargando}
          sx={{
            "&:disabled": { opacity: 0.5 },
            "&:hover": { backgroundColor: "rgba(25, 118, 210, 0.04)" },
          }}
        >
          <ChevronRight size={18} />
        </IconButton>

        {/* Indicador de página actual y total */}
        <Typography
          variant="caption"
          sx={{ ml: 2, color: "#666" }}
        >
          Página {paginaActual} de {totalPaginas}
        </Typography>
      </Box>
    );
  }
);
PaginacionModal.displayName = "PaginacionModal";

// Componente principal del encabezado de guía con funcionalidades de búsqueda y edición
const EncabezadoGuia = forwardRef(
  (
    {
      numeroGuia,
      setNumeroGuia,
      buscarGuia,
      onLimpiarCampos,
      datosGuia,
      facturas,
      empaques,
      onIniciarPDF,
      onPDFCompletado,
      generandoPDF,
      onSeleccionarGuia,
      modoEdicion = false,
      onActivarEdicion,
      onDesactivarEdicion,
      onGuardar,
      guardando = false,
      guiasExistentes = [],
      nombreTransportadorPDF = "",
      nombreConductorPDF = "",
      // Props para paginación en el modal de búsqueda
      onBuscarGuias,
      onCambiarPagina,
      paginacionBackend = {
        paginaActual: 1,
        guiasPorPagina: 20,
        totalGuias: 0,
        totalPaginas: 1,
        cargando: false,
      },
      cargandoGuiasExistentes = false,
      numerosPagina = [],
      terminoBusquedaModal = "",
    },
    ref
  ) => {
    const router = useRouter();
    const [openDialog, setOpenDialog] = useState(false);
    const [openBuscador, setOpenBuscador] = useState(false);
    const [buscandoGuia, setBuscandoGuia] = useState(false);
    const [terminoBusquedaModalLocal, setTerminoBusquedaModalLocal] =
      useState(terminoBusquedaModal);
    const [openCancelarEdicion, setOpenCancelarEdicion] = useState(false);
    const [openProcesos, setOpenProcesos] = useState(false);

    // Referencia para el timer de debounce en búsqueda en tiempo real
    const timeoutRef = useRef(null);

    // Sincroniza el término de búsqueda local con la prop del padre
    useEffect(() => {
      setTerminoBusquedaModalLocal(terminoBusquedaModal);
    }, [terminoBusquedaModal]);

    // Maneja la tecla Enter en el campo de búsqueda principal
    const handleKeyPress = (e) => {
      if (e.key === "Enter") {
        handleBuscarGuia();
      }
    };

    const searchParams = useSearchParams();

    useEffect(() => {
      const abrirModal = searchParams.get("abrirModal");
      if (abrirModal === "guias") {
        setOpenGuiasModal(true);
      }
    }, [searchParams]);

    // Activa el modo de edición
    const handleActivarEdicion = useCallback(() => {
      if (onActivarEdicion) onActivarEdicion();
    }, [onActivarEdicion]);

    // Abre el diálogo de confirmación para cancelar edición
    const handleCancelarEdicion = useCallback(() => {
      setOpenCancelarEdicion(true);
    }, []);

    // Confirma la cancelación de edición y desactiva el modo edición
    const handleConfirmarCancelarEdicion = useCallback(() => {
      setOpenCancelarEdicion(false);
      if (onDesactivarEdicion) onDesactivarEdicion();
    }, [onDesactivarEdicion]);

    // Ejecuta la función de guardado
    const handleGuardar = useCallback(() => {
      if (onGuardar) onGuardar();
    }, [onGuardar]);

    // Abre el diálogo de confirmación para regresar al inicio

    // Confirma la salida y navega a la página de inicio
    const handleConfirmarSalida = () => {
      setOpenDialog(false);
      router.push("/start");
    };

    // Cancela la salida al inicio
    const handleCancelarSalida = () => {
      setOpenDialog(false);
    };

    // Abre el modal de búsqueda de guías existentes
    const handleAbrirBuscador = () => {
      setOpenBuscador(true);
    };

    // Cierra el modal de búsqueda
    const handleCerrarBuscador = () => {
      setOpenBuscador(false);
    };

    // Selecciona una guía del modal de búsqueda y carga sus datos
    const handleSeleccionarGuiaBuscador = useCallback(
      (guia) => {
        setNumeroGuia(guia.numero);

        if (onSeleccionarGuia) {
          onSeleccionarGuia(guia.numero);
        }

        handleCerrarBuscador();
      },
      [setNumeroGuia, onSeleccionarGuia]
    );

    // Busca una guía por su número (búsqueda principal)
    const handleBuscarGuia = async () => {
      if (!numeroGuia.trim()) return;

      setBuscandoGuia(true);
      try {
        await buscarGuia(numeroGuia);
      } finally {
        setBuscandoGuia(false);
      }
    };

    // Realiza búsqueda en tiempo real con debounce para evitar múltiples peticiones
    const handleBuscarEnTiempoReal = useCallback(
      (termino) => {
        setTerminoBusquedaModalLocal(termino);

        // Limpia el timer anterior para evitar múltiples ejecuciones
        if (timeoutRef.current) {
          clearTimeout(timeoutRef.current);
        }

        // Establece un nuevo timer para ejecutar la búsqueda después de 300ms
        timeoutRef.current = setTimeout(() => {
          if (onBuscarGuias) {
            onBuscarGuias(termino);
          }
        }, 300);
      },
      [onBuscarGuias]
    );

    // Limpia el término de búsqueda en el modal
    const handleLimpiarBusquedaModal = () => {
      setTerminoBusquedaModalLocal("");
      if (onBuscarGuias) {
        onBuscarGuias("");
      }
    };

    // Limpia el timer cuando el componente se desmonta
    useEffect(() => {
      return () => {
        if (timeoutRef.current) {
          clearTimeout(timeoutRef.current);
        }
      };
    }, []);

    return (
      <Box sx={{ mb: 2 }}>
        {/* Diálogo de confirmación para regresar al inicio */}
        <Dialog
          open={openDialog}
          onClose={handleCancelarSalida}
          slotProps={{
            paper: {
              sx: {
                borderRadius: 3,
                minWidth: 420,
                overflow: "hidden",
                boxShadow: "0 8px 32px rgba(0, 0, 0, 0.08)",
                border: "1px solid #e5e7eb",
              },
            }
          }}
        >
          <DialogTitle
            sx={{
              py: 2.5,
              px: 3,
              display: "flex",
              alignItems: "center",
              gap: 2,
              backgroundColor: "#f9fafb",
              borderBottom: "1px solid #e5e7eb",
            }}
          >
            <Box
              sx={{
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                width: 40,
                height: 40,
                borderRadius: "50%",
                backgroundColor: "#fee2e2",
                color: "#dc2626",
              }}
            >
              <AlertCircle size={20} />
            </Box>
            <Typography
              sx={{
                color: "#111827",
                fontWeight: 600,
                fontSize: "1.125rem",
              }}
            >
              Confirmar salida
            </Typography>
          </DialogTitle>

          <DialogContent sx={{ py: 3, px: 3 }}>
            <DialogContentText
              sx={{
                color: "#374151",
                fontSize: "0.95rem",
                lineHeight: 1.6,
              }}
            >
              ¿Estás seguro de que quieres regresar al inicio?
            </DialogContentText>

            <Box
              sx={{
                mt: 2,
                p: 2,
                backgroundColor: "#fef2f2",
                borderRadius: 1.5,
                borderLeft: "3px solid #dc2626",
              }}
            >
              <Typography
                sx={{
                  color: "#991b1b",
                  fontWeight: 500,
                  fontSize: "0.9rem",
                  display: "flex",
                  alignItems: "center",
                  gap: 0.75,
                }}
              >
                <AlertCircle size={16} />
                Se perderán los cambios no guardados
              </Typography>
            </Box>
          </DialogContent>

          <DialogActions sx={{ px: 3, pb: 3, gap: 1.5 }}>
            <Button
              onClick={handleCancelarSalida}
              variant="outlined"
              sx={{
                borderRadius: 2,
                px: 3,
                py: 0.75,
                borderColor: "#d1d5db",
                color: "#6b7280",
                fontWeight: 500,
                textTransform: "none",
                "&:hover": {
                  borderColor: "#9ca3af",
                  backgroundColor: "#f9fafb",
                },
              }}
            >
              Cancelar
            </Button>

            <Button
              onClick={handleConfirmarSalida}
              variant="contained"
              autoFocus
              sx={{
                borderRadius: 2,
                px: 3,
                py: 0.75,
                backgroundColor: "#dc2626",
                fontWeight: 500,
                textTransform: "none",
                boxShadow: "0 1px 3px rgba(220, 38, 38, 0.3)",
                "&:hover": {
                  backgroundColor: "#b91c1c",
                  boxShadow: "0 2px 5px rgba(220, 38, 38, 0.4)",
                },
              }}
            >
              Confirmar
            </Button>
          </DialogActions>
        </Dialog>
        {/* Diálogo para confirmar cancelación de edición */}
        <DialogoCancelarEdicion
          open={openCancelarEdicion}
          onClose={() => setOpenCancelarEdicion(false)}
          onConfirm={handleConfirmarCancelarEdicion}
          onCancelar={() => setOpenCancelarEdicion(false)}
        />

        {/* Modal de búsqueda de guías existentes con paginación */}
        <Dialog
          open={openBuscador}
          onClose={handleCerrarBuscador}
          maxWidth="md"
          fullWidth
          slotProps={{
            paper: {
              sx: {
                borderRadius: 2,
                maxHeight: "80vh",
                display: "flex",
                flexDirection: "column",
              },
            }
          }}
        >
          <DialogTitle
            sx={{
              pb: 1,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              pr: 2,
            }}
          >
            <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
              <Search size={20} />
              <Typography
                variant="h6"
                component="span"
              >
                Buscar Guía Existente
              </Typography>
            </Box>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
              <Typography
                variant="caption"
                sx={{
                  color: "text.secondary"
                }}
              >
                {paginacionBackend.totalGuias > 0 &&
                  `Total: ${paginacionBackend.totalGuias} guías`}
              </Typography>
              {terminoBusquedaModalLocal && (
                <Button
                  size="small"
                  startIcon={<X size={14} />}
                  onClick={handleLimpiarBusquedaModal}
                  sx={{ textTransform: "none", ml: 1 }}
                >
                  Limpiar
                </Button>
              )}
            </Box>
          </DialogTitle>

          <DialogContent
            sx={{ p: 0, flex: 1, display: "flex", flexDirection: "column" }}
          >
            {/* Barra de búsqueda dentro del modal */}
            <Box sx={{ p: 2, borderBottom: "1px solid #e0e0e0" }}>
              <TextField
                autoFocus
                fullWidth
                value={terminoBusquedaModalLocal}
                onChange={(e) => handleBuscarEnTiempoReal(e.target.value)}
                placeholder="Buscar por codigo de cliente..."
                sx={{
                  "& .MuiInputBase-input": {
                    fontSize: "0.9rem",
                  },
                }}
                slotProps={{
                  input: {
                    startAdornment: (
                      <InputAdornment position="start">
                        {cargandoGuiasExistentes ? (
                          <CircularProgress size={16} />
                        ) : (
                          <Search size={18} />
                        )}
                      </InputAdornment>
                    ),
                    endAdornment: terminoBusquedaModalLocal && (
                      <IconButton
                        size="small"
                        onClick={handleLimpiarBusquedaModal}
                        edge="end"
                      >
                        <X size={16} />
                      </IconButton>
                    ),
                  }
                }}
              />
              <Typography
                variant="caption"
                sx={{
                  color: "text.secondary",
                  mt: 0.5,
                  display: "block"
                }}>
                Se buscará automáticamente al dejar de escribir (300ms)
              </Typography>
            </Box>

            {/* Encabezados de columnas en el modal */}
            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: "100px 120px 120px 1fr",
                bgcolor: "#f5f5f5",
                borderBottom: "1px solid #e0e0e0",
                p: 1.5,
                position: "sticky",
                top: 0,
                zIndex: 1,
              }}
            >
              <Typography
                variant="caption"
                sx={{ fontWeight: 600 }}
              >
                NRO GUÍA
              </Typography>
              <Typography
                variant="caption"
                sx={{ fontWeight: 600 }}
              >
                COD. CLIENTE
              </Typography>
              <Typography
                variant="caption"
                sx={{ fontWeight: 600 }}
              >
                FECHA
              </Typography>
              <Typography
                variant="caption"
                sx={{ fontWeight: 600 }}
              >
                NOMBRE CLIENTE
              </Typography>
            </Box>

            {/* Lista de guías encontradas */}
            <Box
              sx={{
                flex: 1,
                overflow: "auto",
                minHeight: 300,
                position: "relative",
              }}
            >
              {/* Estado de carga inicial */}
              {cargandoGuiasExistentes && guiasExistentes.length === 0 ? (
                <Box
                  sx={{
                    display: "flex",
                    justifyContent: "center",
                    alignItems: "center",
                    height: 200,
                  }}
                >
                  <CircularProgress />
                  <Typography sx={{ ml: 2 }}>Cargando guías...</Typography>
                </Box>
              ) : guiasExistentes.length === 0 ? (
                <Box
                  sx={{
                    display: "flex",
                    justifyContent: "center",
                    alignItems: "center",
                    height: 200,
                  }}
                >
                  <Typography sx={{
                    color: "text.secondary"
                  }}>
                    {terminoBusquedaModalLocal
                      ? `No se encontraron guías para "${terminoBusquedaModalLocal}"`
                      : "No hay guías cargadas"}
                  </Typography>
                </Box>
              ) : (
                <>
                  {/* Muestra la lista de guías */}
                  {guiasExistentes.map((guia, index) => (
                    <Box
                      key={`${guia.id}-${index}`}
                      sx={{
                        display: "grid",
                        gridTemplateColumns: "100px 120px 120px 1fr",
                        borderBottom: "1px solid #e0e0e0",
                        p: 0.75,
                        cursor: "pointer",
                        transition: "background-color 0.2s",
                        "&:hover": {
                          backgroundColor: "#f8f9fa",
                        },
                        alignItems: "center",
                      }}
                      onClick={() => handleSeleccionarGuiaBuscador(guia)}
                    >
                      <Typography
                        variant="body2"
                        sx={{
                          fontWeight: 600,
                          color: "#1976d2",
                          fontSize: "0.75rem",
                        }}
                      >
                        {guia.numero}
                      </Typography>
                      <Typography
                        variant="body2"
                        sx={{
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          fontSize: "0.75rem",
                          fontWeight: 500,
                        }}
                      >
                        {guia.codCliente || "-"}
                      </Typography>
                      <Typography
                        variant="body2"
                        sx={{ fontSize: "0.75rem" }}
                      >
                        {guia.fecha || "-"}
                      </Typography>
                      <Typography
                        variant="body2"
                        sx={{
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                          fontSize: "0.75rem",
                          color: "#374151",
                        }}
                      >
                        {guia.cliente || "-"}
                      </Typography>
                    </Box>
                  ))}

                  {/* Indicador de carga durante la paginación */}
                  {paginacionBackend.cargando && (
                    <Box
                      sx={{ display: "flex", justifyContent: "center", py: 2 }}
                    >
                      <CircularProgress size={20} />
                      <Typography sx={{ ml: 1 }}>
                        Cargando página {paginacionBackend.paginaActual}...
                      </Typography>
                    </Box>
                  )}
                </>
              )}
            </Box>

            {/* Componente de paginación */}
            {paginacionBackend.totalPaginas > 1 && (
              <PaginacionModal
                paginaActual={paginacionBackend.paginaActual}
                totalPaginas={paginacionBackend.totalPaginas}
                onCambiarPagina={onCambiarPagina}
                numerosPagina={numerosPagina}
                cargando={paginacionBackend.cargando}
              />
            )}
          </DialogContent>
        </Dialog>

        {/* Interfaz principal del encabezado */}
        <Grid
          container
          spacing={2}
          sx={{
            alignItems: "center",
            justifyContent: "space-between"
          }}>
          <Grid
            size={{ xs: 12, md: 6 }}
            sx={{ display: "flex", alignItems: "center", gap: 2 }}
          >
            <FileText style={{ width: 36, height: 36, color: "#DC2626" }} />
            <Box>
              <Typography
                variant="h6"
                sx={{ color: "#DC2626", fontWeight: 700 }}
              >
                CONSULTAR GUIA
              </Typography>
            </Box>
          </Grid>

          <Grid
            size={{ xs: 12, md: 6 }}
            sx={{
              display: "flex",
              alignItems: "center",
              justifyContent: "flex-end",
              gap: 1,
            }}
          >
            {/* Botón "Nueva guía": lleva a la pantalla de Nueva guía (solo en modo no edición) */}
            {!modoEdicion && (
              <Button
                variant="outlined"
                startIcon={<FilePlus />}
                onClick={() => router.push("/start/Guias/Nueva_guia")}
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
                Nueva guía
              </Button>
            )}

            {/* Botones para modo edición */}
            {modoEdicion ? (
              <>
                <Button
                  variant="contained"
                  startIcon={
                    guardando ? (
                      <CircularProgress
                        size={14}
                        color="inherit"
                      />
                    ) : (
                      <Check />
                    )
                  }
                  onClick={handleGuardar}
                  disabled={generandoPDF || guardando}
                  color="success"
                  sx={{
                    backgroundColor: "#059669",
                    "&:hover": {
                      backgroundColor: "#047857",
                    },
                    "&:disabled": {
                      backgroundColor: "#d1d5db",
                      color: "#9ca3af",
                    },
                  }}
                >
                  {guardando ? "Guardando..." : "Guardar"}
                </Button>

                <Button
                  variant="outlined"
                  startIcon={<X />}
                  onClick={handleCancelarEdicion}
                  disabled={generandoPDF || guardando}
                  color="error"
                  sx={{
                    borderColor: "#DC2626",
                    color: "#DC2626",
                    "&:hover": {
                      backgroundColor: "#FEF2F2",
                      borderColor: "#DC2626",
                    },
                  }}
                >
                  Cancelar
                </Button>
              </>
            ) : (
              /* Botón para activar modo edición */
              <Button
                variant="contained"
                startIcon={<Edit />}
                onClick={handleActivarEdicion}
                disabled={generandoPDF || guardando || !datosGuia?.codCliente}
                sx={{
                  backgroundColor: "#3B82F6",
                  "&:hover": {
                    backgroundColor: "#2563EB",
                  },
                  "&:disabled": {
                    backgroundColor: "#d1d5db",
                    color: "#9ca3af",
                  },
                }}
              >
                Editar
              </Button>
            )}

            {/* Componente para exportar a PDF */}
            <ExportarPDF
              datosGuia={datosGuia}
              facturas={facturas}
              empaques={empaques}
              numeroGuia={numeroGuia}
              onIniciarPDF={onIniciarPDF}
              onPDFCompletado={onPDFCompletado}
              disabled={generandoPDF || guardando || modoEdicion}
              nombreTransportador={nombreTransportadorPDF}
              nombreConductor={nombreConductorPDF}
            />

            {/* Botón para regresar al inicio */}
            <IconButton
              onClick={() => router.push("/start?abrirModal=guias")}
              disabled={generandoPDF || guardando}
              title="Regresar"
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

          {/* Campo principal de búsqueda de guía por número */}
          <Grid size={12}>
            <TextField
              ref={ref}
              label="Buscar guía por número"
              fullWidth
              size="small"
              value={numeroGuia}
              onChange={(e) => setNumeroGuia(e.target.value)}
              onKeyPress={handleKeyPress}
              disabled={
                generandoPDF || buscandoGuia || modoEdicion || guardando
              }
              placeholder="Ingrese el número de guía y presione Enter o la lupa para buscar"
              helperText={
                modoEdicion
                  ? "Modo edición activado. Deshabilita la búsqueda de guías."
                  : "Ingrese el número de guía existente para cargar los datos"
              }
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      {buscandoGuia ? (
                        <CircularProgress size={18} />
                      ) : (
                        <Search size={18} />
                      )}
                    </InputAdornment>
                  ),
                  endAdornment: (
                    <InputAdornment position="end">
                      <IconButton
                        onClick={handleAbrirBuscador}
                        disabled={
                          generandoPDF || buscandoGuia || modoEdicion || guardando
                        }
                        size="small"
                        title="Buscar guías existentes"
                        sx={{
                          color:
                            generandoPDF ||
                            buscandoGuia ||
                            modoEdicion ||
                            guardando
                              ? "text.disabled"
                              : "primary.main",
                        }}
                      >
                        <ManageSearchIcon size={18} />
                      </IconButton>
                    </InputAdornment>
                  ),
                }
              }}
            />
          </Grid>
        </Grid>

        <GuiasModal
          open={openProcesos}
          onClose={() => setOpenProcesos(false)}
        />
      </Box>
    );
  }
);

EncabezadoGuia.displayName = "EncabezadoGuia";
export default EncabezadoGuia;
