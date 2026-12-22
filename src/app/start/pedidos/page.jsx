"use client";

import Link from "next/link";
import { Conexion } from "@/conexion";
import Grid2 from "@mui/material/Grid";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/authContext";
import Banner from "@/app/components/banner/Banner";
import BotonExcel from "../../hooks/useExportoExcel";
import { GridCloseIcon, GridColumnMenu } from "@mui/x-data-grid";
import DataGrid from "@/app/components/tablas/DataGridRecordado";
import useEstadoRecordado from "@/app/hooks/useEstadoRecordado";
import { esES } from "@mui/x-data-grid/locales";
import { useCallback, useEffect, useState, useRef, useMemo } from "react";
import {
  Box,
  Button,
  IconButton,
  InputAdornment,
  TextField,
  Typography,
  useMediaQuery,
  LinearProgress,
  Paper,
  MenuItem,
  ListItemIcon,
  ListItemText,
  Chip,
  Popover,
  Autocomplete,
  Divider,
} from "@mui/material";
import FilterAltIcon from "@mui/icons-material/FilterAlt";
import ArrowDropDownIcon from "@mui/icons-material/ArrowDropDown";
import AddIcon from "@mui/icons-material/Add";
import Swal from "sweetalert2";
import { useSearchParams } from "next/navigation";
import { modeloSeleccion } from "@/app/utils/seleccionGrid";
import { ordenarPorFechaDesc } from "@/app/utils/ordenarPorFecha";
import FilterAltOffIcon from "@mui/icons-material/FilterAltOff";
import RefreshIcon from "@mui/icons-material/Refresh";

const quitarTildes = (texto) =>
  texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "");

const fDate = (value) => {
  if (!value) return "";

  let date;
  if (typeof value === "string") {
    const hasTZ = /Z$|[+-]\d{2}:\d{2}$/.test(value);
    if (hasTZ) {
      date = new Date(value);
    } else {
      const [year, month, day, hour, minute, second] = value
        .match(/(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})/)
        .slice(1)
        .map(Number);

      date = new Date(year, month - 1, day, hour, minute, second);
    }
  } else {
    date = new Date(value);
  }
  const fecha = date.toLocaleDateString("es-ES", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
  const hora = date.toLocaleTimeString("es-ES", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });

  return `${fecha} ${hora}`;
};

const columns = [
  {
    field: "FECHA_PEDIDO",
    headerName: "FECHA",
    width: 170,
    renderCell: (params) => fDate(params.value),
  },
  { field: "PEDIDO", headerName: "PEDIDO", width: 130 },
  {
    field: "ESTADO",
    headerName: "ESTADO",
    // Un poco más ancha para que "FACTURADO" quepa en un renglón
    width: 125,
    // Los facturados y cancelados (solo salen al buscarlos por número) se
    // marcan en rojo con el nombre completo, para que no se confundan con
    // los pendientes
    renderCell: (params) => {
      const codigo = String(params.value ?? "").trim().toUpperCase();
      const nombre = { F: "FACTURADO", C: "CANCELADO" }[codigo];
      if (!nombre) return params.value;
      return (
        <Box
          component="span"
          sx={{
            px: 0.5,
            py: 0.25,
            borderRadius: 1,
            bgcolor: "#fdecea",
            color: "#c62828",
            fontWeight: "bold",
            fontSize: "0.68rem",
            whiteSpace: "nowrap",
            display: "inline-block",
          }}
        >
          {nombre}
        </Box>
      );
    },
  },
  { field: "CLIENTE", headerName: "NIT", width: 135 },
  { field: "NOMBRE_RAZON", headerName: "CLIENTE", width: 300 },
  { field: "VENDEDOR", headerName: "VEND", width: 75 },
  {
    field: "TOTAL_A_FACTURAR",
    headerName: "A FACT",
    width: 110,
    valueFormatter: (value) => {
      const precioRedondeado = Number(value).toFixed(0);
      return `${parseFloat(precioRedondeado).toLocaleString("es-CO", { useGrouping: "always" })}`;
    },
    align: "right",
  },
  { field: "IMPRESO", headerName: "IMP", width: 65 },
  {
    field: "AUTORIZADONOM",
    headerName: "AUTORIZADO",
    width: 180,
    renderCell: (params) => {
      const AUTORIZADONOM = params.row.AUTORIZADONOM;
      const cellStyle = {
        color:
          AUTORIZADONOM === "APROBADO"
            ? "#008000"
            : AUTORIZADONOM === "RETENIDO"
              ? "#d32f2f"
              : "#000000",
        backgroundColor: "transparent",
        fontSize: "inherit",
        display: "flex",
        alignItems: "center",
        height: "100%",
      };
      return <Typography style={cellStyle}>{AUTORIZADONOM}</Typography>;
    },
  },
  { field: "U_COMPESPECIAL", headerName: "ESPECIAL", width: 150 },
  { field: "COMENTARIO_CXC", headerName: "AUT. SISTEMA", width: 200 },
  { field: "U_EDITADOPOR", headerName: "USUARIO MG", width: 170 },
  { field: "DEPTO", headerName: "DEPARTAMENTO", width: 190 },
  { field: "CIUDAD", headerName: "CIUDAD", width: 140 },
];

// Nombre que se muestra en el botón "Buscar por:"
// (en el mismo orden de las columnas de la tabla)
const NOMBRES_FILTRO = {
  todo: "Todo",
  fecha: "Fecha",
  pedido: "Pedido",
  estado: "Estado",
  NIT: "NIT",
  cliente: "Cliente",
  vendedor: "Vendedor",
  a_fact: "A Fact",
  impreso: "IMP",
  aut_nombre: "Autorizado",
  especial: "Especial",
  aut_sistema: "Aut. Sistema",
  usuario_mg: "Usuario MG",
  departamento: "Departamento",
  ciudad: "Ciudad",
};

// Campo del cuadro de filtros que corresponde a cada columna de la tabla
const CAMPO_DE_COLUMNA = {
  FECHA_PEDIDO: "fecha",
  PEDIDO: "pedido",
  ESTADO: "estado",
  CLIENTE: "NIT",
  NOMBRE_RAZON: "cliente",
  VENDEDOR: "vendedor",
  TOTAL_A_FACTURAR: "a_fact",
  IMPRESO: "impreso",
  AUTORIZADONOM: "aut_nombre",
  U_COMPESPECIAL: "especial",
  COMENTARIO_CXC: "aut_sistema",
  U_EDITADOPOR: "usuario_mg",
  DEPTO: "departamento",
  CIUDAD: "ciudad",
};

// Opción "Filtrar" en el menú ⋮ de cada columna: abre el cuadro de filtros
// con una condición para esa columna
function ItemFiltrarColumna({ colDef, onClick, onFiltrar }) {
  if (!CAMPO_DE_COLUMNA[colDef.field]) return null;
  return (
    <MenuItem
      onClick={(e) => {
        onClick(e);
        onFiltrar?.(CAMPO_DE_COLUMNA[colDef.field]);
      }}
    >
      <ListItemIcon>
        <FilterAltIcon fontSize="small" />
      </ListItemIcon>
      <ListItemText>Filtrar</ListItemText>
    </MenuItem>
  );
}

function MenuColumnaPedidos({ onFiltrar, ...props }) {
  return (
    <GridColumnMenu
      {...props}
      slots={{ columnMenuFiltrarItem: ItemFiltrarColumna }}
      slotProps={{ columnMenuFiltrarItem: { displayOrder: 15, onFiltrar } }}
    />
  );
}

// "Buscar por:" viene en Todo; la persona escoge otro si quiere
const CAMPO_INICIAL = "todo";

const soloFecha = (valor) => fDate(valor).split(" ").slice(0, -1).join(" ");

// Valores (como se ven en la tabla) que revisa cada campo del filtro
const VALORES_CAMPO = {
  // Solo el día, sin la hora (p. ej. "7 dic 2026")
  fecha: (p) => [soloFecha(p.FECHA_PEDIDO)],
  pedido: (p) => [p.PEDIDO],
  estado: (p) => [p.ESTADO],
  NIT: (p) => [p.CLIENTE],
  cliente: (p) => [p.NOMBRE_RAZON],
  vendedor: (p) => [p.VENDEDOR],
  a_fact: (p) => [Math.round(Number(p.TOTAL_A_FACTURAR) || 0).toLocaleString("es-CO")],
  impreso: (p) => [p.IMPRESO],
  aut_nombre: (p) => [p.AUTORIZADONOM],
  especial: (p) => [p.U_COMPESPECIAL],
  aut_sistema: (p) => [p.COMENTARIO_CXC],
  usuario_mg: (p) => [p.U_EDITADOPOR],
  departamento: (p) => [p.DEPTO],
  ciudad: (p) => [p.CIUDAD],
  todo: (p) => [
    p.PEDIDO, p.NOMBRE_RAZON, p.CLIENTE, p.VENDEDOR, p.CIUDAD, p.U_COMPESPECIAL,
    p.COMENTARIO_CXC, p.AUTORIZADONOM, p.ESTADO, p.DEPTO,
  ],
};

const normalizar = (v) => quitarTildes(String(v ?? "").toLowerCase().trim());
const soloDigitos = (v) => String(v ?? "").replace(/[^0-9]/g, "");

// ¿El pedido cumple "campo contiene texto"? (exacto=true: igual al valor)
const cumpleCampo = (pedido, campo, texto, exacto = false) => {
  const buscado = normalizar(texto);
  if (!buscado) return true;
  const valores = (VALORES_CAMPO[campo] || VALORES_CAMPO.todo)(pedido);
  if (campo === "a_fact" && !exacto) {
    const d = soloDigitos(texto);
    return Boolean(d) && valores.some((v) => soloDigitos(v).includes(d));
  }
  return valores.some((v) => {
    if (v === null || v === undefined || v === "") return false;
    return exacto ? normalizar(v) === buscado : normalizar(v).includes(buscado);
  });
};

const Pedidos = () => {
  const router = useRouter();
  const { setPedido } = useAuth();
  // Búsqueda y filtro se recuerdan al entrar a un pedido y volver
  const [busqueda, setBusqueda] = useEstadoRecordado("busqueda", "");
  const [filtroCampo, setFiltroCampo] = useEstadoRecordado("buscarPor", CAMPO_INICIAL);
  const [filterAnchorEl, setFilterAnchorEl] = useState(null);
  // Condiciones extra del cuadro de filtros (se cumplen todas): [{ campo, valor }]
  const [condiciones, setCondiciones] = useEstadoRecordado("condiciones", []);
  const [allOrders, setAllOrders] = useState([]);
  // Pedidos buscados por número que no vienen en la lista (p. ej. ya
  // facturados): se traen uno por uno para poder encontrarlos igual
  const [pedidosExtra, setPedidosExtra] = useState([]);
  const [buscandoPedido, setBuscandoPedido] = useState(false);
  const pedidosNoExisten = useRef(new Set());
  const [filteredOrders, setFilteredOrders] = useState([]);
  const [totalRecords, setTotalRecords] = useState(0);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState(false);
  const [selectedRows, setSelectedRows] = useState([]);
  const isSmallScreen = useMediaQuery("(max-width: 600px)");
  const inputRef = useRef(null);
  const botonFiltroRef = useRef(null);
  const [paginationModel, setPaginationModel] = useState({
    page: 0,
    pageSize: 12,
  });
  const abortControllerRef = useRef(null);
  const loadingRef = useRef(false);
  const mountedRef = useRef(false);
  const [initialParamsProcessed, setInitialParamsProcessed] = useState(false);
  const searchParams = useSearchParams();

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      abortControllerRef.current?.abort();
    };
  }, []);

  useEffect(() => {
    const filtroParam = searchParams.get("filtro");
    const busquedaParam = searchParams.get("busqueda");
    if (filtroParam) setFiltroCampo(filtroParam);
    if (busquedaParam) setBusqueda(busquedaParam);
    setInitialParamsProcessed(true);
  }, [searchParams]);

  // Crear Pedido ya no guarda borrador: limpiar los que quedaron de antes
  useEffect(() => {
    localStorage.removeItem("pedidoEnProgreso");
  }, []);

  const loadBlock = useCallback(async (skip, replace = false) => {
    if (loadingRef.current) {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    }

    const abortController = new AbortController();
    abortControllerRef.current = abortController;
    loadingRef.current = true;
    setCargando(true);
    setErrorCarga(false);

    try {
      const params = new URLSearchParams({
        skip: String(skip),
        limit: "1000",
      });

      const url = `${Conexion.url}/pedidos/listar_paginacion?${params}`;
      const response = await fetch(url, {
        signal: abortController.signal,
        headers: { "Content-Type": "application/json" },
      });

      if (!response.ok) {
        throw new Error(`Error HTTP: ${response.status}`);
      }

      const data = await response.json();

      let nuevosPedidos = [];
      if (Array.isArray(data)) {
        nuevosPedidos = data;
      } else if (data.data && Array.isArray(data.data)) {
        nuevosPedidos = data.data;
      } else {
        nuevosPedidos = data.data || data;
      }

      setAllOrders((prev) => {
        const nuevos = replace ? nuevosPedidos : [...prev, ...nuevosPedidos];
        return nuevos;
      });

      if (data.total) {
        setTotalRecords(data.total);
      } else {
        const totalEstimado =
          nuevosPedidos.length < 1000
            ? skip + nuevosPedidos.length
            : skip + 1000 + 1;
        setTotalRecords((prev) =>
          prev > totalEstimado ? prev : totalEstimado,
        );
      }

      setErrorCarga(false);
    } catch (error) {
      if (error.name === "AbortError") {
        console.log("Petición abortada");
        return;
      }
      console.error("Error al cargar datos:", error);
      setErrorCarga(true);
      Swal.fire({
        title: "Error al cargar los datos",
        text: "Por favor, revise su conexión e intente nuevamente.",
        icon: "error",
        confirmButtonColor: "#00796b",
        focusConfirm: true,
      });
    } finally {
      setCargando(false);
      loadingRef.current = false;
      abortControllerRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (initialParamsProcessed) {
      loadBlock(0, true);
    }
  }, [loadBlock, initialParamsProcessed]);

  useEffect(() => {
    if (!cargando && inputRef.current) {
      inputRef.current.focus();
    }
  }, [cargando]);

  // Valores distintos de cada campo, para escoger de una lista
  const opcionesCampo = useMemo(() => {
    const mapa = {};
    for (const campo of Object.keys(VALORES_CAMPO)) {
      if (campo === "todo") continue;
      const unicos = new Set();
      for (const p of allOrders) {
        for (const v of VALORES_CAMPO[campo](p)) {
          if (v !== null && v !== undefined && String(v).trim() !== "") unicos.add(String(v).trim());
        }
        if (unicos.size > 300) break;
      }
      mapa[campo] = [...unicos].sort((a, b) => a.localeCompare(b, "es", { numeric: true }));
    }
    // Fechas de la más nueva a la más vieja (no en orden alfabético)
    const diaDe = {};
    for (const p of allOrders) {
      const etiqueta = soloFecha(p.FECHA_PEDIDO);
      if (etiqueta && !(etiqueta in diaDe)) diaDe[etiqueta] = new Date(p.FECHA_PEDIDO).getTime() || 0;
    }
    mapa.fecha = Object.keys(diaDe).sort((a, b) => diaDe[b] - diaDe[a]);
    return mapa;
  }, [allOrders]);

  // Lista + pedidos traídos aparte por número (sin repetir)
  const todosLosPedidos = useMemo(() => {
    if (pedidosExtra.length === 0) return allOrders;
    const yaEstan = new Set(allOrders.map((p) => normalizar(p.PEDIDO)));
    const extra = pedidosExtra.filter((p) => !yaEstan.has(normalizar(p.PEDIDO)));
    return extra.length ? [...extra, ...allOrders] : allOrders;
  }, [allOrders, pedidosExtra]);

  // Si lo que se busca parece un número de pedido (PLW830, PL391610…) y no
  // está en la lista, se consulta ese pedido en el servidor. Así aparecen
  // también los facturados o cancelados, que la lista no trae.
  useEffect(() => {
    const codigo = busqueda.trim().toUpperCase();
    const pareceCodigo = /^[A-Z]{1,5}\d{2,}$/.test(codigo);
    // Mientras se escribe (PLW8, PLW83…) ya hay pedidos que coinciden:
    // solo se consulta cuando ninguno de la lista se parece
    if (
      !pareceCodigo ||
      !["todo", "pedido"].includes(filtroCampo) ||
      pedidosNoExisten.current.has(codigo) ||
      todosLosPedidos.some((p) => normalizar(p.PEDIDO).includes(normalizar(codigo)))
    ) {
      setBuscandoPedido(false);
      return;
    }
    let cancelado = false;
    setBuscandoPedido(true);
    const espera = setTimeout(async () => {
      try {
        const res = await fetch(`/api/pedidos?pedidoId=${encodeURIComponent(codigo)}`);
        if (!res.ok) return;
        const datos = await res.json();
        const fila = Array.isArray(datos)
          ? datos.find((p) => normalizar(p.PEDIDO) === normalizar(codigo))
          : null;
        if (!fila) pedidosNoExisten.current.add(codigo);
        if (fila && !cancelado) {
          setPedidosExtra((prev) => [
            fila,
            ...prev.filter((p) => normalizar(p.PEDIDO) !== normalizar(codigo)),
          ].slice(0, 20));
        }
      } catch (error) {
        console.warn("No se pudo buscar el pedido:", error);
      } finally {
        if (!cancelado) setBuscandoPedido(false);
      }
    }, 400);
    return () => {
      cancelado = true;
      clearTimeout(espera);
    };
  }, [busqueda, filtroCampo, todosLosPedidos]);

  // La caja de búsqueda + todas las condiciones del cuadro de filtros
  const condicionesActivas = condiciones.filter((c) => String(c.valor ?? "").trim());
  const datosFiltrados = useMemo(() => {
    const activas = condiciones.filter((c) => String(c.valor ?? "").trim());
    if (!busqueda.trim() && activas.length === 0) return allOrders;
    return todosLosPedidos.filter(
      (pedido) =>
        cumpleCampo(pedido, filtroCampo, busqueda) &&
        activas.every((c) =>
          // Si el valor es uno de la lista se compara exacto (D3 no trae D33)
          cumpleCampo(
            pedido,
            c.campo,
            c.valor,
            (opcionesCampo[c.campo] || []).some((o) => normalizar(o) === normalizar(c.valor)),
          ),
        ),
    );
  }, [busqueda, filtroCampo, condiciones, allOrders, todosLosPedidos, opcionesCampo]);

  useEffect(() => {
    setFilteredOrders(datosFiltrados);
  }, [datosFiltrados]);

  // Volver a la primera página solo cuando el usuario cambia la búsqueda
  // (no cada vez que llegan más pedidos, para no perder la página recordada)
  const irAPrimeraPagina = () =>
    setPaginationModel((prev) => ({ ...prev, page: 0 }));

  const handleBusquedaChange = (e) => {
    setBusqueda(e.target.value);
    irAPrimeraPagina();
  };

  const handleFilterClick = (event) => {
    // Las condiciones vacías que quedaron de antes se quitan
    setCondiciones((prev) => {
      const conValor = prev.filter((c) => String(c.valor ?? "").trim());
      return conValor.length === prev.length ? prev : conValor;
    });
    setFilterAnchorEl(event.currentTarget);
  };

  // Desde el menú ⋮ de una columna: abre los filtros con una condición
  // vacía para esa columna (si ya hay una vacía de esa columna, se usa esa)
  const filtrarColumna = useCallback(
    (campo) => {
      setCondiciones((prev) => {
        const sinValor = (c) => !String(c.valor ?? "").trim();
        if (prev.some((c) => c.campo === campo && sinValor(c))) return prev;
        // Una condición vacía sin columna se usa en vez de dejarla de sobra
        const libre = prev.findIndex((c) => sinValor(c) && !c.campo);
        if (libre >= 0) {
          return prev.map((c, k) => (k === libre ? { campo, valor: "" } : c));
        }
        return [...prev, { campo, valor: "" }];
      });
      setFilterAnchorEl(botonFiltroRef.current);
    },
    [setCondiciones],
  );

  const handleFilterClose = (campo) => {
    if (campo) {
      setFiltroCampo(campo);
      irAPrimeraPagina();
    }
    setFilterAnchorEl(null);
  };

  const cambiarCondicion = (indice, cambios) => {
    setCondiciones((prev) => prev.map((c, k) => (k === indice ? { ...c, ...cambios } : c)));
    irAPrimeraPagina();
  };
  const agregarCondicion = () =>
    // Sin campo escogido: el usuario selecciona la columna que quiera
    setCondiciones((prev) => [...prev, { campo: "", valor: "" }]);
  const quitarCondicion = (indice) => {
    setCondiciones((prev) => prev.filter((_, k) => k !== indice));
    irAPrimeraPagina();
  };
  const quitarTodosLosFiltros = () => {
    setCondiciones([]);
    setFiltroCampo(CAMPO_INICIAL);
    irAPrimeraPagina();
  };

  const handleClearBusqueda = () => {
    setBusqueda("");
    irAPrimeraPagina();
    inputRef.current?.focus();
  };

  const handlePaginationModelChange = (newModel) => {
    // DataGrid puede emitir el modelo inicial durante su montaje.
    // Evita actualizar el estado del padre antes de que la página esté montada.
    if (!mountedRef.current) return;
    setPaginationModel(newModel);

    const lastIndexNeeded = (newModel.page + 1) * newModel.pageSize - 1;
    if (
      lastIndexNeeded >= allOrders.length &&
      allOrders.length < totalRecords &&
      !loadingRef.current
    ) {
      loadBlock(allOrders.length, false);
    }
  };

  const handleSelection = useCallback(
    async (selectionModel) => {
      // DataGrid puede emitir un cambio de selección mientras se está montando.
      // En ese momento no actualizamos estado ni iniciamos la carga del pedido.
      if (!mountedRef.current) return;

      setSelectedRows(selectionModel);
      if (selectionModel.length > 0) {
        const pedidoSeleccionado = todosLosPedidos.find(
          (elemento) => elemento.PEDIDO?.toString() === selectionModel[0],
        );

        if (pedidoSeleccionado) {
          try {
            Swal.fire({
              title: "Cargando detalles del pedido...",
              allowOutsideClick: false,
              didOpen: () => {
                Swal.showLoading();
              },
            });

            const response = await fetch(
              `${Conexion.url}/pedidos/encabezado/${pedidoSeleccionado.PEDIDO}`,
            );

            // El usuario pudo salir de esta pantalla mientras respondía el servidor.
            if (!mountedRef.current) {
              Swal.close();
              return;
            }

            if (response.ok) {
              const encabezadoCompleto = await response.json();
              if (!mountedRef.current) {
                Swal.close();
                return;
              }
              const pedidoCompleto = {
                ...pedidoSeleccionado,
                ...encabezadoCompleto,
                // ... resto del código ...
              };
              localStorage.setItem(
                "pedidoTemp",
                JSON.stringify([pedidoCompleto]),
              );
              setPedido([pedidoCompleto]);
              Swal.close();

              // --- NUEVO: incluir filtro y búsqueda en los parámetros ---
              const urlParams = new URLSearchParams({
                pedidoId: pedidoSeleccionado.PEDIDO || "",
                from: "pedidosList",
                filtro: filtroCampo, // <-- filtro actual
                busqueda: busqueda, // <-- texto de búsqueda actual
              }).toString();

              router.push(`/start/pedidos/pedidosC?${urlParams}`);
            } else {
              // ... manejo de error ...
              const urlParams = new URLSearchParams({
                pedidoId: pedidoSeleccionado.PEDIDO || "",
                from: "pedidosList",
                filtro: filtroCampo,
                busqueda: busqueda,
              }).toString();
              router.push(`/start/pedidos/pedidosC?${urlParams}`);
            }
          } catch (error) {
            console.error("Error cargando encabezado:", error);
            Swal.close();
            const urlParams = new URLSearchParams({
              pedidoId: pedidoSeleccionado.PEDIDO || "",
              from: "pedidosList",
              filtro: filtroCampo,
              busqueda: busqueda,
            }).toString();
            router.push(`/start/pedidos/pedidosC?${urlParams}`);
          }
        }
      }
    },
    [router, setPedido, todosLosPedidos, filtroCampo, busqueda],
  );

  // Solo el número de pedido abre el pedido (clic en el resto de la fila no hace nada)
  const columnas = useMemo(
    () =>
      columns.map((col) =>
        col.field !== "PEDIDO"
          ? col
          : {
              ...col,
              renderCell: (params) => (
                <Link
                  href={`/start/pedidos/pedidosC?pedidoId=${encodeURIComponent(params.value ?? "")}`}
                  onClick={(e) => {
                    // Ctrl/Cmd + clic: abrir en otra pestaña como un enlace normal
                    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
                    e.preventDefault();
                    e.stopPropagation();
                    handleSelection([String(params.value)]);
                  }}
                  style={{ color: "#00796b", fontWeight: 600, textDecoration: "underline" }}
                >
                  {params.value}
                </Link>
              ),
            },
      ),
    [handleSelection],
  );

  const handleNuevoPedido = () => {
    localStorage.removeItem("clienteTemp");
    localStorage.removeItem("cotizacionTemp");
    localStorage.removeItem("selectedArticles");
    localStorage.removeItem("cotizacionEnEdicion");
    router.push("/start/pedidos/crearPedido");
  };

  const handleActualizar = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    setAllOrders([]);
    setFilteredOrders([]);
    setTotalRecords(0);
    setPaginationModel((prev) => ({ ...prev, page: 0 }));
    // Los filtros y la búsqueda se conservan: se vuelven a aplicar a los
    // pedidos recién cargados
    loadBlock(0, true);
  };

  return (
    <>
      <Banner />

      <Box className="container">
        <Box>
          <Grid2
            container
            direction="column"
            sx={{ backgroundColor: "#ffffff", padding: 2 }}
          >
            <Paper
              elevation={1}
              sx={{
                px: 2,
                py: 1.5,
                mb: 2,
                display: "flex",
                alignItems: "center",
                gap: 2,
                flexWrap: "wrap",
              }}
            >
              <Box
                sx={{ display: "flex", alignItems: "center", flex: 1, gap: 1 }}
              >
                <TextField
                  placeholder="Buscar pedidos..."
                  variant="outlined"
                  size="small"
                  value={busqueda}
                  onChange={handleBusquedaChange}
                  inputRef={inputRef}
                  sx={{ flex: 1, maxWidth: 720 }}
                  slotProps={{
                    input: {
                      startAdornment: (
                        <InputAdornment position="start">
                          {/* Botón con texto para que se entienda que es un filtro */}
                          <Button
                            ref={botonFiltroRef}
                            onClick={handleFilterClick}
                            size="small"
                            title="Escoger por qué campo buscar"
                            aria-label="Escoger por qué campo buscar"
                            startIcon={<FilterAltIcon fontSize="small" />}
                            endIcon={<ArrowDropDownIcon />}
                            sx={{
                              ml: -1,
                              mr: 0.5,
                              textTransform: "none",
                              fontWeight: 600,
                              whiteSpace: "nowrap",
                              color:
                                filtroCampo !== CAMPO_INICIAL || condicionesActivas.length > 0
                                  ? "primary.main"
                                  : "#d32f2f",
                              borderRight: "1px solid rgba(0,0,0,0.15)",
                              borderRadius: 0,
                            }}
                          >
                            {condicionesActivas.length > 0
                              ? `Filtros (${condicionesActivas.length})`
                              : `Buscar por: ${NOMBRES_FILTRO[filtroCampo] || "Todo"}`}
                          </Button>
                        </InputAdornment>
                      ),
                      endAdornment: busqueda && (
                        <InputAdornment position="end">
                          <IconButton
                            onClick={handleClearBusqueda}
                            edge="end"
                            size="small"
                            aria-label="Limpiar búsqueda"
                          >
                            <GridCloseIcon fontSize="small" />
                          </IconButton>
                        </InputAdornment>
                      ),
                    }
                  }}
                />
                <Popover
                  anchorEl={filterAnchorEl}
                  open={Boolean(filterAnchorEl)}
                  onClose={() => handleFilterClose()}
                  anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
                  slotProps={{
                    paper: {
                      sx: {
                        width: 540,
                        maxWidth: "95vw",
                        mt: 0.75,
                        borderRadius: 2,
                        overflow: "hidden",
                        boxShadow: "0 12px 32px rgba(0,0,0,0.18)",
                      },
                    },
                  }}
                >
                  {/* Cabecera con título y X para cerrar (los filtros se quedan puestos) */}
                  <Box
                    sx={{
                      display: "flex",
                      alignItems: "center",
                      gap: 1,
                      px: 2,
                      py: 1.25,
                      bgcolor: "primary.main",
                      color: "primary.contrastText",
                    }}
                  >
                    <FilterAltIcon fontSize="small" />
                    <Typography sx={{ fontWeight: 700, fontSize: 15, flex: 1 }}>
                      Filtros
                    </Typography>
                    <IconButton
                      size="small"
                      aria-label="Cerrar filtros"
                      title="Cerrar"
                      onClick={() => handleFilterClose()}
                      sx={{
                        color: "inherit",
                        bgcolor: "rgba(255,255,255,0.15)",
                        transition: "background-color .15s, transform .15s",
                        "&:hover": { bgcolor: "rgba(255,255,255,0.3)", transform: "rotate(90deg)" },
                      }}
                    >
                      <GridCloseIcon fontSize="small" />
                    </IconButton>
                  </Box>
                  <Box sx={{ p: 2 }}>
                  <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 2 }}>
                    <Typography variant="body2" sx={{ fontWeight: 600, whiteSpace: "nowrap" }}>
                      Buscar por:
                    </Typography>
                    <TextField
                      select
                      size="small"
                      fullWidth
                      value={filtroCampo}
                      onChange={(e) => {
                        setFiltroCampo(e.target.value);
                        irAPrimeraPagina();
                      }}
                    >
                      {Object.entries(NOMBRES_FILTRO).map(([campo, nombre]) => (
                        <MenuItem key={campo} value={campo}>
                          {nombre}
                        </MenuItem>
                      ))}
                    </TextField>
                  </Box>
                  <Divider sx={{ mb: 1.5 }} />
                  <Typography variant="body2" sx={{ fontWeight: 600, mb: 1 }}>
                    Y además:
                  </Typography>
                  {condiciones.length === 0 && (
                    <Typography variant="body2" sx={{ color: "text.secondary", mb: 1 }}>
                      Sin condiciones. Por ejemplo: Vendedor = D3 y IMP = N.
                    </Typography>
                  )}
                  {condiciones.map((c, k) => (
                    <Box key={k} sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1 }}>
                      <TextField
                        select
                        size="small"
                        value={c.campo}
                        onChange={(e) => cambiarCondicion(k, { campo: e.target.value, valor: "" })}
                        sx={{ width: 170, flexShrink: 0 }}
                        slotProps={{
                          select: {
                            displayEmpty: true,
                            renderValue: (v) =>
                              v ? (
                                NOMBRES_FILTRO[v]
                              ) : (
                                <span style={{ color: "rgba(0,0,0,0.45)" }}>Seleccionar</span>
                              ),
                          },
                        }}
                      >
                        {Object.entries(NOMBRES_FILTRO)
                          .filter(([campo]) => campo !== "todo")
                          .map(([campo, nombre]) => (
                            <MenuItem key={campo} value={campo}>
                              {nombre}
                            </MenuItem>
                          ))}
                      </TextField>
                      <Autocomplete
                        freeSolo
                        size="small"
                        fullWidth
                        options={opcionesCampo[c.campo] || []}
                        disabled={!c.campo}
                        inputValue={c.valor || ""}
                        onInputChange={(_, valor) => cambiarCondicion(k, { valor })}
                        renderInput={(params) => (
                          <TextField
                            {...params}
                            placeholder={c.campo ? "Escoge o escribe" : "Escoge la columna"}
                            autoFocus={Boolean(c.campo) && !c.valor}
                          />
                        )}
                      />
                      <IconButton
                        size="small"
                        aria-label="Quitar condición"
                        title="Quitar esta condición"
                        onClick={() => quitarCondicion(k)}
                      >
                        <GridCloseIcon fontSize="small" />
                      </IconButton>
                    </Box>
                  ))}
                  </Box>
                  {/* Pie con las acciones */}
                  <Box
                    sx={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      px: 2,
                      py: 1.25,
                      bgcolor: "grey.50",
                      borderTop: "1px solid",
                      borderColor: "divider",
                    }}
                  >
                    <Button
                      size="small"
                      variant="contained"
                      startIcon={<AddIcon />}
                      onClick={agregarCondicion}
                      sx={{ textTransform: "none", fontWeight: 600, borderRadius: 1.5 }}
                    >
                      Agregar condición
                    </Button>
                    <Button
                      variant="contained"
                      startIcon={<FilterAltOffIcon />}
                      size="small"
                      color="neutro"
                      disabled={condiciones.length === 0 && filtroCampo === CAMPO_INICIAL}
                      onClick={quitarTodosLosFiltros}
                      sx={{ textTransform: "none", fontWeight: 600 }}
                    >
                      Quitar todos
                    </Button>
                  </Box>
                </Popover>

                {![CAMPO_INICIAL, "todo"].includes(filtroCampo) && (
                  <Chip
                    label={`Filtrando por: ${NOMBRES_FILTRO[filtroCampo] || "Todo"}`}
                    size="small"
                    onDelete={() => setFiltroCampo(CAMPO_INICIAL)}
                    sx={{ ml: 1 }}
                  />
                )}
                {condiciones.map((c, k) =>
                  String(c.valor ?? "").trim() ? (
                    <Chip
                      key={`cond-${k}`}
                      label={`${NOMBRES_FILTRO[c.campo] || c.campo}: ${c.valor}`}
                      size="small"
                      color="success"
                      variant="outlined"
                      onDelete={() => quitarCondicion(k)}
                    />
                  ) : null,
                )}
              </Box>
              {/* Botones al lado del buscador */}
              <Box sx={{ display: "flex", gap: 1.5, ml: "auto", flexShrink: 0 }}>
                <Button
                  title="Actualizar tabla pedidos"
                  variant="contained"
                  startIcon={<RefreshIcon />}
                  color="neutro"
                  onClick={handleActualizar}
                  disabled={cargando}
                >
                  {cargando ? "Cargando..." : "Actualizar"}
                </Button>
                <Button
                  title="Crear nuevo pedido"
                  variant="contained"
                  startIcon={<AddIcon />}
                  onClick={handleNuevoPedido}
                  disabled={cargando}
                >
                  Nuevo
                </Button>
                <BotonExcel datos={filteredOrders} disabled={cargando} />
              </Box>
            </Paper>
            <Grid2 sx={{ flexGrow: 1, marginBottom: 2, width: "100%" }}>
              <Box sx={{ width: "100%" }}>
                <DataGrid
                  rows={
                    cargando && filteredOrders.length === 0
                      ? []
                      : ordenarPorFechaDesc(filteredOrders, "FECHA_PEDIDO")
                  }
                  columns={columnas}
                  localeText={esES.components.MuiDataGrid.defaultProps.localeText}
                  loading={cargando && filteredOrders.length === 0}
                  paginationModel={paginationModel}
                  onPaginationModelChange={handlePaginationModelChange}
                  pageSizeOptions={[12, 20, 30]}
                  paginationMode="client"
                  disableRowSelectionOnClick
                  // Los filtros van en el botón de arriba (sin FILTROS en la tabla)
                  disableColumnFilter
                  rowSelectionModel={modeloSeleccion(selectedRows)}
                  getRowId={(row) => row.PEDIDO}
                  sx={{
                    // Letra un poco más pequeña para que se vea toda la tabla
                    fontSize: "0.78rem",
                    "& .MuiDataGrid-columnHeaderTitle": {
                      fontWeight: "bold",
                      fontSize: "0.76rem",
                    },
                    "& .MuiDataGrid-virtualScroller": {
                      overflow: "hidden !important",
                    },
                    // --- MEJORA: Borde de color en filas interactivas ---
                    // La fila ya no se abre con clic: solo el enlace del pedido
                    "& .MuiDataGrid-row:hover": {
                      backgroundColor: "rgba(25, 118, 210, 0.04)",
                    },
                  }}
                  slotProps={{ columnMenu: { onFiltrar: filtrarColumna } }}
                  slots={{
                    columnMenu: MenuColumnaPedidos,
                    noRowsOverlay: () => {
                      if (cargando && filteredOrders.length === 0) {
                        return (
                          <Box
                            sx={{
                              height: "400px",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              flexDirection: "column",
                              gap: 2,
                            }}
                          >
                            <LinearProgress
                              sx={{
                                width: 240,
                                maxWidth: "70%",
                                height: 5,
                                borderRadius: 4,
                                bgcolor: "#e0f2f1",
                                "& .MuiLinearProgress-bar": {
                                  bgcolor: "#008577",
                                  borderRadius: 4,
                                },
                              }}
                            />
                            <Typography variant="body1" sx={{ color: "#546e7a" }}>
                              Cargando pedidos...
                            </Typography>
                          </Box>
                        );
                      }
                      if (errorCarga) {
                        return (
                          <Box
                            sx={{
                              height: "400px",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              fontSize: "1rem",
                              color: "#d32f2f",
                            }}
                          >
                            Error de conexión. No se cargaron los datos
                          </Box>
                        );
                      }
                      if (buscandoPedido) {
                        return (
                          <Box
                            sx={{
                              height: "400px",
                              display: "flex",
                              alignItems: "center",
                              justifyContent: "center",
                              fontSize: "1rem",
                              color: "#546e7a",
                            }}
                          >
                            Buscando el pedido {busqueda.trim().toUpperCase()}…
                          </Box>
                        );
                      }
                      return (
                        <Box
                          sx={{
                            height: "400px",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            fontSize: "1rem",
                            color: "#d32f2f",
                            fontWeight: "bold",
                          }}
                        >
                          No se encontraron resultados
                        </Box>
                      );
                    },
                  }}
                  autoHeight
                  // Siempre compacta y sin barra de columnas/densidad/exportar
                  density="compact"
                />
                {cargando && filteredOrders.length > 0 && (
                  <Box sx={{ px: 2, py: 1.5 }}>
                    <LinearProgress
                      sx={{
                        height: 3,
                        borderRadius: 3,
                        bgcolor: "#e0f2f1",
                        "& .MuiLinearProgress-bar": {
                          bgcolor: "#008577",
                          borderRadius: 3,
                        },
                      }}
                    />
                    <Typography
                      variant="caption"
                      sx={{ display: "block", textAlign: "center", mt: 0.75, color: "#546e7a" }}
                    >
                      Cargando más pedidos...
                    </Typography>
                  </Box>
                )}
              </Box>
            </Grid2>
          </Grid2>
        </Box>
      </Box>
    </>
  );
};

export default Pedidos;
