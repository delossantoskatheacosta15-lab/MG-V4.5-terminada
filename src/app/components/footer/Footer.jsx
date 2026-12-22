"use client";

import { useState } from "react";
import Box from "@mui/material/Box";
import Slide from "@mui/material/Slide";
import Container from "@mui/material/Container";
import CssBaseline from "@mui/material/CssBaseline";
import Typography from "@mui/material/Typography";

const Footer = () => {
  const [checked, setChecked] = useState(false);
  setTimeout(() => {
    setChecked(true);
  }, 700);
  // POR BUENAS PRACTICAS NO SE RECOMIENDA TENER ESTO EN UN 'USESTATE', SINO, MEJOR, EN UN 'USEEFFECT'
  // (porque cada render volverá a registrar el setTimeout):
  /* useEffect(() => {
    const timer = setTimeout(() => setChecked(true), 700);
    return () => clearTimeout(timer);
  }, []); */

  return (
    <footer>
      <CssBaseline sx={{ display: "block" }} />
      <Slide
        direction="up"
        in={checked}
        mountOnEnter
        unmountOnExit
      >
        <Box
          component="footer"
          sx={{
            py: 3,
            px: 2,
            mt: "auto",
            width: "100%",
            color: "#ffffff",
            minHeight:"100%",
            display: "flex",
            alignContent: "flex-end",
            bgcolor: "#262626",
          }}
        >
          <Container
            maxWidth="lg"
            sx={{
              display: "flex",
              justifyContent: "center",
              alignItems: "center",
            }}
          >
            <Typography
              variant="body2"
              sx={{
                color: "#ffffff",
                textAlign: "center"
              }}>
              © 2026 Miguel Gómez & Cía. Todos los derechos reservados.
              <br />
              Departamento de Sistemas MG - Versión 5.9
            </Typography>
          </Container>
        </Box>
      </Slide>
    </footer>
  );
};

export default Footer;
