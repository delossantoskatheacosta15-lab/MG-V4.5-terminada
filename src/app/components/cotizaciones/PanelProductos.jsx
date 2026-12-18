"use client";

// Panel para agregar productos sin tapar la cotización o el pedido: va al lado
// (o encima, en pantallas pequeñas) y se queda abierto para seguir buscando.
//
// Con el teclado: escribir y Enter busca y pasa a la cantidad; Enter en la
// cantidad agrega el producto y vuelve al buscador; ↑ ↓ cambian de fila y Tab
// pasa de la cantidad al descuento.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Box,
  Button,
  IconButton,
  InputAdornment,
  Paper,
  TextField,
  Tooltip,
  Typography,
  useMediaQuery,
} from "@mui/material";
import { DataGrid } from "@mui/x-data-grid";
import { esES } from "@mui/x-data-grid/locales";
import AddIcon from "@mui/icons-material/Add";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import CloseIcon from "@mui/icons-material/Close";
import SearchIcon from "@mui/icons-material/Search";
import { Conexion } from "@/conexion";

const FILAS = 20;
const SIN_PRODUCTOS = [];

// Búsquedas ya hechas (texto y página): por unos minutos se muestran sin volver
// a consultar el servidor, al pasar de página o repetir una búsqueda. No más
// tiempo, para que el disponible (DISP) no quede viejo. Se comparte entre
// cotizaciones y pedidos, y se pierde al recargar la página.
const MINUTOS_GUARDADO = 3;
const MAXIMO_GUARDADAS = 50;
const guardadas = new Map(); // "texto|página" -> { lista, hora }

const buscarGuardada = (clave) => {
  const guardada = guardadas.get(clave);
  if (!guardada) return null;
  if (Date.now() - guardada.hora > MINUTOS_GUARDADO * 60000) {
    guardadas.delete(clave);
    return null;
  }
  return guardada.lista;
};

const guardarBusqueda = (clave, lista) => {
  guardadas.delete(clave);
  guardadas.set(clave, { lista, hora: Date.now() });
  // Se olvidan las más viejas
  while (guardadas.size > MAXIMO_GUARDADAS)
    guardadas.delete(guardadas.keys().next().value);
};

const formatoMiles = (valor) =>
  Math.round(Number(valor) || 0).toLocaleString("es-CO", {
    useGrouping: "always",
  });

const limpiarProducto = (producto) => ({
  ...producto,
  id: producto.ARTICULO,
  // Precio sin decimales, igual que la ventana de productos de los pedidos
  PRECIO: Math.round(parseFloat(producto.PRECIO) || 0),
  PORC_IMPUESTO: parseFloat(producto.PORC_IMPUESTO) || 0,
  PORC_DCTO: parseFloat(producto.PORC_DCTO) || 0,
  TOTAL_DISP: parseFloat(producto.TOTAL_DISP) || 0,
  EXIST_REAL: parseFloat(producto.EXIST_REAL) || 0,
  PRECIOMASIVA: parseFloat(producto.PRECIOMASIVA) || 0,
});

export default function PanelProductos({
  articulos = SIN_PRODUCTOS, // los que ya están: { ARTICULO, cantped, PORC_DCTO }
  onAgregar,
  onClose,
  // Pedidos: "el pedido", con el precio editable y sin volver a agregar los
  // productos que ya están (se cambian en la tabla del pedido)
  donde = "la cotización",
  editarPrecio = false,
  sinRepetir = false,
}) {
  const [texto, setTexto] = useState("");
  const [consulta, setConsulta] = useState({ texto: "", pagina: 0 });
  const [productos, setProductos] = useState(SIN_PRODUCTOS);
  const [hayMas, setHayMas] = useState(false);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(false);
  // Lo escrito y aún no agregado:
  // { código: { cantidad, descuento, precio, producto } }.
  // Se conservan al buscar otra cosa o cambiar de página.
  const [pendientes, setPendientes] = useState({});

  // Turno en que se le puso cantidad a cada producto: se agregan en ese orden
  const turnoRef = useRef(0);

  const esCelular = useMediaQuery((theme) => theme.breakpoints.down("sm"));
  const buscadorRef = useRef(null);
  const tablaRef = useRef(null);
  const irACantidadRef = useRef(false);

  // Cuánto hay ya en la cotización (o el pedido) de cada producto
  const enCotizacion = useMemo(() => {
    const mapa = {};
    articulos.forEach((a) => {
      mapa[a.ARTICULO] = (mapa[a.ARTICULO] || 0) + (Number(a.cantped) || 0);
    });
    return mapa;
  }, [articulos]);

  // El descuento que ya tiene cada producto en la cotización
  const descuentoEnCotizacion = useMemo(
    () => Object.fromEntries(articulos.map((a) => [a.ARTICULO, a.PORC_DCTO])),
    [articulos],
  );

  useEffect(() => {
    buscadorRef.current?.focus();
  }, []);

  useEffect(() => {
    const control = new AbortController();
    const clave = `${consulta.texto.toLowerCase()}|${consulta.pagina}`;
    const mostrar = (lista) => {
      setProductos(lista.filter((p) => p.ARTICULO).map(limpiarProducto));
      setHayMas(lista.length >= FILAS);
      setError(false);
      setCargando(false);
    };
    const yaBuscada = buscarGuardada(clave);
    if (yaBuscada) {
      mostrar(yaBuscada);
      return undefined;
    }
    const cargar = async () => {
      setCargando(true);
      setError(false);
      try {
        const params = new URLSearchParams({
          skip: String(consulta.pagina * FILAS),
          limit: String(FILAS),
        });
        if (consulta.texto) params.set("search", consulta.texto);
        const respuesta = await fetch(
          `${Conexion.url}/productos/listar_solo_para_mg/paginacion/?${params}`,
          { signal: control.signal },
        );
        if (!respuesta.ok) throw new Error(`Error ${respuesta.status}`);
        const datos = await respuesta.json();
        const lista = Array.isArray(datos)
          ? datos
          : datos?.products || datos?.data || [];
        if (control.signal.aborted) return;
        guardarBusqueda(clave, lista);
        mostrar(lista);
      } catch (err) {
        if (control.signal.aborted) return;
        console.warn("No se pudieron cargar los productos:", err);
        setProductos(SIN_PRODUCTOS);
        setHayMas(false);
        setError(true);
        setCargando(false);
      }
    };
    cargar();
    return () => control.abort();
  }, [consulta]);

  const enfocarCasilla = useCallback((codigo, campo = "cantidad", intento = 0) => {
    const casillas = [
      ...(tablaRef.current?.querySelectorAll(`input[data-campo="${campo}"]`) ||
        []),
    ];
    const casilla = codigo
      ? casillas.find((c) => c.dataset.codigo === codigo)
      : casillas.find((c) => !c.disabled);
    if (casilla) {
      casilla.focus();
      casilla.select();
      casilla.scrollIntoView({ block: "nearest" });
    } else if (intento < 15) {
      requestAnimationFrame(() => enfocarCasilla(codigo, campo, intento + 1));
    }
  }, []);

  // Después de buscar con Enter, queda listo para escribir la cantidad
  useEffect(() => {
    if (cargando || !irACantidadRef.current) return;
    irACantidadRef.current = false;
    const primero = productos.find(
      (p) => !(sinRepetir && p.ARTICULO in enCotizacion),
    );
    if (primero) {
      enfocarCasilla(primero.ARTICULO);
    } else {
      // Nada para agregar: queda listo para escribir otra cosa encima
      buscadorRef.current?.focus();
      buscadorRef.current?.select();
    }
  }, [cargando, productos, enfocarCasilla, sinRepetir, enCotizacion]);

  const buscar = () => {
    irACantidadRef.current = true;
    setConsulta({ texto: texto.trim(), pagina: 0 });
  };

  const cambiarPagina = (paso) =>
    setConsulta((prev) => ({ ...prev, pagina: prev.pagina + paso }));

  const limpiar = () => {
    setTexto("");
    setConsulta({ texto: "", pagina: 0 });
    buscadorRef.current?.focus();
  };

  // campo: "cantidad", "descuento" o "precio" (sin decimales, punto de miles)
  const escribir = (producto, campo, valor) => {
    const numero =
      campo === "precio" ? valor.replace(/\./g, "") : valor.replace(",", ".");
    if (!(campo === "precio" ? /^\d*$/ : /^\d*\.?\d*$/).test(numero)) return;
    if (campo === "descuento" && parseFloat(numero) > 100) return;
    const turno = ++turnoRef.current;
    setPendientes((prev) => {
      const anterior = prev[producto.ARTICULO];
      return {
        ...prev,
        [producto.ARTICULO]: {
          ...anterior,
          producto,
          [campo]: numero,
          // Corregir la cantidad no cambia el turno; borrarla y volver a
          // escribirla, o ponerla después del descuento, sí
          turno:
            anterior && (campo !== "cantidad" || anterior.cantidad)
              ? anterior.turno
              : turno,
        },
      };
    });
  };

  // Si el descuento o el precio se deja vacío, vuelve a salir el que tenía
  const salirDeCasilla = (codigo, campo) => {
    if (campo === "cantidad") return;
    setPendientes((prev) => {
      const valor = prev[codigo]?.[campo];
      const sinValor =
        valor === "" || (campo === "precio" && parseInt(valor, 10) === 0);
      return sinValor
        ? { ...prev, [codigo]: { ...prev[codigo], [campo]: undefined } }
        : prev;
    });
  };

  const yaEsta = (codigo) => codigo in enCotizacion;
  const bloqueado = (codigo) => sinRepetir && yaEsta(codigo);
  const tieneCantidad = (p) => parseFloat(p?.cantidad) > 0;
  const tieneDescuento = (p) => Number.isFinite(parseFloat(p?.descuento));
  const tienePrecio = (p) => parseInt(p?.precio, 10) > 0;

  // Con cantidad se agrega. Si el producto ya está en la cotización, también
  // se le puede cambiar solo el descuento
  const listos = Object.values(pendientes)
    .filter(
      (p) =>
        !bloqueado(p.producto.ARTICULO) &&
        (tieneCantidad(p) ||
          (tieneDescuento(p) && yaEsta(p.producto.ARTICULO))),
    )
    .sort((a, b) => a.turno - b.turno);

  const agregar = (lista) => {
    if (lista.length === 0) return;
    onAgregar(
      lista.map((p) => ({
        ...p.producto,
        cantped: tieneCantidad(p) ? parseFloat(p.cantidad) : 0,
        ...(tieneDescuento(p) && {
          PORC_DCTO: parseFloat(p.descuento),
          cambiarDescuento: true,
        }),
        ...(tienePrecio(p) && { PRECIO: parseInt(p.precio, 10) }),
      })),
    );
    setPendientes((prev) => {
      const nuevo = { ...prev };
      lista.forEach(({ producto }) => delete nuevo[producto.ARTICULO]);
      return nuevo;
    });
    buscadorRef.current?.focus();
    buscadorRef.current?.select();
  };

  const teclaEnCasilla = (event, producto, campo) => {
    // La tabla no debe usar estas teclas mientras se escribe
    event.stopPropagation();
    if (event.key === "Enter") {
      event.preventDefault();
      // Con descuento o precio pero sin cantidad: falta la cantidad
      if (
        campo !== "cantidad" &&
        !listos.some((p) => p.producto.ARTICULO === producto.ARTICULO)
      ) {
        enfocarCasilla(producto.ARTICULO);
      } else {
        agregar(listos); // este y los demás que estén listos
      }
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      // Salta los que no se pueden volver a agregar
      const filas = productos.filter((p) => !bloqueado(p.ARTICULO));
      const actual = filas.findIndex((p) => p.ARTICULO === producto.ARTICULO);
      const destino = filas[actual + (event.key === "ArrowDown" ? 1 : -1)];
      if (destino) enfocarCasilla(destino.ARTICULO, campo);
      else if (event.key === "ArrowUp") buscadorRef.current?.focus();
    }
  };

  const casilla = (row, campo, etiqueta, valor) => (
    <TextField
      size="small"
      value={valor}
      disabled={bloqueado(row.ARTICULO)}
      onChange={(e) => escribir(row, campo, e.target.value)}
      onKeyDown={(e) => teclaEnCasilla(e, row, campo)}
      onFocus={(e) => e.target.select()}
      onBlur={() => salirDeCasilla(row.ARTICULO, campo)}
      onClick={(e) => {
        e.stopPropagation();
        e.target.select?.(); // para escribir encima sin borrar
      }}
      slotProps={{
        htmlInput: {
          inputMode: "decimal",
          "data-codigo": row.ARTICULO,
          "data-campo": campo,
          "aria-label": `${etiqueta} de ${row.ARTICULO}`,
          style: { textAlign: "right", padding: "5px 6px" },
        },
      }}
      sx={{ width: "100%", "& input": { fontSize: "0.8rem" } }}
    />
  );

  // En celular, con el precio editable no cabe la columna del código
  const codigoEnReferencia = esCelular && editarPrecio;
  const columnas = [
    { field: "ARTICULO", headerName: "CÓDIGO", width: esCelular ? 72 : 78 },
    {
      field: "DESCRIPCION",
      headerName: "REFERENCIA",
      flex: 1,
      minWidth: 100,
      renderCell: ({ row }) => (
        <Box sx={{ lineHeight: 1.25 }}>
          {codigoEnReferencia && (
            <Box component="span" sx={{ display: "block", fontWeight: 600 }}>
              {row.ARTICULO}
            </Box>
          )}
          {row.DESCRIPCION}
          {esCelular && (
            <Box component="span" sx={{ display: "block", fontWeight: 600 }}>
              {!editarPrecio && `${formatoMiles(row.PRECIO)} · `}Disp {formatoMiles(row.TOTAL_DISP)}
            </Box>
          )}
          {yaEsta(row.ARTICULO) && (
            <Box
              component="span"
              sx={{ display: "block", color: "primary.main", fontWeight: 600 }}
            >
              ✓ {enCotizacion[row.ARTICULO].toLocaleString("es-CO")} en {donde}
            </Box>
          )}
        </Box>
      ),
    },
    {
      field: "PRECIO",
      headerName: "PRECIO",
      width: editarPrecio ? 88 : 76,
      align: "right",
      headerAlign: "right",
      valueFormatter: formatoMiles,
      ...(editarPrecio && {
        renderCell: ({ row }) => {
          const escrito = pendientes[row.ARTICULO]?.precio;
          return casilla(
            row,
            "precio",
            "Precio",
            escrito === "" ? "" : formatoMiles(escrito ?? row.PRECIO),
          );
        },
      }),
    },
    {
      field: "TOTAL_DISP",
      headerName: "DISP",
      width: 56,
      align: "right",
      headerAlign: "right",
      valueFormatter: formatoMiles,
    },
    {
      field: "CANTIDAD",
      headerName: "CANT",
      width: esCelular ? 56 : 62,
      align: "right",
      headerAlign: "right",
      renderCell: ({ row }) =>
        casilla(
          row,
          "cantidad",
          "Cantidad",
          pendientes[row.ARTICULO]?.cantidad ?? "",
        ),
    },
    {
      field: "PORC_DCTO",
      headerName: "%DESC",
      width: 60,
      align: "right",
      headerAlign: "right",
      renderCell: ({ row }) =>
        casilla(
          row,
          "descuento",
          "Descuento",
          pendientes[row.ARTICULO]?.descuento ??
            descuentoEnCotizacion[row.ARTICULO] ??
            row.PORC_DCTO,
        ),
    },
    {
      field: "agregar",
      headerName: "",
      width: 38,
      minWidth: 38,
      align: "center",
      renderCell: ({ row }) => (
        <IconButton
          size="small"
          color="primary"
          disabled={bloqueado(row.ARTICULO)}
          title={`Ingresar ${row.ARTICULO}`}
          aria-label={`Ingresar ${row.ARTICULO}`}
          onClick={() => {
            const escrito = pendientes[row.ARTICULO];
            // Sin cantidad escrita se agrega 1
            agregar([
              tieneCantidad(escrito)
                ? escrito
                : { ...escrito, cantidad: "1", producto: row },
            ]);
          }}
        >
          <AddIcon fontSize="small" />
        </IconButton>
      ),
    },
  ]
    // En celular el precio y el disponible van debajo de la referencia
    .filter(
      (col) =>
        !(
          esCelular &&
          (col.field === "TOTAL_DISP" ||
            (col.field === "ARTICULO" && codigoEnReferencia) ||
            (col.field === "PRECIO" && !editarPrecio))
        ),
    )
    .map((col) => ({ ...col, sortable: false, disableColumnMenu: true }));

  return (
    <Paper
      elevation={3}
      component="section"
      aria-label="Ingresar productos"
      sx={{
        boxShadow: 4,
        p: 2,
        display: "flex",
        flexDirection: "column",
        gap: 1.5,
        minWidth: 0,
        // Al lado: a la derecha, siempre a la vista, del alto de la pantalla.
        // En pantallas pequeñas queda arriba de la cotización
        order: { lg: 1 },
        alignSelf: "start",
        position: { lg: "sticky" },
        top: { lg: 16 },
        height: { xs: 460, lg: "calc(100vh - 120px)" },
        minHeight: { lg: 420 },
      }}
    >
      <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
        <Typography
          component="h2"
          sx={{ fontSize: "1rem", fontWeight: 700, flex: 1 }}
        >
          INGRESAR PRODUCTOS
        </Typography>
        <Button
          variant="contained"
          startIcon={<AddIcon />}
          disabled={listos.length === 0}
          onClick={() => agregar(listos)}
          title="Ingresar lo que escribiste"
        >
          {listos.length > 1 ? `Ingresar (${listos.length})` : "Ingresar"}
        </Button>
        <Tooltip title="Cerrar productos">
          <Button
            variant="contained"
            color="error"
            aria-label="Cerrar productos"
            onClick={onClose}
            sx={{ minWidth: 44, px: 1 }}
          >
            <CloseIcon />
          </Button>
        </Tooltip>
      </Box>

      <TextField
        inputRef={buscadorRef}
        size="small"
        fullWidth
        placeholder="Código o descripción, y Enter"
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            buscar();
          } else if (e.key === "ArrowDown") {
            e.preventDefault();
            enfocarCasilla();
          }
        }}
        slotProps={{
          htmlInput: { "aria-label": "Buscar producto" },
          input: {
            endAdornment: (
              <InputAdornment position="end">
                {texto && (
                  <IconButton
                    size="small"
                    aria-label="Limpiar búsqueda"
                    onClick={limpiar}
                  >
                    <CloseIcon fontSize="small" />
                  </IconButton>
                )}
                <IconButton
                  size="small"
                  color="primary"
                  aria-label="Buscar"
                  onClick={buscar}
                >
                  <SearchIcon />
                </IconButton>
              </InputAdornment>
            ),
          },
        }}
      />

      <Box ref={tablaRef} sx={{ flex: 1, minHeight: 0 }}>
        <DataGrid
          rows={productos}
          columns={columnas}
          getRowId={(row) => row.ARTICULO}
          loading={cargando}
          density="compact"
          getRowHeight={() => "auto"}
          disableRowSelectionOnClick
          disableVirtualization
          hideFooter
          getRowClassName={({ id }) =>
            yaEsta(id) ? "en-cotizacion" : ""
          }
          localeText={{
            ...esES.components.MuiDataGrid.defaultProps.localeText,
            noRowsLabel: error
              ? "Error de conexión. No se cargaron los productos"
              : "No se encontraron productos",
          }}
          sx={{
            fontSize: "0.78rem",
            "& .MuiDataGrid-columnHeaderTitle": {
              fontWeight: "bold",
              fontSize: "0.76rem",
            },
            "& .MuiDataGrid-cell, & .MuiDataGrid-columnHeader": {
              px: "6px !important",
            },
            "& .MuiDataGrid-cell": {
              display: "flex",
              alignItems: "center",
              py: "4px",
              whiteSpace: "normal",
              overflowWrap: "anywhere",
            },
            "& .MuiDataGrid-cell:focus, & .MuiDataGrid-cell:focus-within": {
              outline: "none",
            },
            // Los que ya están en la cotización, en verde clarito
            "& .en-cotizacion, & .en-cotizacion:hover": {
              backgroundColor: "#e6f4f1",
            },
          }}
        />
      </Box>

      {/* El servidor no dice cuántos productos hay en total: solo se sabe si
          hay otra página */}
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "flex-end",
          gap: 1,
          my: -0.5,
        }}
      >
        <Typography variant="body2">Página {consulta.pagina + 1}</Typography>
        <IconButton
          size="small"
          aria-label="Página anterior"
          disabled={cargando || consulta.pagina === 0}
          onClick={() => cambiarPagina(-1)}
        >
          <ChevronLeftIcon />
        </IconButton>
        <IconButton
          size="small"
          aria-label="Página siguiente"
          disabled={cargando || !hayMas}
          onClick={() => cambiarPagina(1)}
        >
          <ChevronRightIcon />
        </IconButton>
      </Box>
    </Paper>
  );
}
