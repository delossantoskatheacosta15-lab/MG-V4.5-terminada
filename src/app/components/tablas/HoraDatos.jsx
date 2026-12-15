"use client";

// "Actualizado a las 09:40": de cuándo son los datos de un informe (useInforme)

import { Typography } from "@mui/material";

const hoy = new Intl.DateTimeFormat("es-CO", { hour: "2-digit", minute: "2-digit", hour12: false });
const otroDia = new Intl.DateTimeFormat("es-CO", {
  day: "2-digit",
  month: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

export default function HoraDatos({ hora, cargando, error }) {
  if (!hora) return null;
  const esHoy = hora.toDateString() === new Date().toDateString();
  const texto = (esHoy ? hoy : otroDia).format(hora);
  return (
    <Typography variant="caption" sx={{ display: "block", color: error ? "#d32f2f" : "#546e7a" }}>
      {cargando
        ? `Datos de las ${texto}, actualizando...`
        : error
          ? `No se pudo actualizar. Datos de las ${texto}`
          : `Actualizado a las ${texto}`}
    </Typography>
  );
}
