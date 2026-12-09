"use client";

import Box from "@mui/material/Box";
import { Conexion } from "@/conexion";
import Grid2 from "@mui/material/Grid";
import Button from "@mui/material/Button";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/authContext";
import Banner from "@/app/components/banner/Banner";
import { useCallback, useEffect, useState, useRef } from "react";
import { GridToolbar } from "@mui/x-data-grid";
import DataGrid from "@/app/components/tablas/DataGridRecordado";
import { esES } from "@mui/x-data-grid/locales";
import {
  IconButton,
  InputAdornment,
  TextField,
  CircularProgress,
  Typography,
  Paper,
} from "@mui/material";
import Swal from "sweetalert2";
import ClearIcon from "@mui/icons-material/Clear";
import CachedIcon from "@mui/icons-material/Cached";
import HighlightOffIcon from "@mui/icons-material/HighlightOff";

const COLORS = {
  primary: "#d32f2f",
  primaryDark: "#b71c1c",
  lightGrey: "#f5f5f5",
  borderGrey: "#e0e0e0",
  textDark: "#000",
  textLight: "#424242",
};

const columns = [
  { field: "CLIENTE", headerName: "NIT", width: 160 },
  { field: "NOMBREALIAS", headerName: "NOMBRE", width: 720 },
  { field: "DIRECCION", headerName: "DIRECCIÓN", width: 300 },
  { field: "TELEFONO1", headerName: "TELEFONO", width: 190 },
  { field: "NOMVENDEDOR", headerName: "VENDEDOR", width: 200 },
  {
    field: "SALDO",
    headerName: "CARTERA",
    type: "number",
    width: 150,
    valueFormatter: (value) => {
      const precioRedondeado = Number(value).toFixed(0);
      return `${parseFloat(precioRedondeado).toLocaleString("es-CO", { useGrouping: "always" })}`;
    },
    align: "right",
  },
];

const Toolbar = ({
  busqueda,
  setBusqueda,
  cargando,
  onActualizar,
  onCerrar,
  isMobile,
}) => {
  const inputRef = useRef(null);

  const handleClear = () => {
    setBusqueda("");
    inputRef.current?.focus();
  };

  return (
    <Paper
      elevation={2}
      sx={{
        mb: 3,
        p: { xs: 1.5, sm: 2 },
        backgroundColor: "#ffffff",
        borderRadius: 2,
        boxShadow: 1,
      }}
    >
      <Grid2
        container
        spacing={2}
        sx={{
          alignItems: "center",
          gap: { xs: 1.5, sm: 2 }
        }}>
        {/* Buscador */}
        <Grid2 size={{ xs: 12, sm: 6, md: 8 }}>
          <TextField
            placeholder={
              isMobile ? "Buscar cliente..." : "Buscar por NIT o Nombre..."
            }
            variant="outlined"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            size="small"
            autoFocus
            inputRef={inputRef}
            fullWidth
            slotProps={{
              input: {
                sx: {
                  fontSize: { xs: "0.875rem", sm: "1rem" },
                  pr: busqueda ? "30px" : "14px",
                  borderRadius: 2,
                  "&:focus-within": {
                    boxShadow: `0 0 0 2px ${COLORS.primary}33`,
                    borderColor: COLORS.primary,
                  },
                },
                endAdornment: busqueda && (
                  <InputAdornment position="end">
                    <IconButton
                      onClick={handleClear}
                      edge="end"
                      size="small"
                      sx={{ p: 0.5 }}
                    >
                      <ClearIcon sx={{ fontSize: "1.1rem" }} />
                    </IconButton>
                  </InputAdornment>
                ),
              }
            }}
          />
        </Grid2>

        {/* Botones de acción */}
        <Grid2 size={{ xs: 12, sm: 6, md: 4 }}>
          <Box
            sx={{
              display: "flex",
              gap: 1.5,
              justifyContent: "flex-end",
            }}
          >
            {isMobile ? (
              <IconButton
                onClick={onActualizar}
                size="small"
                sx={{
                  backgroundColor: COLORS.primary,
                  color: "#fff",
                  "&:hover": { backgroundColor: COLORS.primaryDark },
                  width: 36,
                  height: 36,
                }}
              >
                <CachedIcon fontSize="small" />
              </IconButton>
            ) : (
              <Button
                variant="outlined"
                size="medium"
                onClick={onActualizar}
                startIcon={<CachedIcon />}
                disabled={cargando}
                sx={{
                  color: COLORS.primary,
                  borderColor: COLORS.primary,
                  px: 2,
                  fontSize: "0.875rem",
                  "&:hover": {
                    backgroundColor: `${COLORS.primary}22`,
                    borderColor: COLORS.primaryDark,
                    color: COLORS.primaryDark,
                  },
                }}
              >
                {cargando ? (
                  <CircularProgress size={20} color="inherit" />
                ) : (
                  "Limpiar"
                )}
              </Button>
            )}

            <IconButton
              onClick={onCerrar}
              size={isMobile ? "small" : "medium"}
              sx={{
                backgroundColor: COLORS.lightGrey,
                color: COLORS.textDark,
                width: isMobile ? 36 : 40,
                height: isMobile ? 36 : 40,
                "&:hover": { backgroundColor: "#e0e0e0" },
              }}
            >
              <HighlightOffIcon fontSize={isMobile ? "small" : "medium"} />
            </IconButton>
          </Box>
        </Grid2>
      </Grid2>
    </Paper>
  );
};

const Clientes = () => {
  const router = useRouter();
  const { setCliente } = useAuth();
  const [busqueda, setBusqueda] = useState("");
  const [cargando, setCargando] = useState(false);
  const [errorCarga, setErrorCarga] = useState(false);
  const [clientes, setClientes] = useState([]);
  const [totalClientes, setTotalClientes] = useState(0);
  const [paginationModel, setPaginationModel] = useState({
    page: 0,
    pageSize: 12,
  });
  const timeoutRef = useRef(null);
  const paginationChangeTimeoutRef = useRef(null);
  const requestIdRef = useRef(0);
  const mountedRef = useRef(false);
  const restaurandoBusquedaRef = useRef(false);
  const busquedaAnteriorRef = useRef(busqueda);

  const isMobile = false;

  const buscarClientes = useCallback(async (searchTerm, page, pageSize) => {
    if (!searchTerm || !searchTerm.trim()) {
      setClientes([]);
      setTotalClientes(0);
      setCargando(false);
      return;
    }

    const requestId = ++requestIdRef.current;
    setCargando(true);
    setErrorCarga(false);

    try {
      const skip = page * pageSize;

      let url = `${Conexion.url}/clientes/listar/paginacion?skip=${skip}&limit=${pageSize}`;

      url += `&search=${encodeURIComponent(searchTerm.trim())}`;

      const response = await fetch(url, {
        method: "GET",
        headers: { "Content-Type": "application/json" },
      });

      if (!response.ok) throw new Error(`Error HTTP: ${response.status}`);

      const result = await response.json();

      if (requestId !== requestIdRef.current) return;

      let data = [];
      let total = 0;

      if (Array.isArray(result)) {
        data = result;
        total = result.length;
      } else if (result.data && Array.isArray(result.data)) {
        data = result.data;
        total = result.total || result.data.length;
      } else {
        data = result.data || result;
        total = result.total || (Array.isArray(data) ? data.length : 0);
      }

      const rows = Array.isArray(data) ? data : [];
      const totalRows = Number.isFinite(Number(total))
        ? Math.max(0, Number(total))
        : rows.length;

      setClientes(rows);
      setTotalClientes(totalRows);

      const lastPage = Math.max(0, Math.ceil(totalRows / pageSize) - 1);
      if (page > lastPage) {
        setPaginationModel((prev) =>
          prev.page === page ? { ...prev, page: lastPage } : prev,
        );
      }
    } catch (error) {
      if (requestId !== requestIdRef.current) return;

      console.error("Error al buscar clientes:", error);
      setErrorCarga(true);
      setClientes([]);
      setTotalClientes(0);

      if (searchTerm && searchTerm.trim()) {
        Swal.fire({
          title: "Error al buscar clientes",
          text: "Por favor, revise su conexión e intente nuevamente.",
          icon: "error",
          confirmButtonColor: "#808080",
          focusConfirm: true,
        });
      }
    } finally {
      if (requestId === requestIdRef.current) setCargando(false);
    }
  }, []);

  useEffect(() => {
    try {
      const estadoGuardado = sessionStorage.getItem("clientesEstadoBusqueda");
      if (!estadoGuardado) return;

      sessionStorage.removeItem("clientesEstadoBusqueda");

      const {
        busqueda: busquedaGuardada,
        paginationModel: paginacionGuardada,
        totalClientes: totalGuardado,
      } = JSON.parse(estadoGuardado);

      if (
        typeof busquedaGuardada === "string" &&
        Number.isInteger(paginacionGuardada?.page) &&
        Number.isInteger(paginacionGuardada?.pageSize) &&
        paginacionGuardada.page >= 0 &&
        paginacionGuardada.pageSize > 0 &&
        Number.isInteger(totalGuardado) &&
        totalGuardado >= 0
      ) {
        const ultimaPagina = Math.max(
          0,
          Math.ceil(totalGuardado / paginacionGuardada.pageSize) - 1,
        );
        restaurandoBusquedaRef.current = true;
        setBusqueda(busquedaGuardada);
        setPaginationModel({
          ...paginacionGuardada,
          page: Math.min(paginacionGuardada.page, ultimaPagina),
        });
        setTotalClientes(totalGuardado);
      }
    } catch {
      // Si el estado guardado no se puede leer, se inicia una búsqueda nueva.
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      requestIdRef.current += 1;
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      if (paginationChangeTimeoutRef.current) {
        clearTimeout(paginationChangeTimeoutRef.current);
      }
    };
  }, []);

  const handlePaginationModelChange = useCallback((model) => {
    // MUI puede notificar el modelo inicial dentro de su propio montaje.
    // Diferir la actualización evita cambiar el estado del padre durante ese render.
    if (paginationChangeTimeoutRef.current) {
      clearTimeout(paginationChangeTimeoutRef.current);
    }
    paginationChangeTimeoutRef.current = setTimeout(() => {
      if (!mountedRef.current) return;
      setPaginationModel((prev) =>
        prev.page === model.page && prev.pageSize === model.pageSize
          ? prev
          : model,
      );
    }, 0);
  }, []);

  useEffect(() => {
    const cambioBusqueda = busquedaAnteriorRef.current !== busqueda;
    busquedaAnteriorRef.current = busqueda;
    requestIdRef.current += 1;
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }

    if (!busqueda.trim()) {
      setClientes([]);
      setTotalClientes(0);
      setCargando(false);
      return;
    }

    const restaurandoBusqueda = restaurandoBusquedaRef.current;
    restaurandoBusquedaRef.current = false;

    if (cambioBusqueda && !restaurandoBusqueda && paginationModel.page !== 0) {
      setPaginationModel((prev) => ({ ...prev, page: 0 }));
    }

    const paginaConsulta =
      cambioBusqueda && !restaurandoBusqueda ? 0 : paginationModel.page;

    timeoutRef.current = setTimeout(() => {
      buscarClientes(
        busqueda,
        paginaConsulta,
        paginationModel.pageSize,
      );
    }, 500);

    return () => {
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, [
    busqueda,
    paginationModel.page,
    paginationModel.pageSize,
    buscarClientes,
  ]);

  const handleRowClick = useCallback(
    ({ row }) => {
      if (!row) return;

      sessionStorage.setItem(
        "clientesEstadoBusqueda",
        JSON.stringify({ busqueda, paginationModel, totalClientes }),
      );
      localStorage.setItem("clienteTemp", JSON.stringify([row]));
      router.replace("/start/clientes/clientesTemp/");
    },
    [router, busqueda, paginationModel, totalClientes],
  );

  const handleActualizar = () => {
    setBusqueda("");
    setClientes([]);
    setTotalClientes(0);
    setPaginationModel({ page: 0, pageSize: 12 });
    setErrorCarga(false);
  };

  const handleCerrar = () => {
    router.push("/start");
  };

  const getNoRowsMessage = () => {
    if (cargando) {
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
          <CircularProgress size={40} />
          <Typography variant="h6" sx={{ color: "#1976d2" }}>
            Buscando clientes...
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
            flexDirection: "column",
            gap: 1,
          }}
        >
          <Typography variant="h6" sx={{ color: "#d32f2f" }}>
            Error de conexión
          </Typography>
          <Typography variant="body2" sx={{ color: "#666" }}>
            No se pudieron cargar los datos. Verifique su conexión.
          </Typography>
        </Box>
      );
    }
    if (busqueda.trim() === "") {
      return (
        <Box
          sx={{
            height: "400px",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexDirection: "column",
            gap: 2,
            color: "#666",
          }}
        >
          <Typography variant="h6" sx={{ color: "#666" }}>
            Comienza a escribir para buscar clientes
          </Typography>
          <Typography variant="body2" sx={{ color: "#999" }}>
            Busca por NIT o Nombre del cliente
          </Typography>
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
          flexDirection: "column",
          gap: 1,
        }}
      >
        <Typography variant="h6" sx={{ color: "#d32f2f", fontWeight: "bold" }}>
          No se encontraron resultados
        </Typography>
        <Typography variant="body2" sx={{ color: "#666" }}>
          No hay clientes que coincidan con &quot;{busqueda}&quot;
        </Typography>
      </Box>
    );
  };

  return (
    <>
      <Banner />

      <Box className="container">
        <Box>
          <Paper
            elevation={3}
            sx={{
              backgroundColor: "#ffffff",
              padding: { xs: 1.5, sm: 2.5 },
              borderRadius: 2,
              marginTop: 2,
              overflow: "hidden",
              boxShadow: 2,
            }}
          >
            <Toolbar
              busqueda={busqueda}
              setBusqueda={setBusqueda}
              cargando={cargando}
              onActualizar={handleActualizar}
              onCerrar={handleCerrar}
              isMobile={isMobile}
            />
            <Box
              sx={{
                height: { xs: 450, sm: "auto", md: "auto" },
                width: "100%",
                mb: 2,
                overflow: "visible",
              }}
            >
              <DataGrid
                rows={clientes}
                columns={columns}
                localeText={esES.components.MuiDataGrid.defaultProps.localeText}
                loading={cargando}
                getRowId={(row) => row.CLIENTE}
                rowCount={totalClientes}
                paginationMode="server"
                paginationModel={paginationModel}
                onPaginationModelChange={handlePaginationModelChange}
                pageSizeOptions={[12, 20, 30, 50, 100]}
                onRowClick={handleRowClick}
                sx={{
                  "& .MuiDataGrid-columnHeaderTitle": {
                    fontWeight: "bold",
                    fontSize: { xs: "0.7rem", sm: "0.75rem", md: "0.8rem" },
                  },
                  "& .MuiDataGrid-columnHeaders": {
                    backgroundColor: COLORS.lightGrey,
                    minHeight: "48px !important",
                    borderBottom: `2px solid ${COLORS.borderGrey}`,
                  },
                  "& .MuiDataGrid-cell": {
                    fontSize: { xs: "0.7rem", sm: "0.75rem", md: "0.8rem" },
                    padding: "4px 8px",
                  },
                  "& .MuiDataGrid-row": {
                    transition: "background-color 0.2s ease",
                    "&:hover": {
                      backgroundColor: COLORS.lightGrey,
                      cursor: "pointer",
                      borderLeft: `3px solid ${COLORS.primary}`,
                    },
                  },
                  "& .MuiDataGrid-row:nth-of-type(odd)": {
                    backgroundColor: "#fafafa",
                  },
                  "& .MuiDataGrid-virtualScroller": {
                    overflow: "visible",
                  },
                  border: `1px solid ${COLORS.borderGrey}`,
                  borderRadius: 2,
                }}
                slots={{
                  toolbar: GridToolbar,
                  noRowsOverlay: () => getNoRowsMessage(),
                }}
                autoHeight
                disableVirtualization={true}
                showToolbar />
            </Box>
          </Paper>
        </Box>
      </Box>
    </>
  );
};

export default Clientes;
