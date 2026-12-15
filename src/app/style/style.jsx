"use client";

import { createTheme } from "@mui/material";
import { esES as esESMaterial } from "@mui/material/locale";
import { esES as esESTablas } from "@mui/x-data-grid/locales";

const baseTheme = createTheme({
  breakpoints: {
    values: {
      xs: 0,
      sm: 600,
      md: 900,
      lg: 1200,
      xl: 1536,
    },
  },
  palette: {
    primary: {
      main: "#00796b",
    },
    secondary: {
      main: "#9bddcd",
    },
    // Botones de PDF: color="pdf"
    pdf: {
      main: "#c62828",
      light: "#e05252",
      dark: "#9b1c1c",
      contrastText: "#ffffff",
    },
    // Botones de apoyo (Actualizar, Volver, Cancelar): color="neutro"
    neutro: {
      main: "#37474f",
      light: "#5f6f78",
      dark: "#263238",
      contrastText: "#ffffff",
    },
    text: {
      primary: "#000000",
      secondary: "#555555", // Un color gris oscuro para texto secundario
      tertiary: "#fa0000", // Un ejemplo de un nuevo color 'tertiary'
      info: "#0549f5", // Otro ejemplo: un color 'info' azul
    },
    background: {
      default: "#ffffff",
    },
  },
  components: {
    // Botones rellenos planos, sin sombra
    MuiButton: { defaultProps: { disableElevation: true } },
  },
  typography: {
    fontFamily: "Sora",
  },
  fontSize: 25,
},
// Textos en español para todos los componentes y tablas (paginación,
// "filas seleccionadas", filtros, columnas...), sin repetir localeText
// en cada DataGrid.
esESMaterial,
esESTablas);

export default baseTheme;

/* https://fonts.google.com/specimen/Sora?query=sora */
