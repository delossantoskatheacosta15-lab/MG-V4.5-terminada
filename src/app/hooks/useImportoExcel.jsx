//Este codigo tiene algo, y es que busca en especifico los campos
//obligatorios para el excel, obvio esta repartido entre PedidosC
//y useImportoExcel, asi que ten cuidado y si lo necesitas modificar
//hazlo pero ya sabes que es delicado
"use client";

import React, { useState } from "react";
import { Button, Tooltip, CircularProgress } from "@mui/material";
import Swal from "sweetalert2";
// La librería de Excel pesa unos 460 KB: se descarga solo cuando se usa,
// no al abrir la pantalla
const cargarXLSX = () => import("xlsx");
import UploadFileIcon from "@mui/icons-material/UploadFile";
import { agruparPorCodigo } from "@/app/utils/agruparExcel";

// Otras formas de escribir los títulos del Excel (en mayúscula, solo letras
// y números) y el título que usa la app
const TITULOS_EQUIVALENTES = {
  CANTIDAD: "CANT",
  CANTIDADES: "CANT",
  CANTPED: "CANT",
  DESCUENTO: "DESC",
  DCTO: "DESC",
  DTO: "DESC",
  DESCFIN: "DESC_FIN",
  DESCFINAN: "DESC_FIN",
  DESCFINANCIERO: "DESC_FIN",
  DESCUENTOFIN: "DESC_FIN",
  DESCUENTOFINANCIERO: "DESC_FIN",
  DCTOFIN: "DESC_FIN",
  DTOFIN: "DESC_FIN",
  DFIN: "DESC_FIN",
};

const UseImportoExcel = ({
  onImportData,
  existingProducts = [],
  editMode = false,
  deshabilitarExcel = false,
}) => {
  const [loading, setLoading] = useState(false);

  const handleFileUpload = async (e) => {
    const input = e.target;
    const file = input.files?.[0];

    if (!file) {
      input.value = "";
      return;
    }

    if (deshabilitarExcel) {
      Swal.fire({
        icon: "info",
        title: "Opción no disponible",
        text: "No se puede modificar este pedido desde Excel nuevamente.",
        timer: 3000,
      });
      input.value = "";
      return;
    }

    if (!editMode) {
      Swal.fire({
        icon: "warning",
        title: "Modo edición requerido",
        text: "Activa el modo edición para importar productos",
        timer: 2000,
      });
      input.value = "";
      return;
    }

    const confirmacion = await Swal.fire({
      title: "¿Importar desde Excel?",
      text: `Se importaran productos desde ${file.name}`,
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "Importar",
      cancelButtonText: "Cancelar",
      confirmButtonColor: "#00796b",
      cancelButtonColor: "#37474f",
    });

    if (!confirmacion.isConfirmed) {
      input.value = "";
      return;
    }

    setLoading(true);

    try {
      const data = await readExcelFile(file);

      if (!data || data.length === 0) {
        throw new Error(
          "No se encontraron productos en el archivo. Revisa que la columna CODIGO tenga los códigos.",
        );
      }

      const productosFormateados = data.map((row, index) => ({
        // Todas las columnas del Excel (IVA, DESC_FIN...) y luego las de siempre
        ...row,
        ARTICULO: row.CODIGO ? String(row.CODIGO).trim() : `ART_${index}`,
        DESCRIPCION: row.REFERENCIA || "",
        CODIGO: row.CODIGO ? String(row.CODIGO).trim() : "",
        REFERENCIA: row.REFERENCIA || "",
        CANT: parseFloat(row.CANT) || 1,
        PRECIO: parseFloat(row.PRECIO) || 1000,
        DESC: parseFloat(row.DESC) || 0,
        CANTIDAD_PEDIDA: parseFloat(row.CANT) || 1,
        PRECIO_UNITARIO: parseFloat(row.PRECIO) || 1000,
        PORC_DESCUENTO: parseFloat(row.DESC) || 0,
      }));
      // Códigos repetidos en el archivo: una sola fila con la cantidad sumada
      const { filas: productosSinRepetir } = agruparPorCodigo(productosFormateados);
      onImportData(productosSinRepetir, true, true);
    } catch (error) {
      // El error ya se le muestra al usuario; console.error abre el aviso rojo de Next
      console.warn("Error procesando Excel:", error.message);
      onImportData([], false, false);
      Swal.fire({
        icon: "error",
        title: "Error",
        text: error.message || "Error al procesar el archivo Excel",
      });
    } finally {
      setLoading(false);
      input.value = "";
    }
  };

  const readExcelFile = (file) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();

      //desde aqui es la parte mas importante del codigo, tener cuidado
      reader.onload = async (event) => {
        try {
          const XLSX = await cargarXLSX();
          const binaryStr = event.target.result;
          const workbook = XLSX.read(binaryStr, { type: "binary" });
          const sheetName = workbook.SheetNames[0];
          const sheet = workbook.Sheets[sheetName];

          const rawData = XLSX.utils.sheet_to_json(sheet, {
            header: 1,
            defval: null,
            raw: false,
          });

          let headerRowIndex = -1;
          for (let i = 0; i < Math.min(20, rawData.length); i++) {
            const row = rawData[i] || [];
            const rowText = row
              .map((cell) => (cell ? String(cell).toUpperCase() : ""))
              .join(" ");

            const hasCodigo =
              rowText.includes("CODIGO") || rowText.includes("CÓDIGO");
            const hasPrecio = rowText.includes("PRECIO");
            const hasCant = rowText.includes("CANT");

            if (hasCodigo && hasPrecio && hasCant) {
              headerRowIndex = i;
              break;
            }
          }

          if (headerRowIndex === -1) {
            reject(
              new Error(
                "No se encontraron los encabezados CODIGO, PRECIO, CANT en el archivo",
              ),
            );
            return;
          }

          // Títulos sin tildes y en mayúscula: "Código" o "CÓDIGO" cuentan como
          // CODIGO. También se aceptan otras formas de escribirlos (sin
          // importar espacios, puntos o guiones): "cantidad" cuenta como CANT,
          // "descuento" como DESC y "desc.fin" como DESC_FIN
          const headers = rawData[headerRowIndex].map((h) => {
            if (!h) return "";
            const titulo = String(h)
              .normalize("NFD")
              .replace(/[\u0300-\u036f]/g, "")
              .trim()
              .toUpperCase();
            return TITULOS_EQUIVALENTES[titulo.replace(/[^A-Z0-9]/g, "")] || titulo;
          });

          const dataRows = rawData
            .slice(headerRowIndex + 1)
            .filter(
              (row) => row && row.some((cell) => cell !== null && cell !== ""),
            );

          const data = dataRows.map((row) => {
            const obj = {};
            headers.forEach((header, idx) => {
              if (header && header.trim() !== "") {
                obj[header] = row[idx] !== undefined ? row[idx] : null;
              }
            });
            return obj;
          });

          const validData = data.filter(
            (row) => row.CODIGO && String(row.CODIGO).trim() !== "",
          );
          resolve(validData);
        } catch (error) {
          reject(error);
        }
      };

      reader.onerror = () => {
        reject(new Error("Error al leer el archivo"));
      };

      reader.readAsBinaryString(file);
    });
  };

  const handleButtonClick = () => {
    if (deshabilitarExcel) {
      Swal.fire({
        icon: "info",
        title: "Opción deshabilitada",
        text: "Ya se importó un archivo Excel previamente para este pedido.",
        timer: 2500,
      });
      return;
    }

    if (!editMode) {
      Swal.fire({
        icon: "warning",
        title: "Modo edición requerido",
        text: "Activa el modo edición para importar productos",
        timer: 2000,
      });
      return;
    }

    document.getElementById("excel-upload-input").click();
  };

  return (
    <>
      <Tooltip
        title={loading ? "Procesando..." : "Importar desde Excel"}
        arrow
        placement="top"
      >
        <span>
          <Button
            variant="contained"
            color="excel"
            onClick={handleButtonClick}
            disabled={deshabilitarExcel || loading || !editMode}
            sx={{
              width: 45,
              height: 35,
              minWidth: 45,
              padding: 0,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              opacity: deshabilitarExcel || !editMode ? 0.5 : 1,
              cursor:
                deshabilitarExcel || loading || !editMode
                  ? "not-allowed"
                  : "pointer",
            }}
          >
            {loading ? (
              <>
                <CircularProgress size={20} />
                <span style={{ fontSize: "16px" }}>Cargando...</span>
              </>
            ) : (
              <>
                <UploadFileIcon sx={{ fontSize: 25 }} />
                <span style={{ fontSize: "12px" }}></span>
              </>
            )}
          </Button>
        </span>
      </Tooltip>
      <input
        type="file"
        id="excel-upload-input"
        accept=".xlsx, .xls"
        style={{ display: "none" }}
        onChange={handleFileUpload}
      />
    </>
  );
};

export default UseImportoExcel;
