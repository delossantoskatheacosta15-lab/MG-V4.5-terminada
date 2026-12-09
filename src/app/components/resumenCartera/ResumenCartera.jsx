"use client";

import { useEffect, useState } from "react";
import { Box, Grid, Paper, Typography, TextField } from "@mui/material";

const ResumenCartera = ({ clienteT, cartera }) => {
  const [sumaSaldoTotal, setSumaSaldoTotal] = useState(0);
  const [sumaSaldo60Total, setSumaSaldo60Total] = useState(0);

  useEffect(() => {
    if (Array.isArray(cartera)) {
      const saldo = cartera.reduce((acc, item) => acc + item.SALDO, 0);
      const saldo60 = cartera.reduce((acc, item) => acc + item.SMayorA60, 0);

      setSumaSaldoTotal(Math.round(saldo).toLocaleString());
      setSumaSaldo60Total(Math.round(saldo60).toLocaleString());
    }
  }, [cartera]);

  return (
    <Paper
      elevation={3}
      sx={{
        display: "flex",
        flexDirection: "column",
        borderRadius: 1,
        p: 2,
        gap: 2,
        width: "100%",
        boxShadow: 4,
      }}
    >
      <Box
        sx={{
          display: "flex",
          flexDirection: { xs: "column", sm: "row" },
          width: "100%",
          gap: 3
        }}>
        {/* BLOQUE 1 */}
        <Grid sx={{
          flex: "2"
        }}>
          <Grid
            sx={{
              display: "flex",
              flexDirection: { xs: "column", md: "row" },
              justifyContent: "space-between",
              pb: 1,
              width: "100%"
            }}>
            <Box sx={{ width: { xs: "100%", md: "50%" } }}>
              <Typography
                variant="body1"
                sx={{ fontWeight: "bold", wordBreak: "break-word" }}
              >
                Fecha Ingreso:
              </Typography>
            </Box>
            <Box sx={{ width: { xs: "100%", md: "50%" } }}>
              <Typography
                variant="body1"
                sx={{ wordBreak: "break-word" }}
              >
                {clienteT?.FECHA_INGRESO || ""}
              </Typography>
            </Box>
          </Grid>

          <Grid
            sx={{
              display: "flex",
              flexDirection: { xs: "column", md: "row" },
              justifyContent: "space-between",
              pb: 1,
              width: "100%"
            }}>
            <Box sx={{ width: { xs: "100%", md: "50%" } }}>
              <Typography
                variant="body1"
                sx={{ fontWeight: "bold", wordBreak: "break-word" }}
              >
                Sucursal:
              </Typography>
            </Box>
            <Box sx={{ width: { xs: "100%", md: "50%" } }}>
              <Typography
                variant="body1"
                sx={{ wordBreak: "break-word" }}
              ></Typography>
            </Box>
          </Grid>

          <Grid
            sx={{
              display: "flex",
              flexDirection: { xs: "column", md: "row" },
              justifyContent: "space-between",
              pb: 1,
              width: "100%"
            }}>
            <Box sx={{ width: { xs: "100%", md: "50%" } }}>
              <Typography
                variant="body1"
                sx={{ fontWeight: "bold", wordBreak: "break-word" }}
              >
                Régimen Tribut.:
              </Typography>
            </Box>
            <Box sx={{ width: { xs: "100%", md: "50%" } }}>
              <Typography
                variant="body1"
                sx={{ wordBreak: "break-word" }}
              ></Typography>
            </Box>
          </Grid>

          <Grid
            sx={{
              display: "flex",
              flexDirection: { xs: "column", md: "row" },
              justifyContent: "space-between",
              pb: 1,
              width: "100%"
            }}>
            <Box sx={{ width: { xs: "100%", md: "50%" } }}>
              <Typography
                variant="body1"
                sx={{ fontWeight: "bold", wordBreak: "break-word" }}
              >
                Plazo:
              </Typography>
            </Box>
            <Box sx={{ width: { xs: "100%", md: "50%" } }}>
              <Typography
                variant="body1"
                sx={{ wordBreak: "break-word" }}
              >
                {clienteT?.PLAZO_MG || ""}
              </Typography>
            </Box>
          </Grid>

          <Grid
            sx={{
              display: "flex",
              flexDirection: { xs: "column", md: "row" },
              justifyContent: "space-between",
              pb: 1,
              width: "100%"
            }}>
            <Box sx={{ width: { xs: "100%", md: "50%" } }}>
              <Typography
                variant="body1"
                sx={{ fontWeight: "bold", wordBreak: "break-word" }}
              >
                Cartera Total:
              </Typography>
            </Box>
            <Box sx={{ width: { xs: "100%", md: "50%" }, color: "#d32f2f" }}>
              <Typography
                variant="body1"
                sx={{ fontWeight: "bold", wordBreak: "break-word" }}
              >
                {Math.round(Number(clienteT?.SALDO || 0)).toLocaleString()}
              </Typography>
            </Box>
          </Grid>

          <Grid
            sx={{
              display: "flex",
              flexDirection: { xs: "column", md: "row" },
              justifyContent: "space-between",
              pb: 1,
              width: "100%"
            }}>
            <Box sx={{ width: { xs: "100%", md: "50%" } }}>
              <Typography
                variant="body1"
                sx={{ fontWeight: "bold", wordBreak: "break-word" }}
              >
                Venc. Mayor a 60:
              </Typography>
            </Box>
            <Box sx={{ width: { xs: "100%", md: "50%" } }}>
              <Typography
                variant="body1"
                sx={{ wordBreak: "break-word" }}
              >
                {sumaSaldo60Total}
              </Typography>
            </Box>
          </Grid>

          <Grid
            sx={{
              display: "flex",
              flexDirection: { xs: "column", md: "row" },
              justifyContent: "space-between",
              pb: 1,
              width: "100%"
            }}>
            <Box sx={{ width: { xs: "100%", md: "50%" } }}>
              <Typography
                variant="body1"
                sx={{ fontWeight: "bold", wordBreak: "break-word" }}
              >
                Cheq. Devueltos:
              </Typography>
            </Box>
            <Box sx={{ width: { xs: "100%", md: "50%" } }}>
              <Typography
                variant="body1"
                sx={{ wordBreak: "break-word" }}
              ></Typography>
            </Box>
          </Grid>

          <Grid
            sx={{
              display: "flex",
              flexDirection: { xs: "column", md: "row" },
              justifyContent: "space-between",
              pb: 1,
              width: "100%"
            }}>
            <Box sx={{ width: { xs: "100%", md: "50%" } }}>
              <Typography
                variant="body1"
                sx={{ fontWeight: "bold", wordBreak: "break-word" }}
              >
                Cupo Asignado:
              </Typography>
            </Box>
            <Box sx={{ width: { xs: "100%", md: "50%" }, color: "#008000" }}>
              <Typography
                variant="body1"
                sx={{ fontWeight: "bold", wordBreak: "break-word" }}
              >
                {Math.round(Number(clienteT?.CUPO || "0")).toLocaleString()}
              </Typography>
            </Box>
          </Grid>

          <Grid
            sx={{
              display: "flex",
              flexDirection: { xs: "column", md: "row" },
              justifyContent: "space-between",
              pb: 1,
              width: "100%"
            }}>
            <Box sx={{ width: { xs: "100%", md: "50%" } }}>
              <Typography
                variant="body1"
                sx={{ fontWeight: "bold", wordBreak: "break-word" }}
              >
                Por Facturar:
              </Typography>
            </Box>
            <Box sx={{ width: { xs: "100%", md: "50%" } }}>
              <Typography
                variant="body1"
                sx={{ wordBreak: "break-word" }}
              >
                {Math.round(
                  Number(clienteT?.TotalPorFacturar || "0")
                ).toLocaleString()}
              </Typography>
            </Box>
          </Grid>

          <Grid
            sx={{
              display: "flex",
              flexDirection: { xs: "column", md: "row" },
              justifyContent: "space-between",
              pb: 1,
              width: "100%"
            }}>
            <Box sx={{ width: { xs: "100%", md: "50%" } }}>
              <Typography
                variant="body1"
                sx={{ fontWeight: "bold", wordBreak: "break-word" }}
              >
                Prom Tiempo Pago:
              </Typography>
            </Box>
            <Box sx={{ width: { xs: "100%", md: "50%" } }}>
              <Typography
                variant="body1"
                sx={{ wordBreak: "break-word" }}
              ></Typography>
            </Box>
          </Grid>
        </Grid>

        {/* BLOQUE 2 */}
        <Grid sx={{
          flex: "2"
        }}>
          <Grid
            sx={{
              display: "flex",
              flexDirection: { xs: "column", md: "row" },
              justifyContent: "space-between",
              pb: 1,
              width: "100%"
            }}>
            <Box sx={{ width: { xs: "100%", md: "50%" } }}>
              <Typography
                variant="body1"
                sx={{ fontWeight: "bold", wordBreak: "break-word" }}
              >
                Moroso:
              </Typography>
            </Box>
            <Box sx={{ width: { xs: "100%", md: "50%" }, color: "#d32f2f" }}>
              <Typography
                variant="body1"
                sx={{ fontWeight: "bold", wordBreak: "break-word" }}
              >
                {clienteT?.MOROSO || ""}
              </Typography>
            </Box>
          </Grid>

          <Grid
            sx={{
              display: "flex",
              flexDirection: { xs: "column", md: "row" },
              justifyContent: "space-between",
              pb: 1,
              width: "100%"
            }}>
            <Box sx={{ width: { xs: "100%", md: "50%" } }}>
              <Typography
                variant="body1"
                sx={{ fontWeight: "bold", wordBreak: "break-word" }}
              >
                Activo:
              </Typography>
            </Box>
            <Box sx={{ width: { xs: "100%", md: "50%" }, color: "#d32f2f" }}>
              <Typography
                variant="body1"
                sx={{ fontWeight: "bold", wordBreak: "break-word" }}
              >
                {clienteT?.ACTIVO || ""}
              </Typography>
            </Box>
          </Grid>

          <Grid
            sx={{
              display: "flex",
              flexDirection: { xs: "column", md: "row" },
              justifyContent: "space-between",
              pb: 1,
              width: "100%"
            }}>
            <Box sx={{ width: { xs: "100%", md: "50%" } }}>
              <Typography
                variant="body1"
                sx={{ fontWeight: "bold", wordBreak: "break-word" }}
              >
                Fecha Ultima Compra:
              </Typography>
            </Box>
            <Box sx={{ width: { xs: "100%", md: "50%" } }}>
              <Typography
                variant="body1"
                sx={{ wordBreak: "break-word" }}
              ></Typography>
            </Box>
          </Grid>

          <Grid
            sx={{
              display: "flex",
              flexDirection: { xs: "column", md: "row" },
              justifyContent: "space-between",
              pb: 1,
              width: "100%"
            }}>
            <Box sx={{ width: { xs: "100%", md: "50%" } }}>
              <Typography
                variant="body1"
                sx={{ fontWeight: "bold", wordBreak: "break-word" }}
              >
                Fecha Ultimo Pago:
              </Typography>
            </Box>
            <Box sx={{ width: { xs: "100%", md: "50%" } }}>
              <Typography
                variant="body1"
                sx={{ wordBreak: "break-word" }}
              ></Typography>
            </Box>
          </Grid>

          <Grid
            sx={{
              display: "flex",
              flexDirection: { xs: "column", md: "row" },
              justifyContent: "space-between",
              pb: 1,
              width: "100%"
            }}>
            <Box sx={{ width: { xs: "100%", md: "50%" } }}>
              <Typography
                variant="body1"
                sx={{ fontWeight: "bold", wordBreak: "break-word" }}
              >
                Ultimos 6 Meses:
              </Typography>
            </Box>
            <Box sx={{ width: { xs: "100%", md: "50%" } }}>
              <Typography
                variant="body1"
                sx={{ wordBreak: "break-word" }}
              ></Typography>
            </Box>
          </Grid>

          <Grid
            sx={{
              display: "flex",
              flexDirection: { xs: "column", md: "row" },
              justifyContent: "space-between",
              pb: 1,
              width: "100%"
            }}>
            <Box sx={{ width: { xs: "100%", md: "50%" } }}>
              <Typography
                variant="body1"
                sx={{ fontWeight: "bold", wordBreak: "break-word" }}
              >
                Compra:
              </Typography>
            </Box>
            <Box sx={{ width: { xs: "100%", md: "50%" } }}>
              <Typography
                variant="body1"
                sx={{ wordBreak: "break-word" }}
              ></Typography>
            </Box>
          </Grid>

          <Grid
            sx={{
              display: "flex",
              flexDirection: { xs: "column", md: "row" },
              justifyContent: "space-between",
              pb: 1,
              width: "100%"
            }}>
            <Box sx={{ width: { xs: "100%", md: "50%" } }}>
              <Typography
                variant="body1"
                sx={{ fontWeight: "bold", wordBreak: "break-word" }}
              >
                Prom:
              </Typography>
            </Box>
            <Box sx={{ width: { xs: "100%", md: "50%" } }}>
              <Typography
                variant="body1"
                sx={{ wordBreak: "break-word" }}
              ></Typography>
            </Box>
          </Grid>

          <Grid
            sx={{
              display: "flex",
              flexDirection: { xs: "column", md: "row" },
              justifyContent: "space-between",
              pb: 1,
              width: "100%"
            }}>
            <Box sx={{ width: { xs: "100%", md: "50%" } }}>
              <Typography
                variant="body1"
                sx={{ fontWeight: "bold", wordBreak: "break-word" }}
              >
                Cod. Depto: {clienteT?.CODDEPT || ""}
              </Typography>
            </Box>
            <Box sx={{ width: { xs: "100%", md: "50%" } }}>
              <Typography
                variant="body1"
                sx={{ fontWeight: "bold", wordBreak: "break-word" }}
              >
                Cod. Ciudad: {clienteT?.CODCIU || ""}
              </Typography>
            </Box>
          </Grid>

          <Grid
            sx={{
              display: "flex",
              flexDirection: { xs: "column", md: "row" },
              justifyContent: "space-between",
              pb: 1,
              width: "100%"
            }}>
            <Box
              sx={{
                display: "flex",
                alignItems: "flex-start",
                flexWrap: "wrap",
                width: { xs: "100%", sm: "80%", md: "70%" }
              }}>
              <Typography
                variant="body1"
                sx={{ fontWeight: "bold", wordBreak: "break-word" }}
              >
                Notas Cartera:
              </Typography>
              <Box sx={{ width: "100%" }}>
                <TextField
                  multiline
                  rows={3}
                  defaultValue={clienteT?.NOTAS || ""}
                  variant="outlined"
                  fullWidth
                  sx={{
                    "& .MuiOutlinedInput-root": {
                      border: "1px solid #1976d2",
                      p: 0,
                    },
                  }}
                />
              </Box>
            </Box>
          </Grid>
        </Grid>
      </Box>
    </Paper>
  );
};

export default ResumenCartera;
