"use client";

import Box from "@mui/material/Box";
import { Conexion } from "@/conexion";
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
    headerName: "DIRECCION",
    width: 300,
    headerClassName: "super-app-theme--header",
  },
  {
    field: "TELEFONO1",
    headerName: "TELEFONO",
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

// Lista de clientes guardada mientras la app esté abierta: al volver a abrir
// el buscador aparece de inmediato (y se actualiza en segundo plano).
let clientesEnMemoria = null;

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
  const [tablaClientes, setTablaClientes] = useState(() => clientesEnMemoria || []);
  const inputRef = useRef(null);
  const [cargando, setCargando] = useState(() => !clientesEnMemoria);
  const [errorCarga, setErrorCarga] = useState(false);

  const conseguirClientes = useCallback(async (signal) => {
    try {
      const response = await fetch(`${Conexion.url}/clientes/listar/?campos=buscador`, {
        method: "GET",
        headers: { "Content-Type": "application/json" },
        signal,
      });

      if (!response.ok) {
        throw new Error("Network response was not ok");
      }
      const data = await response.json();
      setErrorCarga(false); // sin error
      return data;
    } catch (error) {
      if (error.name === "AbortError") return [];
      console.error("❌ Error al cargar datos:", error);
      setErrorCarga(true); // marcar error
      if (open) {
        Swal.fire({
          title: "❌ Error al cargar los datos iniciales",
          text: "Por favor, revise su conexión e intente nuevamente.",
          icon: "error",
          confirmButtonColor: "#808080",
          focusConfirm: true,
          customClass: {
            container: "swal-top",
          },
        });
      }
      return [];
    }
  }, [open]);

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
    if (!open) return;

    const controller = new AbortController();
    let activo = true;
    // Si ya hay una lista guardada se muestra de una vez; la nueva llega detrás
    if (clientesEnMemoria) {
      setTablaClientes(clientesEnMemoria);
      setCargando(false);
    } else {
      setCargando(true);
    }

    const fetchClientes = async () => {
      const datos = await conseguirClientes(controller.signal);
      if (!activo) return;

      if (Array.isArray(datos) && datos.length > 0) {
        clientesEnMemoria = datos;
        setTablaClientes(datos);
      } else if (!clientesEnMemoria) {
        setTablaClientes([]);
      }
      setCargando(false);
    };

    fetchClientes();

    return () => {
      activo = false;
      controller.abort();
    };
  }, [open, conseguirClientes]);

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
    (selectionModel) => {
      setSelectedRows(selectionModel);
      if (selectionModel.length > 0) {
        const clienteSeleccionado = tablaClientes.find(
          (elemento) => elemento.CLIENTE === selectionModel[0],
        );

        if (clienteSeleccionado) {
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
    [tablaClientes, seleccionarCliente, setOpen],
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
                loading={cargando && tablaClientes.length === 0}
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
