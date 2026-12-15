"use client";

import {
  Box,
  Typography,
  Modal,
  TextField,
  Button,
  IconButton,
  useMediaQuery,
  useTheme,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import { useState, useEffect } from "react";
import CheckIcon from "@mui/icons-material/Check";

const COLORS = {
  modalBackground: "#212121", // Negro suave
  titleBackground: "#ffffff", // Blanco
  titleText: "#000000",
  questionText: "#f0f0f0",
  inputBackground: "#fafafa",
  inputText: "#1e1e1e",
  inputLabel: "#2c2c2c",
  inputBorder: "#b0b0b0",
  accent: "#d32f2f", // Rojo principal
  accentDark: "#b71c1c",
  neutral: "#e0e0e0",
  neutralDark: "#c2c2c2",
  neutralText: "#1e1e1e",
  modalBorder: "rgba(255,255,255,0.12)",
};

const ConfirmarAutorizacionModal = ({
  open,
  onClose,
  onConfirm,
  loading = false,
}) => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("sm"));
  const [comentario, setComentario] = useState("");
  const [isFocused, setIsFocused] = useState(false);

  useEffect(() => {
    if (!open) {
      setComentario("");
      setIsFocused(false);
    }
  }, [open]);

  const handleConfirm = (accion) => {
    onConfirm(comentario, accion);
  };

  const handleCancel = () => {
    if (loading) return;
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={handleCancel}
      disableEscapeKeyDown={loading}
      aria-labelledby="confirm-autorizar-title"
      aria-describedby="confirm-autorizar-description"
      slotProps={{
        backdrop: {
          sx: { backgroundColor: "rgba(0, 0, 0, 0.25)" },
        },
      }}
    >
      <Box
        sx={{
          position: "absolute",
          top: "50%",
          left: "50%",
          transform: "translate(-50%, -50%)",
          width: { xs: "90%", sm: 400 },
          maxWidth: 400,
          bgcolor: COLORS.modalBackground,
          borderRadius: 3,
          boxShadow: "0 10px 25px rgba(0,0,0,0.6)",
          border: `1px solid ${COLORS.modalBorder}`,
          px: { xs: 2, sm: 3 },
          pt: 0,
          pb: { xs: 2, sm: 3 },
        }}
      >
        {/* CABECERA */}
        <Box
          sx={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            backgroundColor: COLORS.titleBackground,
            color: COLORS.titleText,
            py: 0.8,
            pl: 2,
            pr: 1,
            mx: { xs: -2, sm: -3 },
            width: "calc(100% + 32px)",
            ...(theme.breakpoints.up("sm") && {
              width: "calc(100% + 48px)",
              mx: -3,
            }),
            borderTopLeftRadius: 3,
            borderTopRightRadius: 3,
            borderBottomLeftRadius: 0,
            borderBottomRightRadius: 0,
            mt: 0,
            mb: 2,
            boxShadow: "inset 0 -1px 0 rgba(0,0,0,0.05)",
          }}
        >
          <Typography
            id="confirm-autorizar-title"
            variant={isMobile ? "subtitle1" : "h6"}
            component="h2"
            sx={{ fontWeight: 600 }}
          >
            Autorizar pedido
          </Typography>
          <IconButton
            onClick={handleCancel}
            disabled={loading}
            size="small"
            aria-label="Cerrar modal"
            sx={{
              color: COLORS.titleText,
              "&:hover": {
                backgroundColor: "rgba(0,0,0,0.04)",
              },
            }}
          >
            <CloseIcon fontSize="small" />
          </IconButton>
        </Box>

        {/* PREGUNTA */}
        <Typography
          id="confirm-autorizar-description"
          variant="body2"
          sx={{
            mb: 2,
            color: COLORS.questionText,
            fontWeight: 400,
            lineHeight: 1.5,
          }}
        >
          ¿Desea autorizar el pedido?
        </Typography>

        {/* CAMPO COMENTARIO */}
        <TextField
          placeholder="Comentario"
          variant="outlined"
          size="small"
          fullWidth
          multiline
          rows={3}
          value={comentario}
          onChange={(e) => setComentario(e.target.value)}
          disabled={loading}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
          sx={{ mb: 3 }}
          slotProps={{
            input: {
              sx: {
                color: COLORS.inputText,
                backgroundColor: COLORS.inputBackground,
                borderRadius: 2,
                "& .MuiOutlinedInput-notchedOutline": {
                  borderColor: COLORS.inputBorder,
                  borderWidth: 1,
                },
                "&:hover .MuiOutlinedInput-notchedOutline": {
                  borderColor: COLORS.accent,
                },
                "&.Mui-focused .MuiOutlinedInput-notchedOutline": {
                  borderColor: COLORS.accent,
                  borderWidth: 2,
                },
              },
            },

            inputLabel: {
              shrink: comentario.length > 0 || isFocused,
              sx: {
                color: COLORS.inputLabel,
                fontWeight: 500,
                opacity: isFocused && comentario.length === 0 ? 0 : 1,
                transition: "opacity 0.15s ease",
                "&.MuiInputLabel-shrink": {
                  opacity: 1,
                },
              },
            }
          }} />

        {/* BOTONES */}
        <Box sx={{ display: "flex", justifyContent: "flex-end", gap: 2 }}>
          <Button
            variant="contained"
            startIcon={<CheckIcon />}
            onClick={() => handleConfirm("S")}
            disabled={loading}
            sx={{
              minWidth: 80,
              boxShadow: "none",
              fontWeight: 600,
              borderRadius: 2,
              "&:active": { boxShadow: "none" },
            }}
          >
            Sí
          </Button>
          <Button
            variant="contained"
            startIcon={<CloseIcon />}
            color="neutro"
            onClick={() => handleConfirm("N")}
            disabled={loading}
            sx={{
              minWidth: 80,
              fontWeight: 600,
              borderRadius: 2,
              boxShadow: "none",
            }}
          >
            No
          </Button>
        </Box>
      </Box>
    </Modal>
  );
};

export default ConfirmarAutorizacionModal;
