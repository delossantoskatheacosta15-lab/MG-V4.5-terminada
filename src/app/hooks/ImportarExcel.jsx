"use client";

import React, { useState } from "react";
import { Button, Tooltip } from "@mui/material";
import Swal from "sweetalert2";
import * as XLSX from "xlsx";
import UploadFileIcon from "@mui/icons-material/UploadFile";

const ImportarExcel = ({
  onImportData,
  selectedArticles = [],
  disabled = false,
}) => {
  const [fileStatus, setFileStatus] = useState("Archivo");
  const [hasFile, setHasFile] = useState(false);
  const [fileName, setFileName] = useState("");
  const [loading, setLoading] = useState(false);

  // Campos obligatorios
  const CAMPOS_OBLIGATORIOS = [
    "CODIGO",
    "REFERENCIA",
    "CANT",
    "PRECIO",
    "DESC",
  ];

  const buscarProductosEnBaseDeDatos = async (codigos) => {
    try {
      const response = await fetch(`/api/productos/listar_solo_para_mg`, {
        method: "GET",
        headers: { "Content-Type": "application/json" },
      });

      if (!response.ok) {
        throw new Error(`Error HTTP ${response.status}`);
      }

      const productosBD = await response.json();

      const productosMap = {};
      productosBD.forEach((producto) => {
        if (producto.ARTICULO) {
          productosMap[producto.ARTICULO] = {
            ARTICULO: producto.ARTICULO,
            DESCRIPCION: producto.DESCRIPCION || "",
            SUBLINEA: producto.SUBLINEA || "",
            UNIDAD_EMPAQUE: producto.UNIDAD_EMPAQUE || "",
            PORC_IMPUESTO: parseFloat(producto.PORC_IMPUESTO) || 0,
            PORC_DCTO: parseFloat(producto.PORC_DCTO) || 0,
            TOTAL_DISP: parseFloat(producto.TOTAL_DISP) || 0,
            EXIST_REAL: parseFloat(producto.EXIST_REAL) || 0,
            PRECIOMASIVA: parseFloat(producto.PRECIOMASIVA) || 0,
            PRECIO: parseFloat(producto.PRECIO) || 0,
          };
        }
      });

      return productosMap;
    } catch (error) {
      console.error("Error al buscar productos en BD:", error);
      return {};
    }
  };

  const handleFileUpload = (e) => {
    const input = e.target;
    const file = input.files?.[0];

    if (!file) return;

    const reader = new FileReader();

    reader.onload = async (event) => {
      try {
        setLoading(true);
        const binaryStr = event.target.result;
        const workbook = XLSX.read(binaryStr, { type: "binary" });
        const sheetName = workbook.SheetNames[0];
        const sheet = workbook.Sheets[sheetName];
        const rawData = XLSX.utils.sheet_to_json(sheet, {
          header: 1,
          defval: null,
        });

        if (!rawData || rawData.length === 0) {
          Swal.fire({
            icon: "warning",
            title: "Archivo vacío",
            text: "El archivo Excel no contiene datos.",
          });
          resetFileInput(input);
          setLoading(false);
          return;
        }

        // Títulos sin tildes y en mayúscula: "Código" o "CÓDIGO" cuentan como CODIGO
        const normalizarTitulo = (valor) =>
          valor
            ? String(valor)
                .normalize("NFD")
                .replace(/[\u0300-\u036f]/g, "")
                .trim()
                .toUpperCase()
            : "";

        let headerRowIndex = -1;
        for (let i = 0; i < rawData.length; i++) {
          const row = rawData[i] || [];
          const rowString = row.map(normalizarTitulo);

          const hasAllHeaders = CAMPOS_OBLIGATORIOS.every((header) =>
            rowString.includes(header.toUpperCase()),
          );

          if (hasAllHeaders) {
            headerRowIndex = i;
            break;
          }
        }

        if (headerRowIndex === -1) {
          Swal.fire({
            icon: "error",
            title: "Formato inválido",
            html: `No se encontraron los encabezados requeridos en el archivo.<br/>Los encabezados deben ser: <b>${CAMPOS_OBLIGATORIOS.join(", ")}</b>`,
          });
          resetFileInput(input);
          setLoading(false);
          return;
        }

        const headers = rawData[headerRowIndex].map(normalizarTitulo);

        const headersUpper = headers.map((h) => h.toUpperCase());
        const columnasFaltantes = CAMPOS_OBLIGATORIOS.filter(
          (col) => !headersUpper.includes(col.toUpperCase()),
        );

        if (columnasFaltantes.length > 0) {
          Swal.fire({
            icon: "error",
            title: "Columnas obligatorias faltantes",
            html: `El archivo debe contener: <br/><b>${columnasFaltantes.join(", ")}</b>`,
          });
          resetFileInput(input);
          setLoading(false);
          return;
        }

        const dataRows = rawData
          .slice(headerRowIndex + 1)
          .filter(
            (row) =>
              row &&
              row.length > 0 &&
              !row.every(
                (cell) => cell === null || cell === "" || cell === undefined,
              ),
          );

        if (dataRows.length === 0) {
          Swal.fire({
            icon: "warning",
            title: "Sin datos válidos",
            text: "No se encontraron filas con datos después de los encabezados.",
          });
          resetFileInput(input);
          setLoading(false);
          return;
        }

        const data = dataRows.map((row) => {
          const obj = {};
          headers.forEach((header, index) => {
            obj[header] = row[index] !== undefined ? row[index] : null;
          });
          return obj;
        });

        const datosFiltrados = data.filter((row) => {
          return CAMPOS_OBLIGATORIOS.every((campoObligatorio) => {
            const key = headers.find(
              (h) => h.toUpperCase() === campoObligatorio.toUpperCase(),
            );
            if (!key) return false;

            const valor = row[key];
            return valor !== null && valor !== undefined && valor !== "";
          });
        });

        if (datosFiltrados.length === 0) {
          Swal.fire({
            icon: "warning",
            title: "Sin datos válidos",
            text: "No se encontraron filas con todos los campos obligatorios completos.",
          });
          resetFileInput(input);
          setLoading(false);
          return;
        }

        const codigosExcel = datosFiltrados
          .map((row) => {
            const codigoKey = headers.find((h) => h.toUpperCase() === "CODIGO");
            return row[codigoKey];
          })
          .filter(Boolean);

        const productosBD = await buscarProductosEnBaseDeDatos(codigosExcel);

        const productosCombinados = datosFiltrados.map((row) => {
          const codigoKey = headers.find((h) => h.toUpperCase() === "CODIGO");
          const referenciaKey = headers.find(
            (h) => h.toUpperCase() === "REFERENCIA",
          );
          const cantKey = headers.find((h) => h.toUpperCase() === "CANT");
          const precioKey = headers.find((h) => h.toUpperCase() === "PRECIO");
          const descKey = headers.find((h) => h.toUpperCase() === "DESC");

          const codigo = codigoKey ? String(row[codigoKey]).trim() : "";
          const productoBD = productosBD[codigo] || {};

          return {
            ...productoBD,
            ARTICULO: codigo,
            REFERENCIA:
              referenciaKey && row[referenciaKey]
                ? String(row[referenciaKey]).trim()
                : productoBD.DESCRIPCION || "",
            CANT: cantKey ? parseFloat(row[cantKey]) || 0 : 0,
            cantped: cantKey ? parseFloat(row[cantKey]) || 0 : 0,
            PRECIO: precioKey
              ? parseFloat(row[precioKey]) || productoBD.PRECIO || 0
              : productoBD.PRECIO || 0,
            PORC_DCTO: descKey
              ? parseFloat(row[descKey]) || productoBD.PORC_DCTO || 0
              : productoBD.PORC_DCTO || 0,
            DESC: descKey ? parseFloat(row[descKey]) || 0 : 0,
            DESCRIPCION:
              referenciaKey && row[referenciaKey]
                ? String(row[referenciaKey]).trim()
                : productoBD.DESCRIPCION || "",
          };
        });

        const tieneProductosActuales = selectedArticles.length > 0;

        const confirmacion = await Swal.fire({
          title: tieneProductosActuales
            ? "¿Reemplazar todos los productos?"
            : "¿Importar productos desde Excel?",
          html: `
            <div style="text-align: left;">
              ${
                tieneProductosActuales
                  ? `
                 <p style="color: #d32f2f; font-size: 0.9em;">
                   Se reemplazarán todos los productos actuales
                   por los del archivo <strong>EXCEL</strong>
                 </p>`
                  : ""
              }
            </div>
          `,
          icon: tieneProductosActuales ? "question" : "question",
          showCancelButton: true,
          confirmButtonText: tieneProductosActuales
            ? "Sí, reemplazar"
            : "Sí, importar",
          cancelButtonText: "Cancelar",
          confirmButtonColor: tieneProductosActuales ? "#1976d2" : "#1976d2",
          cancelButtonColor: "#d32f2f",
          focusCancel: tieneProductosActuales,
        });

        if (!confirmacion.isConfirmed) {
          resetFileInput(input);
          setLoading(false);
          return;
        }

        setFileStatus("Cargado");
        setHasFile(true);
        setFileName(file.name);

        onImportData(productosCombinados);

        Swal.fire({
          icon: "success",
          title: "¡Éxito!",
          text: `${productosCombinados.length} productos importados correctamente`,
          timer: 2000,
          showConfirmButton: false,
        });
      } catch (error) {
        console.error("Error al procesar el archivo:", error);
        Swal.fire({
          icon: "error",
          title: "Error",
          text: "Error al procesar el archivo: " + error.message,
        });
        resetFileInput(input);
      } finally {
        setLoading(false);
      }
    };

    reader.onerror = () => {
      Swal.fire({
        icon: "error",
        title: "Error de lectura",
        text: "No se pudo leer el archivo.",
      });
      resetFileInput(input);
      setLoading(false);
    };

    reader.readAsBinaryString(file);
  };

  const resetFileInput = (input) => {
    if (input) input.value = "";
    setFileStatus("Archivo");
    setHasFile(false);
    setFileName("");
  };

  const handleButtonClick = () => {
    if (loading || disabled) return;
    document.getElementById("upload-excel-file").click();
  };

  return (
    <>
      <Tooltip
        title={
          disabled ? "Primero crea el encabezado del pedido" : "Importar Excel"
        }
        arrow
        placement="top"
      >
        <span>
          {" "}
          <Button
            variant="outlined"
            color="success"
            onClick={handleButtonClick}
            disabled={loading || disabled}
            sx={{
              minWidth: 130,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 0.5,
              "&:hover": {
                backgroundColor: disabled
                  ? "transparent"
                  : "rgba(76, 175, 80, 0.04)",
              },
              paddingX: 2,
              opacity: loading || disabled ? 0.5 : 1,
              cursor: disabled ? "not-allowed" : "pointer",
              backgroundColor: disabled ? "#f5f5f5" : "transparent",
              color: disabled ? "#9e9e9e" : "#00796b",
              borderColor: disabled ? "#e0e0e0" : "#00796b",
            }}
          >
            {loading ? (
              "Cargando..."
            ) : (
              <>
                <UploadFileIcon fontSize="small" />
                {hasFile ? (
                  <span
                    style={{
                      fontSize: "12px",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                      maxWidth: "80px",
                    }}
                  >
                    {fileName}
                  </span>
                ) : (
                  "Archivo"
                )}
              </>
            )}
          </Button>
        </span>
      </Tooltip>

      <input
        type="file"
        id="upload-excel-file"
        accept=".xlsx, .xls"
        style={{ display: "none" }}
        onChange={handleFileUpload}
        disabled={loading || disabled}
      />
    </>
  );
};

export default ImportarExcel;
