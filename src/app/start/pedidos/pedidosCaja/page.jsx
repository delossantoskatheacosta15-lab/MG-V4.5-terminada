//PedidosCaja no se como funciona realmente

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import PropTypes from "prop-types";
import { Conexion } from "@/conexion";
import { Fragment, useEffect, useState, useRef } from "react";
import { useAuth } from "@/context/authContext";
import Banner from "@/app/components/banner/Banner";
import useTecladoCaja from "@/app/hooks/useTecladoCaja";
import ClientesModal from "@/app/components/modals/ClientesModal";
import { Box, Button, Typography, InputBase } from "@mui/material";
import {
  GridRowModes,
  GridActionsCellItem,
  GridRowEditStopReasons,
  GridEditInputCell,
} from "@mui/x-data-grid";
import {
  Edit as EditIcon,
  DeleteOutlined as DeleteIcon,
  Close as CancelIcon,
  Save as SaveIcon,
} from "@mui/icons-material";
import DataGrid from "@/app/components/tablas/DataGridRecordado";
import BackspaceIcon from "@mui/icons-material/Backspace";
import Swal from "sweetalert2";
import { CircularProgress } from "@mui/material";
import { modeloSeleccion, idsSeleccion } from "@/app/utils/seleccionGrid";
import RefreshIcon from "@mui/icons-material/Refresh";
import PersonIcon from "@mui/icons-material/Person";
import PaymentsIcon from "@mui/icons-material/Payments";


const quitarTildes = (texto) =>
  texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "");

// Productos cuyo código o descripción tienen todas las palabras buscadas
const filtrarProductos = (lista, terminoBusqueda) => {
  const palabras = quitarTildes(String(terminoBusqueda ?? "").toLowerCase())
    .split(" ")
    .filter(Boolean);

  return lista.filter((elemento) => {
    const ARTICULO = quitarTildes(
      elemento.ARTICULO?.toString().toLowerCase() || ""
    );
    const DESCRIPCION = quitarTildes(
      elemento.DESCRIPCION?.toString().toLowerCase() || ""
    );

    const texto = `${ARTICULO} ${DESCRIPCION}`;

    return palabras.every((palabra) => texto.includes(palabra));
  });
};

function CustomTabPanel(props) {
  const { children, value, index, ...other } = props;
  return (
    <div
      role="tabpanel"
      hidden={value !== index}
      id={`simple-tabpanel-${index}`}
      aria-labelledby={`simple-tab-${index}`}
      {...other}
    >
      {value === index && <Box sx={{ p: 3 }}>{children}</Box>}
    </div>
  );
}

CustomTabPanel.propTypes = {
  children: PropTypes.node,
  index: PropTypes.number.isRequired,
  value: PropTypes.number.isRequired,
};

const columns = [
  {
    field: "DESCRIPCION",
    headerName: "REFERENCIA",
    width: 500,
  },
  {
    field: "SUBLINEA",
    headerName: "SUBLÍNEA",
    width: 300,
  },
  {
    field: "TOTAL_DISP",
    headerName: "DISP",
    width: 130,
    valueFormatter: (value) => {
      const total = Number(value).toFixed(0);
      return `${parseFloat(total).toLocaleString("es-CO", { useGrouping: "always" })}`;
    },
    type: "number",
  },
  {
    field: "PRECIO",
    headerName: "PRECIO",
    width: 130,
    valueFormatter: (value) => {
      const precioRedondeado = Number(value).toFixed(0);
      return `${parseFloat(precioRedondeado).toLocaleString("es-CO", { useGrouping: "always" })}`;
    },
    editable: true,
    type: "number",
  },
  {
    field: "EXIST_REAL",
    headerName: "EXISTREAL",
    width: 130,
    valueFormatter: (value) => {
      const real = Number(value).toFixed(0);
      return `${parseFloat(real).toLocaleString("es-CO", { useGrouping: "always" })}`;
    },
    type: "number",
  },
];

// Teclado: cada fila tiene tres teclas [texto, valor] y, a la derecha, qué dato
// del producto se está cambiando (la última fila lleva el botón de borrar)
const TECLADO = [
  { teclas: [["1", 1], ["2", 2], ["3", 3]], modo: ["Ctdad", "CPed"] },
  { teclas: [["4", 4], ["5", 5], ["6", 6]], modo: ["%Desc", "PORC_DCTO"] },
  { teclas: [["7", 7], ["8", 8], ["9", 9]], modo: ["Precio", "PRECIO"] },
  { teclas: [["+/-", 0], ["0", 0], [",", 0]] },
];

const PedidosCaja = () => {
  const router = useRouter();
  const { setCaja, cliente } = useAuth();
  const [openClientModal, setOpenClientModal] = useState(false); // Estado para el modal de clientes
  const [opcion, setOpcion] = useState("CPed");
  const inputRef = useRef(null);
  const [busqueda, setBusqueda] = useState([]);
  const [productos, setProductos] = useState();
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState(false);
  const [productosP, setProductosP] = useState([]);
  const [selectedRows, setSelectedRows] = useState([]);
  const [selectedRowsP, setSelectedRowsP] = useState([]);
  const [tablaProducto, setTablaProducto] = useState([]);
  const [rowModesModel, setRowModesModel] = useState({});
  const [sumaSaldoTotalDESC, setSumaSaldoTotalDESC] = useState(0);

  // Nuevo estado para controlar resultados
  const [hayResultados, setHayResultados] = useState(true);

  useTecladoCaja(productosP, setProductosP, selectedRowsP, opcion);
  const handleSelectionChanges = (newSelection) => {
    setSelectedRowsP(newSelection);
  };

  const handleOpenClientModal = () => setOpenClientModal(true);
  const handleCloseClientModal = () => setOpenClientModal(false);

  // Abre con la última lista que guardó el servidor (al instante) y, si
  // tiene más de 15 s, trae por detrás la lista al día con precios y
  // disponible, y la cambia sin borrar lo que se esté buscando.
  const busquedaRef = useRef("");
  useEffect(() => {
    busquedaRef.current = busqueda;
  }, [busqueda]);

  const pedirProductos = async (guardado) => {
    const response = await fetch(
      `/api/productos/listar_solo_para_mg${guardado ? "?guardado=1" : ""}`,
      { method: "GET", headers: { "Content-Type": "application/json" } },
    );
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const datos = await response.json();
    if (!Array.isArray(datos)) throw new Error("Respuesta inválida");
    const edad = Number(response.headers.get("X-Datos-Edad"));
    return { datos, edad: Number.isFinite(edad) ? edad : Infinity };
  };

  const ponerListaAlDia = async () => {
    try {
      const { datos } = await pedirProductos(false);
      setTablaProducto(datos);
      const visibles = filtrarProductos(datos, busquedaRef.current);
      setProductos(visibles);
      setHayResultados(visibles.length > 0);
    } catch (error) {
      // Se queda la lista guardada que ya se está mostrando
      console.warn("No se pudo traer la lista de productos al día:", error);
    }
  };

  const conseguirProductos = async () => {
    try {
      setCargando(true);
      setErrorCarga(false);
      setHayResultados(true);

      const { datos, edad } = await pedirProductos(true);
      if (edad > 15 * 1000) void ponerListaAlDia();

      setErrorCarga(false);
      setHayResultados(datos && datos.length > 0);
      return datos;
    } catch (error) {
      console.error("❌ Error al cargar datos:", error);
      setErrorCarga(true);
      setHayResultados(false);
      Swal.fire({
        title: "❌ Error al cargar los datos",
        text: "Por favor, revise su conexión e intente nuevamente.",
        icon: "error",
        confirmButtonColor: "#00796b",
        focusConfirm: true,
        customClass: {
          container: "swal-top",
        },
      });
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    const Producto = async () => {
      const datos = await conseguirProductos();
      if (datos) {
        setProductos(datos);
        setTablaProducto(datos);
        setHayResultados(datos.length > 0);
      } else {
        console.error("Error");
        setHayResultados(false);
      }
    };

    Producto();
  }, []);

  //el useEffect esta para los procesos de descuentos, precios
  //y demas por eso se debe tener cuidado con lo que se procede
  useEffect(() => {
    setTimeout(() => {
      productosP;
      const sumaSaldoDESC = productosP.reduce((sum, producto) => {
        const precioConDescuento =
          producto.PRECIO * (1 - producto.PORC_DCTO / 100);
        const precioConIVA =
          precioConDescuento * (1 + producto.PORC_IMPUESTO / 100);
        return sum + producto.CPed * precioConIVA;
      }, 0);
      const precioRedondeadoDESC = Number(sumaSaldoDESC).toFixed(0);
      setSumaSaldoTotalDESC(
        `${parseFloat(precioRedondeadoDESC).toLocaleString("es-CO", { useGrouping: "always" })}`
      );
    }, 100);
  }, [productosP, selectedRowsP]);

  // RETOMAR EL FOCO AL CARGAR
  useEffect(() => {
    if (!cargando && inputRef.current) {
      inputRef.current.focus();
    }
  }, [cargando]);

  useEffect(() => {
    if (selectedRows !== undefined) {
      const filasSeleccionadas = {};
      selectedRows.forEach((id, index) => {
        const fila = productos.find((producto) => producto.ARTICULO === id);

        if (fila) {
          fila.CPed = 1;

          if (typeof fila.PRECIO === "string") {
            const precioParseado = parseInt(fila.PRECIO);
            fila.PRECIO = isNaN(precioParseado)
              ? 0
              : Math.round(precioParseado * 100) / 100;
          } else if (typeof fila.PRECIO === "number") {
            fila.PRECIO = Math.round(fila.PRECIO);
          }
        }
        filasSeleccionadas[index] = fila;
      });
      const datosActuales =
        JSON.parse(localStorage.getItem("pedidoGTemp")) || {};
      const datosActualizados = { ...datosActuales, ...filasSeleccionadas };
      localStorage.setItem("pedidoTempG", JSON.stringify(datosActualizados));
      if (datosActualizados !== undefined) {
        guardar();
      }
    }
  }, [selectedRows]);

  const filtrar = (terminoBusqueda) => {
    const resultadosBusqueda = filtrarProductos(tablaProducto, terminoBusqueda);
    setProductos(resultadosBusqueda);
    setHayResultados(resultadosBusqueda.length > 0);
  };

  // EDITAR O BORRAR SI NO SIRVE (POR AHORA FUNCIONA BIEN)
  const handleSelectionChange = (newSelection) => {
    if (!newSelection || newSelection.length === 0) return;

    const lastId = newSelection[newSelection.length - 1]; // solo el último
    setSelectedRows([lastId]); // mantener la selección visual en 1

    const fila = productos.find((producto) => producto.ARTICULO === lastId);
    if (!fila) return;

    const yaExiste = productosP.find((p) => p.ARTICULO === lastId);

    let nuevosProductos;
    if (yaExiste) {
      nuevosProductos = productosP.map((p) =>
        p.ARTICULO === lastId ? { ...p, CPed: (p.CPed || 1) + 1 } : p
      );
    } else {
      nuevosProductos = [...productosP, { ...fila, CPed: 1 }];
    }

    setProductosP(nuevosProductos);

    const pedidoActual = JSON.parse(localStorage.getItem("pedidoTempG")) || {};
    pedidoActual[nuevosProductos.length - 1] = {
      ...fila,
      CPed: yaExiste ? yaExiste.CPed + 1 : 1,
    };
    localStorage.setItem("pedidoTempG", JSON.stringify(pedidoActual));
  };

  const guardar = () => {
    const pedido = JSON.parse(localStorage.getItem("pedidoTempG"));
    if (pedido && pedido[0] && pedido[0].ARTICULO) {
      const valores = Object.values(pedido);
      const productoExistente = productosP.some(
        (producto) => producto.ARTICULO === valores[0].ARTICULO
      );
      const productosActuales = [...productosP];
      if (productoExistente) {
      } else {
        const nuevosProductos = [...productosActuales, ...valores];
        setProductosP(nuevosProductos);
      }
    }
  };

  const handleRowEditStop = (params, event) => {
    if (params.reason === GridRowEditStopReasons.rowFocusOut) {
      event.defaultMuiPrevented = true;
    }
  };

  const handleEditClick = (id) => () => {
    setRowModesModel({ ...rowModesModel, [id]: { mode: GridRowModes.Edit } });
  };

  const handleSaveClick = (id) => () => {
    setRowModesModel({ ...rowModesModel, [id]: { mode: GridRowModes.View } });
  };

  const handleDeleteClick = (id) => () => {
    setProductosP(productosP.filter((row) => row.ARTICULO !== id));
  };

  const handleCancelClick = (id) => () => {
    setRowModesModel({
      ...rowModesModel,
      [id]: { mode: GridRowModes.View, ignoreModifications: true },
    });
    const editedRow = productosP.find((row) => row.ARTICULO === id);
    if (editedRow.isNew) {
      setProductosP(productosP.filter((row) => row.ARTICULO !== id));
    }
  };

  const processRowUpdate = (newRow) => {
    const cantidad = Number(newRow.CPed);

    // Validar cantidad
    if (!Number.isInteger(cantidad) || cantidad <= 0) {
      throw new Error(
        "La cantidad debe ser un número entero positivo mayor que cero."
      );
    }

    const updatedRow = { ...newRow, isNew: false, CPed: cantidad };

    setProductosP((prev) =>
      prev.map((row) =>
        row.ARTICULO === updatedRow.ARTICULO ? updatedRow : row
      )
    );

    return updatedRow;
  };

  const handleRowModesModelChange = (newRowModesModel) => {
    setRowModesModel(newRowModesModel);
  };

  const columnsP = [
    { field: "DESCRIPCION", headerName: "REFERENCIA", width: 220 },
    {
      field: "CPed",
      headerName: "CANT",
      width: 80,
      type: "number",
      editable: true,
      renderEditCell: (params) => (
        <GridEditInputCell
          {...params}
          inputProps={{
            min: 1,
            step: 1,
            inputMode: "numeric",
            pattern: "[0-9]*",
            onKeyDown: (e) => {
              const allowedKeys = [
                "Backspace",
                "Tab",
                "Delete",
                "ArrowLeft",
                "ArrowRight",
                "ArrowUp",
                "ArrowDown",
                "Home",
                "End",
              ];
              if (e.ctrlKey || e.metaKey) return;

              const isDigit = /^[0-9]$/.test(e.key);
              const isAllowed = allowedKeys.includes(e.key);

              if (!isDigit && !isAllowed) {
                e.preventDefault();
              }
            },
            onInput: (e) => {
              const value = e.target.value.replace(/[^0-9]/g, "");
              e.target.value = value;
            },
            onBlur: (e) => {
              if (e.target.value === "" || e.target.value == null) {
                e.target.value = "1"; // Opcional: autocorrección visual
              }
            },
          }}
          type="number"
        />
      ),
    },
    {
      field: "PRECIO",
      headerName: "PRECIO",
      width: 130,
      valueFormatter: (value) =>
        Math.round(Number(value) || 0).toLocaleString("es-CO", { useGrouping: "always" }),
    },
    {
      field: "actions",
      type: "actions",
      headerName: "ACCIONES",
      width: 110,
      cellClassName: "actions",
      getActions: ({ id }) => {
        const isInEditMode = rowModesModel[id]?.mode === GridRowModes.Edit;
        if (isInEditMode) {
          return [
            <GridActionsCellItem
              key={`save-${id}`}
              icon={<SaveIcon />}
              label="Save"
              sx={{ color: "primary.main" }}
              onClick={handleSaveClick(id)}
            />,

            <GridActionsCellItem
              key={`cancel-${id}`}
              icon={<CancelIcon />}
              label="Cancel"
              className="textPrimary"
              onClick={handleCancelClick(id)}
              color="inherit"
            />,
          ];
        }

        return [
          <GridActionsCellItem
            key={`edit-${id}`}
            icon={<EditIcon />}
            label="Edit"
            className="textPrimary"
            onClick={handleEditClick(id)}
            color="inherit"
          />,

          <GridActionsCellItem
            key={`delete-${id}`}
            icon={<DeleteIcon />}
            label="Delete"
            className="textPrimary"
            onClick={handleDeleteClick(id)}
            color="inherit"
          />,
        ];
      },
    },
  ];

  const handleChange = (e) => {
    setBusqueda(e.target.value);
    filtrar(e.target.value);
  };

  const handleClick = (event) => {
    const nuevoValor = event.currentTarget.value;
    const indiceObjetoEditar = productosP.findIndex(
      (producto) => producto.ARTICULO === selectedRowsP[0]
    );

    if (indiceObjetoEditar !== -1) {
      const productosEditados = [...productosP];
      const valorActual = productosEditados[indiceObjetoEditar][opcion];
      if (valorActual === "0" || valorActual === "") {
        productosEditados[indiceObjetoEditar][opcion] = nuevoValor;
      } else {
        productosEditados[indiceObjetoEditar][
          opcion
        ] = `${valorActual}${nuevoValor}`;
      }
      setProductosP(productosEditados);
    }
  };

  const handleDelete = () => {
    const indiceObjetoEditar = productosP.findIndex(
      (producto) => producto.ARTICULO === selectedRowsP[0]
    );
    if (indiceObjetoEditar !== -1 && productosP[indiceObjetoEditar][opcion]) {
      const productosEditados = [...productosP];
      const valorActual = productosEditados[indiceObjetoEditar][opcion];
      productosEditados[indiceObjetoEditar][opcion] = valorActual.slice(0, -1);
      if (productosEditados[indiceObjetoEditar][opcion] === "") {
        productosEditados[indiceObjetoEditar][opcion] = "0";
      }
      setProductosP(productosEditados);
    }
  };

  const handleKeyDown = (event) => {
    if (event.key === "Enter") {
      if (busqueda !== "") {
        setSelectedRows([busqueda]);
        setSelectedRowsP([busqueda]);
        setBusqueda([]);
      }
    }
  };

  const pago = () => {
    const sumaSaldoTotalObjeto = {
      total: sumaSaldoTotalDESC,
    };
    const datosDePago = { ...sumaSaldoTotalObjeto, ...productosP };
    localStorage.setItem("pago", JSON.stringify(datosDePago));
    setCaja(datosDePago);
  };

  const handlePagoClick = () => {
    if (!productos || productosP.length === 0) {
      Swal.fire({
        icon: "warning",
        title: "Sin productos",
        text: "No hay productos para pasar a caja",
        confirmButtonColor: "#00796b",
      });
      return;
    }

    pago();
    router.push("/start/caja/");
  };

  // Componente personalizado para estados vacíos - CALCADO DEL OTRO CÓDIGO
  const CustomNoRowsOverlay = () => {
    if (cargando) {
      return (
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexDirection: "column",
            gap: 2,
            py: 8,
          }}
        >
          <CircularProgress size={40} />
          <Typography variant="h6" sx={{ color: "#1976d2" }}>
            Cargando productos...
          </Typography>
        </Box>
      );
    }

    if (errorCarga) {
      return (
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexDirection: "column",
            gap: 2,
            py: 8,
          }}
        >
          <Typography variant="h6" sx={{ color: "#d32f2f" }}>
            ❌ Error de conexión
          </Typography>
          <Typography variant="body2" sx={{ color: "text.secondary" }}>
            No se pudieron cargar los datos. Verifique su conexión.
          </Typography>
          <Button
            variant="contained"
            startIcon={<RefreshIcon />}
            color="neutro"
            onClick={conseguirProductos}
            sx={{ mt: 1 }}
          >
            Reintentar
          </Button>
        </Box>
      );
    }

    if (!hayResultados) {
      if (busqueda) {
        return (
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexDirection: "column",
              gap: 1,
              py: 8,
            }}
          >
            <Typography variant="h6" sx={{ color: "text.secondary" }}>
              🔍 No se encontraron resultados
            </Typography>
            <Typography variant="body2" sx={{ color: "text.secondary" }}>
              No hay productos que coincidan con &quot;{busqueda}&quot;
            </Typography>
            {busqueda && (
              <Button
                variant="contained"
                startIcon={<CancelIcon />}
                color="neutro"
                onClick={() => {
                  setBusqueda("");
                  filtrar("");
                }}
                sx={{ mt: 1 }}
              >
                Limpiar búsqueda
              </Button>
            )}
          </Box>
        );
      } else {
        return (
          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexDirection: "column",
              gap: 1,
              py: 8,
            }}
          >
            <Typography variant="h6" sx={{ color: "text.secondary" }}>
              📝 No hay productos registrados
            </Typography>
            <Typography variant="body2" sx={{ color: "text.secondary" }}>
              No se encontraron productos en la base de datos
            </Typography>
          </Box>
        );
      }
    }

    return null;
  };

  return (
    <>
      <Banner />

      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "flex-end",
          gap: 2,
          flexWrap: "wrap",
          mt: 2,
          mr: 4,
        }}
      >
        <InputBase
          sx={{
            ml: 1,
            flex: 1,
            maxWidth: "300px",
            border: "2px solid black",
            borderRadius: "4px",
            p: 1,
            mb: 2,
          }}
          type="text"
          value={busqueda}
          onChange={handleChange}
          placeholder="Escanea el código de barras aquí"
          onKeyDown={handleKeyDown}
          inputRef={inputRef}
          disabled={cargando}
        />
      </Box>

      <Box
        sx={{
          display: "flex",
          flexDirection: { xs: "column", md: "row" },
          height: "100%",
          justifyContent: "space-between",
        }}
      >
        <Box
          sx={{
            width: { xs: "100%", md: "30%" },
            display: "flex",
            flexDirection: "column",
            gap: 2,
          }}
        >
          <Box
            sx={{
              mb: 1,
              height: 320,
              width: "100%",
              "& .MuiDataGrid-cell--editable": {
                bgcolor: (theme) =>
                  theme.palette.mode === "dark" ? "#376331" : "#f5f5f5",
                "&:hover": {
                  backgroundColor: (theme) =>
                    theme.palette.mode === "dark" ? "#27512" : "#e1e1e1",
                },
              },
              "& .super-app-theme--header": {
                backgroundColor: "rgba(0, 0, 0, 0.541)",
                color: "#fff",
              },
            }}
          >
            <DataGrid
              recordarComo="pedido"
              disableColumnMenu
              density="compact"
              rows={productosP}
              columns={columnsP}
              editMode="row"
              getRowId={(row) => row.ARTICULO}
              rowSelectionModel={modeloSeleccion(selectedRowsP)}
              rowModesModel={rowModesModel}
              onRowModesModelChange={handleRowModesModelChange}
              onRowSelectionModelChange={(modelo, detalles) => handleSelectionChanges(idsSeleccion(modelo, detalles))}
              onRowEditStop={handleRowEditStop}
              processRowUpdate={processRowUpdate}
              onProcessRowUpdateError={(error) => {
                Swal.fire({
                  icon: "error",
                  title: "Error al actualizar",
                  text: error.message,
                  confirmButtonColor: "#d32f2f",
                  confirmButtonText: "Entendido",
                });
              }}
              pageSizeOptions={[5, 16]}
              slotProps={{ toolbar: { setProductosP, setRowModesModel } }}
              initialState={{
                pagination: { paginationModel: { page: 0, pageSize: 16 } },
              }}
            />
          </Box>

          <Box
            sx={{
              display: "flex",
              flexDirection: "column",
              justifyContent: "flex-end",
              mt: 1,
            }}
          >
            <Typography sx={{ fontWeight: 700, fontSize: "1.25rem", mb: 1, px: 1 }}>
              TOTAL: <Box component="span" sx={{ color: "primary.main" }}>${sumaSaldoTotalDESC}</Box>
            </Typography>

            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
                gap: 1,
                px: 1,
                mb: 1,
                "& .MuiButton-root": { minWidth: 0, px: 0.5, fontSize: "0.8rem", lineHeight: 1.2 },
              }}
            >
              <Button variant="contained" color="azul">Nota del Cliente</Button>
              <Button variant="contained" color="error">Reembolso</Button>
              <Button variant="contained" color="neutro">Información</Button>
            </Box>

            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: "repeat(3, minmax(0, 1fr)) minmax(0, 1.3fr)",
                gap: 1,
                px: 1,
                pb: 2,
                "& .MuiButton-root": { minWidth: 0, height: 48 },
              }}
            >
              <Button
                variant="contained"
                color="azul"
                startIcon={<PersonIcon />}
                sx={{ gridColumn: "1 / -1" }}
                onClick={handleOpenClientModal}
              >
                Cliente: {cliente?.NOMBREALIAS || "Sin seleccionar"}
              </Button>

              <ClientesModal
                open={openClientModal}
                onClose={handleCloseClientModal}
                setOpen={setOpenClientModal}
              />

              {TECLADO.map(({ teclas, modo }) => (
                <Fragment key={teclas[0][0]}>
                  {teclas.map(([texto, valor]) => (
                    <Button
                      key={texto}
                      variant="contained"
                      color="neutro"
                      value={valor}
                      onClick={handleClick}
                    >
                      {texto}
                    </Button>
                  ))}
                  {modo ? (
                    <Button
                      variant="contained"
                      color={opcion === modo[1] ? "primary" : "azul"}
                      onClick={() => setOpcion(modo[1])}
                    >
                      {modo[0]}
                    </Button>
                  ) : (
                    <Button
                      title="Borrar último número"
                      aria-label="Borrar último número"
                      variant="contained"
                      color="error"
                      onClick={handleDelete}
                    >
                      <BackspaceIcon />
                    </Button>
                  )}
                </Fragment>
              ))}

              <Button
                variant="contained"
                startIcon={<PaymentsIcon />}
                color={productosP && productosP.length > 0 ? "primary" : "neutro"}
                sx={{ gridColumn: "1 / -1", fontSize: "1rem" }}
                onClick={handlePagoClick}
              >
                Pago
              </Button>
            </Box>
          </Box>
        </Box>

        <Box
          sx={{
            display: "flex",
            width: { xs: "100%", md: "70%" },
            alignItems: "center",
            height: "auto",
            justifyContent: "space-between",
            flexDirection: "column",
          }}
        >
          <Box
            sx={{
              display: "flex",
              width: "100%",
              height: "auto",
              "& .super-app-theme--header": {
                backgroundColor: "#DCDCDC",
                color: "#000000",
              },
            }}
          >
            <DataGrid
              rows={cargando ? [] : productos || []}
              columns={columns}
              getRowId={(row) => row.ARTICULO}
              pageSizeOptions={[10, 15, 20, 30]}
              onRowSelectionModelChange={(modelo, detalles) => handleSelectionChange(idsSeleccion(modelo, detalles))}
              initialState={{
                pagination: {
                  paginationModel: { page: 0, pageSize: 15 },
                },
              }}
              onSelectionModelChange={(newSelection) =>
                setSelectedRows(newSelection)
              }
              rowSelectionModel={modeloSeleccion(selectedRows)}
              loading={cargando}
              slots={{
                noRowsOverlay: CustomNoRowsOverlay,
              }}
              sx={{
                minHeight: "400px",
              }}
              autoHeight={!cargando && hayResultados}
            />
          </Box>
        </Box>
      </Box>
    </>
  );
};

export default PedidosCaja;
