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
    // Botones de PDF: rojo clarito con letra roja, color="pdf"
    pdf: {
      main: "#fbe3e3",
      light: "#fdf1f1",
      dark: "#f5cccc",
      contrastText: "#b3261e",
    },
    // Excel: verde clarito, para que no se confunda con el botón principal
    // cuando van juntos, color="excel"
    excel: {
      main: "#d9f0df",
      light: "#ecf8ef",
      dark: "#bfe4c9",
      contrastText: "#1b6e3c",
    },
    // Segunda acción al lado de una verde (Cliente, Cotización, Nueva guía):
    // color="azul"
    azul: {
      main: "#dfebf8",
      light: "#eff5fc",
      dark: "#c6dcf2",
      contrastText: "#1d4f82",
    },
    // Botón fuerte en azul oscuro (Cliente en Crear Cotización): color="azulFuerte"
    azulFuerte: {
      main: "#1d4f82",
      light: "#3f6f9f",
      dark: "#153b62",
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
    // Tablas: al ordenar por una columna aparece la flechita junto al título.
    // Se hace más angosta (y la columna ordenada usa menos margen) para que
    // el título no se corte en las columnas angostas.
    MuiDataGrid: {
      styleOverrides: {
        root: {
          "& .MuiDataGrid-columnHeader--sorted": { paddingLeft: 4, paddingRight: 4 },
          "& .MuiDataGrid-columnHeader--sorted .MuiDataGrid-iconButtonContainer": {
            marginLeft: 0,
          },
          "& .MuiDataGrid-columnHeader--sorted .MuiDataGrid-sortButton": {
            padding: 0,
            width: 16,
            height: 16,
            marginLeft: 1,
          },
          "& .MuiDataGrid-columnHeader--sorted .MuiDataGrid-sortIcon": { fontSize: 16 },
        },
      },
    },
    // Botones rellenos: planos, redondeados y sin mayúsculas. Lo principal va
    // en verde fuerte; PDF, cerrar y anular en rojo clarito; el resto en gris oscuro
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: {
        root: {
          variants: [
            {
              props: { variant: "contained" },
              style: {
                textTransform: "none",
                fontWeight: 600,
                letterSpacing: 0,
                borderRadius: 10,
              },
            },
            {
              // El rojo de "error" se deja fuerte para textos y campos
              props: ({ ownerState }) =>
                ownerState.variant === "contained" && ownerState.color === "error",
              style: {
                backgroundColor: "#fbe3e3",
                color: "#b3261e",
                "&:hover": { backgroundColor: "#f5cccc" },
              },
            },
          ],
        },
      },
    },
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
