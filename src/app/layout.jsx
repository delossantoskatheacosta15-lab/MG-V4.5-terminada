import "./style/globals.css";
import theme from "./style/style.jsx";
import { Sora } from "next/font/google";
import { AuthProvider } from "@/context/authContext";
import { Box, CssBaseline, ThemeProvider } from "@mui/material";
import { AppRouterCacheProvider } from "@mui/material-nextjs/v16-appRouter";
import Footer from "./components/footer/Footer";
import TituloPestana from "./components/TituloPestana";

const sora = Sora({
  subsets: ["latin"],
  weight: ["100", "200", "300", "400", "500", "600", "700", "800"],
});

export const metadata = {
//   title: "MG-LOCAL",
//   description: "Sistema que reeplaza el sistema de pedidos de la empresa MG",
  // El título de la pestaña lo pone TituloPestana según la pantalla
  description: 'Sistema interno de gestión de pedidos y operaciones de Miguel Gómez y Cía.',
  // El "?v=" obliga al navegador a bajar el ícono nuevo (si no, sigue
  // mostrando el que tenía guardado). Subir el número cada vez que cambie.
  icons: { icon: "/favicon.ico?v=11", shortcut: "/favicon.ico?v=11" },
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="es"
      style={{ height: "100%" }}
    >
      <body
        className={sora.className}
        style={{ height: "100%", margin: 0 }}
      >
        {/* Necesario para Material UI con el App Router de Next: los estilos
            de Emotion se insertan en el <head> y no entre el HTML, así el
            servidor y el navegador dibujan lo mismo (evita el error #418). */}
        <AppRouterCacheProvider>
          <AuthProvider>
            {/* Título de la pestaña: "Usuarios", "Pedidos", "Pedido PLW770"... */}
            <TituloPestana />
            <ThemeProvider theme={theme}>
              <CssBaseline />
              <Box
                sx={{
                  minHeight: "100vh",
                  display: "flex",
                  flexDirection: "column",
                }}
              >
                <Box
                  component="main"
                  sx={{ flex: 1 }}
                >
                  {children}
                </Box>
                <Footer />
              </Box>
            </ThemeProvider>
          </AuthProvider>
        </AppRouterCacheProvider>
      </body>
    </html>
  );
}
