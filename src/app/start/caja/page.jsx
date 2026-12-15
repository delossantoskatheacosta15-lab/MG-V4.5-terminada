"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@/context/authContext";
import Banner from "@/app/components/banner/Banner";
import DeleteIcon from "@mui/icons-material/Delete";
import ClientesModal from "@/app/components/modals/ClientesModal";
import {
  Box,
  Button,
  IconButton,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
  Paper,
  Typography,
  Divider,
} from "@mui/material";
import { formatoDinero } from "@/app/utils/formatoDinero";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import BackspaceIcon from "@mui/icons-material/Backspace";
import CheckIcon from "@mui/icons-material/Check";

const Pago = () => {
  const [pagoF] = useState([]);
  const [banco, setBanco] = useState(0);
  const [cambio, setCambio] = useState(0);
  const [openClientModal, setOpenClientModal] = useState(false);
  const [efectivo, setEfectivo] = useState(0);
  const [restante, setRestante] = useState("");
  const { caja, setCaja, cliente } = useAuth();
  const [cuentaCliente, setCuentaCliente] = useState(0);
  const [selectedIndex, setSelectedIndex] = useState(0);

  const handleOpenClientModal = () => setOpenClientModal(true);
  const handleCloseClientModal = () => setOpenClientModal(false);

  const handleSelectClient = (clienteSeleccionado) => {
    // Aquí decides qué hacer con el cliente seleccionado
    // Por ejemplo, actualizar el contexto de auth:
    setCaja((prev) => ({
      ...prev,
      cliente: clienteSeleccionado,
    }));
  };

  useEffect(() => {
    const handleKeyPress = (e) => {
      const keyCode = e.keyCode || e.which;
      if ((keyCode >= 48 && keyCode <= 57) || keyCode === 13) {
        let opt;

        if (selectedIndex === 0) {
          opt = setEfectivo;
        } else if (selectedIndex === 1) {
          opt = setBanco;
        } else if (selectedIndex === 2) {
          setCuentaCliente(caja.total);
        }

        if (opt) {
          opt((prevNumero) => {
            return prevNumero === 0
              ? String.fromCharCode(keyCode)
              : prevNumero + String.fromCharCode(keyCode);
          });
        }
      }
    };

    const handleKeyDown = (event) => {
      const keyCode = event.keyCode || event.which;
      if (keyCode === 8) {
        handleDelete();
      }
    };

    document.addEventListener("keypress", handleKeyPress);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("keypress", handleKeyPress);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [efectivo, selectedIndex]);

  useEffect(() => {
    const nuevoEstado = [...pagoF, { dinero: efectivo }, { dinero: banco }];
    const sumaSaldoDESC = nuevoEstado.reduce((sum, dinero) => {
      return sum + parseInt(dinero.dinero);
    }, 0);

    const efectivoNumerico = sumaSaldoDESC;
    const efectivoNumericoC = cuentaCliente;

    //Validacion para caja y caja total
    if (!caja || typeof caja.total === "undefined") {
      console.warn("caja.total no está definido");
      setRestante(0);
      setCambio(0);
      return;
    }

    const totalNumerico = caja.total;

    const numeroSinPuntos =
      typeof totalNumerico === "string"
        ? totalNumerico.replace(/\./g, "")
        : String(totalNumerico).replace(/\./g, "");

    const numero = parseInt(numeroSinPuntos) || 0;

    if (totalNumerico === efectivoNumericoC) {
      if (!isNaN(cuentaCliente) && !isNaN(numero)) {
        const restante = numero - numero;
        const cambio = numero - numero;
        setRestante(restante >= 0 ? restante : 0);
        setCambio(cambio >= 0 ? cambio : 0);
      } else {
        setRestante(0);
        setCambio(0);
      }
    } else {
      if (!isNaN(efectivoNumerico) && !isNaN(numero)) {
        const restante = numero - efectivoNumerico;
        const cambio = efectivoNumerico - numero;
        setRestante(restante >= 0 ? restante : 0);
        setCambio(cambio >= 0 ? cambio : 0);
      } else {
        setRestante(0);
        setCambio(0);
      }
    }
  }, [efectivo, banco, cuentaCliente, selectedIndex, caja]);

  const handleListItemClick = (e, index) => {
    if (index === 2) {
      setCuentaCliente(caja.total);
    }
    setSelectedIndex(index);
  };

  const handleClick = (e) => {
    const nuevoValor = e.currentTarget.value;
    let opt;

    if (selectedIndex === 0) {
      opt = setEfectivo;
    } else if (selectedIndex === 1) {
      opt = setBanco;
    } else if (selectedIndex === 2) {
      setCuentaCliente(caja.total);
    }

    if (opt) {
      opt((prevEfectivo) => {
        return prevEfectivo === 0 ? nuevoValor : prevEfectivo + nuevoValor;
      });
    }
  };

  const handleDelete = () => {
    let opt;

    if (selectedIndex === 0) {
      opt = setEfectivo;
    } else if (selectedIndex === 1) {
      opt = setBanco;
    } else if (selectedIndex === 2) {
      setCuentaCliente(0);
    }

    if (opt) {
      opt((prevEfectivo) => {
        if (prevEfectivo.length > 1) {
          return prevEfectivo.slice(0, -1);
        } else {
          return 0;
        }
      });
    }
  };

  const handleDeleteComplete = (event) => {
    const valor = parseInt(event.currentTarget.value);
    let opt;

    if (valor === 0) {
      opt = setEfectivo;
    } else if (valor === 1) {
      opt = setBanco;
    } else if (valor === 2) {
      opt = setCuentaCliente;
    }

    if (opt) {
      opt((prevEfectivo) => {
        if (prevEfectivo.length > 10) {
          return prevEfectivo.slice(0, -1);
        } else {
          return 0;
        }
      });
    }
  };

  const actualizarInformacion = () => {
    const nuevoEstado = [
      ...pagoF,
      { efectivo: efectivo },
      { banco: banco },
      { cuentaCliente: cuentaCliente },
    ];
    const datos = JSON.parse(localStorage.getItem("pago")) || {};

    datos.cliente = cliente;
    datos.tipoPago = nuevoEstado;
    datos.cambio = cambio;
    localStorage.setItem("pago", JSON.stringify(datos));
    setCaja(datos);
  };

  const Cerrar = () => {
    localStorage.removeItem("pago");
    setCaja({});
  };

  // Teclado: [texto, valor]
  const TECLAS = [
    ["1", 1], ["2", 2], ["3", 3], ["+10", 10],
    ["4", 4], ["5", 5], ["6", 6], ["+20", 20],
    ["7", 7], ["8", 8], ["9", 9], ["+50", 50],
    ["+/-", 0], ["0", 0], [",", ","],
  ];

  const tituloSeccion = { fontWeight: 700, fontSize: "0.9rem", px: 2, pt: 2 };

  return (
    <>
      <Banner />

      <Box sx={{ maxWidth: 1200, mx: "auto", p: 2 }}>
        <Box
          sx={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            mb: 2,
          }}
        >
          <Typography component="h2" sx={{ fontWeight: 700, fontSize: "1rem" }}>
            PAGO
          </Typography>
          <Button
            component={Link}
            variant="contained"
            startIcon={<ArrowBackIcon />}
            color="neutro"
            href="../pedidos/pedidosCaja/"
            onClick={Cerrar}
          >
            Atrás
          </Button>
        </Box>

        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", md: "260px 1fr 220px" },
            gap: 2,
            alignItems: "start",
          }}
        >
          {/* Método de pago y resumen */}
          <Paper>
            <Typography sx={tituloSeccion}>MÉTODO DE PAGO</Typography>
            <List component="nav" aria-label="Método de pago">
              {["Efectivo", "Banco", "Cuenta Cliente"].map((metodo, indice) => (
                <ListItemButton
                  key={metodo}
                  selected={selectedIndex === indice}
                  onClick={(event) => handleListItemClick(event, indice)}
                >
                  <ListItemText primary={metodo} />
                </ListItemButton>
              ))}
            </List>
            <Divider />

            <Typography sx={tituloSeccion}>RESUMEN</Typography>
            <List>
              {[
                ["Efectivo", efectivo],
                ["Banco", banco],
                ["Cuenta Cliente", cuentaCliente],
              ].map(([metodo, valor], indice) => (
                <ListItem
                  key={metodo}
                  secondaryAction={
                    <IconButton
                      value={indice}
                      onClick={handleDeleteComplete}
                      edge="end"
                      aria-label={`Borrar ${metodo}`}
                    >
                      <DeleteIcon />
                    </IconButton>
                  }
                >
                  <ListItemText primary={`${metodo}: ${formatoDinero(valor)}`} />
                </ListItem>
              ))}
            </List>

            <Box sx={{ p: 2, pt: 0 }}>
              <Button
                component={Link}
                href="../pedidos/ReciboCaja/"
                variant="contained"
                startIcon={<CheckIcon />}
                color={restante === 0 ? "primary" : "neutro"}
                onClick={actualizarInformacion}
                fullWidth
                sx={{ height: 56, fontSize: "1rem" }}
              >
                Validar
              </Button>
            </Box>
          </Paper>

          {/* Totales y teclado */}
          <Paper sx={{ p: 2 }}>
            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: "repeat(3, 1fr)",
                gap: 1,
                mb: 2,
                textAlign: "center",
              }}
            >
              {[
                ["CAMBIO", cambio],
                ["RESTANTE", restante],
                ["TOTAL", caja.total],
              ].map(([texto, valor]) => (
                <Box key={texto} sx={{ minWidth: 0 }}>
                  <Typography sx={{ fontWeight: 700, fontSize: "0.85rem" }}>{texto}</Typography>
                  <Typography color="primary" sx={{ fontSize: "1.25rem", overflowWrap: "anywhere" }}>
                    {formatoDinero(valor)}
                  </Typography>
                </Box>
              ))}
            </Box>

            <Box sx={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 1 }}>
              {TECLAS.map(([texto, valor]) => (
                <Button
                  key={texto}
                  variant="contained"
                  color="neutro"
                  sx={{ height: 84, minWidth: 0, fontSize: "1.25rem" }}
                  value={valor}
                  onClick={handleClick}
                >
                  {texto}
                </Button>
              ))}
              <Button
                title="Borrar último número"
                aria-label="Borrar último número"
                variant="contained"
                color="error"
                sx={{ height: 84, minWidth: 0 }}
                onClick={handleDelete}
              >
                <BackspaceIcon />
              </Button>
            </Box>
          </Paper>

          {/* Cliente y factura */}
          <Paper>
            <List component="nav" aria-label="Cliente y factura">
              <ListItemButton
                selected={selectedIndex === 3}
                onClick={handleOpenClientModal}
              >
                <ListItemText
                  primary="CLIENTE"
                  secondary={cliente?.NOMBREALIAS || "Sin seleccionar"}
                />
              </ListItemButton>
              <ListItemButton
                selected={selectedIndex === 4}
                onClick={(event) => handleListItemClick(event, 4)}
              >
                <ListItemText primary="FACTURA" />
              </ListItemButton>
            </List>

            <ClientesModal
              open={openClientModal}
              onClose={handleCloseClientModal}
              setOpen={setOpenClientModal}
              seleccionarCliente={handleSelectClient}
            />
          </Paper>
        </Box>
      </Box>
    </>
  );
};

export default Pago;
