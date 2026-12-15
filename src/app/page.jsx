"use client";

import Link from "next/link";
import * as React from "react";
import { useState } from "react";
import { Conexion } from "@/conexion";
import MuiAlert from "@mui/material/Alert";
import PersonIcon from "@mui/icons-material/Person";
import { useRouter } from "next/navigation";
import { useTheme } from "@mui/material/styles";
import { useAuth } from "@/context/authContext";
//import TransferWithinAStationIcon from "@mui/icons-material/TransferWithinAStation";
import {
  AppBar,
  Box,
  Button,
  Paper,
  Snackbar,
  TextField,
  Toolbar,
  Typography,
} from "@mui/material";
import Image from "next/image";
import Version from "./components/version/Version";
import LoginIcon from "@mui/icons-material/Login";

const Alert = React.forwardRef(function Alert(props, ref) {
  return <MuiAlert elevation={6} ref={ref} variant="filled" {...props} />;
});

export function Copyright(props) {
  return (
    <Typography
      variant="body2"
      align="center"
      {...props}
      sx={[{
        color: "text.secondary",
        width: "100%",
        my: 2,

        overflowWrap:
          "break-word" /* SOLO EL "overflowWrap" SOLUCIONÓ EL PROBLEMA DE DESBORDE */
        /* wordBreak: "break-word", */
        /* whiteSpace: "normal", */
      }, ...(Array.isArray(props.sx) ? props.sx : [props.sx])]}>Departamento de Sistemas © {new Date().getFullYear()}.
            <br />
      <Version />
    </Typography>
  );
}

const Iniciar = async (usuario, clave) => {
  //const response = await fetch(Conexion.url + `/usuarios/listar/${usuario}/${clave}`, {
  const response = await fetch(`/api/usuarios/listar/${usuario}/${clave}`, {
    method: "GET",
    headers: { "Content-Type": "application/json" },
  });

  if (!response.ok) {
    if (response.status === 404) {
      return { error: { detail: "Credenciales incorrectas" } };
    } else {
      return { error: { detail: "Error desconocido" } };
    }
  }
  return response.json();
};

function Login() {
  const theme = useTheme(); //POR AHORA NO SE ESTA UTILIZANDO
  const router = useRouter();
  const { login, auth } = useAuth();
  const [clave, setClave] = useState("");
  const [open, setOpen] = useState(false);
  const [openE, setOpenE] = useState(false);
  const [error, setError] = useState(false);
  const [usuario, setUsuario] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!usuario || !clave) {
      setError(true);
      setOpenE(true);
      return;
    }

    try {
      const resultado = await Iniciar(usuario, clave);
      if (resultado.error) {
        setError(true);
        setOpenE(true);
      } else {
        const tokens = resultado;
        login(tokens);
        router.push("./start/");
        setOpen(true);
      }
    } catch (error) {
      setError(true);
      setOpenE(true);
      // El fallo de red ya se muestra en el formulario; console.error provoca
      // un overlay de error de desarrollo aunque la excepción esté controlada.
      console.warn("No se pudo conectar para iniciar sesión:", error.message);
    }
  };

  const handleClose = (reason) => {
    if (reason === "clicaway") {
      return;
    }
    setOpen(false);
    setOpenE(false);
  };

  return (
    <>
      <Box sx={{ flexGrow: 1 }}>
        <AppBar
          position="static"
          sx={{ bgcolor: "#262626" /* height: "70px" */ }}
        >
          <Toolbar
            sx={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              width: "100%",
            }}
          >
            <Typography
              variant="h6"
              noWrap
              component="div"
              sx={{ flexGrow: 1 }}
            ></Typography>
            <Button
              title="Acceso invitados"
              aria-label="Acceso invitados"
              component={Link}
              href="./accesoInvitados/menuInvitados/"
              sx={{
                bgcolor: "#ffffff",
                color: "#000000",
                "&:hover": {
                  backgroundColor: "#808080",
                },
              }}
            >
              <PersonIcon fontSize="small" />
              Invitado
            </Button>
          </Toolbar>
        </AppBar>
      </Box>

      <Box
        sx={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          /* width: "100%", */
          mx: 2,
          my: 4,
          py: 2,
        }}
      >
        <Paper
          component="main"
          /* elevation={3} */
          sx={{
            maxWidth: "100%",
            padding: "20px",
            borderRadius: "15px",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            bgcolor: "#ffffff",
            boxShadow: 4,
          }}
        >
          <Box
            sx={{
              textAlign: "center",
              mb: 3, // equivalente a marginBottom: "24px"
              width: { xs: "100%", sm: 260, md: 320 },
            }}
          >
            <Box
              sx={{
                position: "relative",
                width: "100%",
                aspectRatio: "2" /* "1/1" */, // Ajusta según la forma real del logo
              }}
            >
              <Image
                src="/logo3.png" // O USAR 'logo4.png' SI SE QUIERE CAMBIAR.
                alt="LOGO"
                fill
                style={{ objectFit: "contain" }}
                priority
              />
            </Box>
          </Box>
          <Box
            component="form"
            onSubmit={handleSubmit}
            noValidate
            sx={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              width: "100%",
            }}
          >
            <TextField
              error={error}
              id="usuario"
              label="Usuario"
              margin="normal"
              fullWidth
              name="PER_Usuario"
              value={usuario}
              onChange={(e) => setUsuario(e.target.value)}
              autoFocus
            />

            <TextField
              error={error}
              margin="normal"
              required
              fullWidth
              type="password"
              name="PER_Clave"
              id="contraseña"
              label="Contraseña"
              value={clave}
              onChange={(e) => setClave(e.target.value)}
            />

            <Button
              variant="contained"
              startIcon={<LoginIcon />}
              type="submit"
              fullWidth
              sx={{
                my: 2,
                width: "100%",
              }}
            >
              Iniciar sesión
            </Button>
          </Box>
          <Copyright />
        </Paper>
      </Box>

      {open ? (
        <Snackbar open={open} autoHideDuration={6000} onClose={handleClose}>
          <Alert
            onClose={handleClose}
            variant="filled"
            severity="success"
            sx={{ width: "100%" }}
          >
            {`¡Hola, ${auth.PER_Nom}! Tu sesión ha comenzado.`}
          </Alert>
        </Snackbar>
      ) : (
        ""
      )}

      {openE ? (
        <Snackbar open={openE} autoHideDuration={6000} onClose={handleClose}>
          <Alert
            onClose={handleClose}
            variant="filled"
            severity="error"
            sx={{ width: "100%" }}
          >
            {"No se pudo iniciar sesión. Verifica tus credenciales."}
          </Alert>
        </Snackbar>
      ) : (
        ""
      )}
    </>
  );
}

export default Login;
