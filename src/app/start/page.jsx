"use client";

import Link from "next/link";
import Swal from "sweetalert2";
import { useState } from "react";
import { Sora } from "next/font/google";
import {
  AppBar,
  Box,
  Button,
  CardActions,
  CardContent,
  List,
  ListItem,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Paper,
  Toolbar,
  Typography,
  useMediaQuery,
  useTheme,
} from "@mui/material";
import {
  AccountCircle,
  ShoppingBag,
  Assignment,
  Person,
  ReceiptLong,
  Storefront,
  ListAlt,
  Home as HomeIcon,
  Logout as LogoutIcon,
  RequestQuote,
  Assessment,
} from "@mui/icons-material";
import SummarizeOutlinedIcon from "@mui/icons-material/SummarizeOutlined";
import { useAuth } from "@/context/authContext";
import Image from "next/image";
import GuiasModal from "../components/modals/GuiasModal";
import WalletOutlinedIcon from "@mui/icons-material/WalletOutlined";
import { useSearchParams } from "next/navigation";
import { useEffect } from "react";

const sora = Sora({
  subsets: ["latin"],
  weight: ["100", "200", "300", "400", "500", "600", "700", "800"],
});

const Inicio = () => {
  const { auth, logout } = useAuth();
  const [anchorProductos, setAnchorProductos] = useState(null);
  const [anchorProcesos, setAnchorProcesos] = useState(null);
  const [openGuiasModal, setOpenGuiasModal] = useState(false); // Estado para el modal

  const theme = useTheme();
  const isSmallScreen = useMediaQuery(theme.breakpoints.down("sm"));

  const handleMenuOpen = (setAnchor) => (event) =>
    setAnchor(event.currentTarget);
  const handleMenuClose = (setAnchor) => () => setAnchor(null);

  // Funciones para abrir/cerrar el modal
  const handleOpenGuiasModal = () => {
    setOpenGuiasModal(true);
  };

  const handleCloseGuiasModal = () => {
    setOpenGuiasModal(false);
  };

  const cerrarSesion = () => {
    Swal.fire({
      title: "¿Quieres terminar la Sesión?",
      icon: "question",
      showCancelButton: true,
      confirmButtonColor: "#1976d2",
      cancelButtonColor: "#d32f2f",
      confirmButtonText: "Aceptar",
      cancelButtonText: "Cancelar",
      focusCancel: true,
    }).then((result) => {
      if (result.isConfirmed) logout();
    });
  };

  const searchParams = useSearchParams();

  useEffect(() => {
    const abrirModal = searchParams.get("abrirModal");
    if (abrirModal === "guias") {
      setOpenGuiasModal(true);
      // Opcional: limpiar el parámetro para que no se vuelva a abrir al recargar
      const params = new URLSearchParams(searchParams.toString());
      params.delete("abrirModal");
      window.history.replaceState(
        {},
        "",
        `${window.location.pathname}?${params}`
      );
    }
  }, [searchParams]);

  const menuItems = [
    { title: "USUARIOS", url: "./usuarios/", icon: <AccountCircle /> },
    { title: "CLIENTES", url: "./clientes/", icon: <Person /> },
    //{ title: "REPORTES", url: "./dashboard", icon: <Assessment /> },
    { title: "COTIZACIONES", url: "./cotizaciones/", icon: <RequestQuote /> },
    { title: "PEDIDOS", url: "./pedidos/", icon: <Assignment /> },
    {
      title: "PRODUCTOS",
      icon: <ShoppingBag />,
      onClick: handleMenuOpen(setAnchorProductos),
    },
    { title: "AUTORIZAR", url: "./Cartera/", icon: <WalletOutlinedIcon /> },
    { title: "FACTURAS", url: "./facturas/", icon: <ReceiptLong /> },
    //{ title: "CAJA", url: "./pedidos/pedidosCaja/", icon: <Storefront /> }, aqui se deshabilita caja temporalmente
    // {
    //   title: "PROCESOS CEDI",
    //   icon: <ListAlt />,
    //   onClick: handleMenuOpen(setAnchorProcesos),
    // },
    {
      title: "INFORMES Y PROCESOS",
      icon: <SummarizeOutlinedIcon />,
      onClick: handleOpenGuiasModal, // Abre el modal
    },
  ];

  return (
    <>
      {/* Top Navigation */}
      <AppBar
        position="static"
        sx={{ bgcolor: "#262626" }}
      >
        <Toolbar
          sx={{ flexWrap: { xs: "wrap", md: "nowrap" }, overflowX: "hidden" }}
        >
          <Box sx={{ width: { xs: 80, sm: 100, md: 120 }, m: "10px auto" }}>
            <Box
              sx={{
                position: "relative",
                width: "100%",
                aspectRatio: "3 / 1",
              }}
            >
              <Image
                src="/logo2.png"
                alt="Logo"
                fill
                style={{ objectFit: "contain" }}
              />
            </Box>
          </Box>

          <Box sx={{ flexGrow: 1 }} />

          <Button
            className={sora.className}
            color="inherit"
            sx={{ fontSize: 15 }}
          >
            <Person fontSize="large" /> {auth?.PER_Nom}
          </Button>
          <Button
            title="Cerrar Sesión"
            aria-label="Cerrar Sesión"
            color="inherit"
            onClick={cerrarSesion}
          >
            <LogoutIcon fontSize="large" />
          </Button>
        </Toolbar>
      </AppBar>

      {/* Main Content */}
      <Box
        sx={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          mx: 2,
          my: 4,
          py: 2,
        }}
      >
        <Paper
          sx={{
            width: { xs: "100%", md: "80%", lg: "60%" },
            maxWidth: "1000px",
            mx: "auto",
            p: { xs: 2, md: 4 },
            boxShadow: 4,
          }}
        >
          <Box
            sx={{
              display: "flex",
              flexDirection: { xs: "column", md: "row" },
              gap: { xs: 2, md: 8 },
            }}
          >
            {/* Left Column - User Info */}
            <CardContent
              sx={{
                flex: 1,
                textAlign: "center",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
              }}
            >
              <Box sx={{ width: { xs: 200, sm: 300, md: 350 }, mb: 4 }}>
                <Box
                  sx={{
                    position: "relative",
                    width: "100%",
                    aspectRatio: "1/1",
                  }}
                >
                  <Image
                    src="/logo4.png"
                    alt="Usuario"
                    fill
                    style={{ objectFit: "contain" }}
                    priority
                  />
                </Box>
              </Box>
              <Typography
                className={sora.className}
                variant="h6"
                sx={{ fontSize: "0.9rem" }}
              >
                {auth?.PER_Nom
                  ? auth.PER_Nom.toLowerCase()
                      .split(" ")
                      .map(
                        (word) => word.charAt(0).toUpperCase() + word.slice(1)
                      )
                      .join(" ")
                  : ""}
              </Typography>
            </CardContent>

            {/* Right Column - Navigation */}
            <CardActions
              sx={{
                flex: 1,
                bgcolor: "#e0e0e0",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                width: "100%",
              }}
            >
              <List sx={{ width: "100%" }}>
                {menuItems.map(({ title, url, icon, onClick }) => (
                  <ListItem
                    key={title}
                    disablePadding
                  >
                    <ListItemButton
                      component={url ? Link : "button"}
                      href={url || undefined}
                      onClick={onClick}
                      sx={{
                        width: "100%",
                        px: { xs: 0, sm: 1 },
                        overflow: "hidden",
                        whiteSpace: "normal",
                      }}
                    >
                      <ListItemIcon>{icon}</ListItemIcon>
                      <ListItemText primary={title} />
                    </ListItemButton>
                  </ListItem>
                ))}
              </List>
            </CardActions>
          </Box>
        </Paper>
      </Box>

      {/* PRODUCTOS Dropdown */}
      <Menu
        anchorEl={anchorProductos}
        open={Boolean(anchorProductos)}
        onClose={handleMenuClose(setAnchorProductos)}
        slotProps={{
          list: { "aria-labelledby": "productos-button" }
        }}
      >
        <MenuItem
          component={Link}
          href="./buscarProd/"
          onClick={handleMenuClose(setAnchorProductos)}
        >
          Buscar por Código/Referencia
        </MenuItem>
        <MenuItem
          component={Link}
          href="./productosMG/"
          onClick={handleMenuClose(setAnchorProductos)}
        >
          Lista De Todos Los Productos
        </MenuItem>
        <MenuItem
          component={Link}
          href="./ProductosBodega/"
          onClick={handleMenuClose(setAnchorProductos)}
        >
          Lista De Productos Por Bodega
        </MenuItem>
      </Menu>

      {/* PROCESOS Dropdown */}
      <Menu
        anchorEl={anchorProcesos}
        open={Boolean(anchorProcesos)}
        onClose={handleMenuClose(setAnchorProcesos)}
        slotProps={{
          list: { "aria-labelledby": "procesos-button" }
        }}
      >
        <MenuItem
          component={Link}
          href="/start/procesos/recepcion"
          onClick={handleMenuClose(setAnchorProcesos)}
        >
          Recepción Pedidos
        </MenuItem>
        <MenuItem
          component={Link}
          href="/start/procesos/asignacionPedidos"
          onClick={handleMenuClose(setAnchorProcesos)}
        >
          Asignación Pedidos
        </MenuItem>
        <MenuItem
          component={Link}
          href="/start/procesos/consultarGestion"
          onClick={handleMenuClose(setAnchorProcesos)}
        >
          Consultar Gestión
        </MenuItem>
        <MenuItem
          component={Link}
          href="/start/procesos/seguimiento_pedidos"
          onClick={handleMenuClose(setAnchorProcesos)}
        >
          Seguimiento pedidos
        </MenuItem>
      </Menu>

      {/* Modal de Guías */}
      <GuiasModal
        open={openGuiasModal}
        onClose={handleCloseGuiasModal}
      />
    </>
  );
};

export default Inicio;
