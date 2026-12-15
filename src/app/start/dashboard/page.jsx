"use client";

// Resumen de los pedidos abiertos (normales y en backorder), con los mismos
// datos de la lista de Pedidos. El servidor no entrega los pedidos ya
// facturados, así que aquí no hay ventas ni comparaciones con meses anteriores.

import { useCallback, useEffect, useMemo, useState } from "react";
import { Box, Button, CircularProgress, MenuItem, Paper, TextField, Typography } from "@mui/material";
import RefreshIcon from "@mui/icons-material/Refresh";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import Banner from "@/app/components/banner/Banner";
import HoraDatos from "@/app/components/tablas/HoraDatos";
import { formatoDinero } from "@/app/utils/formatoDinero";

const VERDE = "#00796b";
const DIA_MS = 24 * 60 * 60 * 1000;
const PERIODOS = [
  { valor: 7, texto: "Últimos 7 días" },
  { valor: 15, texto: "Últimos 15 días" },
  { valor: 30, texto: "Últimos 30 días" },
  { valor: 60, texto: "Últimos 60 días" },
];
const TODOS = 0;

const dosCifras = (n) => String(n).padStart(2, "0");
const claveDia = (fecha) =>
  `${fecha.getFullYear()}-${dosCifras(fecha.getMonth() + 1)}-${dosCifras(fecha.getDate())}`;
const diaCorto = (clave) => `${clave.slice(8, 10)}/${clave.slice(5, 7)}`;
const millones = (valor) => `${Math.round(valor / 1e6).toLocaleString("es-CO")} M`;
const porFacturar = (pedido) => Number(pedido.TOTAL_A_FACTURAR) || 0;
const sumar = (pedidos) => pedidos.reduce((total, p) => total + porFacturar(p), 0);

/** Los 10 grupos con más valor por facturar */
function mayores(pedidos, nombreDe) {
  const grupos = new Map();
  for (const pedido of pedidos) {
    const nombre = nombreDe(pedido) || "Sin dato";
    const grupo = grupos.get(nombre) ?? { nombre, cantidad: 0, valor: 0 };
    grupo.cantidad += 1;
    grupo.valor += porFacturar(pedido);
    grupos.set(nombre, grupo);
  }
  return [...grupos.values()].sort((a, b) => b.valor - a.valor).slice(0, 10);
}

function Dato({ titulo, valor, detalle }) {
  return (
    <Paper elevation={2} sx={{ p: 2, minWidth: 0 }}>
      <Typography sx={{ fontWeight: 700, fontSize: "0.8rem" }}>{titulo}</Typography>
      <Typography
        sx={{ fontWeight: 700, fontSize: "1.5rem", lineHeight: 1.4, overflowWrap: "anywhere" }}
      >
        {valor}
      </Typography>
      <Typography sx={{ fontSize: "0.8rem", color: "#546e7a" }}>{detalle}</Typography>
    </Paper>
  );
}

function Mayores({ titulo, grupos }) {
  const maximo = grupos[0]?.valor || 1;
  return (
    <Paper elevation={2} sx={{ p: 2, minWidth: 0 }}>
      <Typography component="h3" sx={{ fontWeight: 700, fontSize: "0.9rem" }}>
        {titulo}
      </Typography>
      <Typography sx={{ fontSize: "0.8rem", color: "#546e7a", mb: 1.5 }}>
        Los 10 con más valor por facturar
      </Typography>
      {grupos.map(({ nombre, cantidad, valor }) => (
        <Box key={nombre} sx={{ mb: 1.25 }}>
          <Box sx={{ display: "flex", justifyContent: "space-between", gap: 2, fontSize: "0.8rem" }}>
            <span>{nombre}</span>
            <Box component="span" sx={{ whiteSpace: "nowrap" }}>
              <strong>{formatoDinero(valor)}</strong>
              <Box component="span" sx={{ color: "#546e7a" }}>
                {` · ${cantidad} ${cantidad === 1 ? "pedido" : "pedidos"}`}
              </Box>
            </Box>
          </Box>
          <Box
            sx={{
              mt: 0.5,
              height: 8,
              width: `${Math.max((valor / maximo) * 100, 0.5)}%`,
              bgcolor: VERDE,
              borderRadius: "0 4px 4px 0",
            }}
          />
        </Box>
      ))}
    </Paper>
  );
}

function DetalleDia({ active, payload }) {
  if (!active || !payload?.length) return null;
  const { dia, valor, cantidad } = payload[0].payload;
  return (
    <Paper elevation={3} sx={{ px: 1.5, py: 1, fontSize: "0.8rem" }}>
      <div>{diaCorto(dia)}</div>
      <strong>{formatoDinero(valor)}</strong>
      <div>{`${cantidad} ${cantidad === 1 ? "pedido" : "pedidos"}`}</div>
    </Paper>
  );
}

export default function Reportes() {
  const [pedidos, setPedidos] = useState([]);
  const [vendedores, setVendedores] = useState({});
  const [hora, setHora] = useState(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(false);
  const [periodo, setPeriodo] = useState(30);

  const cargar = useCallback(async (refrescar) => {
    setCargando(true);
    setError(false);
    try {
      const response = await fetch(`/api/pedidos/${refrescar ? "?refrescar=1" : ""}`);
      const datos = await response.json();
      if (!response.ok || !Array.isArray(datos)) throw new Error(`HTTP ${response.status}`);
      setPedidos(datos);
      setHora(new Date());
    } catch (e) {
      console.warn("No se pudieron cargar los pedidos:", e.message);
      setError(true);
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    cargar(false);
    // Nombres de los vendedores; si no llegan, se muestra solo el código
    fetch("/api/pedidos/informes/vendedores/listar/")
      .then((r) => (r.ok ? r.json() : []))
      .then((lista) => {
        if (!Array.isArray(lista)) return;
        setVendedores(
          Object.fromEntries(lista.map((v) => [String(v.VENDEDOR).trim(), String(v.NOMBRE).trim()])),
        );
      })
      .catch(() => {});
  }, [cargar]);

  const resumen = useMemo(() => {
    const hoy = hora ?? new Date(0);
    const desde = periodo === TODOS ? "" : claveDia(new Date(hoy.getTime() - (periodo - 1) * DIA_MS));
    const lista = pedidos.filter((p) => String(p.FECHA_PEDIDO ?? "").slice(0, 10) >= desde);

    // Un punto por día, también los días sin pedidos. "Todos" se dibuja con
    // los últimos 60 días: antes de eso solo quedan pedidos sueltos.
    const dias = new Map();
    for (let i = (periodo || 60) - 1; i >= 0; i--) {
      const dia = claveDia(new Date(hoy.getTime() - i * DIA_MS));
      dias.set(dia, { dia, valor: 0, cantidad: 0 });
    }
    for (const pedido of lista) {
      const dia = dias.get(String(pedido.FECHA_PEDIDO ?? "").slice(0, 10));
      if (!dia) continue;
      dia.cantidad += 1;
      dia.valor += porFacturar(pedido);
    }

    const de = (filtro) => {
      const grupo = lista.filter(filtro);
      return { cantidad: grupo.length.toLocaleString("es-CO"), valor: formatoDinero(sumar(grupo)) };
    };
    return {
      total: de(() => true),
      normales: de((p) => p.ESTADO === "N"),
      backorder: de((p) => p.ESTADO === "B"),
      retenidos: de((p) => p.AUTORIZADONOM === "RETENIDO"),
      dias: [...dias.values()],
      vendedores: mayores(lista, (p) => {
        const codigo = String(p.VENDEDOR ?? "").trim();
        return vendedores[codigo] ? `${codigo} - ${vendedores[codigo]}` : codigo;
      }),
      departamentos: mayores(lista, (p) => String(p.DEPTO ?? "").trim()),
    };
  }, [pedidos, vendedores, periodo, hora]);

  return (
    <>
      <Banner />
      <Box sx={{ maxWidth: 1400, mx: "auto", p: 2 }}>
        <Paper
          elevation={1}
          sx={{ px: 2, py: 1.5, mb: 2, display: "flex", alignItems: "center", gap: 2, flexWrap: "wrap" }}
        >
          <Box sx={{ mr: "auto" }}>
            <Typography component="h2" sx={{ fontWeight: 700, fontSize: "1rem", lineHeight: 1.3 }}>
              RESUMEN DE PEDIDOS ABIERTOS
            </Typography>
            <HoraDatos hora={hora} cargando={cargando} error={error} />
          </Box>
          <TextField
            select
            size="small"
            label="Fecha del pedido"
            value={periodo}
            onChange={(e) => setPeriodo(Number(e.target.value))}
            sx={{ minWidth: 180 }}
          >
            {PERIODOS.map(({ valor, texto }) => (
              <MenuItem key={valor} value={valor}>
                {texto}
              </MenuItem>
            ))}
            <MenuItem value={TODOS}>Todos</MenuItem>
          </TextField>
          <Button
            variant="contained"
            color="neutro"
            startIcon={<RefreshIcon />}
            onClick={() => cargar(true)}
            disabled={cargando}
          >
            {cargando ? "Cargando..." : "Actualizar"}
          </Button>
        </Paper>

        {!hora ? (
          <Box sx={{ display: "flex", justifyContent: "center", py: 10 }}>
            {error ? (
              <Typography color="error">
                No se pudieron cargar los pedidos. Intente de nuevo con Actualizar.
              </Typography>
            ) : (
              <CircularProgress />
            )}
          </Box>
        ) : (
          <>
            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr", lg: "repeat(4, 1fr)" },
                gap: 2,
                mb: 2,
              }}
            >
              <Dato
                titulo="POR FACTURAR"
                valor={resumen.total.valor}
                detalle={`${resumen.total.cantidad} pedidos abiertos`}
              />
              <Dato
                titulo="NORMALES"
                valor={resumen.normales.valor}
                detalle={`${resumen.normales.cantidad} pedidos`}
              />
              <Dato
                titulo="EN BACKORDER"
                valor={resumen.backorder.valor}
                detalle={`${resumen.backorder.cantidad} pedidos`}
              />
              <Dato
                titulo="RETENIDOS EN CARTERA"
                valor={resumen.retenidos.valor}
                detalle={`${resumen.retenidos.cantidad} pedidos`}
              />
            </Box>

            <Paper elevation={2} sx={{ p: 2, mb: 2 }}>
              <Typography component="h3" sx={{ fontWeight: 700, fontSize: "0.9rem" }}>
                VALOR POR FACTURAR SEGÚN EL DÍA DEL PEDIDO
              </Typography>
              <Typography sx={{ fontSize: "0.8rem", color: "#546e7a", mb: 1 }}>
                En millones de pesos. Solo lo que sigue abierto: lo ya facturado no aparece.
              </Typography>
              <Box sx={{ height: 260 }}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={resumen.dias} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                    <CartesianGrid vertical={false} stroke="#e9ecef" />
                    <XAxis
                      dataKey="dia"
                      tickFormatter={diaCorto}
                      tickLine={false}
                      axisLine={{ stroke: "#cfd8dc" }}
                      tick={{ fontSize: 12, fill: "#546e7a" }}
                      minTickGap={16}
                    />
                    <YAxis
                      tickFormatter={millones}
                      tickLine={false}
                      axisLine={false}
                      tick={{ fontSize: 12, fill: "#546e7a" }}
                      width={64}
                    />
                    <Tooltip content={<DetalleDia />} cursor={{ fill: "rgba(0, 121, 107, 0.08)" }} />
                    <Bar
                      dataKey="valor"
                      fill={VERDE}
                      radius={[4, 4, 0, 0]}
                      maxBarSize={28}
                      isAnimationActive={false}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </Box>
            </Paper>

            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" }, gap: 2 }}>
              <Mayores titulo="POR VENDEDOR" grupos={resumen.vendedores} />
              <Mayores titulo="POR DEPARTAMENTO" grupos={resumen.departamentos} />
            </Box>
          </>
        )}
      </Box>
    </>
  );
}
