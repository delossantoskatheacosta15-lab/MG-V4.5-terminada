"use client";

import Link from "next/link";
import Navbar from "./Navbar";
import Swal from "sweetalert2";
import { useState } from "react";
import { Sora } from "next/font/google";
import HomeIcon from "@mui/icons-material/Home";
import { useAuth } from "@/context/authContext";
import PersonIcon from "@mui/icons-material/Person";
import LogoutIcon from "@mui/icons-material/Logout";
import WidgetsOutlinedIcon from "@mui/icons-material/WidgetsOutlined";
import {
  AccountCircle,
  ShoppingBag,
  Assignment,
  Person,
  ReceiptLong,
  Storefront,
  ListAlt,
  RequestQuote,
  Assessment,
} from "@mui/icons-material";
import WalletOutlinedIcon from "@mui/icons-material/WalletOutlined";
import GuiasModal from "../modals/GuiasModal";

import {
  AppBar,
  Box,
  Button,
  CssBaseline,
  IconButton,
  Menu,
  MenuItem,
  Toolbar,
  Tooltip,
  Typography,
} from "@mui/material";

const sora = Sora({
  subsets: ["latin"],
  weight: ["100", "200", "300", "400", "500", "600", "700", "800"],
});

const Banner = () => {
  const { auth, logout } = useAuth();
  const [mobileMenuAnchor, setMobileMenuAnchor] = useState(null);
  const [productosAnchor, setProductosAnchor] = useState(null);
  const [openProcesos, setOpenProcesos] = useState(false);

  const handleOpenNavMenu = (event) => {
    setMobileMenuAnchor(event.currentTarget);
  };

  const handleCloseNavMenu = () => {
    setMobileMenuAnchor(null);
  };

  const handleClickProductos = (event) => {
    setProductosAnchor(event.currentTarget);
  };

  const handleCloseProductos = () => {
    setProductosAnchor(null);
  };

  const cerrarSesion = () => {
    Swal.fire({
      title: "¿Quieres terminar la Sesión?",
      icon: "question",
      showCancelButton: true,
      confirmButtonColor: "#00796b",
      cancelButtonColor: "#d32f2f",
      confirmButtonText: "Aceptar",
      cancelButtonText: "Cancelar",
    }).then((result) => {
      if (result.isConfirmed) {
        logout();
      }
    });
  };

  const page = [
    {
      title: "USUARIOS",
      url: "/start/usuarios/",
      icon: <AccountCircle />,
    },
    {
      title: "CLIENTES",
      url: "/start/clientes/",
      icon: <Person />,
    },
    //{
      //title: "REPORTES",
      //url: "/start/dashboard/",
      //icon: <Assessment />,
    //},
    {
      title: "COTIZACIONES",
      url: "/start/cotizaciones/",
      icon: <RequestQuote />,
    },
    {
      title: "PEDIDOS",
      url: "/start/pedidos/",
      icon: <Assignment />,
    },
    {
      title: "PRODUCTOS",
      icon: <ShoppingBag />,
      onClick: handleClickProductos,
    },
    {
      title: "AUTORIZAR",
      url: "/start/Cartera/",
      icon: <WalletOutlinedIcon />,
    },
    {
      title: "FACTURAS",
      url: "/start/facturas/",
      icon: <ReceiptLong />,
    },
    {
      title: "INFORMES Y PROCESOS ",
      onClick: () => setOpenProcesos(true),
      icon: <ReceiptLong />,
    },

    //Esta es la conexion que envia hacia caja, por el momento se oculta ya que no se usa
    //y aun no es momento de su desarrollo, no usar a menos de ser una instruccion directa.

    // {
    //   title: "CAJA",
    //   url: "/start/pedidos/pedidosCaja/",
    //   icon: <Storefront />,
    // },
  ];

  return (
    <>
      <CssBaseline />
      <Box sx={{ flexGrow: 1 }}>
        <AppBar
          position="static"
          sx={{ bgcolor: "#262626" }}
        >
          <Toolbar
            sx={{
              flexWrap: { xs: "wrap", md: "wrap" },
              overflowX: "hidden",
            }}
          >
            <IconButton
              color="inherit"
              onClick={handleOpenNavMenu}
              sx={{ display: { xs: "flex", md: "none" } }}
            >
              <WidgetsOutlinedIcon />
            </IconButton>

            <Box sx={{ display: { xs: "none", md: "flex" } }}>
              {page.map((link) => (
                <Button
                  sx={{ fontSize: "15px" }}
                  color="inherit"
                  size="large"
                  key={link.title}
                  component={Link}
                  href={link.url || "#"}
                  onClick={link.onClick}
                >
                  {link.title}
                </Button>
              ))}
            </Box>

            <Typography
              variant="h6"
              sx={{ flexGrow: 1 }}
            />

            <Button
              title="Ir al Inicio"
              aria-label="Ir al Inicio"
              component={Link}
              href="/start"
              color="inherit"
            >
              <HomeIcon fontSize="large" />
            </Button>

            <Button
              className={sora.className}
              color="inherit"
              sx={{ fontSize: "15px" }}
            >
              <PersonIcon fontSize="large" />
              {auth?.PER_Nom}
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

        {/* Menú PRODUCTOS */}
        <Menu
          id="menu-productos"
          anchorEl={productosAnchor}
          open={Boolean(productosAnchor)}
          onClose={handleCloseProductos}
          slotProps={{
            list: { "aria-labelledby": "productos-button" }
          }}
        >
          <MenuItem
            onClick={handleCloseProductos}
            component={Link}
            href="/start/buscarProd/"
          >
            Buscar por Código/Referencia
          </MenuItem>
          <MenuItem
            onClick={handleCloseProductos}
            component={Link}
            href="/start/productosMG/"
          >
            Lista de Todos Los Productos
          </MenuItem>
          <MenuItem
            onClick={handleCloseProductos}
            component={Link}
            href="/start/ProductosBodega/"
          >
            Lista de Productos Por Bodega
          </MenuItem>
        </Menu>

        <Tooltip title="Guías de Usuario"></Tooltip>

        {/* Menú Móvil */}
        <Menu
          id="menu-mobile"
          anchorEl={mobileMenuAnchor}
          open={Boolean(mobileMenuAnchor)}
          onClose={handleCloseNavMenu}
          sx={{ display: { xs: "block", md: "none" } }}
          slotProps={{
            list: { "aria-labelledby": "menu-mobile-button" }
          }}
        >
          <Navbar page={page} />
        </Menu>
      </Box>
      <GuiasModal
        open={openProcesos}
        onClose={() => setOpenProcesos(false)}
      />
    </>
  );
};

export default Banner;
