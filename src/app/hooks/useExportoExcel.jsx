"use client";

// La librería de Excel pesa unos 460 KB: se descarga solo cuando se usa,
// no al abrir la pantalla
const cargarXLSX = () => import("xlsx");
import { useState } from "react";
import { Button } from "@mui/material";
import Swal from "sweetalert2";
import { fechaParaArchivo, nombreDeArchivo } from "@/app/utils/abrirPdf";
import TableViewIcon from "@mui/icons-material/TableView";

// Campos de dinero: se exportan redondeados (sin decimales).
// Porcentajes (PORC_*) y cantidades se dejan como vienen.
const esCampoDinero = (campo) =>
  /^(PRECIO.*|TOTAL|TOTAL_A_FACTURAR|TOTAL_MERCADERIA)$/i.test(campo);

const redondearDinero = (datos) =>
  datos.map((fila) => {
    if (!fila || typeof fila !== "object") return fila;
    const copia = { ...fila };
    for (const campo of Object.keys(copia)) {
      const valor = copia[campo];
      if (!esCampoDinero(campo) || valor === null || valor === "") continue;
      const numero = Number(valor);
      if (!isNaN(numero)) copia[campo] = Math.round(numero);
    }
    return copia;
  });

// Sin nombre, el archivo se llama como la pantalla y la fecha:
// "Pedidos 09-12-2026.xlsx"
const nombrePorDefecto = () => {
  const pantalla = (document.title || "").trim() || "Datos";
  return nombreDeArchivo(`${pantalla} ${fechaParaArchivo()}`, "xlsx");
};

// La hoja como se ve la tabla: cada columna del ancho de su texto y los
// números con punto de miles (siguen siendo números, se pueden sumar)
const darFormatoDeTabla = (hoja, filas) => {
  hoja["!cols"] = Object.keys(filas[0]).map((titulo) => ({
    wch:
      Math.max(
        titulo.length,
        ...filas.map((fila) => String(fila[titulo] ?? "").length),
      ) + 2,
  }));
  Object.values(hoja).forEach((celda) => {
    if (celda?.t === "n")
      celda.z = Number.isInteger(celda.v) ? "#,##0" : "#,##0.0##";
  });
};

// datos: las filas, o una función que las arma al dar clic
const BotonExcel = ({
  datos: origen,
  disabled = false,
  nombreArchivo,
  comoTabla = false,
}) => {
  const [loading, setLoading] = useState(false);

  const handleDownload = async () => {
    const datos = typeof origen === "function" ? origen() : origen;
    if (!Array.isArray(datos) || datos.length === 0) {
      Swal.fire({
        icon: "info",
        title: "No hay datos para exportar",
        text: "Realiza una búsqueda o carga los datos antes de generar el Excel.",
        confirmButtonText: "Entendido",
      });
      return;
    }

    setLoading(true);

    try {
      const XLSX = await cargarXLSX();
      const libro = XLSX.utils.book_new();
      const hoja = XLSX.utils.json_to_sheet(redondearDinero(datos));
      if (comoTabla) darFormatoDeTabla(hoja, datos);
      XLSX.utils.book_append_sheet(libro, hoja, "Datos");
      XLSX.writeFile(libro, nombreArchivo || nombrePorDefecto());
    } catch (error) {
      console.error("Error al generar el archivo Excel", error);
      Swal.fire({
        icon: "error",
        title: "No se pudo generar el Excel",
        text: "Intenta nuevamente. Si el problema continúa, avisa al administrador de la app.",
        confirmButtonText: "Cerrar",
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Button
      title="Exportar tabla en excel"
      aria-label="Exportar tabla en excel"
      variant="contained"
      color="excel"
      startIcon={<TableViewIcon />}
      onClick={handleDownload}
      disabled={loading || disabled}
      sx={{
        width: "auto",
        whiteSpace: "normal",
        wordBreak: { xs: "break-word", sm: "normal" },
      }}
    >
      {loading ? "Generando..." : "Excel"}
    </Button>
  );
};

export default BotonExcel;
