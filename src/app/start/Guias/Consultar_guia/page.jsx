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

// Componentes de la interfaz de guía
import EncabezadoGuia from "@/app/components/Guias/Consulta/Con_Encabezado";
import DatosCliente from "@/app/components/Guias/Consulta/Con_Datos_clientes";
import TabsGuia from "@/app/components/Guias/Consulta/Con_Tabsguia";
import PieGuia from "@/app/components/Guias/Consulta/Con_PieGuia";
import DialogoConfirmacion from "@/app/components/Guias/DialogoConfirmacion";

// Hook personalizado para manejar los datos de la guía
import { useGuiaDespacho } from "@/app/hooks/useGuiaDespacho";

// Configuración de conexión a la API
import { Conexion } from "@/conexion";

// Número de guía que viene en el enlace (?guia=123), o null
const guiaDelEnlace = () => {
  const guia = new URLSearchParams(window.location.search).get("guia")?.trim();
  return guia && /^\d+$/.test(guia) ? guia : null;
};

export default function GuiaDespachoModerna() {
  // 1. Referencias
  const guiaInputRef = useRef(null); // Referencia para el input de búsqueda de guía

  // 2. Referencias estables para funciones de notificación
  const funcionesRef = useRef({
    mostrarNotificacion: null,
    cerrarNotificacion: null,
  });

  // 3. Estados de la interfaz de usuario
  const [generandoPDF, setGenerandoPDF] = useState(false); // Controla la generación de PDF
  const [guardando, setGuardando] = useState(false); // Controla el estado de guardado
  const [modoEdicionGlobal, setModoEdicionGlobal] = useState(false); // Modo de edición global

  // Estado para las notificaciones (snackbar)
  const [notificacion, setNotificacion] = useState({
    open: false,
    mensaje: "",
    tipo: "success",
  });

  // Estados para la lista de guías existentes
  const [guiasExistentes, setGuiasExistentes] = useState([]);
  const [cargandoGuiasExistentes, setCargandoGuiasExistentes] = useState(false);
  const [cargandoMas, setCargandoMas] = useState(false);

  // Estado para la paginación de guías desde el backend
  const [paginacionBackend, setPaginacionBackend] = useState({
    paginaActual: 1,
    guiasPorPagina: 20,
    totalGuias: 0,
    totalPaginas: 1,
    cargando: false,
    hasMore: false,
    ultimaBusqueda: "",
  });

  // Estado para la búsqueda en el modal de guías
  const [busquedaModal, setBusquedaModal] = useState({
    termino: "",
    buscando: false,
    terminoAnterior: "", // Para detectar cambios en la búsqueda
  });

  // 4. Inicializar funciones estables (notificaciones) una sola vez al montar
  useEffect(() => {
    funcionesRef.current.mostrarNotificacion = (mensaje, tipo = "success") => {
      setNotificacion({ open: true, mensaje, tipo });
    };

    funcionesRef.current.cerrarNotificacion = () => {
      setNotificacion((prev) => ({ ...prev, open: false }));
    };
  }, []);

  // 5. Hook de datos principal - maneja la lógica de negocio de la guía
  const {
    numeroGuia,
    setNumeroGuia,
    tabActivo,
    setTabActivo,
    cargandoCliente,
    errorCliente,
    datosGuia,
    setDatosGuia,
    facturasEnTabla,
    setFacturasEnTabla,
    empaques,
    setEmpaques,
    transportadores,
    conductores,
    todosTransportadores,
    cargandoTransportadores,
    buscadorAbierto,
    setBuscadorAbierto,
    dialogoConfirmacionAbierto,
    facturasDisponibles,
    cargandoFacturasDisponibles,
    errorFacturasDisponibles,
    iniciarModoEdicion,
    cancelarEdicion,
    guardarCambiosInteligente,
    guardando: guardandoHook,
    errorGuardar,
    limpiarCampos,
    limpiarCamposConfirmado,
    cerrarDialogoConfirmacion,
    buscarCliente,
    seleccionarCliente,
    buscarPorFactura,
    agregarFilaFactura,
    eliminarFilaFactura,
    agregarFilaEmpaque,
    eliminarFilaEmpaque,
    buscarGuiaPorNumero,
    todosLosClientes,
  } = useGuiaDespacho();

  // Referencia estable para la lista de clientes (evita dependencias circulares)
  const todosLosClientesRef = useRef(todosLosClientes);
  useEffect(() => {
    todosLosClientesRef.current = todosLosClientes;
  }, [todosLosClientes]);

  // Función para generar datos de ejemplo cuando la API no responde
  const generarDatosEjemploConNombresReales = (cantidad) => {
    const nombresClientesReales = [
      "Almacenes Éxito S.A.",
      "Alkosto S.A. Centro Comercial",
      "Falabella Colombia S.A.",
      "Homecenter Sodimac Colombia",
      "Jumbo Colombia S.A.S.",
      "Supermercados Olimpica",
      "Metro S.A. Cadena de Supermercados",
      "Carulla Vivero S.A.",
      "Éxito Express Tienda de Barrio",
      "Makro Colombia S.A.S.",
      "Cencosud Colombia S.A.",
      "Oxxo Colombia",
      "D1 Colombia",
      "Justo y Bueno",
      "Farmatodo Colombia",
      "Éxito WOW",
      "Carrefour Colombia",
      "La 14 Supermercados",
      "Super Inter",
      "Mercaldas",
    ];

    const ciudadesEjemplo = [
      "Medellín",
      "Bogotá",
      "Cali",
      "Barranquilla",
      "Cartagena",
      "Bucaramanga",
      "Pereira",
      "Manizales",
      "Cúcuta",
      "Villavicencio",
    ];

    const guiasEjemplo = [];

    for (let i = 0; i < cantidad; i++) {
      const indice = i % nombresClientesReales.length;
      const codigoCliente = `CL${String(i + 1).padStart(4, "0")}`;

      guiasEjemplo.push({
        id: (180000 + i).toString(),
        numero: (180000 + i).toString(),
        codCliente: codigoCliente,
        cliente: nombresClientesReales[indice],
        contacto: `Contacto ${i + 1}`,
        ciudad: ciudadesEjemplo[indice % ciudadesEjemplo.length],
        destino: `Calle ${i + 1} #${(i % 100) + 10}-${(i % 50) + 20}, ${
          ciudadesEjemplo[indice % ciudadesEjemplo.length]
        }`,
        telefono: `300${String(1000000 + i).slice(-7)}`,
        transportador: `TR${String((i % 5) + 1).padStart(2, "0")}`,
        conductor: `CD${String((i % 3) + 1).padStart(2, "0")}`,
        notas: i % 3 === 0 ? "Entrega antes de las 3pm" : "",
        fecha: new Date(Date.now() - i * 86400000)
          .toLocaleDateString("es-ES", {
            day: "2-digit",
            month: "short",
            year: "numeric",
          })
          .replace(/ /g, "-"),
        fechaCreacion: new Date(Date.now() - i * 86400000),
        estado: i % 2 === 0 ? "Despachado" : "Pendiente",
      });
    }

    return guiasEjemplo;
  };

  // Función principal para cargar guías paginadas desde el backend
  const cargarGuiasPaginadas = useCallback(
    async (pagina = 1, busqueda = "", agregar = false) => {
      // Evitar llamadas duplicadas si ya está cargando
      if (paginacionBackend.cargando) {
        return guiasExistentes;
      }

      setCargandoGuiasExistentes(true);
      setPaginacionBackend((prev) => ({ ...prev, cargando: true }));

      try {
        const skip = (pagina - 1) * paginacionBackend.guiasPorPagina;
        const limit = paginacionBackend.guiasPorPagina;

        let url = `${Conexion.url}/guias/?skip=${skip}&limit=${limit}`;

        // Agregar filtro de búsqueda si existe
        if (busqueda.trim()) {
          const esNumeroGuia = /^\d+$/.test(busqueda.trim());
          if (esNumeroGuia) {
            url += `&idguia=${encodeURIComponent(busqueda.trim())}`;
          } else {
            url += `&cliente_id=${encodeURIComponent(busqueda.trim())}`;
          }
        }

        const response = await fetch(url, {
          method: "GET",
          headers: { "Content-Type": "application/json" },
        });

        if (!response.ok) {
          throw new Error(`Error HTTP: ${response.status}`);
        }

        const guiasData = await response.json();

        if (!Array.isArray(guiasData)) {
          throw new Error("La API no retornó un array válido");
        }

        // Obtener los clientes actuales desde la referencia estable
        const clientesActuales = todosLosClientesRef.current;

        // Función auxiliar para obtener el nombre del cliente
        const obtenerNombreCliente = (codigoCliente) => {
          if (
            !codigoCliente ||
            !clientesActuales ||
            clientesActuales.length === 0
          ) {
            return `Cliente ${codigoCliente}`;
          }

          const clienteEncontrado = clientesActuales.find(
            (cliente) => cliente.CLIENTE === codigoCliente.trim()
          );

          return clienteEncontrado?.NOMBREALIAS || `Cliente ${codigoCliente}`;
        };

        // Formatear los datos de las guías recibidas
        const guiasFormateadas = guiasData.map((guia, index) => {
          const codigoCliente = guia.codclienteguia || "";
          const nombreClienteReal = obtenerNombreCliente(codigoCliente);

          let fechaCreacion = guia.fechaguia
            ? new Date(guia.fechaguia)
            : new Date(Date.now() - index * 86400000);

          return {
            id: guia.idguia?.toString() || `temp-${index}`,
            numero: guia.idguia?.toString() || `N/A-${index}`,
            codCliente: codigoCliente,
            cliente: nombreClienteReal,
            contacto: guia.contacto || "",
            ciudad: guia.ciudad || "",
            destino: guia.direccionguia || "",
            telefono: guia.telefono || "",
            transportador: guia.codtransportadorguia?.toString() || "",
            conductor: guia.codtransportador_ruta
              ? guia.codtransportador_ruta.toString()
              : "",
            notas: guia.notasguia || "",
            fecha: fechaCreacion
              .toLocaleDateString("es-ES", {
                day: "2-digit",
                month: "short",
                year: "numeric",
              })
              .replace(/ /g, "-"),
            fechaCreacion: fechaCreacion,
            estado: "Desconocido",
          };
        });

        // Decidir si agregar o reemplazar las guías
        if (agregar) {
          setGuiasExistentes((prev) => [...prev, ...guiasFormateadas]);
        } else {
          setGuiasExistentes(guiasFormateadas);
        }

        // Determinar si hay más páginas disponibles
        const hasMore =
          guiasFormateadas.length === paginacionBackend.guiasPorPagina;

        // Calcular totales estimados
        let totalGuiasEstimado = 0;
        let totalPaginas = 1;

        if (hasMore) {
          totalGuiasEstimado = pagina * paginacionBackend.guiasPorPagina;
          totalPaginas = pagina + 1;
        } else {
          totalGuiasEstimado =
            (pagina - 1) * paginacionBackend.guiasPorPagina +
            guiasFormateadas.length;
          totalPaginas = pagina;
        }

        // Actualizar estado de paginación
        setPaginacionBackend((prev) => ({
          ...prev,
          paginaActual: pagina,
          totalGuias: totalGuiasEstimado,
          totalPaginas: totalPaginas,
          cargando: false,
          hasMore: hasMore,
          ultimaBusqueda: busqueda,
        }));

        // Actualizar estado de búsqueda
        setBusquedaModal((prev) => ({
          ...prev,
          buscando: false,
          terminoAnterior: busqueda,
        }));

        return guiasFormateadas;
      } catch (error) {
        // En caso de error, usar datos de ejemplo solo para la primera página
        if (pagina === 1 && !agregar) {
          const guiasEjemplo = generarDatosEjemploConNombresReales(20);
          setGuiasExistentes(guiasEjemplo);

          setPaginacionBackend((prev) => ({
            ...prev,
            totalGuias: 200,
            totalPaginas: 10,
            cargando: false,
            hasMore: true,
          }));

          return guiasEjemplo;
        }

        // Para páginas posteriores, mantener el estado actual
        setPaginacionBackend((prev) => ({
          ...prev,
          cargando: false,
        }));

        return [];
      } finally {
        setCargandoGuiasExistentes(false);
      }
    },
    [
      paginacionBackend.guiasPorPagina,
      paginacionBackend.cargando,
      paginacionBackend.ultimaBusqueda,
      guiasExistentes,
    ]
  );

  // Función para cambiar de página (siempre reemplaza los resultados)
  const handleCambiarPagina = useCallback(
    (nuevaPagina) => {
      // Validaciones básicas
      if (paginacionBackend.cargando) {
        return;
      }

      if (nuevaPagina < 1) {
        return;
      }

      if (
        !paginacionBackend.hasMore &&
        nuevaPagina > paginacionBackend.paginaActual
      ) {
        if (funcionesRef.current.mostrarNotificacion) {
          funcionesRef.current.mostrarNotificacion(
            "No hay más guías para mostrar",
            "info"
          );
        }
        return;
      }

      // Cambiar página con reemplazo de resultados
      cargarGuiasPaginadas(nuevaPagina, busquedaModal.termino, false);
    },
    [
      paginacionBackend.cargando,
      paginacionBackend.hasMore,
      paginacionBackend.paginaActual,
      cargarGuiasPaginadas,
      busquedaModal.termino,
    ]
  );

  // Función para buscar guías desde el modal (reemplaza resultados)
  const handleBuscarGuiasDesdeModal = useCallback(
    (termino = "") => {
      // Actualizar estado de búsqueda
      setBusquedaModal({
        termino,
        buscando: true,
        terminoAnterior: termino,
      });

      // Cargar página 1 con la nueva búsqueda (reemplazar resultados)
      cargarGuiasPaginadas(1, termino, false);
    },
    [cargarGuiasPaginadas]
  );

  // Función para cargar más guías (scroll infinito - agrega resultados)
  const handleCargarMas = useCallback(async () => {
    if (cargandoMas || !paginacionBackend.hasMore) return;

    setCargandoMas(true);
    try {
      const siguientePagina = paginacionBackend.paginaActual + 1;
      // Cargar más guías (agregar a los resultados existentes)
      await cargarGuiasPaginadas(siguientePagina, busquedaModal.termino, true);
    } finally {
      setCargandoMas(false);
    }
  }, [
    cargandoMas,
    paginacionBackend.hasMore,
    paginacionBackend.paginaActual,
    cargarGuiasPaginadas,
    busquedaModal.termino,
  ]);

  // Effect para cargar la primera página al montar el componente
  useEffect(() => {
    let mounted = true;

    const cargarInicial = async () => {
      // Con ?guia= la lista se pide después de mostrar esa guía (ver abajo):
      // el backend atiende de a una consulta y la lista la haría esperar.
      if (guiaDelEnlace()) return;

      // Pequeño delay para asegurar que los clientes estén cargados
      await new Promise((resolve) => setTimeout(resolve, 500));

      if (mounted) {
        await cargarGuiasPaginadas(1, "", false);
      }
    };

    cargarInicial();

    return () => {
      mounted = false;
    };
  }, []);

  // Effect para enfocar el input al cargar
  useEffect(() => {
    if (guiaInputRef.current) {
      guiaInputRef.current.focus();
    }
  }, []);

  // Función para limpiar la búsqueda y volver a la página 1
  const handleLimpiarBusqueda = useCallback(() => {
    setBusquedaModal({ termino: "", buscando: false, terminoAnterior: "" });
    cargarGuiasPaginadas(1, "", false);
  }, [cargarGuiasPaginadas]);

  // Generar números de página para la paginación
  const generarNumerosPagina = useMemo(() => {
    const { paginaActual, totalPaginas } = paginacionBackend;

    if (totalPaginas <= 1 || totalPaginas === 0) {
      return [1];
    }

    const paginas = [];
    const paginasAMostrar = 3;

    // Página actual siempre visible
    paginas.push(paginaActual);

    // Agregar páginas siguientes si existen
    for (let i = 1; i <= paginasAMostrar; i++) {
      const siguiente = paginaActual + i;
      if (siguiente <= totalPaginas && paginas.length < paginasAMostrar) {
        paginas.push(siguiente);
      }
    }

    // Ordenar y eliminar duplicados
    return [...new Set(paginas.sort((a, b) => a - b))];
  }, [paginacionBackend.paginaActual, paginacionBackend.totalPaginas]);

  // Nombres del transportador y del conductor para el PDF. Se buscan en la
  // lista completa: en guías viejas pueden ser de otro tipo (un conductor
  // PROPIO guardado como transportador) o estar inactivos.
  const nombreDe = useCallback(
    (codigo, lista) => {
      if (!codigo) return "";
      const encontrado =
        (lista || []).find((t) => t.codigo === codigo) ||
        (todosTransportadores || []).find((t) => t.codigo === codigo);
      return encontrado?.nombre || "";
    },
    [todosTransportadores]
  );

  const nombreTransportadorPDF = useMemo(
    () => nombreDe(datosGuia.transportador, transportadores),
    [datosGuia.transportador, transportadores, nombreDe]
  );

  const nombreConductorPDF = useMemo(
    () => nombreDe(datosGuia.conductor, conductores),
    [datosGuia.conductor, conductores, nombreDe]
  );

  // Función para activar el modo edición
  const activarModoEdicion = useCallback(() => {
    if (modoEdicionGlobal) {
      if (funcionesRef.current.mostrarNotificacion) {
        funcionesRef.current.mostrarNotificacion(
          "Ya estás en modo edición",
          "warning"
        );
      }
      return;
    }

    iniciarModoEdicion();
    setModoEdicionGlobal(true);

    if (funcionesRef.current.mostrarNotificacion) {
      funcionesRef.current.mostrarNotificacion(
        "Modo edición activado. Puede modificar los datos.",
        "info"
      );
    }
  }, [iniciarModoEdicion, modoEdicionGlobal]);

  // Función para desactivar el modo edición
  const desactivarModoEdicion = useCallback(() => {
    cancelarEdicion();
    setModoEdicionGlobal(false);

    if (funcionesRef.current.mostrarNotificacion) {
      funcionesRef.current.mostrarNotificacion(
        "Modo edición cancelado. Cambios descartados.",
        "warning"
      );
    }
  }, [cancelarEdicion]);

  // Función para guardar cambios (reemplaza resultados después de guardar)
  const handleGuardarCambios = useCallback(async () => {
    if (guardando || guardandoHook) return;

    if (!modoEdicionGlobal) {
      if (funcionesRef.current.mostrarNotificacion) {
        funcionesRef.current.mostrarNotificacion(
          "No hay cambios para guardar",
          "warning"
        );
      }
      return;
    }

    setGuardando(true);
    try {
      if (funcionesRef.current.mostrarNotificacion) {
        funcionesRef.current.mostrarNotificacion(
          "Analizando cambios...",
          "info"
        );
      }

      const resultado = await guardarCambiosInteligente();

      setModoEdicionGlobal(false);

      if (resultado.success) {
        if (funcionesRef.current.mostrarNotificacion) {
          funcionesRef.current.mostrarNotificacion(
            `Guardado exitoso: ${resultado.totalOperaciones} operaciones realizadas`,
            "success"
          );
        }

        // Refrescar la guía actual si existe
        if (numeroGuia) {
          await buscarGuiaPorNumero(numeroGuia);
        }

        // Refrescar la página actual de guías
        await cargarGuiasPaginadas(
          paginacionBackend.paginaActual,
          busquedaModal.termino,
          false
        );
      } else if (resultado.totalErrores > 0) {
        if (funcionesRef.current.mostrarNotificacion) {
          funcionesRef.current.mostrarNotificacion(
            `Guardado parcial: ${
              resultado.totalOperaciones - resultado.totalErrores
            }/${resultado.totalOperaciones} operaciones exitosas`,
            "warning"
          );
        }
      } else {
        if (funcionesRef.current.mostrarNotificacion) {
          funcionesRef.current.mostrarNotificacion(
            resultado.error || "Error al guardar",
            "error"
          );
        }
      }
    } catch (error) {
      setModoEdicionGlobal(false);
      if (funcionesRef.current.mostrarNotificacion) {
        funcionesRef.current.mostrarNotificacion(
          "Error al guardar cambios",
          "error"
        );
      }
    } finally {
      setGuardando(false);
    }
  }, [
    guardarCambiosInteligente,
    buscarGuiaPorNumero,
    cargarGuiasPaginadas,
    guardando,
    guardandoHook,
    numeroGuia,
    modoEdicionGlobal,
    paginacionBackend.paginaActual,
    busquedaModal.termino,
  ]);

  // Funciones para manejar la generación de PDF
  const handleIniciarPDF = useCallback(() => {
    setGenerandoPDF(true);
  }, []);

  const handlePDFCompletado = useCallback((exitoso = true, mensaje = "") => {
    setGenerandoPDF(false);
    if (exitoso) {
      if (funcionesRef.current.mostrarNotificacion) {
        funcionesRef.current.mostrarNotificacion(
          "PDF generado correctamente",
          "success"
        );
      }
    } else {
      if (funcionesRef.current.mostrarNotificacion) {
        funcionesRef.current.mostrarNotificacion(mensaje, "error");
      }
    }
  }, []);

  // Función para seleccionar una guía de la lista
  const handleSeleccionarGuia = useCallback(
    async (numeroGuiaParam) => {
      const numeroGuiaStr =
        typeof numeroGuiaParam === "object"
          ? numeroGuiaParam?.numero?.toString() || numeroGuiaParam?.toString()
          : numeroGuiaParam?.toString();

      if (!numeroGuiaStr) return;

      const guiaEncontrada = await buscarGuiaPorNumero(numeroGuiaStr);
      if (guiaEncontrada) {
        if (funcionesRef.current.mostrarNotificacion) {
          funcionesRef.current.mostrarNotificacion(
            `Guía ${
              guiaEncontrada.idguia || numeroGuiaStr
            } cargada exitosamente`,
            "success"
          );
        }
      } else {
        setBuscadorAbierto(true);
        if (funcionesRef.current.mostrarNotificacion) {
          funcionesRef.current.mostrarNotificacion(
            `Guía ${numeroGuiaStr} no encontrada. Busque en guías existentes.`,
            "warning"
          );
        }
      }
    },
    [buscarGuiaPorNumero, setBuscadorAbierto]
  );

  // ?guia=123 (enlace desde la pestaña Adicionales del pedido): abre esa
  // guía. Se espera a la lista de clientes (la guía muestra los datos del
  // cliente), pero no más de 6 s.
  const guiaDelEnlaceRef = useRef(false);
  const [esperaClientesVencida, setEsperaClientesVencida] = useState(false);
  useEffect(() => {
    const espera = setTimeout(() => setEsperaClientesVencida(true), 6000);
    return () => clearTimeout(espera);
  }, []);
  useEffect(() => {
    if (guiaDelEnlaceRef.current) return;
    const guia = guiaDelEnlace();
    if (!guia) return;
    if (!todosLosClientes?.length && !esperaClientesVencida) return;
    guiaDelEnlaceRef.current = true;
    handleSeleccionarGuia(guia).finally(() =>
      cargarGuiasPaginadas(1, "", false)
    );
  }, [
    todosLosClientes,
    esperaClientesVencida,
    handleSeleccionarGuia,
    cargarGuiasPaginadas,
  ]);

  // Función para abrir el buscador de clientes
  const handleAbrirBuscadorClientes = useCallback(() => {
    setBuscadorAbierto(true);
  }, [setBuscadorAbierto]);

  // Función para buscar una guía por número
  const handleBuscarGuia = useCallback(
    async (numeroGuiaInput) => {
      const numeroGuiaStr =
        typeof numeroGuiaInput === "string"
          ? numeroGuiaInput
          : numeroGuiaInput?.toString() || "";

      if (!numeroGuiaStr?.trim()) {
        if (funcionesRef.current.mostrarNotificacion) {
          funcionesRef.current.mostrarNotificacion(
            "Ingrese un número de guía",
            "warning"
          );
        }
        return;
      }

      if (buscarGuiaPorNumero) {
        await buscarGuiaPorNumero(numeroGuiaStr);
      } else {
        try {
          const response = await fetch(
            `${Conexion.url}/guias/${numeroGuiaStr.trim()}`
          );

          if (!response.ok) {
            if (response.status === 404) {
              setBuscadorAbierto(true);
              if (funcionesRef.current.mostrarNotificacion) {
                funcionesRef.current.mostrarNotificacion(
                  `Guía ${numeroGuiaStr} no encontrada. Busque en guías existentes.`,
                  "warning"
                );
              }
              return;
            }
            throw new Error(`Error ${response.status}: ${response.statusText}`);
          }

          const guia = await response.json();

          setNumeroGuia(guia.idguia?.toString() || numeroGuiaStr);
          setDatosGuia((prev) => ({
            ...prev,
            nroGuia: guia.idguia?.toString() || "",
            codCliente: guia.codclienteguia || "",
            destino: guia.direccionguia || "",
            notas: guia.notasguia || "",
            transportador: guia.codtransportadorguia?.toString() || "",
            codigoCiudad: guia.codciudadguia || "",
            digitadoPor: guia.guiadigitadapor || "",
            fecha: guia.fechaguia
              ? new Date(guia.fechaguia)
                  .toLocaleDateString("es-ES", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                  })
                  .replace(/ /g, "-")
              : prev.fecha,
            hora: guia.horaguia
              ? new Date(guia.horaguia).toLocaleTimeString("es-ES", {
                  hour: "numeric",
                  minute: "2-digit",
                  hour12: true,
                })
              : prev.hora,
          }));

          if (guia.codclienteguia) {
            await buscarCliente(guia.codclienteguia);
          }

          if (funcionesRef.current.mostrarNotificacion) {
            funcionesRef.current.mostrarNotificacion(
              `Guía ${guia.idguia || numeroGuiaStr} cargada exitosamente`,
              "success"
            );
          }
        } catch (error) {
          if (funcionesRef.current.mostrarNotificacion) {
            funcionesRef.current.mostrarNotificacion(error.message, "error");
          }
        }
      }
    },
    [
      buscarGuiaPorNumero,
      buscarCliente,
      setBuscadorAbierto,
      setDatosGuia,
      setNumeroGuia,
    ]
  );

  // Función para buscar facturas
  const handleBuscarPorFactura = useCallback(
    (factura, index) => {
      if (!datosGuia.codCliente) {
        if (funcionesRef.current.mostrarNotificacion) {
          funcionesRef.current.mostrarNotificacion(
            "Primero debe seleccionar un cliente",
            "warning"
          );
        }
        return;
      }
      buscarPorFactura(factura, index);
    },
    [datosGuia.codCliente, buscarPorFactura]
  );

  // Funciones para manejar las filas de facturas
  const handleAgregarFilaFactura = useCallback(() => {
    agregarFilaFactura();
    if (funcionesRef.current.mostrarNotificacion) {
      funcionesRef.current.mostrarNotificacion(
        "Nueva fila de factura agregada",
        "success"
      );
    }
  }, [agregarFilaFactura]);

  const handleEliminarFilaFactura = useCallback(
    (index) => {
      eliminarFilaFactura(index);
      if (funcionesRef.current.mostrarNotificacion) {
        funcionesRef.current.mostrarNotificacion(
          "Fila de factura eliminada",
          "success"
        );
      }
    },
    [eliminarFilaFactura]
  );

  // Funciones para manejar los empaques
  const handleEmpaquesChange = useCallback(
    (nuevosEmpaques) => {
      setEmpaques(nuevosEmpaques);
    },
    [setEmpaques]
  );

  const handleAgregarFilaEmpaque = useCallback(() => {
    agregarFilaEmpaque();
    if (funcionesRef.current.mostrarNotificacion) {
      funcionesRef.current.mostrarNotificacion(
        "Nueva fila de empaque agregada",
        "success"
      );
    }
  }, [agregarFilaEmpaque]);

  const handleEliminarFilaEmpaque = useCallback(
    (index) => {
      eliminarFilaEmpaque(index);
      if (funcionesRef.current.mostrarNotificacion) {
        funcionesRef.current.mostrarNotificacion(
          "Fila de empaque eliminada",
          "success"
        );
      }
    },
    [eliminarFilaEmpaque]
  );

  // Función para refrescar la lista de guías
  const handleRefrescarGuias = useCallback(async () => {
    await cargarGuiasPaginadas(
      paginacionBackend.paginaActual,
      busquedaModal.termino,
      false
    );
  }, [
    cargarGuiasPaginadas,
    paginacionBackend.paginaActual,
    busquedaModal.termino,
  ]);

  // Effect para limpiar estados cuando se sale del modo edición
  useEffect(() => {
    if (!modoEdicionGlobal) {
      // Lógica de limpieza cuando se cierra el modo edición
    }
  }, [modoEdicionGlobal]);

  // Renderizado del componente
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
        {/* Overlay de carga para generación de PDF */}
        {generandoPDF && (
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
                  Generando PDF...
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

        {/* Overlay de carga para guardado */}
        {(guardando || guardandoHook) && (
          <Box
            sx={{
              position: "absolute",
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              backgroundColor: "rgba(255, 255, 255, 0.9)",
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
                color="secondary"
              />
              <Box sx={{ mt: 2 }}>
                <Typography
                  variant="h6"
                  color="secondary"
                >
                  Guardando cambios...
                </Typography>
                <Typography
                  variant="body2"
                  sx={{
                    color: "text.secondary"
                  }}
                >
                  Por favor no cierre esta ventana
                </Typography>
              </Box>
            </Box>
          </Box>
        )}

        {/* Indicador de carga para guías existentes */}
        {cargandoGuiasExistentes && (
          <Box
            sx={{
              position: "absolute",
              top: 10,
              right: 10,
              zIndex: 100,
              backgroundColor: "rgba(255, 255, 255, 0.8)",
              padding: "4px 8px",
              borderRadius: 1,
              fontSize: "0.75rem",
              display: "flex",
              alignItems: "center",
              gap: 0.5,
            }}
          >
            <CircularProgress size={12} />
            <Typography variant="caption">Cargando guías...</Typography>
          </Box>
        )}

        {/* Componente de encabezado de la guía */}
        <EncabezadoGuia
          ref={guiaInputRef}
          numeroGuia={numeroGuia}
          setNumeroGuia={setNumeroGuia}
          buscarGuia={handleBuscarGuia}
          onLimpiarCampos={limpiarCampos}
          datosGuia={datosGuia}
          facturas={facturasEnTabla}
          empaques={empaques}
          onIniciarPDF={handleIniciarPDF}
          onPDFCompletado={handlePDFCompletado}
          generandoPDF={generandoPDF || guardando || guardandoHook}
          onSeleccionarGuia={handleSeleccionarGuia}
          modoEdicion={modoEdicionGlobal}
          onActivarEdicion={activarModoEdicion}
          onDesactivarEdicion={desactivarModoEdicion}
          onGuardar={handleGuardarCambios}
          guardando={guardando || guardandoHook}
          guiasExistentes={guiasExistentes}
          onActualizarGuias={handleRefrescarGuias}
          nombreTransportadorPDF={nombreTransportadorPDF}
          nombreConductorPDF={nombreConductorPDF}
          // Props de paginación
          onBuscarGuias={handleBuscarGuiasDesdeModal}
          onCambiarPagina={handleCambiarPagina}
          paginacionBackend={{
            ...paginacionBackend,
            hasMore: paginacionBackend.hasMore || false,
          }}
          cargandoGuiasExistentes={
            cargandoGuiasExistentes || busquedaModal.buscando
          }
          numerosPagina={generarNumerosPagina}
          terminoBusquedaModal={busquedaModal.termino}
          // Nuevas props
          onLimpiarBusqueda={handleLimpiarBusqueda}
          onCargarMas={handleCargarMas}
          cargandoMas={cargandoMas}
        />

        {/* Componente de datos del cliente */}
        <DatosCliente
          datosGuia={datosGuia}
          setDatosGuia={setDatosGuia}
          cargandoCliente={cargandoCliente}
          errorCliente={errorCliente}
          onAbrirBuscador={handleAbrirBuscadorClientes}
          transportadores={transportadores}
          conductores={conductores}
          todosTransportadores={todosTransportadores}
          cargandoTransportadores={cargandoTransportadores}
          modoEdicion={modoEdicionGlobal}
        />

        {/* Componente de pestañas de la guía */}
        <TabsGuia
          tabActivo={tabActivo}
          setTabActivo={setTabActivo}
          facturas={facturasEnTabla}
          onBuscarPorFactura={handleBuscarPorFactura}
          onAgregarFila={handleAgregarFilaFactura}
          onEliminarFila={handleEliminarFilaFactura}
          cargandoFactura={false}
          errorFactura={null}
          empaques={empaques}
          onEmpaquesChange={handleEmpaquesChange}
          onAgregarFilaEmpaque={handleAgregarFilaEmpaque}
          onEliminarFilaEmpaque={handleEliminarFilaEmpaque}
          facturasDisponibles={facturasDisponibles}
          cargandoFacturasDisponibles={cargandoFacturasDisponibles}
          errorFacturasDisponibles={errorFacturasDisponibles}
          modoEdicionGlobal={modoEdicionGlobal}
        />

        {/* Componente de pie de la guía */}
        <PieGuia
          datosGuia={datosGuia}
          setDatosGuia={setDatosGuia}
        />
      </Box>

      {/* Diálogo de confirmación para limpiar formulario */}
      <DialogoConfirmacion
        open={dialogoConfirmacionAbierto}
        onClose={cerrarDialogoConfirmacion}
        onConfirm={limpiarCamposConfirmado}
        titulo="Limpiar formulario"
        mensaje="¿Está seguro de que desea limpiar todos los campos? Se perderán todos los datos no guardados."
        textoConfirmar="Limpiar todo"
        textoCancelar="Cancelar"
        tipo="advertencia"
      />

      {/* Notificaciones (snackbar) */}
      <Snackbar
        open={notificacion.open}
        autoHideDuration={6000}
        onClose={funcionesRef.current.cerrarNotificacion}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
      >
        <Alert
          onClose={funcionesRef.current.cerrarNotificacion}
          severity={notificacion.tipo}
          variant="filled"
        >
          {notificacion.mensaje}
        </Alert>
      </Snackbar>
    </Box>
  );
}
