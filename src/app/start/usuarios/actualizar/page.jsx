"use client";

import { Conexion } from "@/conexion";
import Grid2 from "@mui/material/Grid";
import { useEffect, useState } from "react";
import { useForm } from "@/app/hooks/useForm";
import {
  Alert,
  Box,
  Button,
  CssBaseline,
  Snackbar,
  TextField,
  CircularProgress,
  Fade,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import SaveIcon from "@mui/icons-material/Save";

const actualizar = async (form) => {
  try {
    const response = await fetch(Conexion.url + "/usuarios/actualizar/", {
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
    return { ok: false, statusText: "Error de conexión", data: {} };
  }
};

const UsuarioActualizar = ({ usuario, onClose }) => {
  const [open, setOpen] = useState(false);
  const [openE, setOpenE] = useState(false);
  const [loading, setLoading] = useState(false);
  const [mensajeError, setMensajeError] = useState("");
  const { form, setForm, changed } = useForm();

  useEffect(() => {
    if (usuario && usuario.length > 0) {
      const datosIniciales = {
        IdPer: usuario[0].IdPer,
        PER_Nom: usuario[0].PER_Nom || "",
        PER_Usuario: usuario[0].PER_Usuario || "",
        PER_Clave: usuario[0].PER_Clave || "",
        IdDiv: usuario[0].IdDiv || 0,
        PERAUTOPED: usuario[0].PERAUTOPED || 0,
        CODVEND: usuario[0].CODVEND || 0,
        PREFIJO: usuario[0].PREFIJO || "",
        CONSECUTIVOPED: usuario[0].CONSECUTIVOPED || 0,
      };

      setForm(datosIniciales);
      console.log("📦 [UsuarioActualizar] Datos cargados:", datosIniciales);
    }
  }, [usuario, setForm]);

  const Actualizar = async (e) => {
    e.preventDefault();
    setLoading(true);

    // 🔧 CONSTRUIR PAYLOAD EXACTAMENTE COMO LO ESPERA EL BACKEND
    const payload = {
      PER_Nom: form.PER_Nom,
      PER_Usuario: form.PER_Usuario, // se envía (aunque el backend debería ignorarlo)
      PER_Clave: form.PER_Clave || "", // string vacío si no se cambia
      IdDiv: Number(form.IdDiv),
      PERAUTOPED: Number(form.PERAUTOPED),
      CODVEND: String(form.CODVEND), // ¡convertir a string!
      PREFIJO: String(form.PREFIJO || ""),
      CONSECUTIVOPED: Number(form.CONSECUTIVOPED || 0),
    };

    // ❌ ELIMINAR IdPer (no está en el esquema del backend)
    // (No lo incluimos en el payload, así que no hay problema)

    console.log("📤 [UsuarioActualizar] Payload enviado:", payload);

    try {
      const datos = await actualizar(payload);

      if (datos.status === 200 || datos.status === 201) {
        setOpen(true);
      } else {
        console.error("❌ Error al actualizar:", datos);
        // 🔍 MOSTRAR DETALLE COMPLETO DEL ERROR DEVUELTO POR EL BACKEND
        console.log("🔍 Detalle del error (backend):", datos.data?.detail);
        console.log("🔍 Respuesta completa:", datos.data);

        setMensajeError(
          datos.data?.message ||
            (datos.data?.detail
              ? JSON.stringify(datos.data.detail)
              : "Error desconocido al actualizar")
        );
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
      if (onClose) onClose(true);
    }

    if (openE) {
      setOpenE(false);
      setMensajeError("");
    }
  };

  const handleCancelar = () => {
    if (onClose) onClose(false);
  };

  return (
    <>
      <CssBaseline />
      <Box
        component="form"
        onSubmit={Actualizar}
        sx={{ maxWidth: "90%", width: "90%", mx: "auto", px: 0 }}
      >
        <Grid2
          container
          spacing={2}
        >
          <Grid2 size={{ xs: 12 }}>
            <h3 style={{ textAlign: "center", margin: "16px 0", fontWeight: 700 }}>
              ACTUALIZACIÓN DE USUARIO
            </h3>
          </Grid2>

          <Grid2 size={{ xs: 12 }}>
            <TextField
              required
              fullWidth
              id="PER_Nom"
              label="NOMBRE COMPLETO"
              name="PER_Nom"
              autoFocus
              disabled={loading}
              value={form.PER_Nom || ""}
              onChange={changed}
            />
          </Grid2>

          <Grid2 size={{ xs: 12 }}>
            <TextField
              required
              fullWidth
              id="PER_Usuario"
              label="USUARIO"
              name="PER_Usuario"
              disabled
              value={form.PER_Usuario || ""}
              onChange={changed}
              helperText="El usuario no puede ser modificado"
            />
          </Grid2>

          <Grid2 size={{ xs: 12 }}>
            <TextField
              fullWidth
              id="PER_Clave"
              label="NUEVA CLAVE (Opcional)"
              type="password"
              name="PER_Clave"
              disabled={loading}
              placeholder="Dejar vacío para mantener la actual"
              helperText="Solo completa si deseas cambiar la contraseña"
              onChange={changed}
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
              value={form.IdDiv ?? ""}
              onChange={changed}
            />
          </Grid2>

          <Grid2 size={{ xs: 12, md: 6 }}>
            <TextField
              required
              fullWidth
              id="PERAUTOPED"
              label="AUTO PEDIDOS"
              type="number"
              name="PERAUTOPED"
              disabled={loading}
              value={form.PERAUTOPED ?? ""}
              onChange={changed}
            />
          </Grid2>

          <Grid2 size={{ xs: 12, md: 4 }}>
            <TextField
              fullWidth
              id="CODVEND"
              label="CÓDIGO VENDEDOR"
              name="CODVEND"
              disabled={loading}
              value={form.CODVEND ?? ""}
              onChange={changed}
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
              onChange={changed}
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
              value={form.CONSECUTIVOPED ?? ""}
              onChange={changed}
            />
          </Grid2>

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
              startIcon={!loading && <SaveIcon />}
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
                  Actualizando...
                </>
              ) : (
                "Actualizar"
              )}
            </Button>
          </Grid2>
        </Grid2>
      </Box>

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
          sx={{ width: "100%", fontWeight: "bold", textAlign: "center" }}
        >
          Usuario actualizado correctamente
        </Alert>
      </Snackbar>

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
          sx={{ width: "100%", fontWeight: "bold", textAlign: "center" }}
        >
          {mensajeError || "❌ Error al actualizar usuario"}
        </Alert>
      </Snackbar>
    </>
  );
};

export default UsuarioActualizar;
