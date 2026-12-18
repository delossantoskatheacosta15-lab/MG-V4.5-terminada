"use client";

// Panel para agregar productos sin tapar la cotización o el pedido: va al lado
// (o encima, en pantallas pequeñas) y se queda abierto para seguir buscando.
//
// Busca y agrega con la lista de productos guardada en el navegador, sin
// llamar a la API. La lista se trae de nuevo de la API cada vez que se le da
// al botón "Ingresar productos" de la pantalla (`pedirLista` cambia): mientras
// llega se sigue usando la guardada.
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
import RefreshIcon from "@mui/icons-material/Refresh";
import SearchIcon from "@mui/icons-material/Search";
import { buscarEnCatalogo, obtenerCatalogo } from "@/app/utils/catalogoProductos";

const FILAS = 20;
const SIN_PRODUCTOS = [];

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
  // Cambia cada vez que se le da al botón "Ingresar productos" de la pantalla
  pedirLista = 0,
}) {
  const [texto, setTexto] = useState("");
  const [consulta, setConsulta] = useState({ texto: "", pagina: 0 });
  const [catalogo, setCatalogo] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(false);
  const [actualizando, setActualizando] = useState(false);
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

  // Se muestra la lista guardada de una vez y se trae la de la API por detrás
  // (si no había ninguna guardada, se espera a la de la API)
  const traerLista = useCallback(async () => {
    setError(false);
    const inicio = Date.now();
    let guardada = null;
    try {
      guardada = await obtenerCatalogo();
    } catch {
      // nada guardado y la API no respondió: se intenta abajo otra vez
    }
    if (guardada) {
      setCatalogo(guardada);
      setCargando(false);
      // No había guardada y se acaba de traer de la API: no se pide otra vez
      if (guardada.hora >= inicio) return;
    }
    setActualizando(true);
    try {
      setCatalogo(await obtenerCatalogo({ forzar: true }));
      setError(false);
    } catch (err) {
      console.warn("No se pudo actualizar la lista de productos:", err);
      if (!guardada) setError(true);
    } finally {
      setActualizando(false);
      setCargando(false);
    }
  }, []);
  useEffect(() => {
    traerLista();
  }, [traerLista, pedirLista]);

  const encontrados = useMemo(
    () => buscarEnCatalogo(catalogo, consulta.texto),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [catalogo, catalogo?.hora, consulta.texto],
  );
  const totalPaginas = Math.max(1, Math.ceil(encontrados.length / FILAS));
  const productos = useMemo(
    () =>
      encontrados
        .slice(consulta.pagina * FILAS, (consulta.pagina + 1) * FILAS)
        .map(limpiarProducto),
    [encontrados, consulta],
  );
  const hayMas = encontrados.length > (consulta.pagina + 1) * FILAS;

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

  // Cada producto como está en la lista más reciente (si llegó una nueva
  // después de escribir la cantidad, con su precio y disponible)
  const porCodigo = useMemo(
    () => new Map((catalogo?.productos || []).map((p) => [p.ARTICULO, p])),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [catalogo, catalogo?.hora],
  );

  // Se agrega con los datos de la lista (sin llamar a la API)
  const agregar = (lista) => {
    if (lista.length === 0) return;
    onAgregar(
      lista.map((p) => ({
        ...(porCodigo.has(p.producto.ARTICULO)
          ? limpiarProducto(porCodigo.get(p.producto.ARTICULO))
          : p.producto),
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
              sx={{ display: "block", color: "#c62828", fontWeight: 600 }}
            >
              ✓ {enCotizacion[row.ARTICULO].toLocaleString("es-CO")} en {donde}
            </Box>
          )}
        </Box>
      ),
    },
    // Orden: cantidad, precio, descuento y disponible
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
      field: "TOTAL_DISP",
      headerName: "DISP",
      width: 56,
      align: "right",
      headerAlign: "right",
      valueFormatter: formatoMiles,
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
              ? "Error de conexión. No se cargó la lista de productos"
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
            // Los que ya están en la cotización, en rojo clarito (con el
            // "✓ ... en la cotización" en rojo oscuro)
            "& .en-cotizacion, & .en-cotizacion:hover": {
              backgroundColor: "#fdecea",
            },
          }}
        />
      </Box>

      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "flex-end",
          gap: 1,
          my: -0.5,
        }}
      >
        {/* De cuándo es la lista guardada; el botón la trae de nuevo */}
        <Tooltip title="Traer de nuevo la lista de productos (precios y disponible)">
          <span style={{ marginRight: "auto" }}>
            <Button
              size="small"
              color="neutro"
              startIcon={<RefreshIcon />}
              disabled={cargando || actualizando}
              onClick={traerLista}
              sx={{ textTransform: "none" }}
            >
              {actualizando
                ? "Actualizando lista…"
                : catalogo?.hora
                ? `Actualizar · lista de las ${new Date(catalogo.hora).toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit" })}`
                : "Actualizar lista"}
            </Button>
          </span>
        </Tooltip>
        <Typography variant="body2">
          Página {consulta.pagina + 1} de {totalPaginas}
        </Typography>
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
