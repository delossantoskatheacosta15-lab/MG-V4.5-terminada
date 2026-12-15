"use client";

// ESTA PAGINA NO SE UTILIZA TODAVIA.

import Link from "next/link";
import Swal from "sweetalert2";
import dynamic from "next/dynamic";
import { Conexion } from "@/conexion";
import { useEffect, useRef, useState } from "react";
import KeyboardReturnIcon from "@mui/icons-material/KeyboardReturn";
const WifiIcon = dynamic(() => import("@mui/icons-material/Wifi"), {
  ssr: false,
});
const WifiOffIcon = dynamic(() => import("@mui/icons-material/WifiOff"), {
  ssr: false,
});
import {
  AppBar,
  Box,
  Button,
  CssBaseline,
  Paper,
  TextField,
  Toolbar,
  Typography,
} from "@mui/material";
import Image from "next/image";
import HowToRegIcon from "@mui/icons-material/HowToReg";

const showAlert = (title, icon, text = null) => {
  Swal.fire({
    title,
    text,
    icon,
    timer: 1000,
  });
};

const registro = async (cedula) => {
  try {
    const response = await fetch(`/api/control_entradas/documento/${cedula}`, {
      method: "POST",
      body: JSON.stringify(cedula),
      headers: { "Content-Type": "application/json" },
    });
    if (!response.ok) {
      throw new Error("Error en la respuesta del servidor");
    }
    return response.json();
  } catch (error) {
    console.error("Error al realizar la peticion", error);
    Swal.fire({
      title: "❌ Error de conexión",
      text: "No se pudo hacer el registro. Por favor, revise su conexión e intente nuevamente.",
      icon: "error",
      confirmButtonColor: "#00796b",
      focusConfirm: true, // El foco inicial en "Confirmar"
    });
    return null;
  }
};

const Ingresos = () => {
  const inputRef = useRef(null);
  const [cedula, setCedula] = useState("");
  const [online, setOnline] = useState(true);

  useEffect(() => {
    setOnline(navigator.onLine);

    const handleOnline = () => setOnline(true);
    const handleOffline = () => setOnline(false);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  useEffect(() => {
    const timeout = setTimeout(() => {
      inputRef.current.focus();
    }, 100);

    return () => {
      clearTimeout(timeout);
    };
  }, []);

  const ingreso = async (e) => {
    if (!cedula) {
      showAlert("Cédula requerida", "info", "Por favor, ingresa la cédula");
      return;
    }

    if (!online) {
      showAlert("Sin conexión", "warning", "Verifique su conexión a internet");
      return;
    }

    try {
      showAlert(
        "Estamos procesando su información.",
        "info",
        "Si esta muy lento, cancele el proceso y verifique su conexion."
      );
      const datos = await registro(cedula);
      //EVITAR DEJAR "console.log" EN PRODUCCION
      //console.log("Datos recibidos:", datos);

      if (datos?.respuesta !== undefined) {
        setCedula("");
        const mensajes = {
          0: "¡Hora de ENTRADA registrada!",
          1: "¡Hora de SALIDA registrada!",
          2: "Ya Registró su hora de Entrada.",
          3: "Cédula No Existe.",
        };
        const iconos = {
          0: "success",
          1: "success",
          2: "info",
          3: "error",
        };

        showAlert(mensajes[datos.respuesta], iconos[datos.respuesta]);
      } else {
        console.error("Datos no recibidos o respuesta indefinida");
        showAlert(
          "Error de conexión",
          "error",
          "No se pudo procesar la solicitud."
        );
      }
    } catch (error) {
      console.error("Error al procesar la solicitud:", error);
    }
  };

  const handleClick = (value) => setCedula((prev) => prev + value);
  const handleDelete = () => setCedula((prev) => prev.slice(0, -1));

  const handleKeyPress = (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      ingreso();
    }
  };

  return (
    <>
      <Box sx={{ display: "flex", flexDirection: "column" }}>
        <AppBar
          position="static"
          sx={{ bgcolor: "#262626" /* height: "80px" */ }}
        >
          <Toolbar
            sx={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              width: "100%",
            }}
          >
            <Button
              title="Regresar al Login"
              aria-label="Regresar al Login"
              component={Link}
              href="/"
              sx={{ color: "#ffffff" }}
            >
              <KeyboardReturnIcon sx={{ fontSize: 40, paddingTop: 1 }} />
            </Button>
          </Toolbar>
        </AppBar>
      </Box>

      <CssBaseline />
      <Box
        sx={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          /* height: "auto", */
          mx: 2,
          my: 4,
          py: 2,
        }}
      >
        <Paper
          sx={{
            maxWidth: "100%",
            padding: 3,
            borderRadius: 2,
            boxShadow: 4,
          }}
        >
          <Box
            sx={{
              display: "flex",
              flexDirection: { xs: "column", sm: "row" },
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 2,
              width: { xs: "100%", sm: 260, md: 360 },
            }}
          >
            <Box sx={{ width: { xs: "100%", sm: 70, md: 80 } }}>
              <Box
                sx={{
                  position: "relative",
                  width: "100%",
                  aspectRatio: "1 / 1", // Ajusta si el logo no es cuadrado
                }}
              >
                <Image
                  src="/logo3.png"
                  alt="LOGO"
                  fill
                  style={{ objectFit: "contain" }}
                />
              </Box>
            </Box>
            {online ? (
              <WifiIcon sx={{ color: "#0a8d4d", fontSize: 25 }} />
            ) : (
              <WifiOffIcon sx={{ color: "red", fontSize: 25 }} />
            )}
          </Box>

          <Box
            sx={{
              width: "100%",
            }}
          >
            <Typography
              sx={{
                width: "100%",
                textAlign: "center",
                fontSize: "20px",
                fontWeight: "bold",
                marginBottom: 3,
                overflowWrap: "break-word",
              }}
            >
              REGISTRO DE INGRESOS
            </Typography>
          </Box>

          <TextField
            fullWidth
            value={cedula}
            onChange={(e) => setCedula(e.target.value)}
            placeholder="Ingrese su cédula"
            inputRef={inputRef}
            onKeyDown={handleKeyPress}
            sx={{
              mb: 3,
              "& .MuiInputBase-root": {
                fontSize: 25,
                textAlign: "center",
              },
            }}
          />

          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: "repeat(3, 1fr)",
              gap: 1,
              /* justifyContent: "center", */
              width: "100%",
              maxWidth: "100%", // o 100% si está dentro de un contenedor adaptable
              mx: "auto", // centra horizontalmente
            }}
          >
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, "", 0, "⌫"].map((key, index) => (
              <Button
                key={index}
                variant="contained"
                color={key === "⌫" ? "error" : "neutro"}
                onClick={() =>
                  key === "⌫" ? handleDelete() : handleClick(key)
                }
                disabled={key === ""}
                sx={{
                  width: "100%",
                  minWidth: 0, // evita que los botones impongan un ancho mínimo grande
                  padding: 0.5, // opcional: reduce el espacio interno
                  height: 45,
                  borderRadius: 2,
                  fontSize: 16,
                }}
              >
                {key}
              </Button>
            ))}
          </Box>

          <Box
            sx={{
              display: "grid",
              width: "100%",
              maxWidth: "100%", // o 100% si está dentro de un contenedor adaptable
              mx: "auto", // centra horizontalmente
            }}
          >
            <Button
              fullWidth
              variant="contained"
              startIcon={<HowToRegIcon />}
              onClick={ingreso}
              sx={{
                width: "100%",
                minWidth: 0, // evita que los botones impongan un ancho mínimo grande
                padding: 0.5, // opcional: reduce el espacio interno
                mt: 4,
                fontSize: 15,
                fontWeight: "bold",
              }}
            >
              Registrar
            </Button>
          </Box>
        </Paper>
      </Box>
    </>
  );
};

export default Ingresos;

// ESTA PAGINA NO SE UTILIZA TODAVIA.
