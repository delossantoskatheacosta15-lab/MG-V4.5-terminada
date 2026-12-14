"use client";

import React, { useState } from "react";
import PropTypes from "prop-types";
import { Button, CircularProgress } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import Swal from "sweetalert2";
import { Conexion } from "@/conexion";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/authContext";
import { formatoDinero } from "@/app/utils/formatoDinero";
import { esc } from "@/app/utils/escaparHtml";

const SepararPedido = ({
  pedidoId,
  clienteId,
  disabled = false,
  onSepararExitoso,
  productos = [],
  esRedireccionDesdeCrear = false,
}) => {
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  const { auth } = useAuth();

  const fetchClasificacionLineas = async () => {
    if (!pedidoId) return [];

    setLoading(true);
    try {
      const response = await fetch(
        `${Conexion.url}/pedidos/clasificacion/${pedidoId}`,
        {
          headers: {
            accept: "application/json",
          },
        },
      );

      // El servidor responde con error cuando el pedido no tiene líneas:
      // se trata como lista vacía y se avisa "Sin artículos"
      if (!response.ok) {
        console.warn(`Clasificación de líneas no disponible (${response.status})`);
        return [];
      }

      const data = await response.json();
      return Array.isArray(data) ? data : [];
    } catch (error) {
      console.warn("No se pudieron cargar las líneas del pedido:", error);
      Swal.fire({
        icon: "error",
        title: "Error",
        text: "No se pudieron cargar las líneas del pedido",
      });
      return [];
    } finally {
      setLoading(false);
    }
  };

  const fetchArticulosSeparar = async (clasificacion) => {
    setLoading(true);
    try {
      const response = await fetch(
        `${Conexion.url}/pedidos/articulos_separar/${pedidoId}/${clasificacion}`,
        {
          headers: {
            accept: "application/json",
          },
        },
      );

      if (!response.ok) {
        throw new Error("Error al obtener los artículos");
      }

      const data = await response.json();
      return data;
    } catch (error) {
      console.error("Error:", error);
      Swal.fire({
        icon: "error",
        title: "Error",
        text: "No se pudieron cargar los artículos",
      });
      return [];
    } finally {
      setLoading(false);
    }
  };

  const fetchPedidoOriginal = async () => {
    try {
      const response = await fetch(
        `${Conexion.url}/pedidos/encabezado/${pedidoId}`,
        {
          headers: {
            accept: "application/json",
          },
        },
      );

      if (!response.ok) {
        throw new Error("Error al obtener datos del pedido original");
      }

      return await response.json();
    } catch (error) {
      console.error("Error:", error);
      throw error;
    }
  };

  const eliminarArticulosPedidoOriginal = async (clasificacion) => {
    try {
      console.log(
        `Eliminando artículos de clasificación ${clasificacion} del pedido ${pedidoId}`,
      );

      const response = await fetch(
        `${Conexion.url}/pedidos/articulos/eliminar/${pedidoId}/${clasificacion}`,
        {
          method: "DELETE",
          headers: {
            accept: "application/json",
          },
        },
      );

      if (!response.ok) {
        const errorText = await response.text();
        console.error("Error al eliminar artículos:", errorText);
        return {
          success: false,
          error: errorText,
        };
      }

      const resultado = await response.json();
      console.log("Resultado eliminación:", resultado);

      return {
        success: true,
        resultado,
      };
    } catch (error) {
      console.error("Error en eliminación:", error);
      return {
        success: false,
        error: error.message,
      };
    }
  };

  const crearNuevoPedido = async (
    pedidoOriginal,
    lineaSeleccionada,
    articulos,
  ) => {
    setLoading(true);

    try {
      let prefijo;
      const prefijoOriginal = pedidoId.match(/[A-Z]+/)[0];

      if (
        prefijoOriginal === "PLW" ||
        prefijoOriginal === "TMW" ||
        prefijoOriginal === "TLW" ||
        prefijoOriginal === "PP"
      ) {
        prefijo = prefijoOriginal;
      } else if (prefijoOriginal === "PP") {
        prefijo = "PPW";
      } else {
        prefijo = "PLW";
      }

      const fechaActual = new Date().toISOString();
      const fechaSolo = fechaActual.split("T")[0];

      const responsePedidoFresco = await fetch(
        `${Conexion.url}/pedidos/encabezado/${pedidoId}`,
        {
          headers: { accept: "application/json" },
        },
      );

      let datosPedido = pedidoOriginal;
      if (responsePedidoFresco.ok) {
        datosPedido = await responsePedidoFresco.json();
        console.log("Datos frescos del pedido original:", datosPedido);
      }

      const nuevoPedidoData = {
        FECHA: fechaActual,
        CLIENTE: String(datosPedido.CLIENTE || "").trim() || "",
        NOMBRE_CLIENTE: String(datosPedido.NOMBRE_CLIENTE || "").trim() || "",
        DIREC_EMBARQUE: String(datosPedido.DIREC_EMBARQUE || "").trim() || "",
        DESC_DIREC_EMBARQUE:
          String(datosPedido.DESC_DIREC_EMBARQUE || "").trim() || "",
        DIRECCION_FACTURA:
          String(
            datosPedido.DIRECCION_FACTURA || datosPedido.DIRECCION || "",
          ).trim() || "",
        CONDICION_PAGO: parseInt(datosPedido.CONDICION_PAGO) || 0,
        VENDEDOR: String(datosPedido.VENDEDOR || "").trim() || "",
        DIVISION_GEOGRAFICA1:
          String(datosPedido.DIVISION_GEOGRAFICA1 || "").trim() || "",
        DIVISION_GEOGRAFICA2:
          String(datosPedido.DIVISION_GEOGRAFICA2 || "").trim() || "",
        U_CREADOPOR: String((auth?.PER_Usuario || auth?.USUARIO) || "").trim() || "",
        U_EDITADOPOR: String((auth?.PER_Usuario || auth?.USUARIO) || "").trim() || "",
        RUBRO1: String(datosPedido.RUBRO1 || "").trim() || "",
        RUBRO2: String(datosPedido.RUBRO2 || "").trim() || "",
        RUBRO3: String(pedidoId || "").trim() || "",
        RUBRO4: String(datosPedido.RUBRO4 || "").trim() || "",
        RUBRO5: String(datosPedido.RUBRO5 || "").trim() || "",
        OBSERVACIONES: String(datosPedido.OBSERVACIONES || "").trim() || "",
      };

      const responseNuevoPedido = await fetch(
        `${Conexion.url}/pedidos/encabezado_pedido/${prefijo}`,
        {
          method: "POST",
          headers: {
            accept: "application/json",
            "Content-Type": "application/json",
          },
          body: JSON.stringify(nuevoPedidoData),
        },
      );

      if (!responseNuevoPedido.ok) {
        const errorText = await responseNuevoPedido.text();
        console.log("Error del servidor:", errorText);
        throw new Error(
          `Error al crear el nuevo pedido: ${responseNuevoPedido.status} - ${errorText}`,
        );
      }

      const respuesta = await responseNuevoPedido.json();
      console.log("Respuesta del servidor (nuevo pedido):", respuesta);

      let nuevoPedidoId;
      if (typeof respuesta === "string") {
        nuevoPedidoId = respuesta;
      } else if (typeof respuesta === "object" && respuesta !== null) {
        nuevoPedidoId =
          respuesta.PEDIDO ||
          respuesta.id ||
          respuesta.pedidoId ||
          respuesta.numped ||
          respuesta.ID;

        if (!nuevoPedidoId) {
          for (const key of Object.keys(respuesta)) {
            const valor = respuesta[key];
            if (typeof valor === "string" && valor.match(/^[A-Z]+\d+$/)) {
              nuevoPedidoId = valor;
              break;
            }
          }
        }
      }

      nuevoPedidoId = String(nuevoPedidoId || respuesta).replace(
        /[^A-Z0-9]/gi,
        "",
      );
      console.log("ID del nuevo pedido:", nuevoPedidoId);

      const lineasPedido = articulos.map((articulo) => ({
        ARTICULO: articulo.ARTICULO,
        PRECIO_UNITARIO: parseFloat(articulo.PRECIO_UNITARIO),
        CANTIDAD_PEDIDA: parseFloat(articulo.CANTIDAD_PEDIDA),
        PORC_DESCUENTO:
          articulo.PORC_DESCUENTO === "0E-8"
            ? 0
            : parseFloat(articulo.PORC_DESCUENTO) || 0,
        PORC_IMPUESTO1: parseFloat(articulo.IVA) || 0,
        U_VALOR_IVA: parseFloat(articulo.IVA) || 0,
        BODEGA: "1",
        FECHA_ENTREGA: fechaSolo,
        FECHA_PROMETIDA: fechaSolo,
      }));

      const responseLineasMasivas = await fetch(
        `${Conexion.url}/pedidos/${nuevoPedidoId}/lineas-masivas/`,
        {
          method: "POST",
          headers: {
            accept: "application/json",
            "Content-Type": "application/json",
          },
          body: JSON.stringify(lineasPedido),
        },
      );

      let todasExitosas = false;
      let errorDetalle = null;

      if (responseLineasMasivas.ok) {
        todasExitosas = true;
        console.log(
          `Se agregaron ${articulos.length} líneas correctamente al pedido ${nuevoPedidoId}`,
        );
      } else {
        const errorText = await responseLineasMasivas.text();
        console.error("Error en creación masiva:", errorText);
        errorDetalle = errorText;

        try {
          const errorData = JSON.parse(errorText);
          if (errorData.detail) {
            errorDetalle = JSON.stringify(errorData.detail);
          }
        } catch (e) {}
      }

      let resultadoEliminacion = null;
      if (todasExitosas) {
        console.log(
          "Todos los artículos se agregaron correctamente. Procediendo a eliminar del pedido original...",
        );
        resultadoEliminacion = await eliminarArticulosPedidoOriginal(
          lineaSeleccionada.CLASIFICACION,
        );

        if (!resultadoEliminacion.success) {
          console.error(
            "Error al eliminar artículos del pedido original:",
            resultadoEliminacion.error,
          );
        }
      } else {
        console.warn(
          "No se eliminaron artículos del pedido original porque hubo errores en la creación masiva del nuevo pedido",
        );
      }

      if (todasExitosas) {
        return {
          success: true,
          nuevoPedidoId,
          articulosSeparados: articulos.length,
          lineaSeparada: lineaSeleccionada.LINEA,
          nombreCliente: datosPedido.NOMBRE_CLIENTE,
          eliminacionOriginal: resultadoEliminacion?.success || false,
          datosEnviados: nuevoPedidoData,
        };
      } else {
        return {
          success: false,
          parcial: true,
          nuevoPedidoId,
          errores: articulos.length,
          totalArticulos: articulos.length,
          lineaSeparada: lineaSeleccionada.LINEA,
          detallesErrores: errorDetalle,
          datosEnviados: nuevoPedidoData,
        };
      }
    } catch (error) {
      console.error("Error en el proceso de separación:", error);
      return {
        success: false,
        error: error.message,
      };
    } finally {
      setLoading(false);
    }
  };
  const formatearNumero = (valor) => {
    if (!valor) return "0";
    const numero = parseFloat(valor);
    if (numero % 1 === 0) {
      return numero.toString();
    }
    return numero.toFixed(2);
  };

  const formatearDescuento = (descuento) => {
    if (!descuento || descuento === "0E-8" || parseFloat(descuento) === 0) {
      return "0";
    }
    const numero = parseFloat(descuento);
    if (numero % 1 === 0) {
      return numero.toString();
    }
    return numero.toFixed(2);
  };

  const formatearIVA = (iva) => {
    if (!iva) return "0";
    const numero = parseFloat(iva);
    if (numero % 1 === 0) {
      return numero.toString();
    }
    return numero.toFixed(0);
  };

  const formatearMoneda = (valor) => formatoDinero(valor);

  const mostrarArticulos = async (lineaSeleccionada) => {
    const articulos = await fetchArticulosSeparar(
      lineaSeleccionada.CLASIFICACION,
    );

    if (articulos.length === 0) {
      Swal.fire({
        icon: "info",
        title: "Sin artículos",
        text: "Esta línea no tiene artículos para separar",
      });
      return;
    }

    const totalArticulos = articulos.length;
    const subtotal = articulos.reduce(
      (sum, a) =>
        sum + parseFloat(a.PRECIO_UNITARIO) * parseFloat(a.CANTIDAD_PEDIDA),
      0,
    );
    const totalIva = articulos.reduce((sum, a) => {
      const iva = parseFloat(a.IVA) || 0;
      const precio =
        parseFloat(a.PRECIO_UNITARIO) * parseFloat(a.CANTIDAD_PEDIDA);
      return sum + (precio * iva) / 100;
    }, 0);

    Swal.fire({
      title: null,
      width: "800px",
      customClass: {
        popup: "mi-borde-negro",
      },
      html: `
      <style>.mi-borde-negro {border:2px solid #000000 !important;}</style>
      <div style="font-family: Arial, sans-serif;">
        <h2 style="font-size: 20px; margin-bottom:15px; color:#333;">Artículos a Separar</h2>
        <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:15px;">
          <p style="font-size:14px; margin:0;">
            Línea seleccionada: <strong style="color:#d32f2f">${esc(
              lineaSeleccionada.LINEA,
            )} (${esc(lineaSeleccionada.CLASIFICACION)})</strong>
          </p>
          <p style="font-size:12px; margin:0; background:#e8f0fe; padding:5px 10px; border-radius:4px;">
            <strong>${totalArticulos}</strong> artículo(s) a separar
          </p>
        </div>
        <div style="margin-top:15px; border:1px solid #ddd; border-radius:4px; overflow:hidden;">
          <div style="display:grid; grid-template-columns:100px 1fr 80px 120px 60px 60px; background:#f5f5f5; padding:10px; border-bottom:1px solid #ddd; font-weight:bold; font-size:12px;">
            <div>Artículo</div>
            <div>Descripción</div>
            <div style="text-align:right;">Cantidad</div>
            <div style="text-align:right;">Precio Unit.</div>
            <div style="text-align:right;">Dto. %</div>
            <div style="text-align:right;">IVA %</div>
          </div>

          <div style="max-height:300px; overflow-y:auto;">
            ${articulos
              .map(
                (articulo) => `
                <div style="
                    display:grid;
                    grid-template-columns:100px 1fr 80px 120px 60px 60px;
                    padding:10px;
                    border-bottom: 1px solid #eee;
                    background:white;
                    font-size:12px;
                  "
                >
                  <div style="color:#1976d2; font-weight:bold;">${esc(
                    articulo.ARTICULO || "—",
                  )}</div>
                  <div>${esc(articulo.LINEA || "—")}</div>
                  <div style="text-align:right;">${formatearNumero(
                    articulo.CANTIDAD_PEDIDA,
                  )}</div>
                  <div style="text-align:right;">${formatearMoneda(
                    articulo.PRECIO_UNITARIO,
                  )}</div>
                  <div style="text-align:right;">${formatearDescuento(
                    articulo.PORC_DESCUENTO,
                  )}%</div>
                  <div style="text-align:right;">${formatearIVA(
                    articulo.IVA,
                  )}%</div>
                </div>
              `,
              )
              .join("")}
          </div>
        </div>

        <div style="margin-top:15px; padding:10px; background:#f9f9f9; border-radius:4px; font-size:13px;">
          <div style="display:flex; justify-content:flex-end; gap:20px;">
            <div><strong>Subtotal:</strong> ${formatearMoneda(subtotal)}</div>
            <div><strong>Total IVA:</strong> ${formatearMoneda(totalIva)}</div>
            <div><strong>Total:</strong> ${formatearMoneda(
              subtotal + totalIva,
            )}</div>
          </div>
        </div>

        <div style="margin-top:15px; font-size:12px; color:#666; text-align:center; padding:10px; background:#e8f0fe; border-radius:4px;">
          <strong>Nota:</strong> Los artículos mostrados serán separados del pedido original.
        </div>
      </div>
      `,
      confirmButtonColor: "#1976d2",
      confirmButtonText: "SEPARAR",
      showCancelButton: true,
      cancelButtonText: "Cancelar",
      cancelButtonColor: "#d32f2f",
      preConfirm: async () => {
        try {
          const pedidoOriginal = await fetchPedidoOriginal();
          const resultado = await crearNuevoPedido(
            pedidoOriginal,
            lineaSeleccionada,
            articulos,
          );

          if (resultado.success) {
            console.log(
              "SEPARACIÓN EXITOSA - Datos enviados:",
              resultado.datosEnviados,
            );

            Swal.fire({
              icon: "success",
              title: "Separación exitosa",
              text: `Nuevo pedido: ${resultado.nuevoPedidoId}. Redirigiendo`,
              timer: 3000,
              showConfirmButton: false,
            });

            setTimeout(() => {
              window.location.href = `/start/pedidos/pedidosC?pedidoId=${resultado.nuevoPedidoId}`;
            }, 1000);
          } else if (resultado.parcial) {
            console.log(
              "SEPARACIÓN PARCIAL - Datos enviados:",
              resultado.datosEnviados,
            );

            Swal.fire({
              icon: "warning",
              title: "Separación parcial",
              html: `
                <div style="text-align: left;">
                  <p>Se creó el pedido <strong>${esc(resultado.nuevoPedidoId)}</strong> pero ${esc(resultado.errores)} de ${esc(resultado.totalArticulos)} artículo(s) no pudieron ser agregados.</p>
                  <p style="color:#d32f2f; margin-top:10px;">Los artículos NO fueron eliminados del pedido original por seguridad.</p>
                </div>
              `,
              confirmButtonColor: "#1976d2",
              confirmButtonText: "Ver nuevo pedido",
              showCancelButton: true,
              cancelButtonText: "Quedarse aquí",
            }).then((result) => {
              if (result.isConfirmed) {
                window.location.href = `/start/pedidos/pedidosC?pedidoId=${resultado.nuevoPedidoId}`;
              }
            });
          } else {
            throw new Error(resultado.error || "Error desconocido");
          }

          return false;
        } catch (error) {
          Swal.showValidationMessage(`Error: ${error.message}`);
          return false;
        }
      },
    });
  };

  const handleSepararPedido = () => {
    if (!productos || productos.length === 0) {
      Swal.fire({
        icon: "info",
        title: "Sin productos",
        text: "Este pedido no tiene productos para separar.",
      });
      return;
    }
    Swal.fire({
      icon: "question",
      title: "¿Separar Pedido?",
      text: "¿Desea generar un pedido relacionado para SEPARAR LA LÍNEA?",
      showCancelButton: true,
      confirmButtonColor: "#1976d2",
      cancelButtonColor: "#d32f2f",
      confirmButtonText: "Sí",
      cancelButtonText: "No",
      focusCancel: true,
      didOpen: () => {
        const popup = Swal.getPopup();
        popup.style.border = "2px solid #000000";
        popup.style.borderRadius = "10px";
      },
    }).then(async (result) => {
      if (result.isConfirmed) {
        const lineas = await fetchClasificacionLineas();

        if (lineas.length === 0) {
          Swal.fire({
            icon: "info",
            title: "Sin artículos",
            text: "Este pedido no tiene artículos y/o líneas para separar",
          });
          return;
        }

        let selectedLinea = null;

        Swal.fire({
          icon: "info",
          title: "Seleccionar línea a separar",
          width: "600px",
          customClass: {
            popup: "mi-borde-negro",
          },
          html: `
          <style>.mi-borde-negro {border: 2px solid #000000 !important}</style>
            <div style="font-family: Arial, sans-serif;">
              <p style="margin-bottom:15px; font-size:14px;">Seleccione la línea del pedido que desea separar</p>

              <div style="margin-top:15px; border:1px solid #ddd; border-radius:4px;">
                <div style="background:#f5f5f5; padding:8px 12px; border-bottom:1px solid #ddd; font-weight:bold; font-size:13px;">
                  Líneas disponibles
                </div>
                <div>
                  <button 
                    type="button"
                    id="toggleAccordion"
                    style="
                      width:100%;
                      padding:10px 12px;
                      background:white;
                      border:none;
                      cursor:pointer;
                      font-weight:normal;
                      display:flex;
                      justify-content:space-between;
                      align-items:center;
                      border-bottom:1px solid #eee;
                      font-size:14px;
                    ">
                    <span style="color:#666;">Haga clic para ver las líneas</span>
                    <span id="accordionIcon" style="color:#666;">▼</span>
                  </button>

                  <div 
                    id="accordionContent"
                    style="
                      display:none;
                      max-height:300px;
                      overflow-y:auto;
                    ">
                    ${lineas
                      .map(
                        (linea, index) => `
                        <div 
                          class="linea-item" 
                          data-clasificacion='${esc(linea.CLASIFICACION || "")}'
                          data-linea='${esc(linea.LINEA || "")}'
                          style="
                            padding:8px 12px;
                            border-bottom: ${
                              index < lineas.length - 1
                                ? "1px solid #eee"
                                : "none"
                            };
                            cursor:pointer;
                            transition:background 0.2s;
                            background:white;
                            font-size:13px;
                          "
                          onmouseover="this.style.backgroundColor='#f5f9ff'"
                          onmouseout="this.style.backgroundColor='white'"
                        >
                          ${esc(linea.LINEA || "—")}
                        </div>
                      `,
                      )
                      .join("")}
                  </div>
                </div>
              </div>
              
              <div id="selectedLineaInfo" style="margin-top:15px; padding:10px 12px; background:#e8f0fe; border-radius:4px; display:none; font-size:13px; text-align:left; border-left:3px solid #1976d2;">
                <strong style="display:block; margin-bottom:5px;">Línea seleccionada:</strong>
                <div id="selectedLineaDetails"></div>
              </div>
            </div>
          `,
          confirmButtonColor: "#1976d2",
          confirmButtonText: "Ver Artículos",
          showCancelButton: true,
          cancelButtonText: "Cancelar",
          cancelButtonColor: "#d32f2f",
          didOpen: () => {
            const toggleBtn = document.getElementById("toggleAccordion");
            const content = document.getElementById("accordionContent");
            const icon = document.getElementById("accordionIcon");
            const selectedInfo = document.getElementById("selectedLineaInfo");
            const selectedDetails = document.getElementById(
              "selectedLineaDetails",
            );

            toggleBtn.addEventListener("click", (e) => {
              e.stopPropagation();
              const isVisible = content.style.display === "block";
              content.style.display = isVisible ? "none" : "block";
              icon.textContent = isVisible ? "▼" : "▲";
            });

            document.querySelectorAll(".linea-item").forEach((item) => {
              item.addEventListener("click", function () {
                const clasificacion = this.dataset.clasificacion;
                const linea = this.dataset.linea;

                selectedLinea = {
                  CLASIFICACION: clasificacion,
                  LINEA: linea,
                };

                document.querySelectorAll(".linea-item").forEach((el) => {
                  el.style.backgroundColor = "white";
                  el.style.fontWeight = "normal";
                });

                this.style.backgroundColor = "#e8f0fe";
                this.style.fontWeight = "bold";

                selectedInfo.style.display = "block";
                selectedDetails.innerHTML = `
                  <span style="font-weight:bold;">${esc(linea || "—")}</span>
                `;

                content.style.display = "none";
                icon.textContent = "▼";
              });
            });
          },
          preConfirm: () => {
            if (!selectedLinea) {
              Swal.showValidationMessage("Seleccione una línea primero");
              return false;
            }
            return selectedLinea;
          },
        }).then((result) => {
          if (result.isConfirmed && result.value) {
            mostrarArticulos(result.value);
          }
        });
      } else {
        console.log("MENSAJE DE PRUEBA 444");
      }
    });
  };

  return (
    <Button
      title="Separar Pedido"
      aria-label="Separar Pedido"
      variant="contained"
      sx={{
        color: "#ffffff",
        bgcolor: "#1976d2",
        "&:hover": { bgcolor: "#115293" },
        ...(disabled && { opacity: 0.6 }),
        width: "45px",
        minWidth: "45px",
        height: "35px",
        padding: 0,
      }}
      onClick={handleSepararPedido}
      disabled={disabled || loading || esRedireccionDesdeCrear}
    >
      {loading ? <CircularProgress size={24} color="inherit" /> : <AddIcon />}
    </Button>
  );
};

SepararPedido.propTypes = {
  pedidoId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  clienteId: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  disabled: PropTypes.bool,
  onSepararExitoso: PropTypes.func,
  productos: PropTypes.array,
  esRedireccionDesdeCrear: PropTypes.bool,
};

export default SepararPedido;
