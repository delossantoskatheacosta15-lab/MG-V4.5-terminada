"use client";

import { useState, useEffect, useRef } from "react";
import { Conexion } from "@/conexion";
import Grid2 from "@mui/material/Grid";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  CssBaseline,
  Fade,
  Snackbar,
  TextField,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import PersonAddIcon from "@mui/icons-material/PersonAdd";

const registro = async (form) => {
  try {
    const response = await fetch(Conexion.url + "/usuarios/nuevo", {
      method: "POST",
      body: JSON.stringify(form),
      headers: { "Content-Type": "application/json" },
    });

    const data = await response.json().catch(() => ({}));

    return {
      ok: response.ok,
      status: response.status,
      statusText: response.statusText,
      data,
    };
  } catch (error) {
    console.error("❌ Error en la petición:", error);
    return {
      ok: false,
      status: 0,
      statusText: "Error de conexión",
      data: { message: error.message },
    };
  }
};

const Registro = ({ onClose }) => {
  const [form, setForm] = useState({});
  const [open, setOpen] = useState(false);
  const [openE, setOpenE] = useState(false);
  const [loading, setLoading] = useState(false);
  const [mensajeError, setMensajeError] = useState("");

  const nombreRef = useRef(null);

  useEffect(() => {
    if (nombreRef.current) {
      nombreRef.current.focus();
    }
  }, []);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const register = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      const response = await registro(form);

      console.log("🔍 Respuesta completa:", response); // Debug

      // Verificar múltiples condiciones de éxito
      if (
        response &&
        (response.ok || response.status === 200 || response.status === 201)
      ) {
        setOpen(true);
        // No cerrar inmediatamente, esperar a que se vea el mensaje
      } else {
        console.error("❌ Error al registrar:", response);

        // Extraer mensaje de error más detallado
        let errorMsg = "Error al registrar usuario";

        // ORDEN DE PRIORIDAD para extraer el mensaje
        if (response?.data?.detail) {
          errorMsg = response.data.detail; // FastAPI/Python usa "detail"
        } else if (response?.data?.message) {
          errorMsg = response.data.message; // Node.js suele usar "message"
        } else if (response?.data?.error) {
          errorMsg = response.data.error;
        } else if (
          response?.statusText &&
          response.statusText !== "Bad Request"
        ) {
          errorMsg = response.statusText;
        } else if (response?.status === 400) {
          errorMsg = "Solicitud incorrecta. Verifica los datos ingresados.";
        }

        console.log("📝 Mensaje de error a mostrar:", errorMsg); // Debug

        setMensajeError(errorMsg);
        setOpenE(true);
      }
    } catch (error) {
      console.error("❌ Error al enviar la solicitud:", error);
      setMensajeError("Error de conexión con el servidor");
      setOpenE(true);
    } finally {
      setLoading(false);
    }
  };

  const handleClose = (_, reason) => {
    if (reason === "clickaway") return;

    if (open) {
      setOpen(false);

      // Cerrar modal y recargar después del mensaje de éxito
      setTimeout(() => {
        if (onClose) {
          onClose(true); // true = registro exitoso
        }
      }, 100);
    }

    if (openE) {
      setOpenE(false);
      setMensajeError("");
    }
  };

  // Función para cancelar
  const handleCancelar = () => {
    if (onClose) {
      onClose(false); // false = cancelado
    }
  };

  return (
    <>
      <CssBaseline />

      <Box
        component="form"
        onSubmit={register}
        sx={{
          maxWidth: "90%",
          width: "90%",
          mx: "auto",
          px: 0,
        }}
      >
        <Grid2
          container
          spacing={2}
        >
          <Grid2 size={{ xs: 12 }}>
            <h3 style={{ textAlign: "center", margin: "16px 0", fontWeight: 700 }}>
              REGISTRO DE USUARIO
            </h3>
          </Grid2>

          <Grid2 size={{ xs: 12 }}>
            <TextField
              inputRef={nombreRef}
              autoComplete="name"
              name="PER_Nom"
              required
              fullWidth
              id="PER_Nom"
              label="NOMBRE COMPLETO"
              disabled={loading}
              value={form.PER_Nom || ""}
              onChange={handleChange}
            />
          </Grid2>

          <Grid2 size={{ xs: 12 }}>
            <TextField
              required
              fullWidth
              id="Usuario"
              label="USUARIO"
              name="PER_Usuario"
              autoComplete="username"
              disabled={loading}
              value={form.PER_Usuario || ""}
              onChange={handleChange}
            />
          </Grid2>

          <Grid2 size={{ xs: 12 }}>
            <TextField
              required
              fullWidth
              id="Clave"
              label="CLAVE"
              type="password"
              name="PER_Clave"
              autoComplete="new-password"
              disabled={loading}
              value={form.PER_Clave || ""}
              onChange={handleChange}
            />
          </Grid2>

          <Grid2 size={{ xs: 12, md: 6 }}>
            <TextField
              required
              fullWidth
              name="IdDiv"
              label="ID DIVISIÓN"
              type="number"
              id="IdDiv"
              disabled={loading}
              value={form.IdDiv || ""}
              onChange={handleChange}
            />
          </Grid2>

          <Grid2 size={{ xs: 12, md: 6 }}>
            <TextField
              fullWidth
              id="PERAUTOPED"
              label="AUTO PEDIDOS"
              type="number"
              name="PERAUTOPED"
              disabled={loading}
              value={form.PERAUTOPED || ""}
              onChange={handleChange}
            />
          </Grid2>

          <Grid2 size={{ xs: 12, md: 4 }}>
            <TextField
              fullWidth
              id="CODVEND"
              label="CÓDIGO VENDEDOR"
              name="CODVEND"
              disabled={loading}
              value={form.CODVEND || ""}
              onChange={handleChange}
            />
          </Grid2>

          <Grid2 size={{ xs: 12, md: 4 }}>
            <TextField
              fullWidth
              id="PREFIJO"
              label="PREFIJO"
              name="PREFIJO"
              disabled={loading}
              value={form.PREFIJO || ""}
              onChange={handleChange}
            />
          </Grid2>

          <Grid2 size={{ xs: 12, md: 4 }}>
            <TextField
              fullWidth
              id="CONSECUTIVOPED"
              label="CONSECUTIVO"
              type="number"
              name="CONSECUTIVOPED"
              disabled={loading}
              value={form.CONSECUTIVOPED || ""}
              onChange={handleChange}
            />
          </Grid2>

          {/* Botones */}
          <Grid2 size={{ xs: 12, sm: 6 }}>
            <Button
              fullWidth
              variant="contained"
              startIcon={<CloseIcon />}
              color="neutro"
              onClick={handleCancelar}
              disabled={loading}
              sx={{ mt: 2, mb: 2 }}
            >
              Cancelar
            </Button>
          </Grid2>

          <Grid2 size={{ xs: 12, sm: 6 }}>
            <Button
              type="submit"
              fullWidth
              variant="contained"
              startIcon={!loading && <PersonAddIcon />}
              disabled={loading}
              sx={{ mt: 2, mb: 2 }}
            >
              {loading ? (
                <>
                  <CircularProgress
                    size={20}
                    sx={{ mr: 1 }}
                    color="inherit"
                  />
                  Registrando...
                </>
              ) : (
                "Registrar"
              )}
            </Button>
          </Grid2>
        </Grid2>
      </Box>

      {/* ✅ Éxito */}
      <Snackbar
        open={open}
        autoHideDuration={2000}
        onClose={handleClose}
        anchorOrigin={{ vertical: "top", horizontal: "center" }}
        slots={{
          transition: Fade
        }}
      >
        <Alert
          onClose={handleClose}
          severity="success"
          variant="filled"
          sx={{
            width: "100%",
            fontWeight: "bold",
            textAlign: "center",
          }}
        >
          ✅ Usuario registrado correctamente
        </Alert>
      </Snackbar>

      {/* ❌ Error */}
      <Snackbar
        open={openE}
        autoHideDuration={3500}
        onClose={handleClose}
        anchorOrigin={{ vertical: "top", horizontal: "center" }}
        slots={{
          transition: Fade
        }}
      >
        <Alert
          onClose={handleClose}
          severity="error"
          variant="filled"
          sx={{
            width: "100%",
            fontWeight: "bold",
            textAlign: "center",
          }}
        >
          {mensajeError || "❌ Error al registrar usuario"}
        </Alert>
      </Snackbar>
    </>
  );
};

export default Registro;
