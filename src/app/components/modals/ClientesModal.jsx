"use client";

import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import RefreshIcon from "@mui/icons-material/Refresh";
import {
  clientesYaCargados,
  obtenerClientes,
  traerClienteActualizado,
} from "@/app/utils/catalogoClientes";
import Grid from "@mui/material/Grid";
import { IconButton, InputAdornment, Modal, TextField } from "@mui/material";
import { DataGrid, GridCloseIcon } from "@mui/x-data-grid";
import { useAuth } from "@/context/authContext";
import { useCallback, useEffect, useMemo, useState, useRef } from "react";
import Swal from "sweetalert2";
import { modeloSeleccion, idsSeleccion } from "@/app/utils/seleccionGrid";

const modalStyle = {
  position: "absolute",
  top: "50%",
  left: "50%",
  transform: "translate(-50%, -50%)",
  maxHeight: "90vh",
  maxWidth: "80vw",
  overflowY: "auto",
  overflowX: "hidden",
  padding: "16px",
  bgcolor: "#fff",
  border: "2px solid #000",
  boxShadow: 24,
};

// Columnas
const columns = [
  {
    field: "CLIENTE",
    headerName: "NIT",
    width: 130,
    headerClassName: "super-app-theme--header",
  },
  {
    field: "NOMBREALIAS",
    headerName: "NOMBRE",
    width: 600,
    headerClassName: "super-app-theme--header",
  },
  {
    field: "DIRECCION",
    headerName: "DIRECCIÓN",
    width: 300,
    headerClassName: "super-app-theme--header",
  },
  {
    field: "TELEFONO1",
    headerName: "TELÉFONO",
    width: 190,
    headerClassName: "super-app-theme--header",
  },
  {
    field: "NOMVENDEDOR",
    headerName: "VENDEDOR",
    width: 200,
    headerClassName: "super-app-theme--header",
  },
  {
    field: "SALDO",
    headerName: "CARTERA",
    type: "number",
    width: 140,
    headerClassName: "super-app-theme--header",
    valueFormatter: (value) => {
      const precioRedondeado = Number(value).toFixed(0);
      return `${parseFloat(precioRedondeado).toLocaleString("es-CO", { useGrouping: "always" })}`;
    },
    align: "right",
  },
];

const quitarTildes = (texto) =>
  texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "");

// La lista de clientes está guardada en el navegador (ver catalogoClientes):
// buscar no llama a la API. Solo se consulta al elegir el cliente.

// La tabla muestra como máximo esta cantidad de resultados: con miles de filas
// cada búsqueda tardaba en verse (sobre todo en modo desarrollo)
const MAXIMO_FILAS = 200;
const idCliente = (row) => row.CLIENTE;

// Texto de búsqueda de cada cliente, preparado una sola vez por lista
const indicesBusqueda = new WeakMap();
function indiceBusqueda(clientes) {
  let indice = indicesBusqueda.get(clientes);
  if (!indice) {
    indice = clientes.map((c) =>
      quitarTildes(
        `${c.CLIENTE || ""} ${c.NOMVENDEDOR || ""} ${c.NOMBREALIAS || ""}`.toLowerCase(),
      ),
    );
    indicesBusqueda.set(clientes, indice);
  }
  return indice;
}

const ClientesModal = ({ open, onClose, setOpen, seleccionarCliente }) => {
  const { setCliente } = useAuth();
  const [busqueda, setBusqueda] = useState("");
  const [selectedRows, setSelectedRows] = useState([]);
  const [tablaClientes, setTablaClientes] = useState(
    () => clientesYaCargados()?.clientes || [],
  );
  const [horaLista, setHoraLista] = useState(() => clientesYaCargados()?.hora || 0);
  const inputRef = useRef(null);
  const [cargando, setCargando] = useState(() => !clientesYaCargados());
  const [errorCarga, setErrorCarga] = useState(false);
  const [eligiendo, setEligiendo] = useState(false);

  const mostrarLista = useCallback((lista) => {
    if (!lista?.clientes) return;
    setTablaClientes(lista.clientes);
    setHoraLista(lista.hora);
  }, []);

  // La lista guardada (o la del servidor, si es la primera vez o se pide
  // actualizar)
  const cargarClientes = useCallback(
    async (forzar = false) => {
      setCargando(true);
      try {
        mostrarLista(await obtenerClientes({ forzar, alActualizar: mostrarLista }));
        setErrorCarga(false);
      } catch (error) {
        console.error("❌ Error al cargar clientes:", error);
        setErrorCarga(true);
        Swal.fire({
          title: "❌ Error al cargar los clientes",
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
    },
    [mostrarLista],
  );

  useEffect(() => {
    if (open) {
      const timer = setTimeout(() => {
        if (inputRef.current) {
          inputRef.current.focus();

          // Si hay texto, seleccionarlo
          if (inputRef.current.value) {
            inputRef.current.setSelectionRange(
              0,
              inputRef.current.value.length,
            );
          }
        }
      }, 100);

      return () => clearTimeout(timer);
    }
  }, [open]);

  useEffect(() => {
    if (open) cargarClientes();
  }, [open, cargarClientes]);

  const handleChange = (e) => {
    setBusqueda(e.target.value);
  };

  // Se filtra cuando el usuario deja de teclear (0,15 s): cada dígito se ve
  // de inmediato y la tabla se actualiza una sola vez
  const [terminoBusqueda, setTerminoBusqueda] = useState("");
  useEffect(() => {
    const temporizador = setTimeout(() => setTerminoBusqueda(busqueda), 150);
    return () => clearTimeout(temporizador);
  }, [busqueda]);

  const clientesFiltrados = useMemo(() => {
    const palabras = quitarTildes(terminoBusqueda.toLowerCase())
      .split(" ")
      .filter(Boolean);
    if (palabras.length === 0) return tablaClientes;
    const indice = indiceBusqueda(tablaClientes);
    return tablaClientes.filter((_, i) =>
      palabras.every((palabra) => indice[i].includes(palabra)),
    );
  }, [tablaClientes, terminoBusqueda]);
  const filasTabla = useMemo(
    () => clientesFiltrados.slice(0, MAXIMO_FILAS),
    [clientesFiltrados],
  );

  useEffect(() => {
    if (open && !cargando && inputRef.current) {
      inputRef.current.focus();
    }
  }, [open, cargando]);

  // LIMPIAR CAMPO BUSQUEDA Y RETOMAR EL FOCO
  const limpiarBusqueda = () => {
    setBusqueda("");
    setTerminoBusqueda("");
    setTimeout(() => {
      inputRef.current?.focus();
    }, 0);
  };

  const handleSelectionChange = useCallback(
    async (selectionModel) => {
      setSelectedRows(selectionModel);
      if (selectionModel.length > 0 && !eligiendo) {
        const guardado = tablaClientes.find(
          (elemento) => elemento.CLIENTE === selectionModel[0],
        );

        if (guardado) {
          // Al elegirlo sí se consulta la API: los datos de este momento
          // (si no responde, se usa lo guardado)
          setEligiendo(true);
          const actualizado = await traerClienteActualizado(guardado.CLIENTE);
          setEligiendo(false);
          const clienteSeleccionado = actualizado || guardado;
          const clienteCompleto = {
            CLIENTE: clienteSeleccionado.CLIENTE,
            NOMBRE_CLIENTE: clienteSeleccionado.NOMBREALIAS,
            DIRECCION: clienteSeleccionado.DIRECCION || "",
            VENDEDOR: clienteSeleccionado.VENDEDOR || "",
            CONDICION_PAGO: clienteSeleccionado.CONDICION_PAGO || 0,
            CIUDAD_NOMBRE: clienteSeleccionado.CIUDAD || "",
            DEPTO_NOMBRE: clienteSeleccionado.DEPARTAMENTO || "",
            CIUDAD_CODIGO: clienteSeleccionado.CODCIU || "",
            DEPTO_CODIGO: clienteSeleccionado.CODDEPT || "",
            NOMBREALIAS: clienteSeleccionado.NOMBREALIAS,
            NOMBRE: clienteSeleccionado.NOMBREALIAS,
            NOMBRE_RAZON: clienteSeleccionado.NOMBREALIAS,
            DIVISION_GEOGRAFICA1: clienteSeleccionado.CODDEPT || "",
            DIVISION_GEOGRAFICA2: clienteSeleccionado.CODCIU || "",
            CIUDAD: clienteSeleccionado.CIUDAD || "",
            DEPT: clienteSeleccionado.DEPARTAMENTO || "",
            RUBRO: clienteSeleccionado.RUBRO || "",
            TELEFONO1: clienteSeleccionado.TELEFONO1 || "",
            E_MAIL: clienteSeleccionado.E_MAIL || "",
            DEPARTAMENTO: clienteSeleccionado.DEPARTAMENTO || "",
            NOMVENDEDOR: clienteSeleccionado.NOMVENDEDOR || "",
          };

          // (Antes se guardaba en localStorage "clienteTemp" y Crear Pedido lo
          // tomaba después: aparecía el cliente que otra persona había elegido.)
          if (seleccionarCliente) {
            seleccionarCliente(clienteCompleto);
          }

          setOpen(false);
        }
      }
    },
    [tablaClientes, seleccionarCliente, setOpen, eligiendo],
  );
  const alSeleccionar = useCallback(
    (modelo, detalles) => handleSelectionChange(idsSeleccion(modelo, detalles)),
    [handleSelectionChange],
  );

  return (
    <Modal
      sx={{ zIndex: 1000 }}
      open={open}
      onClose={onClose}
      aria-labelledby="client-modal-title"
      aria-describedby="client-modal-description"
    >
      <Box sx={modalStyle}>
        <Grid
          container
          direction="column"
          sx={{ minHeight: "100%", backgroundColor: "#ffffff", padding: 2 }}
        >
          <Box
            sx={{
              display: "flex",
              flexDirection: { xs: "column", sm: "row" },
              justifyContent: { xs: "center", md: "space-between" },
              alignItems: { xs: "flex-start", sm: "center" },
              mb: 2,
            }}
          >
            <Grid size={6}>
              <h2>
                <strong>CLIENTES</strong>
              </h2>
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <TextField
                variant="outlined"
                label="Buscador..."
                value={busqueda}
                onChange={handleChange}
                sx={{
                  width: "100%",
                  "& .MuiInputBase-input": {
                    padding: 2,
                  },
                }}
                inputRef={inputRef}
                autoFocus
                slotProps={{
                  input: {
                    endAdornment: busqueda && (
                      <InputAdornment position="end">
                        <IconButton
                          onClick={limpiarBusqueda}
                          edge="end"
                          aria-label="Limpiar búsqueda"
                        >
                          <GridCloseIcon />
                        </IconButton>
                      </InputAdornment>
                    ),
                  }
                }}
              />
            </Grid>
          </Box>

          <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1 }}>
            <Button
              size="small"
              color="neutro"
              startIcon={<RefreshIcon />}
              disabled={cargando}
              onClick={() => cargarClientes(true)}
              title="Traer de nuevo la lista de clientes"
              sx={{ textTransform: "none" }}
            >
              {horaLista
                ? `Actualizar · lista de las ${new Date(horaLista).toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit" })}${new Date(horaLista).toDateString() === new Date().toDateString() ? "" : ` del ${new Date(horaLista).toLocaleDateString("es-CO")}`}`
                : "Actualizar lista"}
            </Button>
            {eligiendo && (
              <Box sx={{ color: "text.secondary", fontSize: "0.85rem" }}>
                Consultando el cliente…
              </Box>
            )}
          </Box>
          {clientesFiltrados.length > MAXIMO_FILAS && (
            <Box sx={{ color: "text.secondary", fontSize: "0.85rem", mb: 1 }}>
              Mostrando {MAXIMO_FILAS} de{" "}
              {clientesFiltrados.length.toLocaleString("es-CO", { useGrouping: "always" })}{" "}
              clientes. Escribe el NIT o más letras del nombre para encontrarlo.
            </Box>
          )}
          <Grid size={12} sx={{ flexGrow: 1, marginBottom: 2 }}>
            <Box
              sx={{
                height: 650,
                width: "100%",
                "& .super-app-theme--header": {
                  backgroundColor: "#80f5e7",
                  color: "#000000",
                },
              }}
            >
              <DataGrid
                rows={filasTabla}
                columns={columns}
                loading={(cargando && tablaClientes.length === 0) || eligiendo}
                pageSizeOptions={[10, 20, 30]}
                onRowSelectionModelChange={alSeleccionar}
                rowSelectionModel={modeloSeleccion(selectedRows)}
                getRowId={idCliente}
                sx={{ backgroundColor: "#ffffff" }}
                initialState={{
                  pagination: {
                    paginationModel: { page: 0, pageSize: 10 },
                  },
                }}
                slots={{
                  noRowsOverlay: errorCarga
                    ? () => (
                        <Box
                          sx={{
                            height: "100%",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            fontSize: "1rem",
                            color: "#d32f2f",
                          }}
                        >
                          Error de conexión. No se cargaron los datos
                        </Box>
                      )
                    : undefined,
                }}
              />
            </Box>
          </Grid>
        </Grid>
      </Box>
    </Modal>
  );
};

export default ClientesModal;
