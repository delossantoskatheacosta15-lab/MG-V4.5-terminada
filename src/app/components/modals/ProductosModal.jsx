"use client";

import {
  Box,
  Button,
  IconButton,
  InputAdornment,
  Modal,
  TextField,
  Typography,
  useMediaQuery,
  CircularProgress,
} from "@mui/material";
import { DataGrid, GridCloseIcon, GridToolbar, useGridApiRef } from "@mui/x-data-grid";
import { useCallback, useEffect, useState, useRef } from "react";
import Swal from "sweetalert2";
import { Conexion } from "@/conexion";
import { modeloSeleccion, idsSeleccion } from "@/app/utils/seleccionGrid";
import AddIcon from "@mui/icons-material/Add";
import CloseIcon from "@mui/icons-material/Close";

const modalStyle = {
  position: "absolute",
  top: "50%",
  left: "50%",
  transform: "translate(-50%, -50%)",
  maxHeight: "90vh",
  maxWidth: "90vw",
  width: "90vw",
  overflowY: "auto",
  overflowX: "hidden",
  padding: "16px",
  bgcolor: "#fff",
  border: "2px solid #000",
  boxShadow: 24,
};

const formatColombianNumber = (value) => {
  if (value === null || value === undefined || value === "") return "";
  const num =
    typeof value === "string"
      ? parseFloat(value.replace(",", "."))
      : Number(value);
  if (isNaN(num)) return "";
  return Math.round(num).toLocaleString("es-CO");
};

const ProductosModal = ({
  open,
  onClose,
  setOpen,
  addArticlesToOrder,
  setSelectedArticles,
  setSubTotal,
  setTotal,
  selectedArticles = [],
}) => {
  const [productsData, setProductsData] = useState([]);
  const [quantities, setQuantities] = useState({});
  const [prices, setPrices] = useState({});
  const [discounts, setDiscounts] = useState({});
  const [busqueda, setBusqueda] = useState("");
  const [terminoBusqueda, setTerminoBusqueda] = useState("");
  const [selectedProductRows, setSelectedProductRows] = useState([]);
  const [cargando, setCargando] = useState(false);
  const [errorCarga, setErrorCarga] = useState(false);
  const [totalProductos, setTotalProductos] = useState(0);

  const [paginationModel, setPaginationModel] = useState({
    page: 0,
    pageSize: 12,
  });

  // Usar useRef para almacenar los valores temporales sin causar re-renderizados
  const tempValuesRef = useRef({});
  const isRestoringRef = useRef(false);

  const inputRef = useRef(null);
  const isFirstLoad = useRef(true);
  const isSmallScreen = useMediaQuery("(max-width:600px)");

  const getExistingArticleCodes = useCallback(() => {
    return new Set(selectedArticles.map((article) => article.ARTICULO));
  }, [selectedArticles]);


  // Flechas ↑ ↓ en CANT, PRECIO y %D1: pasan a la misma casilla de la fila
  // de arriba o de abajo (el clic sigue funcionando igual)
  const apiRef = useGridApiRef();
  const moverConFlechas = (e, id, campo) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    e.stopPropagation();
    const api = apiRef.current;
    if (!api) return;
    const ids = api.getSortedRowIds();
    const destino = ids.indexOf(id) + (e.key === "ArrowDown" ? 1 : -1);
    if (destino < 0 || destino >= ids.length) return;
    api.scrollToIndexes({ rowIndex: destino });
    const idDestino = String(ids[destino]);
    const enfocar = (intento = 0) => {
      const raiz = api.rootElementRef?.current || document;
      const fila = [...raiz.querySelectorAll(".MuiDataGrid-row")].find(
        (r) => r.getAttribute("data-id") === idDestino,
      );
      const input = fila?.querySelector(`[data-field="${campo}"] input`);
      if (input) {
        input.focus();
        input.select();
      } else if (intento < 15) {
        requestAnimationFrame(() => enfocar(intento + 1));
      }
    };
    enfocar();
  };
  const productModalColumns = [
    { field: "ARTICULO", headerName: "CÓDIGO", width: 130 },
    { field: "DESCRIPCION", headerName: "REFERENCIA", width: 500 },
    {
      field: "CANTIDAD",
      headerName: "CANT",
      width: 120,
      renderCell: (params) => (
        <TextField
          value={quantities[params.id] ?? ""}
          onChange={(e) => {
            let raw = e.target.value.replace(",", ".");
            if (/^\d*\.?\d*$/.test(raw)) {
              setQuantities((prev) => ({ ...prev, [params.id]: raw }));
              // Guardar en ref sin causar re-render
              if (!tempValuesRef.current[params.id]) {
                tempValuesRef.current[params.id] = {};
              }
              tempValuesRef.current[params.id].quantity = raw;
              tempValuesRef.current[params.id].product = params.row;
            }
          }}
          onBlur={(e) => {
            let raw = e.target.value.replace(",", ".");
            let num = parseFloat(raw);
            if (isNaN(num) || num < 0) {
              setQuantities((prev) => ({ ...prev, [params.id]: "" }));
              if (tempValuesRef.current[params.id]) {
                delete tempValuesRef.current[params.id].quantity;
                if (
                  Object.keys(tempValuesRef.current[params.id]).length === 0
                ) {
                  delete tempValuesRef.current[params.id];
                }
              }
            } else {
              setQuantities((prev) => ({ ...prev, [params.id]: num }));
              if (!tempValuesRef.current[params.id]) {
                tempValuesRef.current[params.id] = {};
              }
              tempValuesRef.current[params.id].quantity = num;
              tempValuesRef.current[params.id].product = params.row;
            }
          }}
          sx={{ width: "110px", "& input": { textAlign: "right" } }}
          onKeyDown={(e) => moverConFlechas(e, params.id, "CANTIDAD")}
          variant="outlined"
          size="small"
          type="text"
          slotProps={{
            htmlInput: {
              inputMode: "decimal",
              step: "0.1",
              min: 0,
            }
          }}
        />
      ),
    },
    {
      field: "PRECIO",
      headerName: "PRECIO",
      width: 140,
      renderCell: (params) => (
        <TextField
          value={
            prices[params.id] !== undefined
              ? prices[params.id]
              : formatColombianNumber(params.row.PRECIO)
          }
          onChange={(e) => {
            let raw = e.target.value.replace(/\./g, "");
            if (/^\d*$/.test(raw)) {
              setPrices((prev) => ({ ...prev, [params.id]: raw }));
              if (!tempValuesRef.current[params.id]) {
                tempValuesRef.current[params.id] = {};
              }
              tempValuesRef.current[params.id].price = raw;
              tempValuesRef.current[params.id].product = params.row;
            }
          }}
          onBlur={(e) => {
            let raw = e.target.value.replace(/\./g, "");
            let num = parseInt(raw, 10);
            if (isNaN(num) || num < 0) {
              setPrices((prev) => {
                const updated = { ...prev };
                delete updated[params.id];
                return updated;
              });
              if (tempValuesRef.current[params.id]) {
                delete tempValuesRef.current[params.id].price;
                if (
                  Object.keys(tempValuesRef.current[params.id]).length === 0
                ) {
                  delete tempValuesRef.current[params.id];
                }
              }
            } else {
              setPrices((prev) => ({ ...prev, [params.id]: num }));
              if (!tempValuesRef.current[params.id]) {
                tempValuesRef.current[params.id] = {};
              }
              tempValuesRef.current[params.id].price = num;
              tempValuesRef.current[params.id].product = params.row;
            }
          }}
          onFocus={(e) => {
            const value =
              prices[params.id] !== undefined
                ? prices[params.id]
                : params.row.PRECIO
                  ? Math.round(parseFloat(params.row.PRECIO))
                  : "";
            e.target.value = value;
          }}
          sx={{ width: "130px", "& input": { textAlign: "right" } }}
          onKeyDown={(e) => moverConFlechas(e, params.id, "PRECIO")}
          variant="outlined"
          size="small"
          slotProps={{
            htmlInput: {
              inputMode: "numeric",
              min: 0,
            }
          }}
        />
      ),
    },
    {
      field: "PORC_DCTO",
      headerName: "%D1",
      width: 100,
      renderCell: (params) => (
        <TextField
          value={discounts[params.id] ?? params.row.PORC_DCTO ?? ""}
          onChange={(e) => {
            let raw = e.target.value.replace(",", ".");
            if (/^\d*\.?\d*$/.test(raw)) {
              setDiscounts((prev) => ({ ...prev, [params.id]: raw }));
              if (!tempValuesRef.current[params.id]) {
                tempValuesRef.current[params.id] = {};
              }
              tempValuesRef.current[params.id].discount = raw;
              tempValuesRef.current[params.id].product = params.row;
            }
          }}
          onBlur={(e) => {
            let raw = e.target.value.replace(",", ".");
            let num = parseFloat(raw);
            if (isNaN(num)) {
              setDiscounts((prev) => ({ ...prev, [params.id]: "" }));
              if (tempValuesRef.current[params.id]) {
                delete tempValuesRef.current[params.id].discount;
                if (
                  Object.keys(tempValuesRef.current[params.id]).length === 0
                ) {
                  delete tempValuesRef.current[params.id];
                }
              }
            } else {
              if (num > 100) num = 100;
              if (num < 0) num = 0;
              setDiscounts((prev) => ({ ...prev, [params.id]: num }));
              if (!tempValuesRef.current[params.id]) {
                tempValuesRef.current[params.id] = {};
              }
              tempValuesRef.current[params.id].discount = num;
              tempValuesRef.current[params.id].product = params.row;
            }
          }}
          sx={{ width: "90px", "& input": { textAlign: "right" } }}
          onKeyDown={(e) => moverConFlechas(e, params.id, "PORC_DCTO")}
          variant="outlined"
          size="small"
          type="text"
          slotProps={{
            htmlInput: {
              inputMode: "decimal",
              step: "0.1",
              min: 0,
              max: 100,
            }
          }}
        />
      ),
    },
    { field: "UNIDAD_EMPAQUE", headerName: "EMP", width: 110 },
    {
      field: "TOTAL_DISP",
      headerName: "DISP",
      width: 110,
      valueFormatter: (value) => formatColombianNumber(value),
    },
    {
      field: "EXIST_REAL",
      headerName: "EXIST-REAL",
      width: 120,
      valueFormatter: (value) => formatColombianNumber(value),
    },
    {
      field: "PORC_IMPUESTO",
      headerName: "%IVA",
      width: 100,
      valueFormatter: (value) => formatColombianNumber(value),
    },
    {
      field: "PRECIOMASIVA",
      headerName: "MASIVA",
      width: 130,
      valueFormatter: (value) => formatColombianNumber(value),
    },
  ];

  const obtenerProductos = useCallback(
    async (page = 0, pageSize = paginationModel.pageSize, search = "") => {
      try {
        setCargando(true);
        setErrorCarga(false);

        const limit = Math.min(pageSize, 1000);
        const skip = page * limit;

        const params = new URLSearchParams({
          skip: String(skip),
          limit: String(limit),
        });

        if (search && search.trim() !== "") {
          params.append("search", search.trim());
        }

        const url = `${Conexion.url}/productos/listar_solo_para_mg/paginacion?${params}`;
        console.log("URL productos:", url);

        const response = await fetch(url, {
          method: "GET",
          headers: { "Content-Type": "application/json" },
        });

        if (!response.ok) {
          throw new Error(`Error HTTP: ${response.status}`);
        }

        const data = await response.json();
        console.log("Datos productos recibidos:", data);

        let productos = [];
        let totalRegistros = 0;

        if (Array.isArray(data)) {
          productos = data;
          totalRegistros =
            data.length < limit ? skip + data.length : skip + limit + 1;
        } else if (data.products && Array.isArray(data.products)) {
          productos = data.products;
          totalRegistros = data.total || data.products.length;
        } else if (data.data && Array.isArray(data.data)) {
          productos = data.data;
          totalRegistros = data.total || data.data.length;
        } else {
          productos = data.data || data;
          totalRegistros = Array.isArray(productos) ? productos.length : 0;
        }

        const sanitizedData = productos.map((product) => ({
          ...product,
          id: product.ARTICULO || product.id || product.codigo,
          PRECIO: parseFloat(product.PRECIO) || 0,
          PORC_IMPUESTO: parseFloat(product.PORC_IMPUESTO) || 0,
          PORC_DCTO: parseFloat(product.PORC_DCTO) || 0,
          TOTAL_DISP: parseFloat(product.TOTAL_DISP) || 0,
          EXIST_REAL: parseFloat(product.EXIST_REAL) || 0,
          PRECIOMASIVA: parseFloat(product.PRECIOMASIVA) || 0,
        }));

        setProductsData(sanitizedData);
        setTotalProductos(totalRegistros);
        setErrorCarga(false);

        if (!isRestoringRef.current) {
          isRestoringRef.current = true;

          const newQuantities = {};
          const newPrices = {};
          const newDiscounts = {};

          Object.entries(tempValuesRef.current).forEach(([productId, data]) => {
            if (data.quantity !== undefined && data.quantity !== "") {
              newQuantities[productId] = data.quantity;
            }
            if (data.price !== undefined && data.price !== "") {
              newPrices[productId] = data.price;
            }
            if (data.discount !== undefined && data.discount !== "") {
              newDiscounts[productId] = data.discount;
            }
          });

          setQuantities(newQuantities);
          setPrices(newPrices);
          setDiscounts(newDiscounts);
          setTimeout(() => {
            isRestoringRef.current = false;
          }, 100);
        }
      } catch (error) {
        console.error("Error al encontrar los productos:", error);
        setErrorCarga(true);
        Swal.fire({
          title: "Error de conexión",
          text: "No se pudieron cargar los productos: " + error.message,
          icon: "error",
          confirmButtonColor: "#00796b",
        });
      } finally {
        setCargando(false);
      }
    },
    [paginationModel.pageSize],
  );

  useEffect(() => {
    if (open) {
      // Limpiar todo al abrir el modal
      setQuantities({});
      setPrices({});
      setDiscounts({});
      setBusqueda("");
      setTerminoBusqueda("");
      setSelectedProductRows([]);
      tempValuesRef.current = {};
      isRestoringRef.current = false;
      setPaginationModel((prev) => ({ ...prev, page: 0 }));
      obtenerProductos(0, paginationModel.pageSize, "");
      isFirstLoad.current = true;
    }
  }, [open, paginationModel.pageSize]);

  useEffect(() => {
    if (open && !isFirstLoad.current) {
      obtenerProductos(
        paginationModel.page,
        paginationModel.pageSize,
        terminoBusqueda,
      );
    }
    if (isFirstLoad.current) {
      isFirstLoad.current = false;
    }
  }, [
    open,
    paginationModel.page,
    paginationModel.pageSize,
    terminoBusqueda,
    obtenerProductos,
  ]);

  useEffect(() => {
    if (open && selectedArticles.length > 0) {
      const newPrices = {};
      const newDiscounts = {};

      selectedArticles.forEach((article) => {
        newPrices[article.ARTICULO] = article.PRECIO;
        newDiscounts[article.ARTICULO] = article.PORC_DCTO;
      });

      setPrices(newPrices);
      setDiscounts(newDiscounts);
    }
  }, [open, selectedArticles]);

  useEffect(() => {
    if (open && !cargando && inputRef.current) {
      const timer = setTimeout(() => {
        inputRef.current.focus();
        if (inputRef.current.value) {
          inputRef.current.setSelectionRange(0, inputRef.current.value.length);
        }
      }, 100);

      return () => clearTimeout(timer);
    }
  }, [open, cargando]);

  const handleChange = (e) => {
    setBusqueda(e.target.value);
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      realizarBusqueda();
    }
  };

  const realizarBusqueda = () => {
    setTerminoBusqueda(busqueda);
    setPaginationModel((prev) => ({ ...prev, page: 0 }));
  };

  const handleClear = () => {
    setBusqueda("");
    setTerminoBusqueda("");
    setPaginationModel((prev) => ({ ...prev, page: 0 }));
    inputRef.current?.focus();
  };

  const handlePaginationModelChange = (newModel) => {
    setPaginationModel(newModel);
  };

  const handleAddSelectedProducts = useCallback(async () => {
    console.log("ProductosModal - handleAddSelectedProducts llamado");

    const existingArticleCodes = getExistingArticleCodes();
    const articlesToAdd = [];
    const articlesToConfirm = [];

    Object.keys(quantities).forEach((articuloId) => {
      const cantidad = parseFloat(quantities[articuloId]);

      if (cantidad && cantidad > 0) {
        // Buscar el producto en productsData o en tempValuesRef
        let producto = productsData.find(
          (prod) => prod.ARTICULO === articuloId,
        );

        if (!producto && tempValuesRef.current[articuloId]?.product) {
          producto = tempValuesRef.current[articuloId].product;
        }

        if (producto) {
          const precioNum =
            prices[articuloId] !== undefined
              ? parseInt(prices[articuloId], 10)
              : Math.round(parseFloat(producto.PRECIO));

          const productData = {
            ...producto,
            cantped: cantidad,
            cantidad: cantidad,
            PRECIO: precioNum,
            precioUnitario: precioNum,
            PORC_DCTO: parseFloat(discounts[articuloId] ?? producto.PORC_DCTO),
            descuento: parseFloat(discounts[articuloId] ?? producto.PORC_DCTO),
          };

          if (existingArticleCodes.has(articuloId)) {
            const yaConfirmado = articlesToConfirm.some(
              (art) => art.ARTICULO === articuloId,
            );

            if (!yaConfirmado) {
              articlesToConfirm.push(productData);
            }
          } else {
            articlesToAdd.push(productData);
          }
        }
      }
    });

    if (articlesToAdd.length === 0 && articlesToConfirm.length === 0) {
      Swal.fire({
        icon: "warning",
        title: "Atención",
        text: "Por favor, ingresa una cantidad válida para al menos un producto.",
      });
      return;
    }

    // Los que ya están en el pedido nunca se vuelven a agregar: se avisa
    // cuáles son (código y descripción) y se agregan solo los demás
    if (articlesToConfirm.length > 0) {
      const idsDuplicados = articlesToConfirm.map((prod) => prod.ARTICULO);
      const escapar = (t) =>
        String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
      const lista = articlesToConfirm
        .map(
          (prod) =>
            `<li style="margin:2px 0"><b>${escapar(prod.ARTICULO)}</b> — ${escapar(prod.DESCRIPCION || prod.NOMBRE || "")}</li>`,
        )
        .join("");
      const varios = articlesToConfirm.length > 1;
      const mensaje =
        articlesToAdd.length > 0
          ? `Se ${articlesToAdd.length > 1 ? `agregarán los otros ${articlesToAdd.length} productos` : "agregará el otro producto"}.`
          : "No se agregó ningún producto.";

      await Swal.fire({
        title: varios ? "Productos duplicados" : "Producto duplicado",
        html:
          `<p style="margin:0 0 8px;font-size:14px">${varios ? "Estos productos ya están" : "Este producto ya está"} en el pedido y no se ${varios ? "pueden" : "puede"} volver a agregar:</p>` +
          `<ul style="text-align:left;max-height:200px;overflow:auto;margin:0 0 8px;padding-left:20px;font-size:13px">${lista}</ul>` +
          `<p style="margin:0;font-size:14px">${mensaje}</p>`,
        icon: "warning",
        width: 460,
        didOpen: (popup) => {
          const titulo = popup.querySelector(".swal2-title");
          if (titulo) titulo.style.fontSize = "20px";
        },
        confirmButtonColor: "#00796b",
        confirmButtonText: "Entendido",
      });

      const quitar = (prev) => {
        const nuevo = { ...prev };
        idsDuplicados.forEach((id) => {
          delete nuevo[id];
        });
        return nuevo;
      };
      setQuantities(quitar);
      setPrices(quitar);
      setDiscounts(quitar);
      // Limpiar valores temporales de los productos duplicados
      idsDuplicados.forEach((id) => {
        delete tempValuesRef.current[id];
      });

      if (articlesToAdd.length === 0) return;
    }

    const allProductsToProcess = articlesToAdd;
    const tieneReemplazos = false;

    if (typeof addArticlesToOrder !== "function") {
      console.error(
        "addArticlesToOrder no es una función:",
        addArticlesToOrder,
      );
      Swal.fire({
        icon: "error",
        title: "Error del sistema",
        text: "La función para agregar productos no está disponible",
        timer: 3000,
      });
      return;
    }

    try {
      console.log("Llamando a addArticlesToOrder con:", {
        productos: allProductsToProcess,
        tieneReemplazos,
      });

      await addArticlesToOrder(allProductsToProcess, tieneReemplazos);

      // Limpiar después de agregar exitosamente
      setQuantities({});
      setPrices({});
      setDiscounts({});
      tempValuesRef.current = {};
      isRestoringRef.current = false;
    } catch (error) {
      console.error("Error al llamar addArticlesToOrder:", error);
      Swal.fire({
        icon: "error",
        title: "Error",
        text: "No se pudieron agregar los productos: " + error.message,
        timer: 3000,
      });
    }
  }, [
    productsData,
    quantities,
    prices,
    discounts,
    addArticlesToOrder,
    getExistingArticleCodes,
  ]);

  return (
    <Modal
      sx={{ zIndex: 1000 }}
      open={open}
      onClose={onClose}
      aria-labelledby="product-modal-title"
      disableAutoFocus
    >
      <Box sx={modalStyle}>
        <Box
          sx={{
            padding: 2,
            display: "flex",
            flexDirection: "column",
            gap: 2,
            flex: 1,
            minHeight: "600px",
          }}
        >
          <Box
            sx={{
              display: "flex",
              flexDirection: isSmallScreen ? "column" : "row",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 2,
            }}
          >
            <Typography variant="h5" sx={{ fontWeight: "bold" }}>
              PRODUCTOS
            </Typography>
            <Box
              sx={{
                display: "flex",
                gap: 1
              }}>
              <Button
                type="button"
                variant="contained"
                startIcon={<AddIcon />}
                onClick={handleAddSelectedProducts}
                title="Agregar productos seleccionados"
              >
                Agregar
              </Button>
              <Button
                variant="contained"
                startIcon={<CloseIcon />}
                color="error"
                onClick={() => {
                  Swal.fire({
                    text: "¿Estás seguro de que deseas cerrar? Los cambios no guardados se perderán.",
                    icon: "question",
                    showCancelButton: true,
                    confirmButtonColor: "#d32f2f",
                    cancelButtonColor: "#37474f",
                    confirmButtonText: "Sí, cerrar",
                    cancelButtonText: "Cancelar",
                    focusCancel: true,
                    didOpen: () => {
                      const popup = Swal.getPopup();
                      popup.style.border = "2px solid #000000";
                      popup.style.borderRadius = "10px";
                    },
                  }).then((result) => {
                    if (result.isConfirmed) {
                      onClose();
                      setQuantities({});
                      setPrices({});
                      setDiscounts({});
                      tempValuesRef.current = {};
                      isRestoringRef.current = false;
                    }
                  });
                }}
                title="Cerrar sin guardar"
              >
                Cerrar
              </Button>
            </Box>
          </Box>

          <TextField
            label="Buscar por código o descripción... (Enter para buscar)"
            variant="outlined"
            value={busqueda}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            fullWidth
            disabled={cargando}
            inputRef={inputRef}
            slotProps={{
              input: {
                endAdornment: busqueda && !cargando && (
                  <InputAdornment position="end">
                    <IconButton onClick={handleClear} edge="end">
                      <GridCloseIcon />
                    </IconButton>
                  </InputAdornment>
                ),
              }
            }}
          />

          <Box sx={{ flex: 1, width: "100%", height: "500px" }}>
            <DataGrid
              apiRef={apiRef}
              rows={productsData}
              columns={productModalColumns}
              loading={cargando}
              paginationModel={paginationModel}
              onPaginationModelChange={handlePaginationModelChange}
              pageSizeOptions={[12, 20, 30]}
              rowCount={totalProductos}
              paginationMode="server"
              onRowSelectionModelChange={(modelo, detalles) => setSelectedProductRows(idsSeleccion(modelo, detalles))}
              rowSelectionModel={modeloSeleccion(selectedProductRows)}
              getRowId={(row) => row.ARTICULO || row.id}
              sx={{
                "& .MuiDataGrid-columnHeaderTitle": { fontWeight: "bold" },
                // Sin el marco ni el fondo verde al hacer clic: la fila y las
                // casillas se ven igual que siempre
                "& .MuiDataGrid-cell:focus, & .MuiDataGrid-cell:focus-within": {
                  outline: "none",
                },
                "& .MuiDataGrid-row.Mui-selected, & .MuiDataGrid-row.Mui-selected:hover":
                  { backgroundColor: "transparent" },
                "& .MuiOutlinedInput-root.Mui-focused .MuiOutlinedInput-notchedOutline":
                  { borderColor: "rgba(0, 0, 0, 0.23)", borderWidth: "1px" },
                "& .MuiDataGrid-virtualScroller": {
                  overflow: "hidden !important",
                },
              }}
              slots={{
                toolbar: GridToolbar,
                noRowsOverlay: () => {
                  if (cargando) {
                    return (
                      <Box
                        sx={{
                          height: "100%",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          flexDirection: "column",
                          gap: 2,
                        }}
                      >
                        <CircularProgress size={40} />
                        <Typography variant="h6" sx={{ color: "#1976d2" }}>
                          Cargando productos...
                        </Typography>
                      </Box>
                    );
                  }
                  if (errorCarga) {
                    return (
                      <Box
                        sx={{
                          height: "100%",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontSize: "1rem",
                          color: "#d32f2f",
                        }}
                      >
                        Error de conexión. No se cargaron los datos
                      </Box>
                    );
                  }
                  return (
                    <Box
                      sx={{
                        height: "100%",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        fontSize: "1rem",
                        color: "#d32f2f",
                        fontWeight: "bold",
                      }}
                    >
                      No se encontraron resultados
                    </Box>
                  );
                },
              }}
              autoHeight
              showToolbar />
          </Box>
        </Box>
      </Box>
    </Modal>
  );
};

export default ProductosModal;
