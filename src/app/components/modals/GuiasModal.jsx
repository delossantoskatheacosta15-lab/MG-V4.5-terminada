// Versión alternativa con checkboxes cuadrados exactos como la imagen
"use client";

import {
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Box,
  Typography,
  IconButton,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import { useRouter } from "next/navigation";
import { useState } from "react";

const GuiasModal = ({ open, onClose }) => {
  const router = useRouter();
  const [procesosExpandido, setProcesosExpandido] = useState(false);

  const handleNavigation = (path) => {
    onClose();
    router.push(path);
  };

  const secciones = [
    {
      titulo: "VARIOS",
      items: [
        {
          texto: "DEPURAR pendientes por Vendedor",
          completado: true,
          accion: () => handleNavigation("/start/Depurar_Pendientes"),
        },
        {
          texto: "INFORME pedidos sin subir",
          completado: true,
          accion: () =>
            handleNavigation("/start/InformesInexistente/ByEncabezado"),
        },
        {
          texto: "INFORME pedidos sin subir-Artículos",
          completado: true,
          accion: () =>
            handleNavigation("/start/InformesInexistente/ByArticulos"),
        },

        {
          texto:
            "RESUMEN pedidos DIGITADOS por vendedor PENDIENTES POR FACTURAR",
          completado: true,
          accion: () =>
            handleNavigation("/start/procesos/ResumenPendientesFacturar"),
        },
        {
          texto:
            "DETALLE pedidos DIGITADOS por vendedor PENDIENTES POR FACTURAR",
          completado: true,
          accion: () =>
            handleNavigation("/start/procesos/DetallePendientesFacturar"),
        },
        {
          texto: "Cambiar Cliente Pedido - Punto Naranja",
          completado: false,
        },
        {
          texto: "Gestión pedidos consultar",
          completado: false,
        },
        {
          texto: "VENTAS D UNA",
          completado: false,
        },
        {
          texto: "Procesos CEDI",
          completado: true,
          expandible: true,
          expandido: procesosExpandido,
          toggleExpandido: () => setProcesosExpandido(!procesosExpandido),
        },
        {
          texto:
            "Auditoría FACTURAS que no han subido a la DIAN porque no se le puso el chulito al CLIENTE de GENERA DOCUMENTO ELECTRÓNICO",
          completado: false,
        },
      ],
    },
    {
      titulo: "DESPACHOS",
      items: [
        {
          texto: "Ubicación Mercancía en bodega",
          completado: false,
        },
        {
          texto: "Motivos devoluciones",
          completado: false,
        },

        {
          texto: "Nueva Guía",
          completado: true,
          accion: () => handleNavigation("/start/Guias/Nueva_guia"),
        },
        {
          texto: "Consultar Guía",
          completado: true,
          accion: () => handleNavigation("/start/Guias/Consultar_guia"),
        },
        {
          texto: "Tipo Empaque",
          completado: true,
          accion: () => handleNavigation("/start/Guias/admin_emp"),
        },

        {
          texto: "Transportadores",
          completado: true,
          accion: () => handleNavigation("/start/Guias/admin_trans"),
        },
        {
          texto: "Digitar facturas para seguimiento CEDI",
          completado: true,
          accion: () => handleNavigation("/start/Guias/Seguimiento_cedi"),
        },
      ],
    },
  ];

  const procesosCediItems = [
    {
      texto: "Recepción Pedidos",
      completado: true,
      accion: () => handleNavigation("/start/procesos/recepcion"),
    },
    {
      texto: "Asignación Pedidos",
      completado: true,
      accion: () => handleNavigation("/start/procesos/asignacionPedidos"),
    },
    {
      texto: "Consultar Gestión",
      completado: true,
      accion: () => handleNavigation("/start/procesos/consultarGestion"),
    },
    {
      texto: "Seguimiento pedidos",
      completado: true,
      accion: () => handleNavigation("/start/procesos/seguimiento_pedidos"),
    },
  ];

  return (
    <Dialog
      open={open}
      onClose={onClose}
      maxWidth="md"
      fullWidth
      slotProps={{
        paper: {
          sx: {
            borderRadius: 0,
            boxShadow: 24,
            maxWidth: 700,
            minHeight: 550,
            overflow: "hidden",
          },
        }
      }}
    >
      {/* Encabezado minimalista */}
      <DialogTitle
        sx={{
          bgcolor: "#fff",
          color: "#000",
          py: 1.5,
          px: 2.5,
          borderBottom: "2px solid #494949",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
        }}
      >
        <Typography
          variant="h6"
          component="div"
          sx={{
            fontWeight: "bold",
            fontSize: "1rem",
            color: "#000",
          }}
        >
          INFORMES Y PROCESOS
        </Typography>
        <IconButton
          aria-label="cerrar"
          onClick={onClose}
          sx={{
            color: "#424242",
            "&:hover": { bgcolor: "#f0f0f0", color: "#000" },
          }}
          size="small"
        >
          <CloseIcon fontSize="small" />
        </IconButton>
      </DialogTitle>

      <DialogContent sx={{ p: 0 }}>
        <Box sx={{ p: 2.5 }}>
          {secciones.map((seccion, seccionIndex) => {
            // CAMBIO: Filtrar items para mostrar solo los completados,
            //  los que son False son modulos aun no completados
            const itemsVisibles = seccion.items.filter(
              (item) => item.completado === true
            );

            // CAMBIO: Si no hay items visibles, no renderizar la sección
            if (itemsVisibles.length === 0) return null;

            return (
              <Box
                key={seccionIndex}
                sx={{ mb: 3 }}
              >
                {/* Título de sección con fondo gris */}
                <Typography
                  variant="subtitle2"
                  sx={{
                    mb: 1.5,
                    color: "#000",
                    fontWeight: "bold",
                    fontSize: "0.9rem",
                    bgcolor: "#f0f0f0",
                    p: 1,
                    pl: 1.5,
                    borderRadius: "2px",
                    letterSpacing: "0.5px",
                  }}
                >
                  {seccion.titulo}
                </Typography>

                {/* Lista de items (solo visibles) */}
                <Box sx={{ pl: 1 }}>
                  {itemsVisibles.map((item, itemIndex) => (
                    <Box key={itemIndex}>
                      {/* Item principal con checkbox cuadrado */}
                      <Box
                        sx={{
                          display: "flex",
                          alignItems: "flex-start",
                          cursor:
                            item.accion || item.expandible
                              ? "pointer"
                              : "default",
                          "&:hover":
                            item.accion || item.expandible
                              ? {
                                  bgcolor: "#f5f5f5",
                                }
                              : {},
                        }}
                        onClick={
                          item.expandible
                            ? item.toggleExpandido
                            : item.accion || undefined
                        }
                      >
                        {/* Checkbox cuadrado - para items expandibles mostramos un indicador diferente */}
                        {item.expandible ? (
                          <Box
                            sx={{
                              width: 18,
                              height: 18,
                              border: "2px solid #ccc",
                              borderRadius: "3px",
                              mr: 1.5,
                              mt: 0.3,
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              bgcolor: "transparent",
                              flexShrink: 0,
                              position: "relative",
                            }}
                          >
                            {/* Indicador de expansión (triángulo) */}
                            <Box
                              sx={{
                                width: 0,
                                height: 0,
                                borderLeft: "4px solid transparent",
                                borderRight: "4px solid transparent",
                                borderTop: item.expandido
                                  ? "0"
                                  : "6px solid #666",
                                borderBottom: item.expandido
                                  ? "6px solid #666"
                                  : "0",
                                transition: "transform 0.2s",
                              }}
                            />
                          </Box>
                        ) : (
                          <Box
                            sx={{
                              width: 18,
                              height: 18,
                              border: `2px solid ${
                                item.completado ? "#424242" : "#ccc"
                              }`,
                              borderRadius: "3px",
                              mr: 1.5,
                              mt: 0.3,
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              bgcolor: item.completado
                                ? "#424242"
                                : "transparent",
                              flexShrink: 0,
                            }}
                          >
                            {item.completado && (
                              <Box
                                sx={{
                                  width: 10,
                                  height: 10,
                                  bgcolor: "#fff",
                                  borderRadius: "1px",
                                }}
                              />
                            )}
                          </Box>
                        )}

                        <Typography
                          sx={{
                            flex: 1,
                            fontSize: "0.85rem",
                            color: item.completado ? "#424242" : "#000",
                            fontWeight: item.completado ? "500" : "400",
                            lineHeight: 1.4,
                            letterSpacing: "0.3px",
                          }}
                        >
                          {item.texto}
                        </Typography>
                      </Box>

                      {/* Mostrar subitems de Procesos CEDI cuando esté expandido */}
                      {item.expandible && item.expandido && (
                        <Box sx={{ pl: 5, mt: 0.5, mb: 1 }}>
                          {procesosCediItems.map(
                            (procesoItem, procesoIndex) => (
                              <Box
                                key={procesoIndex}
                                sx={{
                                  display: "flex",
                                  alignItems: "flex-start",
                                  mb: 1,
                                  cursor: "pointer",
                                  "&:hover": {
                                    bgcolor: "#f5f5f5",
                                  },
                                }}
                                onClick={procesoItem.accion}
                              >
                                {/* Checkbox cuadrado para subitems */}
                                <Box
                                  sx={{
                                    width: 16,
                                    height: 16,
                                    border: `2px solid ${
                                      procesoItem.completado
                                        ? "#424242"
                                        : "#ccc"
                                    }`,
                                    borderRadius: "3px",
                                    mr: 1.5,
                                    mt: 0.3,
                                    display: "flex",
                                    alignItems: "center",
                                    justifyContent: "center",
                                    bgcolor: procesoItem.completado
                                      ? "#424242"
                                      : "transparent",
                                    flexShrink: 0,
                                  }}
                                >
                                  {procesoItem.completado && (
                                    <Box
                                      sx={{
                                        width: 8,
                                        height: 8,
                                        bgcolor: "#fff",
                                        borderRadius: "1px",
                                      }}
                                    />
                                  )}
                                </Box>

                                <Typography
                                  sx={{
                                    flex: 1,
                                    fontSize: "0.8rem",
                                    color: procesoItem.completado
                                      ? "#424242"
                                      : "#000",
                                    fontWeight: procesoItem.completado
                                      ? "500"
                                      : "400",
                                    lineHeight: 1.4,
                                    letterSpacing: "0.3px",
                                  }}
                                >
                                  {procesoItem.texto}
                                </Typography>
                              </Box>
                            )
                          )}
                        </Box>
                      )}

                      {/* Subitems originales con cuadrados vacíos (mantener compatibilidad) */}
                      {item.subitems && !item.expandible && (
                        <Box sx={{ pl: 5, mt: 0.5 }}>
                          {item.subitems.map((subitem, subIndex) => (
                            <Box
                              key={subIndex}
                              sx={{
                                display: "flex",
                                alignItems: "flex-start",
                                mb: 0.5,
                              }}
                            >
                              {/* Cuadrado vacío pequeño */}
                              <Box
                                sx={{
                                  width: 14,
                                  height: 14,
                                  border: "1px solid #999",
                                  borderRadius: "2px",
                                  mr: 1.2,
                                  mt: 0.2,
                                  flexShrink: 0,
                                }}
                              />
                              <Typography
                                sx={{
                                  fontSize: "0.8rem",
                                  color: "#666",
                                  lineHeight: 1.4,
                                  fontStyle: "italic",
                                }}
                              >
                                {subitem}
                              </Typography>
                            </Box>
                          ))}
                        </Box>
                      )}
                    </Box>
                  ))}
                </Box>
              </Box>
            );
          })}
        </Box>
      </DialogContent>

      {/* Nota al pie */}
      <DialogActions
        sx={{
          justifyContent: "flex-start",
          py: 1.5,
          px: 2.5,
          bgcolor: "#ffffff",
          borderTop: "1px solid #ffffff",
        }}
      >
        <Typography
          variant="caption"
          sx={{
            color: "#d32f2f",
            fontWeight: "500",
            fontSize: "0.75rem",
          }}
        >
          *Solo lo resaltado esta enlazado a SoftlandERP
        </Typography>
      </DialogActions>
    </Dialog>
  );
};

export default GuiasModal;
