"use client";

import Swal from "sweetalert2";
import { Conexion } from "@/conexion";
import EditIcon from "@mui/icons-material/Edit";
import Grid2 from "@mui/material/Grid";
import Registro from "./registrar/page";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/authContext";
import UsuarioActualizar from "./actualizar/page";
import Banner from "@/app/components/banner/Banner";
import { GridCloseIcon, GridToolbar } from "@mui/x-data-grid";
import DataGrid from "@/app/components/tablas/DataGridRecordado";
import useEstadoRecordado from "@/app/hooks/useEstadoRecordado";
import { useCallback, useEffect, useState, useRef } from "react";
import {
  Box,
  Button,
  IconButton,
  InputAdornment,
  LinearProgress,
  Modal,
  TextField,
  useMediaQuery,
} from "@mui/material";
import { modeloSeleccion, idsSeleccion } from "@/app/utils/seleccionGrid";
import PersonAddIcon from "@mui/icons-material/PersonAdd";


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


export function conexion() {
  Swal.fire({
    title: "❌ Error al cargar los datos",
    text: "Por favor, revise su conexión e intente nuevamente.",
    icon: "error",
    button: "Aceptar",
  });
}

function Usuarios() {
  const router = useRouter();
  const { auth } = useAuth();
  const handleOpen = () => setOpen(true);
  const [open, setOpen] = useState(false);

  const handleClose = (registrado) => {
    setOpen(false);
    if (registrado) {
      conseguirUsuarios();
    }
  };

  const [openA, setOpenA] = useState(false);
  const [usuario, setUsuario] = useState([]);
  const [usuarios, setUsuarios] = useState([]);
  const [busqueda, setBusqueda] = useEstadoRecordado("busqueda", []);
  const [authLoading, setAuthLoading] = useState();
  const [tablaUsuario, setTablaUsuario] = useState([]);
  const [selectedRows, setSelectedRows] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState(false);
  const isSmallScreen = useMediaQuery("(max-width : 600px)");
  const inputRef = useRef(null);

  useEffect(() => {
    conseguirUsuarios();
  }, []);

  const handleEditar = (row) => {
    const resultadosFiltrados = tablaUsuario.filter(
      (e) => e.IdPer === row.IdPer
    );
    setUsuario(resultadosFiltrados);
    setSelectedRows([row.IdPer]);
    setOpenA(true);
  };

  const handleCloseA = (actualizado) => {
    setUsuario([]);
    setOpenA(false);
    setSelectedRows([]);

    if (actualizado) {
      conseguirUsuarios();
    }
  };

  const handleChange = (e) => {
    e.preventDefault();
    setBusqueda(e.target.value);
    filtrar(e.target.value);
  };

  useEffect(() => {
    if (!cargando && inputRef.current) {
      inputRef.current.focus();
    }
  }, [cargando]);

  const handleClear = () => {
    setBusqueda("");
    filtrar("");
    inputRef.current.focus();
  };

  const conseguirUsuarios = async () => {
    try {
      setCargando(true);
      const response = await fetch("/api/usuarios/listar", {
        method: "GET",
        headers: { "Content-Type": "application/json" },
      });
      if (!response.ok) throw new Error("Error en respuesta del servidor");

      const datos = await response.json();
      if (datos) {
        setCargando(false);
        setUsuarios(datos);
        setTablaUsuario(datos);
        setErrorCarga(false);
      }
    } catch (error) {
      console.error("❌ Error al cargar datos iniciales:", error);
      setErrorCarga(true);
      Swal.fire({
        title: "❌ Error al cargar los datos",
        text: "Por favor, revise su conexión e intente nuevamente.",
        icon: "error",
        confirmButtonColor: "#00796b",
        focusConfirm: true,
      });
    } finally {
      setCargando(false);
    }
  };

  const filtrar = (terminoBusqueda) => {
    const palabras = quitarTildes(terminoBusqueda.toLowerCase())
      .split(" ")
      .filter(Boolean);

    const resultadosBusqueda = tablaUsuario.filter((elemento) => {
      const texto = quitarTildes(
        Object.values(elemento)
          .map((value) => (value ? value.toString().toLowerCase() : ""))
          .join(" ")
      );

      return palabras.every((palabra) => texto.includes(palabra));
    });

    setUsuarios(resultadosBusqueda);
  };

  const quitarTildes = (texto) =>
    texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "");

  const handleSelection = useCallback((selectionModel) => {
    setSelectedRows(selectionModel);
  }, []);

  const columns = [
    { field: "PER_Nom", headerName: "NOMBRE", width: 380 },
    { field: "PER_Usuario", headerName: "USUARIO", width: 180 },
    { field: "IdDiv", headerName: "ID DIVISIÓN", width: 200, type: "number" },
    {
      field: "PERAUTOPED",
      headerName: "AUTO PEDIDOS",
      width: 280,
      type: "number",
    },
    { field: "CODVEND", headerName: "CÓDIGO VENDEDOR", width: 200 },
    { field: "PREFIJO", headerName: "PREFIJO", width: 180 },
    {
      field: "CONSECUTIVOPED",
      headerName: "CONSECUTIVO PEDIDOS",
      width: 230,
      type: "number",
    },
    {
      field: "acciones",
      headerName: "ACCIONES",
      width: 150,
      sortable: false,
      filterable: false,
      disableColumnMenu: true,
      headerAlign: "center",
      align: "center",
      renderCell: (params) => (
        <IconButton
          color="primary"
          aria-label="editar usuario"
          title="Editar usuario"
          onClick={(e) => {
            e.stopPropagation();
            handleEditar(params.row);
          }}
        >
          <EditIcon />
        </IconButton>
      ),
    },
  ];

  useEffect(() => {
    if (auth === undefined) return;
    setAuthLoading(false);
    if (auth && auth.IdDiv !== 8) {
      Swal.fire({
        title: "No Autorizado.",
        text: "¡Usted no tiene autorización para visualizar esta página!",
        icon: "info",
      });
      router.push("/start");
    }
  }, [auth, router]);

  if (authLoading) {
    return (
      <Box sx={{ width: "100%" }}>
        <LinearProgress />
      </Box>
    );
  }

  if (!auth || auth.IdDiv !== 8) {
    return null;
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
              <Registro onClose={handleClose} />
            </Box>
          </Modal>

          <Modal
            open={openA}
            onClose={() => handleCloseA(false)}
          >
            <Box sx={style}>
              <UsuarioActualizar
                usuario={usuario}
                onClose={handleCloseA}
              />
            </Box>
          </Modal>

          {/* 🔥 CAMBIO 1 */}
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
            <Grid2
              container
              spacing={2}
              sx={{
                alignItems: "center",
                justifyContent: "space-between",
                mb: 2,
                width: "100%"
              }}>
              <Grid2 sx={{ flexGrow: 1 }}>
                <h2 style={{ margin: 0, overflow: "hidden" }}>
                  <strong>USUARIOS</strong>
                </h2>
              </Grid2>

              <Grid2 sx={{ flexGrow: 1 }}>
                <Grid2
                  container
                  spacing={2}
                  sx={{
                    justifyContent: "flex-end"
                  }}
                >
                  <Grid2>
                    <Button
                      title="Crear nuevo usuario"
                      variant="contained"
                      startIcon={<PersonAddIcon />}
                      onClick={handleOpen}
                      sx={{ whiteSpace: "normal", wordBreak: "break-word" }}
                    >
                      Nuevo Usuario
                    </Button>
                  </Grid2>
                </Grid2>
              </Grid2>

              <Grid2 sx={{ flexGrow: 1 }}>
                <TextField
                  label="Buscar..."
                  value={busqueda}
                  onChange={handleChange}
                  variant="outlined"
                  fullWidth
                  autoFocus
                  disabled={cargando}
                  inputRef={inputRef}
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
              </Grid2>
            </Grid2>

            {/* 🔥 CAMBIO 2 */}
            <Grid2
              sx={{
                flexGrow: 1,
                width: "100%",
                display: "flex",
              }}
            >
              {/* 🔥 CAMBIO 3 */}
              <Box
                sx={{
                  flexGrow: 1,
                  width: "100%",
                  height: "100%",
                  minHeight: 0,
                }}
              >
                <DataGrid
                  rows={usuarios}
                  columns={columns}
                  loading={cargando}
                  disableRowSelectionOnClick
                  initialState={{
                    pagination: { paginationModel: { page: 0, pageSize: 12 } },
                  }}
                  pageSizeOptions={[12, 20, 30]}
                  getRowId={(row) => row.IdPer}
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
                    height: "100%",
                    "& .MuiDataGrid-columnHeaderTitle": {
                      fontWeight: "bold",
                    },
                  }}
                  showToolbar />
              </Box>
            </Grid2>
          </Grid2>
        </Box>
      </Box>
    </>
  );
}

export default Usuarios;
