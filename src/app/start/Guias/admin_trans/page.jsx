"use client";

import Swal from "sweetalert2";
import EditIcon from "@mui/icons-material/Edit";
import DeleteIcon from "@mui/icons-material/Delete";
import CloseIcon from "@mui/icons-material/Close"; // <-- NUEVO
import Grid2 from "@mui/material/Grid";
import { GridCloseIcon, GridToolbar } from "@mui/x-data-grid";
import DataGrid from "@/app/components/tablas/DataGridRecordado";
import useEstadoRecordado from "@/app/hooks/useEstadoRecordado";
import { esES } from "@mui/x-data-grid/locales";
import { useCallback, useEffect, useState, useRef } from "react";
import {
  Box,
  Button,
  IconButton,
  InputAdornment,
  LinearProgress,
  Modal,
  NoSsr,
  TextField,
  useMediaQuery,
} from "@mui/material";
import Banner from "@/app/components/banner/Banner";
import GuiasModal from "@/app/components/modals/GuiasModal";
import { modeloSeleccion, idsSeleccion } from "@/app/utils/seleccionGrid";
import SaveIcon from "@mui/icons-material/Save";
import AddIcon from "@mui/icons-material/Add";

const style = {
  position: "absolute",
  top: "50%",
  left: "50%",
  transform: "translate(-50%, -50%)",
  width: { xs: "90%", sm: "70%", md: 500 },
  overflowY: "auto",
  padding: 0,
  bgcolor: "#fff",
  border: "2px solid #000",
  boxShadow: 24,
};

// Componente de Modal para registrar transportador
const RegistroTransportador = ({ onClose }) => {
  const [formData, setFormData] = useState({
    nombretransp: "",
    tipotransp: "",
  });
  const [cargando, setCargando] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.nombretransp.trim() || !formData.tipotransp.trim()) {
      Swal.fire({
        title: "❌ Campos requeridos",
        text: "Por favor complete todos los campos obligatorios.",
        icon: "error",
        confirmButtonColor: "#00796b",
        focusConfirm: true,
      });
      return;
    }

    try {
      setCargando(true);
      const response = await fetch("/internal-api/guias/transportadores/", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          nombretransp: formData.nombretransp,
          tipotransp: formData.tipotransp,
        }),
      });

      if (response.ok) {
        Swal.fire({
          title: "✅ Transportador registrado",
          text: "El transportador ha sido registrado exitosamente.",
          icon: "success",
          confirmButtonColor: "#00796b",
          focusConfirm: true,
        });
        onClose(true);
      } else {
        const errorData = await response.json().catch(() => null);
        throw new Error(
          errorData?.detail || "Error al registrar transportador"
        );
      }
    } catch (error) {
      console.error("Error al registrar:", error);
      Swal.fire({
        title: "❌ Error al registrar",
        text:
          error.message ||
          "Ocurrió un error al intentar registrar el transportador.",
        icon: "error",
        confirmButtonColor: "#00796b",
        focusConfirm: true,
      });
    } finally {
      setCargando(false);
    }
  };

  return (
    <Box sx={{ p: 3 }}>
      <h3>Registrar Transportador</h3>
      <form onSubmit={handleSubmit}>
        <TextField
          fullWidth
          label="Nombre Transportador"
          slotProps={{ htmlInput: { maxLength: 50 } }}
          value={formData.nombretransp}
          onChange={(e) =>
            setFormData({ ...formData, nombretransp: e.target.value })
          }
          margin="normal"
          required
          disabled={cargando}
        />
        <TextField
          fullWidth
          label="Tipo Transportador"
          slotProps={{ htmlInput: { maxLength: 15 } }}
          value={formData.tipotransp}
          onChange={(e) =>
            setFormData({ ...formData, tipotransp: e.target.value })
          }
          margin="normal"
          required
          disabled={cargando}
        />
        <Box
          sx={{ mt: 2, display: "flex", gap: 2, justifyContent: "flex-end" }}
        >
          <Button
            variant="contained"
            startIcon={<CloseIcon />}
            color="neutro"
            onClick={() => onClose(false)}
            disabled={cargando}
          >
            Cancelar
          </Button>
          <Button
            type="submit"
            variant="contained"
            startIcon={<SaveIcon />}
            disabled={cargando}
          >
            {cargando ? "Guardando..." : "Guardar"}
          </Button>
        </Box>
      </form>
    </Box>
  );
};

// Componente de Modal para actualizar transportador
const ActualizarTransportador = ({ transportador, onClose }) => {
  const [formData, setFormData] = useState({
    nombretransp: "",
    tipotransp: "",
    codtransportador: "",
  });
  const [cargando, setCargando] = useState(false);

  useEffect(() => {
    if (transportador && transportador[0]) {
      setFormData({
        nombretransp: transportador[0].nombretransp || "",
        tipotransp: transportador[0].tipotransp || "",
        codtransportador: transportador[0].codtransportador || "",
      });
    }
  }, [transportador]);

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (
      !formData.nombretransp.trim() ||
      !formData.tipotransp.trim() ||
      !formData.codtransportador
    ) {
      Swal.fire({
        title: "❌ Campos requeridos",
        text: "Por favor complete todos los campos obligatorios.",
        icon: "error",
        confirmButtonColor: "#00796b",
        focusConfirm: true,
      });
      return;
    }

    try {
      setCargando(true);
      const response = await fetch(
        `/api/guias/transportadores/${formData.codtransportador}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            nombretransp: formData.nombretransp,
            tipotransp: formData.tipotransp,
          }),
        }
      );

      if (response.ok) {
        Swal.fire({
          title: "✅ Transportador actualizado",
          text: "El transportador ha sido actualizado exitosamente.",
          icon: "success",
          confirmButtonColor: "#00796b",
          focusConfirm: true,
        });
        onClose(true);
      } else {
        const errorData = await response.json().catch(() => null);
        throw new Error(
          errorData?.detail || "Error al actualizar transportador"
        );
      }
    } catch (error) {
      console.error("Error al actualizar:", error);
      Swal.fire({
        title: "❌ Error al actualizar",
        text:
          error.message ||
          "Ocurrió un error al intentar actualizar el transportador.",
        icon: "error",
        confirmButtonColor: "#00796b",
        focusConfirm: true,
      });
    } finally {
      setCargando(false);
    }
  };

  return (
    <Box sx={{ p: 3 }}>
      <h3>Editar Transportador</h3>
      <form onSubmit={handleSubmit}>
        <TextField
          fullWidth
          label="Nombre Transportador"
          slotProps={{ htmlInput: { maxLength: 50 } }}
          value={formData.nombretransp}
          onChange={(e) =>
            setFormData({ ...formData, nombretransp: e.target.value })
          }
          margin="normal"
          required
          disabled={cargando}
        />
        <TextField
          fullWidth
          label="Tipo Transportador"
          slotProps={{ htmlInput: { maxLength: 15 } }}
          value={formData.tipotransp}
          onChange={(e) =>
            setFormData({ ...formData, tipotransp: e.target.value })
          }
          margin="normal"
          required
          disabled={cargando}
        />
        <TextField
          fullWidth
          label="Código Transportador"
          value={formData.codtransportador}
          margin="normal"
          disabled
          helperText="Código generado automáticamente"
        />
        <Box
          sx={{ mt: 2, display: "flex", gap: 2, justifyContent: "flex-end" }}
        >
          <Button
            variant="contained"
            startIcon={<CloseIcon />}
            color="neutro"
            onClick={() => onClose(false)}
            disabled={cargando}
          >
            Cancelar
          </Button>
          <Button
            type="submit"
            variant="contained"
            startIcon={<SaveIcon />}
            disabled={cargando}
          >
            {cargando ? "Actualizando..." : "Actualizar"}
          </Button>
        </Box>
      </form>
    </Box>
  );
};

// Componente principal
function Transportadores() {
  const [open, setOpen] = useState(false);
  const [openA, setOpenA] = useState(false);
  const [transportador, setTransportador] = useState([]);
  const [transportadores, setTransportadores] = useState([]);
  const [busqueda, setBusqueda] = useEstadoRecordado("busqueda", "");
  const [tablaTransportador, setTablaTransportador] = useState([]);
  const [selectedRows, setSelectedRows] = useState([]);
  const [cargando, setCargando] = useState(false);
  const [errorCarga, setErrorCarga] = useState(false);
  const [OpenGuia, setOpenGuia] = useState(false);

  const isSmallScreen = useMediaQuery("(max-width : 600px)");
  const inputRef = useRef(null);
  const isMounted = useRef(false);

  // Función para obtener transportadores
  const conseguirTransportadores = useCallback(async () => {
    if (!isMounted.current) return;

    try {
      setCargando(true);
      const response = await fetch("/internal-api/guias/transportadores/", {
        method: "GET",
        headers: {
          "Content-Type": "application/json",
        },
      });

      if (!response.ok) {
        throw new Error(`Error en respuesta del servidor: ${response.status}`);
      }

      const datos = await response.json();
      if (datos && isMounted.current) {
        setTransportadores(datos);
        setTablaTransportador(datos);
        setErrorCarga(false);
      }
    } catch (error) {
      // Un 500 del backend es un error esperado y ya se informa con el diálogo.
      // Evita console.error aquí: Next.js lo convierte en una pantalla de error
      // durante el desarrollo aunque la excepción esté capturada.
      console.warn("No se pudieron cargar los transportadores:", error.message);
      if (isMounted.current) {
        setErrorCarga(true);
        const detalle = error?.message?.startsWith(
          "Error en respuesta del servidor:"
        )
          ? `${error.message}. El backend respondió, pero falló al consultar los transportadores.`
          : `No se pudo conectar con el servicio de transportadores. ${error?.message || "Verifique la conexión e intente de nuevo."}`;
        Swal.fire({
          title: "❌ Error al cargar los datos",
          text: detalle,
          icon: "error",
          confirmButtonColor: "#00796b",
          focusConfirm: true,
        });
      }
    } finally {
      if (isMounted.current) {
        setCargando(false);
      }
    }
  }, []);

  // Función para eliminar transportador
  const eliminarTransportador = async (codtransportador, nombretransp) => {
    if (!isMounted.current) return;

    const confirmacion = await Swal.fire({
      title: "¿Está seguro?",
      text: `¿Desea eliminar al transportador "${nombretransp}"?`,
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#d32f2f",
      cancelButtonColor: "#37474f",
      confirmButtonText: "Sí, eliminar",
      cancelButtonText: "Cancelar",
    });

    if (!confirmacion.isConfirmed) return;

    try {
      const response = await fetch(
        `/api/guias/transportadores/${codtransportador}`,
        {
          method: "DELETE",
          headers: {
            "Content-Type": "application/json",
          },
        }
      );

      if (response.ok || response.status === 204) {
        Swal.fire({
          title: "✅ Transportador eliminado",
          text: "El transportador ha sido eliminado exitosamente.",
          icon: "success",
          confirmButtonColor: "#00796b",
          focusConfirm: true,
        });
        // Refrescar la lista
        conseguirTransportadores();
      } else {
        const errorData = await response.json().catch(() => null);
        throw new Error(errorData?.detail || "Error al eliminar transportador");
      }
    } catch (error) {
      console.error("Error al eliminar:", error);
      Swal.fire({
        title: "❌ Error al eliminar",
        text:
          error.message ||
          "Ocurrió un error al intentar eliminar el transportador.",
        icon: "error",
        confirmButtonColor: "#00796b",
        focusConfirm: true,
      });
    }
  };

  // Efecto para montar/desmontar
  useEffect(() => {
    isMounted.current = true;
    conseguirTransportadores();

    return () => {
      isMounted.current = false;
    };
  }, [conseguirTransportadores]);

  // Efecto para manejar el foco
  useEffect(() => {
    if (!cargando && inputRef.current && isMounted.current) {
      const timer = setTimeout(() => {
        if (inputRef.current && isMounted.current) {
          inputRef.current.focus();
        }
      }, 100);

      return () => clearTimeout(timer);
    }
  }, [cargando]);

  const handleOpen = () => {
    if (isMounted.current) {
      setOpen(true);
    }
  };

  const handleClose = (registrado) => {
    if (isMounted.current) {
      setOpen(false);
      if (registrado) {
        conseguirTransportadores();
      }
    }
  };

  const handleEditar = (row) => {
    if (isMounted.current) {
      const resultadosFiltrados = tablaTransportador.filter(
        (e) => e.codtransportador === row.codtransportador
      );
      setTransportador(resultadosFiltrados);
      setSelectedRows([row.codtransportador]);
      setOpenA(true);
    }
  };

  const handleEliminar = (row) => {
    if (isMounted.current) {
      eliminarTransportador(row.codtransportador, row.nombretransp);
    }
  };

  const handleCloseA = (actualizado) => {
    if (isMounted.current) {
      setTransportador([]);
      setOpenA(false);
      setSelectedRows([]);

      if (actualizado) {
        conseguirTransportadores();
      }
    }
  };

  const handleChange = (e) => {
    if (isMounted.current) {
      e.preventDefault();
      setBusqueda(e.target.value);
      filtrar(e.target.value);
    }
  };

  const handleClear = () => {
    if (isMounted.current) {
      setBusqueda("");
      filtrar("");
      if (inputRef.current) {
        inputRef.current.focus();
      }
    }
  };

  const filtrar = (terminoBusqueda) => {
    if (!isMounted.current) return;

    const palabras = quitarTildes(terminoBusqueda.toLowerCase())
      .split(" ")
      .filter(Boolean);

    const resultadosBusqueda = tablaTransportador.filter((elemento) => {
      const texto = quitarTildes(
        Object.values(elemento)
          .map((value) => (value ? value.toString().toLowerCase() : ""))
          .join(" ")
      );

      return palabras.every((palabra) => texto.includes(palabra));
    });

    setTransportadores(resultadosBusqueda);
  };

  const quitarTildes = (texto) =>
    texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "");

  const handleSelection = useCallback((selectionModel) => {
    if (isMounted.current) {
      setSelectedRows(selectionModel);
    }
  }, []);

  const columns = [
    {
      field: "nombretransp",
      headerName: "NOMBRE TRANSPORTADOR",
      flex: 1,
      minWidth: 350,
      renderCell: (params) => (
        <div style={{ whiteSpace: "normal", wordWrap: "break-word" }}>
          {params.value}
        </div>
      ),
    },
    {
      field: "tipotransp",
      headerName: "TIPO TRANSPORTADOR",
      flex: 1,
      minWidth: 180,
      renderCell: (params) => (
        <div style={{ whiteSpace: "normal", wordWrap: "break-word" }}>
          {params.value}
        </div>
      ),
    },
    {
      field: "codtransportador",
      headerName: "CÓDIGO TRANSPORTADOR",
      flex: 1,
      minWidth: 150,
      renderCell: (params) => (
        <div style={{ whiteSpace: "normal", wordWrap: "break-word" }}>
          {params.value}
        </div>
      ),
    },
    {
      field: "acciones",
      headerName: "ACCIONES",
      flex: 1,
      minWidth: 150,
      maxWidth: 200,
      sortable: false,
      filterable: false,
      disableColumnMenu: true,
      headerAlign: "center",
      align: "center",
      renderCell: (params) => (
        <Box
          sx={{
            display: "flex",
            gap: 1,
            justifyContent: "center",
            width: "100%",
          }}
        >
          <IconButton
            color="primary"
            aria-label="editar transportador"
            title="Editar transportador"
            onClick={(e) => {
              e.stopPropagation();
              handleEditar(params.row);
            }}
            size="small"
          >
            <EditIcon />
          </IconButton>
          <IconButton
            color="error"
            aria-label="eliminar transportador"
            title="Eliminar transportador"
            onClick={(e) => {
              e.stopPropagation();
              handleEliminar(params.row);
            }}
            size="small"
          >
            <DeleteIcon />
          </IconButton>
        </Box>
      ),
    },
  ];

  // Si el componente no está montado, mostrar un loader simple
  if (!isMounted.current && cargando) {
    return (
      <Box
        sx={{
          width: "100%",
          height: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <LinearProgress sx={{ width: "80%" }} />
      </Box>
    );
  }

  return (
    <>
      <Banner />
      <Box className="container">
        <Box style={{ height: "auto", width: "100%" }}>
          <Modal
            open={open}
            onClose={() => handleClose(false)}
          >
            <Box sx={style}>
              <RegistroTransportador onClose={handleClose} />
            </Box>
          </Modal>

          <Modal
            open={openA}
            onClose={() => handleCloseA(false)}
          >
            <Box sx={style}>
              <ActualizarTransportador
                transportador={transportador}
                onClose={handleCloseA}
              />
            </Box>
          </Modal>

          <Grid2
            container
            direction="column"
            sx={{
              bgcolor: "#ffffff",
              padding: 2,
              height: "100%",
              flexGrow: 1,
            }}
          >
            {/* CABECERA REORGANIZADA CON CLOSEICON */}
            <Grid2
              container
              spacing={2}
              sx={{
                alignItems: "center",
                justifyContent: "space-between",
                mb: 2,
                width: "100%"
              }}>
              {/* Columna izquierda: título */}
              <Grid2 sx={{ flexGrow: 1 }}>
                <h2 style={{ margin: 0, overflow: "hidden" }}>
                  <strong>TRANSPORTADORES</strong>
                </h2>
              </Grid2>

              {/* Columna derecha: botón, búsqueda e icono */}
              <Grid2 sx={{ flexGrow: 1 }}>
                <Box
                  sx={{
                    display: "flex",
                    flexWrap: "wrap",
                    alignItems: "center",
                    justifyContent: "flex-end",
                    gap: 2,
                  }}
                >
                  {/* Botón Nuevo Transportador */}
                  <Button
                    title="Crear nuevo transportador"
                    variant="contained"
                    startIcon={<AddIcon />}
                    onClick={handleOpen}
                    sx={{ whiteSpace: "normal", wordBreak: "break-word" }}
                  >
                    Nuevo Transportador
                  </Button>

                  {/* Campo de búsqueda */}
                  <TextField
                    label="Buscar..."
                    value={busqueda}
                    onChange={handleChange}
                    variant="outlined"
                    autoFocus
                    disabled={cargando}
                    inputRef={inputRef}
                    sx={{ minWidth: 200 }}
                    slotProps={{
                      input: {
                        endAdornment: busqueda && !cargando && (
                          <InputAdornment position="end">
                            <IconButton
                              onClick={handleClear}
                              edge="end"
                            >
                              <GridCloseIcon />
                            </IconButton>
                          </InputAdornment>
                        ),
                      }
                    }}
                  />

                  {/* CloseIcon – abre el modal GuiasModal */}
                  <IconButton
                    onClick={() => setOpenGuia(true)}
                    aria-label="Informes y Procesos"
                    title="Abrir guías"
                    sx={{ color: "#b71c1c" }}
                  >
                    <CloseIcon />
                  </IconButton>
                </Box>
              </Grid2>
            </Grid2>

            <Grid2
              sx={{
                flexGrow: 1,
                width: "100%",
                display: "flex",
                height: "auto",
              }}
            >
              <Box
                sx={{
                  flexGrow: 1,
                  width: "100%",
                  height: "auto",
                  minHeight: 0,
                }}
              >
                <NoSsr
                  fallback={
                    <Box sx={{ minHeight: 400, display: "grid", placeItems: "center" }}>
                      <LinearProgress sx={{ width: "70%" }} />
                    </Box>
                  }
                >
                  <DataGrid
                    rows={transportadores}
                    columns={columns}
                    localeText={esES.components.MuiDataGrid.defaultProps.localeText}
                    loading={cargando}
                    disableRowSelectionOnClick
                    pagination
                    paginationMode="client"
                    pageSizeOptions={[12, 20, 30]}
                    initialState={{
                      pagination: {
                        paginationModel: { page: 0, pageSize: 12 },
                      },
                    }}
                    getRowId={(row) => row.codtransportador}
                    onRowSelectionModelChange={(modelo, detalles) => handleSelection(idsSeleccion(modelo, detalles))}
                    rowSelectionModel={modeloSeleccion(selectedRows)}
                    slots={{
                      toolbar: GridToolbar,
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
                    sx={{
                    flexGrow: 1,
                    width: "100%",
                    height: "auto",
                    minHeight: 400,
                    "& .MuiDataGrid-columnHeaderTitle": {
                      fontWeight: "bold",
                      textAlign: "center",
                    },
                    "& .MuiDataGrid-columnHeader": {
                      display: "flex",
                      justifyContent: "center",
                      backgroundColor: "#f5f5f5",
                    },
                    "& .MuiDataGrid-cell": {
                      display: "flex",
                      alignItems: "center",
                      padding: "8px",
                    },
                    "& .MuiDataGrid-columnSeparator": {
                      visibility: "visible",
                    },
                    }}
                    showToolbar />
                </NoSsr>
              </Box>
            </Grid2>
          </Grid2>
        </Box>
      </Box>
      <GuiasModal
        open={OpenGuia}
        onClose={() => setOpenGuia(false)}
      />
    </>
  );
}

export default Transportadores;
