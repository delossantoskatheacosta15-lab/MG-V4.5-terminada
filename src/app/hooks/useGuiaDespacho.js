// useGuiaDespacho.js - Hook personalizado para gestión completa de guías de despacho
// Este hook maneja el estado, sincronización, persistencia y operaciones CRUD de guías
import { useState, useCallback, useEffect, useRef } from "react";
import { useAuth } from "@/context/authContext";
import { Conexion } from "@/conexion";
import { obtenerClientes } from "@/app/utils/catalogoClientes";

export const useGuiaDespacho = () => {
  // Obtiene el contexto de autenticación para identificar al usuario actual
  const { auth } = useAuth();

  // ==================== ESTADOS PRINCIPALES ====================
  const [numeroGuia, setNumeroGuia] = useState(""); // Número de guía actual
  const [tabActivo, setTabActivo] = useState("facturas"); // Pestaña activa (facturas/empaques)
  const [cargandoCliente, setCargandoCliente] = useState(false); // Estado de carga para cliente
  const [cargandoFactura, setCargandoFactura] = useState(false); // Estado de carga para factura
  const [errorCliente, setErrorCliente] = useState(""); // Mensaje de error para cliente
  const [errorFactura, setErrorFactura] = useState(""); // Mensaje de error para factura
  const [clienteActual, setClienteActual] = useState(""); // Cliente actualmente seleccionado
  const [buscadorAbierto, setBuscadorAbierto] = useState(false); // Controla visibilidad del buscador
  const [dialogoConfirmacionAbierto, setDialogoConfirmacionAbierto] =
    useState(false); // Controla diálogo de confirmación

  // Estado para el snapshot de edición - guarda copia de seguridad antes de editar
  const [snapshotOriginal, setSnapshotOriginal] = useState(null);

  // Tabla de facturas - cada fila incluye ID para operaciones de actualización
  const [facturasEnTabla, setFacturasEnTabla] = useState([
    { FACTURA: "", PEDIDO: "", FECHA_DESPACHO: "", PRECIO_TOTAL: "" },
  ]);

  // Tabla de empaques - cada fila incluye ID y tipo de empaque
  const [empaques, setEmpaques] = useState([
    { cantidad: "", tipo: "", idTipo: "", descripcion: "", kilos: "" },
  ]);

  // ==================== ESTADOS DE GUARDADO ====================
  const [guardando, setGuardando] = useState(false); // Indica si se está guardando
  const [errorGuardar, setErrorGuardar] = useState(""); // Error durante el guardado
  const [guiaGuardadaId, setGuiaGuardadaId] = useState(null); // ID de la guía guardada

  // ==================== ESTADOS DE DATOS EXTERNOS ====================
  const [facturasDisponibles, setFacturasDisponibles] = useState([]); // Facturas disponibles para el cliente
  // Facturas disponibles: solo cuenta la respuesta del último pedido; si se
  // cambia de guía o de cliente antes de que llegue, la anterior se descarta.
  const pedidoDisponiblesRef = useRef(0);
  const [cargandoFacturasDisponibles, setCargandoFacturasDisponibles] =
    useState(false); // Estado de carga para facturas disponibles
  const [errorFacturasDisponibles, setErrorFacturasDisponibles] = useState(""); // Error al cargar facturas disponibles

  const [transportadores, setTransportadores] = useState([]); // Lista de transportadores
  const [conductores, setConductores] = useState([]); // Lista de conductores
  const [cargandoTransportadores, setCargandoTransportadores] = useState(false); // Estado de carga para transportadores
  // Todos los transportadores, de cualquier tipo (también inactivos): para
  // mostrar el nombre en guías viejas cuyo transportador ya no está en las
  // listas de selección (p. ej. un conductor PROPIO guardado como transportador).
  const [todosTransportadores, setTodosTransportadores] = useState([]);
  const [errorTransportadores, setErrorTransportadores] = useState(""); // Error al cargar transportadores

  const [mapaTiposEmpaque, setMapaTiposEmpaque] = useState({}); // Mapeo de ID a nombre de tipo de empaque
  const [cargandoTiposEmpaque, setCargandoTiposEmpaque] = useState(false); // Estado de carga para tipos de empaque

  const [tiposEmpaqueArray, setTiposEmpaqueArray] = useState([]); // Array de tipos de empaque para componentes UI

  // ==================== DATOS DE LA GUÍA ====================
  // Estado principal con toda la información de la guía actual
  const [datosGuia, setDatosGuia] = useState({
    codCliente: "", // Código del cliente
    nombreCliente: "", // Nombre del cliente
    contacto: "", // Contacto del cliente
    ciudad: "", // Ciudad del cliente
    codigoCiudad: "", // Código de ciudad
    destino: "", // Dirección de destino
    telefono: "", // Teléfono del cliente
    transportador: "", // Código del transportador
    conductor: "", // Código del conductor
    notas: "", // Notas adicionales
    nroGuia: "", // Número de guía
    fecha: "", // Fecha de creación
    hora: "", // Hora de creación
    digitadoPor: "", // Usuario que creó la guía
    vendedor: "", // Vendedor del cliente (va en el PDF junto al remitente)
    departamento: "", // Departamento del cliente (el PDF muestra CIUDAD-DEPARTAMENTO)
  });

  const [todosLosClientes, setTodosLosClientes] = useState([]); // Lista completa de clientes

  // ==================== ESTADOS DE SINCRONIZACIÓN ====================
  // Sistema de sincronización para detectar cambios en tiempo real
  const [ultimaModificacionServidor, setUltimaModificacionServidor] =
    useState(null); // Timestamp de última modificación en servidor
  const [ultimaActualizacionLocal, setUltimaActualizacionLocal] = useState(
    Date.now()
  ); // Timestamp de última actualización local
  const [datosDesactualizados, setDatosDesactualizados] = useState(false); // Indica si los datos están desactualizados
  const [mostrarAlertaDesactualizado, setMostrarAlertaDesactualizado] =
    useState(false); // Controla mostrar alerta de desactualización

  // ==================== FUNCIONES DE UTILIDAD ====================
  // Obtiene el nombre del usuario autenticado
  const obtenerNombreUsuario = useCallback(() => {
    if (!auth) return "Usuario";
    let authData = auth;
    if (typeof auth === "string") {
      try {
        authData = JSON.parse(auth);
      } catch (e) {
        return "Usuario";
      }
    }
    return authData?.PER_Nom || "Usuario";
  }, [auth]);

  // Obtiene la fecha y hora actual formateada
  const obtenerFechaHoraActual = useCallback(() => {
    const ahora = new Date();
    const fecha = ahora
      .toLocaleDateString("es-ES", {
        day: "2-digit",
        month: "short",
        year: "2-digit",
      })
      .replace(/ /g, "-");
    const hora = ahora.toLocaleTimeString("es-ES", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    });
    return { fecha, hora };
  }, []);

  // ==================== FUNCIÓN DE RESETEO COMPLETO ====================
  // Resetea completamente el estado a valores iniciales y limpia localStorage
  const resetearEstadoCompleto = useCallback(() => {
    // 1. Snapshot de edición
    setSnapshotOriginal(null);

    // 2. Estados principales
    setNumeroGuia("");
    setClienteActual("");

    // 3. Estados de carga y errores
    setCargandoCliente(false);
    setCargandoFactura(false);
    setErrorCliente("");
    setErrorFactura("");

    // 4. Tabla de facturas (resetear a una fila vacía)
    setFacturasEnTabla([
      { FACTURA: "", PEDIDO: "", FECHA_DESPACHO: "", PRECIO_TOTAL: "" },
    ]);

    // 5. Tabla de empaques (resetear a una fila vacía)
    setEmpaques([
      { cantidad: "", tipo: "", idTipo: "", descripcion: "", kilos: "" },
    ]);

    // 6. Estados de guardado
    setGuardando(false);
    setErrorGuardar("");
    setGuiaGuardadaId(null);

    // 7. Facturas disponibles (y se descarta la que venga en camino)
    pedidoDisponiblesRef.current++;
    setFacturasDisponibles([]);
    setCargandoFacturasDisponibles(false);
    setErrorFacturasDisponibles("");

    // 8. Datos de la guía (resetear con valores por defecto)
    const { fecha, hora } = obtenerFechaHoraActual();
    const digitadoPor = obtenerNombreUsuario();

    setDatosGuia({
      codCliente: "",
      nombreCliente: "",
      contacto: "",
      ciudad: "",
      codigoCiudad: "",
      destino: "",
      telefono: "",
      transportador: "",
      conductor: "",
      notas: "",
      nroGuia: "",
      fecha,
      hora,
      digitadoPor,
      vendedor: "",
      departamento: "",
    });

    // 9. Resetear tab activo
    setTabActivo("facturas");

    // 10. Cerrar diálogos abiertos
    setBuscadorAbierto(false);
    setDialogoConfirmacionAbierto(false);

    // 11. Limpiar localStorage específico de guías
    Object.keys(localStorage).forEach((key) => {
      if (
        key.startsWith("huella-guia-") ||
        key.startsWith("ultima-carga-") ||
        key.startsWith("timestamp-guia-")
      ) {
        localStorage.removeItem(key);
      }
    });

    // 12. Estados de sincronización
    setUltimaModificacionServidor(null);
    setUltimaActualizacionLocal(Date.now());
    setDatosDesactualizados(false);
    setMostrarAlertaDesactualizado(false);
  }, [obtenerFechaHoraActual, obtenerNombreUsuario]);

  // ==================== PROTECCIÓN CONTRA ESTADOS INCONSISTENTES ====================
  // Valida que los estados relacionados estén sincronizados entre sí
  const validarEstadoConsistente = useCallback(() => {
    const inconsistencias = [];

    // Verificar que snapshot corresponda a la guía actual
    if (snapshotOriginal && snapshotOriginal.guiaId !== numeroGuia) {
      inconsistencias.push(
        `Snapshot de guía ${snapshotOriginal.guiaId} pero guía actual es ${numeroGuia}`
      );
    }

    // Verificar que clienteActual corresponda a datosGuia.codCliente
    if (clienteActual && datosGuia.codCliente !== clienteActual) {
      inconsistencias.push(
        `clienteActual (${clienteActual}) no coincide con datosGuia.codCliente (${datosGuia.codCliente})`
      );
    }

    if (inconsistencias.length > 0) {
      return false;
    }

    return true;
  }, [snapshotOriginal, numeroGuia, clienteActual, datosGuia.codCliente]);

  // Formatea una fecha string a formato ISO para la API
  const formatearFechaISO = useCallback((fechaString) => {
    if (!fechaString) return new Date().toISOString();

    try {
      if (
        typeof fechaString === "string" &&
        (fechaString.includes("T") || fechaString.includes(" "))
      ) {
        return new Date(fechaString).toISOString();
      }

      if (
        typeof fechaString === "string" &&
        fechaString.match(/^\d{4}-\d{2}-\d{2}$/)
      ) {
        return new Date(fechaString + "T00:00:00.000Z").toISOString();
      }

      return new Date(fechaString).toISOString();
    } catch (error) {
      return new Date().toISOString();
    }
  }, []);

  // ==================== FUNCIONES DE TIPOS DE EMPAQUE ====================

  // Obtiene el nombre de un tipo de empaque desde la API usando su ID
  const obtenerNombreTipoEmpaque = useCallback(
    async (idTipo) => {
      if (!idTipo) return "";

      try {
        if (mapaTiposEmpaque[idTipo]) {
          return mapaTiposEmpaque[idTipo];
        }

        const response = await fetch(
          `${Conexion.url}/guias/tipo_empaque/${idTipo}`
        );

        if (response.ok) {
          const tipoData = await response.json();
          const nombre = tipoData.nomempaque || `TIPO-${idTipo}`;

          setMapaTiposEmpaque((prev) => ({
            ...prev,
            [idTipo]: nombre,
          }));

          return nombre;
        } else {
          return `TIPO-${idTipo}`;
        }
      } catch (error) {
        return `TIPO-${idTipo}`;
      }
    },
    [mapaTiposEmpaque]
  );

  // Convierte empaques de la API agregando nombres reales de tipos
  const convertirEmpaquesConNombres = useCallback(
    async (empaquesAPI) => {
      if (!Array.isArray(empaquesAPI)) return [];

      const idsUnicos = [
        ...new Set(
          empaquesAPI
            .map((emp) => emp.idtipoempaqueguiadet)
            .filter((id) => id && !mapaTiposEmpaque[id])
        ),
      ];

      if (idsUnicos.length > 0) {
        for (const idTipo of idsUnicos) {
          await obtenerNombreTipoEmpaque(idTipo);
        }
      }

      const empaquesConvertidos = await Promise.all(
        empaquesAPI.map(async (emp) => {
          const idTipo = emp.idtipoempaqueguiadet;

          let nombreTipo = mapaTiposEmpaque[idTipo];

          if (!nombreTipo) {
            nombreTipo = await obtenerNombreTipoEmpaque(idTipo);
          }

          const idReal = emp.idgdet || emp.id || null;

          return {
            id: idReal,
            cantidad: emp.cantguiadet ? parseFloat(emp.cantguiadet) : "",
            tipo: nombreTipo,
            idTipo: idTipo ? parseInt(idTipo) : "",
            descripcion: emp.descempaque || "",
            kilos: emp.cantkilos ? parseFloat(emp.cantkilos) : "",
          };
        })
      );

      return empaquesConvertidos;
    },
    [mapaTiposEmpaque, obtenerNombreTipoEmpaque]
  );

  // Carga todos los tipos de empaque disponibles desde la API
  const cargarTiposEmpaque = useCallback(async () => {
    setCargandoTiposEmpaque(true);

    try {
      const response = await fetch("/api/guias/tipo_empaque/");

      if (!response.ok) {
        throw new Error(`Error ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();

      const nuevoMapa = {};
      const nuevoArray = [];

      if (Array.isArray(data)) {
        data.forEach((tipo) => {
          if (tipo.idtipoempaque && tipo.nomempaque) {
            nuevoMapa[tipo.idtipoempaque] = tipo.nomempaque;
            nuevoArray.push({
              nomempaque: tipo.nomempaque,
              idtipoempaque: tipo.idtipoempaque,
            });
          }
        });
      }

      setMapaTiposEmpaque(nuevoMapa);
      setTiposEmpaqueArray(nuevoArray);

      return nuevoMapa;
    } catch (error) {
      return {};
    } finally {
      setCargandoTiposEmpaque(false);
    }
  }, []);

  // ==================== FUNCIONES DE CARGA CON IDS ====================

  // Carga las facturas asociadas a una guía específica
  const cargarFacturasDeGuia = useCallback(async (guiaId) => {
    if (!guiaId) return [];

    try {
      const response = await fetch(`${Conexion.url}/guias/${guiaId}/facturas/`);

      if (!response.ok) {
        if (response.status === 404) {
          return [];
        }
        throw new Error(`Error ${response.status}: ${response.statusText}`);
      }

      const facturasAPI = await response.json();

      const facturasFormateadas = facturasAPI.map((fact) => ({
        id: fact.id,
        FACTURA: fact.idfactguia || "",
        PEDIDO: fact.idpedguia || "",
        FECHA_DESPACHO: formatearFechaISO(fact.fechafact),
        PRECIO_TOTAL: parseFloat(fact.valorfactguia) || 0,
      }));

      if (facturasFormateadas.length > 0) {
        setFacturasEnTabla(facturasFormateadas);
      }

      return facturasFormateadas;
    } catch (error) {
      setErrorFactura("Error al cargar las facturas de la guía");
      return [];
    }
  }, [formatearFechaISO]);

  // Carga los empaques asociados a una guía específica
  const cargarEmpaquesDeGuia = useCallback(
    async (guiaId) => {
      if (!guiaId) return [];

      try {
        const response = await fetch(
          `${Conexion.url}/guias/detalle/${guiaId}/`
        );

        if (!response.ok) {
          if (response.status === 404) {
            return [];
          }
          throw new Error(`Error ${response.status}: ${response.statusText}`);
        }

        const empaquesAPI = await response.json();

        const empaquesConIdGDet = empaquesAPI.map((emp) => ({
          ...emp,
          id: emp.idgdet || emp.id || null,
        }));

        const empaquesConvertidos = await convertirEmpaquesConNombres(
          empaquesConIdGDet
        );

        if (empaquesConvertidos.length > 0) {
          setEmpaques(empaquesConvertidos);
        }

        return empaquesConvertidos;
      } catch (error) {
        return [];
      }
    },
    [convertirEmpaquesConNombres]
  );

  // ==================== FUNCIONES DE CARGA DE DATOS EXTERNOS ====================

  // La lista de clientes guardada en el navegador (solo se pide a la API la
  // primera vez o la primera vez del día; ver catalogoClientes)
  const cargarTodosLosClientes = useCallback(async () => {
    const lista = await obtenerClientes({
      alActualizar: (nueva) => setTodosLosClientes(nueva.clientes),
    });
    setTodosLosClientes(lista.clientes);
    return lista.clientes;
  }, []);

  // Carga las facturas disponibles para un cliente específico
  const cargarFacturasDisponibles = useCallback(async (codigoCliente) => {
    const pedido = ++pedidoDisponiblesRef.current;
    if (!codigoCliente?.trim()) {
      setFacturasDisponibles([]);
      return;
    }

    setCargandoFacturasDisponibles(true);
    setErrorFacturasDisponibles("");

    const sigueVigente = () => pedido === pedidoDisponiblesRef.current;
    const ponerDisponibles = (lista) => {
      if (sigueVigente()) setFacturasDisponibles(lista);
    };

    try {
      const url = `${
        Conexion.url
      }/guias/facturas_disponibles/${encodeURIComponent(codigoCliente.trim())}`;

      const response = await fetch(url);

      if (!response.ok) {
        if (response.status === 404) {
          ponerDisponibles([]);
          return;
        }
        throw new Error(`Error ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();

      if (!Array.isArray(data)) {
        ponerDisponibles([]);
        return;
      }

      const facturasValidas = data.filter(
        (item) => item && item.factura && item.factura.toString().trim()
      );

      ponerDisponibles(facturasValidas);
    } catch (error) {
      if (sigueVigente()) {
        setErrorFacturasDisponibles("Error al cargar facturas disponibles");
      }
      ponerDisponibles([]);
    } finally {
      if (sigueVigente()) setCargandoFacturasDisponibles(false);
    }
  }, []);

  // Carga la lista de transportadores y conductores desde la API
  const cargarTransportadoresYConductores = useCallback(async () => {
    setCargandoTransportadores(true);
    setErrorTransportadores("");

    try {
      const response = await fetch("/internal-api/guias/transportadores/");
      if (!response.ok) {
        const detalle = await response.text();
        throw new Error(`Error ${response.status}: ${detalle || response.statusText}`);
      }

      const respuesta = await response.json();
      const datos = Array.isArray(respuesta)
        ? respuesta
        : respuesta?.data ??
          respuesta?.results ??
          respuesta?.transportadores ??
          respuesta?.items;

      if (!Array.isArray(datos)) {
        throw new Error("La API no devolvió una lista de transportadores");
      }

      const obtenerCampo = (item, ...nombres) => {
        for (const nombre of nombres) {
          if (item?.[nombre] !== undefined && item[nombre] !== null) {
            return item[nombre];
          }
        }
        return "";
      };

      const todos = datos
        .map((item) => ({
          codigo: String(
            obtenerCampo(item, "codtransportador", "codigo", "CODTRANSPORTADOR")
          ).trim(),
          nombre: String(
            obtenerCampo(item, "nombretransp", "nombre", "NOMBRETRANSP")
          ).trim(),
          tipo: String(
            obtenerCampo(item, "tipotransp", "tipo", "TIPOTRANSP")
          ).trim(),
        }))
        .filter((item) => item.codigo && item.nombre);

      const datosFormateados = todos.filter(
          (item) =>
            item.codigo &&
            item.nombre &&
            item.nombre.toUpperCase() !== "R" &&
            item.tipo.toUpperCase() !== "INACTIVO" &&
            item.tipo.toUpperCase() !== "NULL"
        );

      const transportadoresFormateados = datosFormateados.filter(
        (item) => item.tipo.toUpperCase() === "EXTERNOS"
      );
      const conductoresFormateados = datosFormateados.filter(
        (item) => item.tipo.toUpperCase() === "PROPIOS"
      );

      setTransportadores(transportadoresFormateados);
      setConductores(conductoresFormateados);
      setTodosTransportadores(todos);

      return {
        transportadores: transportadoresFormateados,
        conductores: conductoresFormateados,
      };
    } catch (error) {
      console.error("Error al cargar transportadores y conductores:", error);
      setErrorTransportadores(
        `Error al cargar transportadores y conductores: ${error.message}`
      );
      setTransportadores([]);
      setConductores([]);
      setTodosTransportadores([]);
      return { transportadores: [], conductores: [] };
    } finally {
      setCargandoTransportadores(false);
    }
  }, []);

  // ==================== FUNCIONES DE BÚSQUEDA Y GESTIÓN ====================

  // Busca un cliente por su código y carga sus datos
  const buscarCliente = useCallback(
    async (codigoCliente) => {
      if (!codigoCliente?.trim()) {
        setErrorCliente("Ingrese un código de cliente");
        setFacturasDisponibles([]);
        return;
      }
      if (snapshotOriginal && codigoCliente !== clienteActual) {
        setErrorCliente(
          "No se puede cambiar el cliente durante la edición. " +
            "Cancele la edición primero si necesita cambiar el cliente."
        );
        return;
      }

      setCargandoCliente(true);
      setErrorCliente("");
      setFacturasDisponibles([]);

      try {
        const clienteEncontrado = todosLosClientes.find(
          (cliente) => cliente.CLIENTE === codigoCliente.trim()
        );

        if (clienteEncontrado) {
          setClienteActual(codigoCliente);

          setDatosGuia((prev) => ({
            ...prev,
            codCliente: codigoCliente,
            nombreCliente: clienteEncontrado.NOMBREALIAS || "",
            contacto: clienteEncontrado.NOMBREALIAS || "",
            ciudad: clienteEncontrado.CIUDAD || "",
            codigoCiudad: clienteEncontrado.CODCIU || "",
            destino: clienteEncontrado.DIRECCION || "",
            telefono: clienteEncontrado.TELEFONO1 || "",
            vendedor: clienteEncontrado.NOMVENDEDOR || "",
            departamento: clienteEncontrado.DEPARTAMENTO || "",
          }));

          await cargarFacturasDisponibles(codigoCliente);
        } else {
          setErrorCliente(`Cliente "${codigoCliente}" no encontrado`);
          setClienteActual("");
          setFacturasDisponibles([]);
        }
      } catch (error) {
        setErrorCliente("Error al buscar cliente");
        setClienteActual("");
        setFacturasDisponibles([]);
      } finally {
        setCargandoCliente(false);
      }
    },
    [
      todosLosClientes,
      cargarFacturasDisponibles,
      clienteActual,
      snapshotOriginal,
    ]
  );

  // Busca una factura por su número y valida que no esté duplicada
  const buscarPorFactura = useCallback(
    async (factura, indiceFila) => {
      if (!factura?.trim()) {
        setErrorFactura("Ingrese un número de factura");
        return;
      }
      if (!clienteActual) {
        setErrorFactura("Primero debe seleccionar un cliente válido");
        return;
      }

      setFacturasEnTabla((prev) => {
        const nuevas = [...prev];
        nuevas[indiceFila] = {
          ...nuevas[indiceFila],
          FACTURA: factura.trim(),
        };
        return nuevas;
      });

      const facturaExistente = facturasEnTabla.find(
        (f, index) =>
          index !== indiceFila &&
          f.FACTURA &&
          f.FACTURA.trim().toUpperCase() === factura.trim().toUpperCase()
      );

      if (facturaExistente) {
        const indiceExistente = facturasEnTabla.findIndex(
          (f) => f.FACTURA.trim().toUpperCase() === factura.trim().toUpperCase()
        );

        setErrorFactura(
          `La factura "${factura}" ya está agregada en la fila ${
            indiceExistente + 1
          }`
        );
        setCargandoFactura(false);
        setErrorFactura("");

        setFacturasEnTabla((prev) => {
          const nuevas = [...prev];
          nuevas[indiceFila] = {
            FACTURA: factura.trim(),
            PEDIDO: "",
            FECHA_DESPACHO: "",
            PRECIO_TOTAL: "",
          };
          return nuevas;
        });

        return;
      }

      setCargandoFactura(true);
      setErrorFactura("");

      try {
        const url = `${Conexion.url}/guias/facturas_disponibles/${clienteActual}`;

        const response = await fetch(url);

        if (!response.ok) {
          throw new Error(`Error ${response.status}: ${response.statusText}`);
        }

        const facturasCliente = await response.json();

        const facturaEncontrada = facturasCliente.find(
          (f) => f.factura && f.factura.toString().trim() === factura.trim()
        );

        if (!facturaEncontrada) {
          throw new Error(
            `Factura "${factura}" no encontrada. Facturas disponibles: ${facturasCliente
              .map((f) => f.factura)
              .join(", ")}`
          );
        }

        const valorOriginal =
          parseFloat(facturaEncontrada.total_mercaderia) || 0;

        setFacturasEnTabla((prev) => {
          const nuevas = [...prev];
          nuevas[indiceFila] = {
            FACTURA: factura.trim(),
            PEDIDO: facturaEncontrada.pedido || "",
            FECHA_DESPACHO: formatearFechaISO(facturaEncontrada.fecha_despacho),
            PRECIO_TOTAL: valorOriginal,
          };
          return nuevas;
        });

        setErrorFactura("");
      } catch (error) {
        setErrorFactura(error.message);

        setFacturasEnTabla((prev) => {
          const nuevas = [...prev];
          nuevas[indiceFila] = {
            FACTURA: factura.trim(),
            PEDIDO: "",
            FECHA_DESPACHO: "",
            PRECIO_TOTAL: "",
          };
          return nuevas;
        });
      } finally {
        setCargandoFactura(false);
      }
    },
    [clienteActual, facturasEnTabla, formatearFechaISO]
  );

  // Busca una guía por su número y carga todos sus datos asociados
  const buscarGuiaPorNumero = useCallback(
    async (numeroGuiaInput) => {
      if (!numeroGuiaInput?.trim()) {
        setErrorCliente("Ingrese un número de guía");
        return null;
      }

      // Reseteo completo antes de buscar nueva guía
      resetearEstadoCompleto();

      // Pequeño delay para asegurar que el reset se complete
      await new Promise((resolve) => setTimeout(resolve, 50));

      setCargandoCliente(true);
      setErrorCliente("");

      try {
        const response = await fetch(
          `${Conexion.url}/guias/${numeroGuiaInput.trim()}`
        );

        if (!response.ok) {
          // El backend responde 500 (no 404) cuando la guía no existe
          if (response.status === 404 || response.status === 500) {
            throw new Error(`Guía ${numeroGuiaInput} no encontrada`);
          }
          throw new Error(`Error ${response.status}: ${response.statusText}`);
        }

        const guia = await response.json();

        // Actualizar número de guía (después del reset)
        setNumeroGuia(guia.idguia?.toString() || numeroGuiaInput);

        // Actualizar datosGuia con información fresca
        setDatosGuia((prev) => ({
          ...prev,
          nroGuia: guia.idguia?.toString() || "",
          codCliente: guia.codclienteguia || "",
          destino: guia.direccionguia || "",
          notas: guia.notasguia || "",
          transportador: guia.codtransportadorguia?.toString() || "",
          // El conductor se guarda en codtransportador_ruta (0 = sin conductor)
          conductor: guia.codtransportador_ruta
            ? guia.codtransportador_ruta.toString()
            : "",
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

        // Si la guía tiene un cliente asociado, buscar sus datos. Sus datos
        // salen de la lista ya cargada (al instante); lo que tarda son sus
        // facturas disponibles (solo sirven para Editar), así que no se
        // espera por ellas para mostrar la guía.
        if (guia.codclienteguia) {
          buscarCliente(guia.codclienteguia).catch(() => {});
          // buscarCliente pone la dirección y la ciudad actuales del cliente;
          // la guía debe mostrar (y al editar, conservar) las que se le
          // escribieron. Si la guía no tiene, quedan las del cliente.
          if (guia.direccionguia || guia.codciudadguia) {
            setDatosGuia((prev) => ({
              ...prev,
              destino: guia.direccionguia || prev.destino,
              codigoCiudad: guia.codciudadguia || prev.codigoCiudad,
            }));
          }
        }

        // Cargar facturas y empaques CON SUS IDs (a la vez)
        await Promise.all([
          cargarFacturasDeGuia(guia.idguia),
          cargarEmpaquesDeGuia(guia.idguia),
        ]);

        return guia;
      } catch (error) {
        setErrorCliente(error.message);
        return null;
      } finally {
        setCargandoCliente(false);
      }
    },
    [
      resetearEstadoCompleto,
      buscarCliente,
      cargarFacturasDeGuia,
      cargarEmpaquesDeGuia,
    ]
  );

  // ==================== FUNCIONES DE SINCRONIZACIÓN ====================

  // Calcula una huella digital (hash) de los datos actuales para comparación
  const calcularHuellaDatos = useCallback(() => {
    const datosParaHash = {
      facturas: facturasEnTabla
        .filter((f) => f.FACTURA && f.FACTURA.trim())
        .map((f) => `${f.FACTURA}-${f.PRECIO_TOTAL}`)
        .sort()
        .join("|"),
      empaques: empaques
        .filter((e) => e.cantidad && e.idTipo)
        .map((e) => `${e.cantidad}-${e.idTipo}-${e.kilos}`)
        .sort()
        .join("|"),
      encabezado: `${datosGuia.notas || ""}-${datosGuia.destino || ""}-${
        datosGuia.transportador || ""
      }`,
    };

    return JSON.stringify(datosParaHash);
  }, [facturasEnTabla, empaques, datosGuia]);

  // Sincroniza explícitamente con el servidor para detectar cambios remotos
  const sincronizarConServidor = useCallback(async () => {
    if (!numeroGuia || snapshotOriginal || guardando) {
      return false;
    }

    try {
      const response = await fetch(
        `${Conexion.url}/guias/${numeroGuia}/timestamp`
      );
      if (!response.ok) return false;

      const data = await response.json();
      const nuevoTimestamp = data.timestamp || data.ultima_modificacion;

      if (nuevoTimestamp > ultimaModificacionServidor) {
        await buscarGuiaPorNumero(numeroGuia);
        setMostrarAlertaDesactualizado(false);
        return true;
      }

      return false;
    } catch (error) {
      return false;
    }
  }, [
    numeroGuia,
    snapshotOriginal,
    guardando,
    ultimaModificacionServidor,
    buscarGuiaPorNumero,
  ]);

  // Actualiza los datos manualmente (para botón en UI)
  const actualizarDatosManual = useCallback(async () => {
    if (!numeroGuia) return;

    try {
      await buscarGuiaPorNumero(numeroGuia);
      setDatosDesactualizados(false);
      setMostrarAlertaDesactualizado(false);
    } catch (error) {}
  }, [numeroGuia, buscarGuiaPorNumero]);

  // ==================== FUNCIONES PARA SNAPSHOT Y DETECCIÓN DE CAMBIOS ====================

  // Inicia el modo edición guardando un snapshot del estado actual
  const iniciarModoEdicion = useCallback(() => {
    // Verificar si los datos están desactualizados
    if (datosDesactualizados) {
      const confirmar = window.confirm(
        "Los datos pueden haber cambiado en el servidor. " +
          "¿Desea recargar antes de editar?"
      );

      if (confirmar) {
        buscarGuiaPorNumero(numeroGuia);
        return null;
      }
    }

    // Verificar por huella si no hay timestamp
    const huellaGuardada = localStorage.getItem(`huella-guia-${numeroGuia}`);
    const huellaActual = calcularHuellaDatos();

    if (huellaGuardada !== huellaActual) {
      const confirmar = window.confirm(
        "Los datos pueden haber cambiado localmente. " +
          "¿Desea recargar antes de editar?"
      );

      if (confirmar) {
        buscarGuiaPorNumero(numeroGuia);
        return null;
      }
    }

    const snapshot = {
      guiaId: numeroGuia,
      encabezado: { ...datosGuia },
      facturas: facturasEnTabla.map((f) => ({
        ...f,
        id: f.id || null,
      })),
      empaques: empaques.map((e) => ({
        ...e,
        id: e.id || null,
      })),
    };

    setSnapshotOriginal(snapshot);
    return snapshot;
  }, [
    numeroGuia,
    datosGuia,
    facturasEnTabla,
    empaques,
    datosDesactualizados,
    calcularHuellaDatos,
    buscarGuiaPorNumero,
  ]);

  // Cancela la edición restaurando el estado desde el snapshot
  const cancelarEdicion = useCallback(() => {
    if (snapshotOriginal) {
      setDatosGuia(snapshotOriginal.encabezado);
      setFacturasEnTabla(snapshotOriginal.facturas);
      setEmpaques(snapshotOriginal.empaques);
      setSnapshotOriginal(null);
    }
  }, [snapshotOriginal]);

  // Detecta cambios entre el snapshot original y el estado actual
  const detectarCambios = useCallback(() => {
    if (!snapshotOriginal) {
      return null;
    }

    const cambios = {
      guiaId: snapshotOriginal.guiaId,
      encabezado: { modificado: false, datos: null },
      facturas: {
        nuevas: [],
        eliminadas: [],
        modificadas: [],
      },
      empaques: {
        nuevos: [],
        eliminados: [],
        modificados: [],
      },
    };

    // 1. COMPARAR ENCABEZADO
    const camposEncabezado = [
      "codCliente",
      "transportador",
      "conductor",
      "destino",
      "codigoCiudad",
      "notas",
    ];
    const encabezadoModificado = camposEncabezado.some(
      (campo) => datosGuia[campo] !== snapshotOriginal.encabezado[campo]
    );

    if (encabezadoModificado) {
      cambios.encabezado = {
        modificado: true,
        datos: {
          codclienteguia: datosGuia.codCliente,
          codtransportadorguia: parseInt(datosGuia.transportador) || 0,
          direccionguia: datosGuia.destino,
          codciudadguia: datosGuia.codigoCiudad,
          valorguia: 0,
          guiadigitadapor: datosGuia.digitadoPor || obtenerNombreUsuario(),
          notasguia: datosGuia.notas,
          codtransportador_ruta: parseInt(datosGuia.conductor) || 0,
        },
      };
    }

    // 2. DETECTAR CAMBIOS EN FACTURAS
    const facturasOriginalesMap = new Map(
      snapshotOriginal.facturas.filter((f) => f.id).map((f) => [f.id, f])
    );

    const facturasActualesMap = new Map(
      facturasEnTabla.filter((f) => f.id).map((f) => [f.id, f])
    );

    // 2A. FACTURAS ELIMINADAS
    snapshotOriginal.facturas.forEach((facturaOriginal) => {
      if (facturaOriginal.id && !facturasActualesMap.has(facturaOriginal.id)) {
        cambios.facturas.eliminadas.push({
          id: facturaOriginal.id,
          idfactguia: facturaOriginal.FACTURA,
        });
      }
    });

    // 2B. FACTURAS NUEVAS
    facturasEnTabla.forEach((facturaActual, index) => {
      if (!facturaActual.id) {
        if (!facturaActual.FACTURA || !facturaActual.FACTURA.trim()) {
          return;
        }

        const valor = parseFloat(facturaActual.PRECIO_TOTAL) || 0;
        if (valor <= 0) {
          return;
        }

        cambios.facturas.nuevas.push({
          idfactguia: facturaActual.FACTURA.trim(),
          idpedguia: facturaActual.PEDIDO || "",
          valorfactguia: valor,
          fechafact: formatearFechaISO(facturaActual.FECHA_DESPACHO),
        });
      } else {
        const facturaOriginal = facturasOriginalesMap.get(facturaActual.id);
        if (facturaOriginal) {
          const camposFactura = [
            "FACTURA",
            "PEDIDO",
            "PRECIO_TOTAL",
            "FECHA_DESPACHO",
          ];
          const fueModificada = camposFactura.some(
            (campo) => facturaActual[campo] !== facturaOriginal[campo]
          );

          if (fueModificada) {
            cambios.facturas.modificadas.push({
              id: facturaActual.id,
              idfactguia: facturaActual.FACTURA,
              idpedguia: facturaActual.PEDIDO || "",
              valorfactguia: parseFloat(facturaActual.PRECIO_TOTAL) || 0,
              fechafact: formatearFechaISO(facturaActual.FECHA_DESPACHO),
            });
          }
        }
      }
    });

    // 3. DETECTAR CAMBIOS EN EMPAQUES
    const mapaEmpaquesOriginales = new Map();
    const mapaEmpaquesActuales = new Map();

    snapshotOriginal.empaques.forEach((emp) => {
      if (emp.id) {
        mapaEmpaquesOriginales.set(emp.id, emp);
      }
    });

    empaques.forEach((emp) => {
      if (emp.id) {
        mapaEmpaquesActuales.set(emp.id, emp);
      }
    });

    // 3A. DETECTAR EMPAQUES ELIMINADOS
    snapshotOriginal.empaques.forEach((empOriginal) => {
      if (empOriginal.id) {
        const existeEnActuales = mapaEmpaquesActuales.has(empOriginal.id);
        if (!existeEnActuales) {
          cambios.empaques.eliminados.push({
            id: empOriginal.id,
          });
        }
      }
    });

    // 3B. DETECTAR EMPAQUES MODIFICADOS y NUEVOS
    empaques.forEach((empActual) => {
      if (empActual.id) {
        const empOriginal = mapaEmpaquesOriginales.get(empActual.id);

        if (empOriginal) {
          const cantidadActual =
            empActual.cantidad !== undefined &&
            empActual.cantidad !== null &&
            empActual.cantidad !== ""
              ? parseFloat(empActual.cantidad)
              : 0;
          const cantidadOriginal =
            empOriginal.cantidad !== undefined &&
            empOriginal.cantidad !== null &&
            empOriginal.cantidad !== ""
              ? parseFloat(empOriginal.cantidad)
              : 0;

          const idTipoActual =
            empActual.idTipo !== undefined &&
            empActual.idTipo !== null &&
            empActual.idTipo !== ""
              ? parseInt(empActual.idTipo)
              : 0;
          const idTipoOriginal =
            empOriginal.idTipo !== undefined &&
            empOriginal.idTipo !== null &&
            empOriginal.idTipo !== ""
              ? parseInt(empOriginal.idTipo)
              : 0;

          const kilosActual =
            empActual.kilos !== undefined &&
            empActual.kilos !== null &&
            empActual.kilos !== ""
              ? parseFloat(empActual.kilos)
              : 0;
          const kilosOriginal =
            empOriginal.kilos !== undefined &&
            empOriginal.kilos !== null &&
            empOriginal.kilos !== ""
              ? parseFloat(empOriginal.kilos)
              : 0;

          const descripcionActual = empActual.descripcion || "";
          const descripcionOriginal = empOriginal.descripcion || "";

          const fueModificado =
            cantidadActual !== cantidadOriginal ||
            idTipoActual !== idTipoOriginal ||
            kilosActual !== kilosOriginal ||
            descripcionActual !== descripcionOriginal;

          if (fueModificado) {
            cambios.empaques.modificados.push({
              id: empActual.id,
              cantguiadet: cantidadActual,
              idtipoempaqueguiadet: idTipoActual,
              cantkilos: kilosActual,
              descempaque: descripcionActual,
            });
          }
        } else {
          if (empActual.cantidad && empActual.idTipo) {
            cambios.empaques.nuevos.push({
              cantguiadet: parseFloat(empActual.cantidad) || 0,
              idtipoempaqueguiadet: parseInt(empActual.idTipo) || 0,
              cantkilos: parseFloat(empActual.kilos) || 0,
              descempaque: empActual.descripcion || "",
            });
          }
        }
      } else {
        if (empActual.cantidad && empActual.idTipo) {
          cambios.empaques.nuevos.push({
            cantguiadet: parseFloat(empActual.cantidad) || 0,
            idtipoempaqueguiadet: parseInt(empActual.idTipo) || 0,
            cantkilos: parseFloat(empActual.kilos) || 0,
            descempaque: empActual.descripcion || "",
          });
        }
      }
    });

    return cambios;
  }, [
    snapshotOriginal,
    datosGuia,
    facturasEnTabla,
    empaques,
    obtenerNombreUsuario,
    formatearFechaISO,
  ]);

  // ==================== FUNCIÓN DE GUARDADO INTELIGENTE ====================

  // Guarda los cambios detectados de manera inteligente (solo lo modificado)
  const guardarCambiosInteligente = useCallback(async () => {
    if (!snapshotOriginal) {
      throw new Error("No hay snapshot para comparar");
    }

    const cambios = detectarCambios();
    if (!cambios) {
      throw new Error("No se pudieron detectar cambios");
    }

    const totalOperacionesDetectadas =
      (cambios.encabezado.modificado ? 1 : 0) +
      cambios.facturas.nuevas.length +
      cambios.facturas.eliminadas.length +
      cambios.facturas.modificadas.length +
      cambios.empaques.nuevos.length +
      cambios.empaques.eliminados.length +
      cambios.empaques.modificados.length;

    if (totalOperacionesDetectadas === 0) {
      return {
        success: true,
        totalOperaciones: 0,
        totalErrores: 0,
        resultados: {},
        resumen: "No hay cambios para guardar",
      };
    }

    const resultados = {
      encabezado: { success: false, error: null },
      facturas: { nuevas: 0, eliminadas: 0, modificadas: 0, errores: [] },
      empaques: { nuevos: 0, eliminados: 0, modificados: 0, errores: [] },
    };

    try {
      // 1. ACTUALIZAR ENCABEZADO (si cambió)
      if (cambios.encabezado.modificado) {
        try {
          const response = await fetch(
            `${Conexion.url}/guias/actualizar/${cambios.guiaId}`,
            {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(cambios.encabezado.datos),
            }
          );

          if (response.ok) {
            resultados.encabezado.success = true;
          } else {
            let errorMsg = `Error ${response.status} actualizando encabezado`;
            try {
              const errorData = await response.json();
              errorMsg += `: ${JSON.stringify(errorData)}`;
            } catch (e) {
              errorMsg += `: ${response.statusText}`;
            }
            throw new Error(errorMsg);
          }
        } catch (error) {
          resultados.encabezado.error = error.message;
        }
      }

      // 2. PROCESAR FACTURAS
      // 2A. Eliminar facturas
      for (const factura of cambios.facturas.eliminadas) {
        try {
          const response = await fetch(
            `${Conexion.url}/guias/${cambios.guiaId}/facturas/${factura.id}`,
            { method: "DELETE" }
          );

          if (response.ok) {
            resultados.facturas.eliminadas++;
          } else {
            let errorMsg = `Error ${response.status} eliminando ${factura.idfactguia}`;
            try {
              const errorData = await response.json();
              errorMsg += `: ${JSON.stringify(errorData)}`;
            } catch (e) {
              errorMsg += `: ${response.statusText}`;
            }
            resultados.facturas.errores.push(errorMsg);
          }
        } catch (error) {
          resultados.facturas.errores.push(`Error: ${error.message}`);
        }
      }

      // 2B. Agregar facturas nuevas
      for (const factura of cambios.facturas.nuevas) {
        try {
          const response = await fetch(
            `${Conexion.url}/guias/${cambios.guiaId}/facturas/`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(factura),
            }
          );

          if (response.ok) {
            resultados.facturas.nuevas++;
          } else {
            let errorMsg = `Error ${response.status} creando ${factura.idfactguia}`;
            try {
              const errorData = await response.json();
              errorMsg += `: ${JSON.stringify(errorData)}`;
            } catch (e) {
              errorMsg += `: ${response.statusText}`;
            }
            resultados.facturas.errores.push(errorMsg);
          }
        } catch (error) {
          resultados.facturas.errores.push(`Error de red: ${error.message}`);
        }
      }

      // 2C. Actualizar facturas modificadas
      for (const factura of cambios.facturas.modificadas) {
        try {
          const response = await fetch(
            `${Conexion.url}/guias/${cambios.guiaId}/facturas/${factura.id}`,
            {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                idfactguia: factura.idfactguia,
                idpedguia: factura.idpedguia,
                valorfactguia: factura.valorfactguia,
                fechafact: factura.fechafact,
              }),
            }
          );

          if (response.ok) {
            resultados.facturas.modificadas++;
          } else {
            let errorMsg = `Error ${response.status} actualizando ${factura.idfactguia}`;
            try {
              const errorData = await response.json();
              errorMsg += `: ${JSON.stringify(errorData)}`;
            } catch (e) {
              errorMsg += `: ${response.statusText}`;
            }
            resultados.facturas.errores.push(errorMsg);
          }
        } catch (error) {
          resultados.facturas.errores.push(`Error: ${error.message}`);
        }
      }

      // 3. PROCESAR EMPAQUES
      // 3A. ELIMINAR empaques (DELETE)
      for (const empaque of cambios.empaques.eliminados) {
        try {
          const response = await fetch(
            `${Conexion.url}/guias/${cambios.guiaId}/detalles/${empaque.id}`,
            { method: "DELETE" }
          );

          if (response.ok) {
            resultados.empaques.eliminados++;
          } else {
            let errorMsg = `Error ${response.status} eliminando empaque ${empaque.id}`;
            try {
              const errorData = await response.json();
              errorMsg += `: ${JSON.stringify(errorData)}`;
            } catch (e) {
              errorMsg += `: ${response.statusText}`;
            }
            resultados.empaques.errores.push(errorMsg);
          }
        } catch (error) {
          resultados.empaques.errores.push(`Error: ${error.message}`);
        }
      }

      // 3B. MODIFICAR empaques existentes (PUT)
      for (const empaque of cambios.empaques.modificados) {
        try {
          const response = await fetch(
            `${Conexion.url}/guias/${cambios.guiaId}/detalles/${empaque.id}`,
            {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                cantguiadet: empaque.cantguiadet,
                idtipoempaqueguiadet: empaque.idtipoempaqueguiadet,
                cantkilos: empaque.cantkilos,
                descempaque: empaque.descempaque,
              }),
            }
          );

          if (response.ok) {
            resultados.empaques.modificados++;
          } else {
            let errorMsg = `Error ${response.status} actualizando empaque ${empaque.id}`;
            try {
              const errorData = await response.json();
              errorMsg += `: ${JSON.stringify(errorData)}`;
            } catch (e) {
              errorMsg += `: ${response.statusText}`;
            }
            resultados.empaques.errores.push(errorMsg);
          }
        } catch (error) {
          resultados.empaques.errores.push(`Error: ${error.message}`);
        }
      }

      // 3C. CREAR empaques nuevos (POST)
      for (const empaque of cambios.empaques.nuevos) {
        try {
          const response = await fetch(
            `${Conexion.url}/guias/detalle/${cambios.guiaId}/`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(empaque),
            }
          );

          if (response.ok) {
            resultados.empaques.nuevos++;
          } else {
            let errorMsg = `Error ${response.status} creando empaque`;
            try {
              const errorData = await response.json();
              errorMsg += `: ${JSON.stringify(errorData)}`;
            } catch (e) {
              errorMsg += `: ${response.statusText}`;
            }
            resultados.empaques.errores.push(errorMsg);
          }
        } catch (error) {
          resultados.empaques.errores.push(`Error: ${error.message}`);
        }
      }

      // 4. CREAR RESUMEN
      const totalOperaciones =
        (cambios.encabezado.modificado ? 1 : 0) +
        resultados.facturas.nuevas +
        resultados.facturas.eliminadas +
        resultados.facturas.modificadas +
        resultados.empaques.nuevos +
        resultados.empaques.eliminados +
        resultados.empaques.modificados;

      const totalErrores =
        (resultados.encabezado.error ? 1 : 0) +
        resultados.facturas.errores.length +
        resultados.empaques.errores.length;

      // Si no hay errores, limpiar el snapshot
      if (totalErrores === 0) {
        setSnapshotOriginal(null);
      }

      return {
        success: totalErrores === 0,
        totalOperaciones,
        totalErrores,
        resultados,
        resumen:
          `Encabezado: ${cambios.encabezado.modificado ? "✓" : "✗"} | ` +
          `Facturas: +${resultados.facturas.nuevas} -${resultados.facturas.eliminadas} ~${resultados.facturas.modificadas} | ` +
          `Empaques: +${resultados.empaques.nuevos} -${resultados.empaques.eliminados} ~${resultados.empaques.modificados}`,
      };
    } catch (error) {
      return {
        success: false,
        error: error.message,
        debug: {
          cambios,
          snapshotOriginal,
        },
      };
    } finally {
      setSnapshotOriginal(null);
    }
  }, [detectarCambios, snapshotOriginal]);

  // Resetea el modo edición sin guardar cambios
  const resetearModoEdicion = useCallback(() => {
    setSnapshotOriginal(null);
  }, []);

  // ==================== FUNCIÓN NUEVA: CREAR GUÍA COMPLETA DESDE CERO ====================

  // Crea una nueva guía completa desde cero con todos sus componentes
  const crearNuevaGuiaDesdeCero = useCallback(async () => {
    if (!datosGuia.codCliente?.trim()) {
      throw new Error("❌ Debe seleccionar un cliente");
    }

    if (!datosGuia.transportador?.trim()) {
      throw new Error("❌ Debe seleccionar un transportador");
    }

    const facturasValidas = facturasEnTabla.filter(
      (f) => f.FACTURA && f.FACTURA.trim() && parseFloat(f.PRECIO_TOTAL) > 0
    );

    if (facturasValidas.length === 0) {
      throw new Error("❌ Debe agregar al menos una factura válida");
    }

    setGuardando(true);
    setErrorGuardar("");

    let nuevoGuiaId = null;

    try {
      // PASO 1: CREAR ENCABEZADO
      const payloadEncabezado = {
        codclienteguia: datosGuia.codCliente.trim(),
        codtransportadorguia: parseInt(datosGuia.transportador) || 0,
        direccionguia: datosGuia.destino || "",
        codciudadguia: datosGuia.codigoCiudad || "",
        valorguia: 0,
        guiadigitadapor: datosGuia.digitadoPor || obtenerNombreUsuario(),
        notasguia: datosGuia.notas || "",
        codtransportador_ruta: parseInt(datosGuia.conductor) || 0,
      };

      const responseEncabezado = await fetch(`${Conexion.url}/guias/nueva`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payloadEncabezado),
      });

      if (!responseEncabezado.ok) {
        const errorText = await responseEncabezado.text();
        throw new Error(
          `Error API encabezado: ${responseEncabezado.status} - ${errorText}`
        );
      }

      const encabezadoCreado = await responseEncabezado.json();

      if (!encabezadoCreado.idguia) {
        throw new Error("La API no devolvió un idguia válido");
      }

      nuevoGuiaId = encabezadoCreado.idguia.toString();

      // PASO 2: CREAR FACTURAS
      const resultadosFacturas = [];

      for (const [index, factura] of facturasValidas.entries()) {
        try {
          const payloadFactura = {
            idfactguia: factura.FACTURA.trim(),
            idpedguia: factura.PEDIDO || "",
            valorfactguia: parseFloat(factura.PRECIO_TOTAL) || 0,
            fechafact: formatearFechaISO(factura.FECHA_DESPACHO),
          };

          const responseFactura = await fetch(
            `${Conexion.url}/guias/${nuevoGuiaId}/facturas/`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify(payloadFactura),
            }
          );

          if (responseFactura.ok) {
            resultadosFacturas.push({
              factura: factura.FACTURA,
              success: true,
            });
          } else {
            const errorText = await responseFactura.text();
            resultadosFacturas.push({
              factura: factura.FACTURA,
              success: false,
              error: errorText,
            });
          }
        } catch (error) {
          resultadosFacturas.push({
            factura: factura.FACTURA,
            success: false,
            error: error.message,
          });
        }
      }

      // PASO 3: CREAR EMPAQUES
      const empaquesValidos = empaques.filter(
        (e) => e.cantidad && e.idTipo && parseFloat(e.cantidad) > 0
      );

      const resultadosEmpaques = [];

      if (empaquesValidos.length > 0) {
        for (const [index, empaque] of empaquesValidos.entries()) {
          try {
            const payloadEmpaque = {
              cantguiadet: parseFloat(empaque.cantidad) || 0,
              idtipoempaqueguiadet: parseInt(empaque.idTipo) || 0,
              cantkilos: parseFloat(empaque.kilos) || 0,
              descempaque: empaque.descripcion || "",
            };

            const responseEmpaque = await fetch(
              `${Conexion.url}/guias/detalle/${nuevoGuiaId}/`,
              {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payloadEmpaque),
              }
            );

            if (responseEmpaque.ok) {
              resultadosEmpaques.push({ indice: index, success: true });
            } else {
              const errorText = await responseEmpaque.text();
              resultadosEmpaques.push({
                indice: index,
                success: false,
                error: errorText,
              });
            }
          } catch (error) {
            resultadosEmpaques.push({
              indice: index,
              success: false,
              error: error.message,
            });
          }
        }
      }

      // ACTUALIZAR ESTADO LOCAL
      setNumeroGuia(nuevoGuiaId);

      setDatosGuia((prev) => ({
        ...prev,
        nroGuia: nuevoGuiaId,
        fecha: encabezadoCreado.fechaguia
          ? new Date(encabezadoCreado.fechaguia)
              .toLocaleDateString("es-ES", {
                day: "2-digit",
                month: "short",
                year: "2-digit",
              })
              .replace(/ /g, "-")
          : prev.fecha,
        hora: encabezadoCreado.horaguia
          ? new Date(encabezadoCreado.horaguia).toLocaleTimeString("es-ES", {
              hour: "numeric",
              minute: "2-digit",
              hour12: true,
            })
          : prev.hora,
      }));

      // PREPARAR RESULTADO
      const facturasExitosas = resultadosFacturas.filter(
        (r) => r.success
      ).length;
      const empaquesExitosos = resultadosEmpaques.filter(
        (r) => r.success
      ).length;

      const resultado = {
        success: true,
        guiaId: nuevoGuiaId,
        message: `Guía ${nuevoGuiaId} creada exitosamente`,
        detalles: {
          encabezado: { success: true, id: nuevoGuiaId },
          facturas: {
            total: facturasValidas.length,
            exitosas: facturasExitosas,
            fallidas: facturasValidas.length - facturasExitosas,
            resultados: resultadosFacturas,
          },
          empaques: {
            total: empaquesValidos.length,
            exitosos: empaquesExitosos,
            fallidos: empaquesValidos.length - empaquesExitosos,
            resultados: resultadosEmpaques,
          },
        },
        timestamp: new Date().toISOString(),
      };

      return resultado;
    } catch (error) {
      if (nuevoGuiaId) {
      }

      setErrorGuardar(error.message);
      return {
        success: false,
        error: error.message,
        guiaId: nuevoGuiaId,
        timestamp: new Date().toISOString(),
      };
    } finally {
      setGuardando(false);
    }
  }, [
    datosGuia,
    facturasEnTabla,
    empaques,
    obtenerNombreUsuario,
    setNumeroGuia,
    setDatosGuia,
    setGuardando,
    setErrorGuardar,
    formatearFechaISO,
  ]);

  // Funciones para el buscador de clientes
  const seleccionarCliente = useCallback(
    (codigoCliente) => {
      const clienteEncontrado = todosLosClientes.find(
        (cliente) => cliente.CLIENTE === codigoCliente
      );

      if (clienteEncontrado) {
        setDatosGuia((prev) => ({
          ...prev,
          codCliente: codigoCliente,
          nombreCliente: clienteEncontrado.NOMBREALIAS || "",
          contacto: clienteEncontrado.NOMBREALIAS || "",
          ciudad: clienteEncontrado.CIUDAD || "",
          codigoCiudad: clienteEncontrado.CODCIU || "",
          destino: clienteEncontrado.DIRECCION || "",
          telefono: clienteEncontrado.TELEFONO1 || "",
          vendedor: clienteEncontrado.NOMVENDEDOR || "",
            departamento: clienteEncontrado.DEPARTAMENTO || "",
        }));

        buscarCliente(codigoCliente);
      } else {
        setDatosGuia((prev) => ({
          ...prev,
          codCliente: codigoCliente,
          nombreCliente: "",
          ciudad: "",
          codigoCiudad: "",
          destino: "",
          telefono: "",
          vendedor: "",
          departamento: "",
        }));
      }

      setBuscadorAbierto(false);
    },
    [buscarCliente, todosLosClientes]
  );

  // Función para la factura
  const agregarFilaFactura = useCallback(() => {
    setFacturasEnTabla((prev) => [
      ...prev,
      { FACTURA: "", PEDIDO: "", FECHA_DESPACHO: "", PRECIO_TOTAL: "" },
    ]);
    setErrorFactura("");
  }, []);

  const eliminarFilaFactura = useCallback((index) => {
    setFacturasEnTabla((prev) => {
      if (prev.length <= 1) {
        return [
          { FACTURA: "", PEDIDO: "", FECHA_DESPACHO: "", PRECIO_TOTAL: "" },
        ];
      }
      return prev.filter((_, i) => i !== index);
    });
    setErrorFactura("");
  }, []);

  // Funciones para empaques
  const agregarFilaEmpaque = useCallback(() => {
    setEmpaques((prev) => [
      ...prev,
      { cantidad: "", tipo: "", idTipo: "", descripcion: "", kilos: "" },
    ]);
  }, []);

  const eliminarFilaEmpaque = useCallback((index) => {
    setEmpaques((prev) => {
      if (prev.length <= 1) {
        return [{ cantidad: "", tipo: "", descripcion: "", kilos: "" }];
      }
      return prev.filter((_, i) => i !== index);
    });
  }, []);

  // Funciones de negocios
  const limpiarCampos = useCallback(() => {
    setDialogoConfirmacionAbierto(true);
  }, []);

  // Usar resetearEstadoCompleto para limpiar campos confirmado
  const limpiarCamposConfirmado = useCallback(() => {
    resetearEstadoCompleto();
    setDialogoConfirmacionAbierto(false);
  }, [resetearEstadoCompleto]);

  const cerrarDialogoConfirmacion = useCallback(() => {
    setDialogoConfirmacionAbierto(false);
  }, []);

  // ==================== EFECTOS ====================

  // Efecto para cargar todos los datos al iniciar
  useEffect(() => {
    const inicializar = async () => {
      await Promise.allSettled([
        cargarTodosLosClientes(),
        cargarTransportadoresYConductores(),
        cargarTiposEmpaque(),
      ]);
    };

    inicializar();
  }, [
    cargarTodosLosClientes,
    cargarTransportadoresYConductores,
    cargarTiposEmpaque,
  ]);

  // Efectos de inicialización de fecha, hora y usuario
  useEffect(() => {
    const { fecha, hora } = obtenerFechaHoraActual();
    const digitadoPor = obtenerNombreUsuario();

    setDatosGuia((prev) => ({
      ...prev,
      fecha,
      hora,
      digitadoPor,
    }));
  }, [obtenerFechaHoraActual, obtenerNombreUsuario]);

  // Efecto para buscar cliente automáticamente cuando se escribe el código
  useEffect(() => {
    if (
      datosGuia.codCliente &&
      datosGuia.codCliente.trim() &&
      datosGuia.codCliente !== clienteActual
    ) {
      const timer = setTimeout(() => {
        buscarCliente(datosGuia.codCliente.trim());
      }, 500);

      return () => clearTimeout(timer);
    }
  }, [datosGuia.codCliente, clienteActual, buscarCliente]);

  // ==================== EFECTO PARA VERIFICACIÓN PERIÓDICA ====================
  useEffect(() => {
    if (!numeroGuia || snapshotOriginal || guardando) return;

    const intervalo = setInterval(async () => {
      try {
        const tiempoDesdeUltimaActualizacion =
          Date.now() - ultimaActualizacionLocal;
        if (tiempoDesdeUltimaActualizacion < 30000) return;

        const response = await fetch(
          `${Conexion.url}/guias/${numeroGuia}/timestamp`
        );
        if (!response.ok) return;

        const data = await response.json();
        const nuevoTimestamp = data.timestamp || data.ultima_modificacion;

        if (nuevoTimestamp > ultimaModificacionServidor) {
          setDatosDesactualizados(true);
          setMostrarAlertaDesactualizado(true);
        }
      } catch (error) {}
    }, 60000);

    return () => clearInterval(intervalo);
  }, [
    numeroGuia,
    snapshotOriginal,
    guardando,
    ultimaModificacionServidor,
    ultimaActualizacionLocal,
  ]);

  // ==================== EFECTO PARA DETECCIÓN AL VOLVER ====================
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (!document.hidden && numeroGuia && !snapshotOriginal && !guardando) {
        const ultimaCarga = parseInt(
          localStorage.getItem(`ultima-carga-${numeroGuia}`) || "0"
        );
        const minutosDesdeUltimaCarga = (Date.now() - ultimaCarga) / 60000;

        if (minutosDesdeUltimaCarga > 5) {
          setDatosDesactualizados(true);
          setMostrarAlertaDesactualizado(true);
        }
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);
    return () =>
      document.removeEventListener("visibilitychange", handleVisibilityChange);
  }, [numeroGuia, snapshotOriginal, guardando]);

  // Efecto: Guardar huella al cargar datos
  useEffect(() => {
    if (numeroGuia && !snapshotOriginal && !guardando) {
      const huellaActual = calcularHuellaDatos();
      localStorage.setItem(`huella-guia-${numeroGuia}`, huellaActual);
    }
  }, [numeroGuia, snapshotOriginal, guardando, calcularHuellaDatos]);

  // Efecto: Validar periódicamente la consistencia
  useEffect(() => {
    // Validar periódicamente
    const intervalo = setInterval(() => {
      if (numeroGuia && !validarEstadoConsistente()) {
        resetearEstadoCompleto();
      }
    }, 30000); // Cada 30 segundos

    return () => clearInterval(intervalo);
  }, [numeroGuia, validarEstadoConsistente, resetearEstadoCompleto]);

  // ==================== RETORNO DEL HOOK ====================

  return {
    // Estados
    numeroGuia,
    setNumeroGuia,
    tabActivo,
    setTabActivo,
    cargandoCliente,
    setCargandoCliente,
    cargandoFactura,
    setCargandoFactura,
    errorCliente,
    setErrorCliente,
    errorFactura,
    setErrorFactura,
    clienteActual,
    setClienteActual,
    facturasEnTabla,
    setFacturasEnTabla,
    buscadorAbierto,
    setBuscadorAbierto,
    dialogoConfirmacionAbierto,
    setDialogoConfirmacionAbierto,
    empaques,
    setEmpaques,
    datosGuia,
    setDatosGuia,
    todosLosClientes,
    crearNuevaGuiaDesdeCero,

    // Estados para snapshot y guardado inteligente
    snapshotOriginal,
    guardando,
    errorGuardar,
    guiaGuardadaId,

    // Estados para datos externos
    facturasDisponibles,
    setFacturasDisponibles,
    cargandoFacturasDisponibles,
    errorFacturasDisponibles,
    transportadores,
    conductores,
    todosTransportadores,
    cargandoTransportadores,
    errorTransportadores,
    setErrorTransportadores,
    mapaTiposEmpaque,
    cargandoTiposEmpaque,

    // NUEVOS ESTADOS DE SINCRONIZACIÓN
    datosDesactualizados,
    setDatosDesactualizados,
    mostrarAlertaDesactualizado,
    setMostrarAlertaDesactualizado,
    ultimaModificacionServidor,
    ultimaActualizacionLocal,

    // Funciones de utilidad
    obtenerNombreUsuario,
    obtenerFechaHoraActual,
    cargarTodosLosClientes,
    cargarTransportadoresYConductores,
    cargarFacturasDisponibles,

    // FUNCIONES PARA TIPOS DE EMPAQUE
    cargarTiposEmpaque,
    obtenerNombreTipoEmpaque,
    convertirEmpaquesConNombres,

    // FUNCIONES PARA GUARDADO INTELIGENTE
    iniciarModoEdicion,
    cancelarEdicion,
    detectarCambios,
    guardarCambiosInteligente,

    // FUNCIONES DE SINCRONIZACIÓN
    sincronizarConServidor,
    actualizarDatosManual,
    calcularHuellaDatos,

    // FUNCIÓN DE RESETEO COMPLETO
    resetearEstadoCompleto,

    // Funciones de negocio
    buscarCliente,
    seleccionarCliente,
    agregarFilaFactura,
    eliminarFilaFactura,
    buscarPorFactura,
    agregarFilaEmpaque,
    eliminarFilaEmpaque,
    limpiarCampos,
    limpiarCamposConfirmado,
    cerrarDialogoConfirmacion,

    // FUNCIONES DE BÚSQUEDA
    buscarGuiaPorNumero,
    cargarFacturasDeGuia,
    cargarEmpaquesDeGuia,

    // FUNCIÓN DE VALIDACIÓN
    validarEstadoConsistente,

    // Propiedades adicionales para componentes UI
    tiposEmpaque: tiposEmpaqueArray,
    cargandoTiposEmpaque,
  };
};
