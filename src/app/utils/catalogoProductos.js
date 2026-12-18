"use client";

// Lista de productos guardada en el navegador (IndexedDB, no localStorage:
// ocupa más de un millón de caracteres y localStorage, que solo aguanta unos
// cinco, lo necesitan las cotizaciones), para que buscar
// en el panel de productos de cotizaciones y pedidos no llame a la API.
// La API solo se usa:
//  - la primera vez (o la primera vez del día), para traer la lista completa;
//  - con el botón "Actualizar" del panel;
//  - al ingresar productos, para traer el precio y el disponible de ese
//    momento de los que se van a agregar (ver `traerActualizados`).

import { Conexion } from "@/conexion";
import { leer, guardar as guardarEnNavegador } from "@/app/utils/almacenNavegador";

const CLAVE = "productos:v1";
// Donde estaba antes (localStorage): se borra para no ocupar ese espacio
const CLAVE_VIEJA = "catalogoProductos:v1";

// Los campos que se guardan de cada producto
const CAMPOS = [
  "ARTICULO",
  "DESCRIPCION",
  "PRECIO",
  "PRECIOMASIVA",
  "TOTAL_DISP",
  "EXIST_REAL",
  "PORC_IMPUESTO",
  "PORC_DCTO",
  "UNIDAD_EMPAQUE",
  "SUBLINEA",
  "BODEGA",
  "CANT_RESERVADA",
  "U_UBICACION",
];

// Para buscar sin importar mayúsculas, tildes ni espacios de más
const normalizar = (texto) =>
  String(texto ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();

let enMemoria = null; // { hora, productos, textos }
let pidiendo = null;

const preparar = (productos, hora) => ({
  hora,
  productos,
  textos: productos.map((p) => normalizar(`${p.ARTICULO} ${p.DESCRIPCION}`)),
});

const leerGuardado = async () => {
  try {
    localStorage.removeItem(CLAVE_VIEJA);
  } catch {
    // sin localStorage: nada que borrar
  }
  const guardado = await leer(CLAVE);
  return guardado?.productos?.length ? preparar(guardado.productos, guardado.hora || 0) : null;
};

// Se guarda un momento después, sin frenar lo que esté haciendo el usuario
let guardarPendiente = null;
const guardar = () => {
  if (!enMemoria || guardarPendiente) return;
  guardarPendiente = setTimeout(() => {
    guardarPendiente = null;
    const soloCampos = enMemoria.productos.map((p) =>
      Object.fromEntries(CAMPOS.map((c) => [c, p[c] ?? null])),
    );
    guardarEnNavegador(CLAVE, { hora: enMemoria.hora, productos: soloCampos });
  }, 300);
};

// Un producto por código (el servidor a veces repite uno en dos bodegas)
const sinRepetidos = (lista) => {
  const vistos = new Set();
  return lista.filter((p) => {
    if (!p?.ARTICULO || vistos.has(p.ARTICULO)) return false;
    vistos.add(p.ARTICULO);
    return true;
  });
};

const pedirAlServidor = async () => {
  const respuesta = await fetch(`${Conexion.url}/productos/listar_solo_para_mg/`);
  if (!respuesta.ok) throw new Error(`Error ${respuesta.status}`);
  const datos = await respuesta.json();
  const lista = Array.isArray(datos) ? datos : datos?.products || datos?.data || [];
  if (!lista.length) throw new Error("La lista de productos llegó vacía");
  enMemoria = preparar(sinRepetidos(lista), Date.now());
  guardar();
  return enMemoria;
};

const esDeHoy = (hora) => new Date(hora).toDateString() === new Date().toDateString();

/**
 * La lista de productos. Si ya está guardada se usa esa (aunque se esté
 * trayendo una nueva por ser de otro día); si no hay ninguna, se espera a la
 * del servidor. `forzar` la vuelve a pedir (botón "Actualizar").
 * `alActualizar` se llama cuando llega una lista nueva traída por detrás.
 */
export async function obtenerCatalogo({ forzar = false, alActualizar } = {}) {
  if (!enMemoria) {
    const guardado = await leerGuardado();
    if (!enMemoria) enMemoria = guardado;
  }
  const pedir = () => {
    if (!pidiendo) {
      pidiendo = pedirAlServidor().finally(() => {
        pidiendo = null;
      });
    }
    return pidiendo;
  };
  if (forzar || !enMemoria) return pedir();
  if (!esDeHoy(enMemoria.hora)) {
    // La de ayer sirve mientras llega la de hoy
    pedir()
      .then((nuevo) => alActualizar?.(nuevo))
      .catch((err) => console.warn("No se pudo actualizar la lista de productos:", err));
  }
  return enMemoria;
}

/**
 * Productos que tienen todas las palabras buscadas, en el código o la
 * descripción y en cualquier orden. Primero el código exacto y los que
 * empiezan por lo buscado.
 */
export function buscarEnCatalogo(catalogo, texto) {
  if (!catalogo) return [];
  const buscado = normalizar(texto);
  if (!buscado) return catalogo.productos;
  const palabras = buscado.split(" ");
  const exactos = [];
  const empiezan = [];
  const resto = [];
  catalogo.productos.forEach((p, i) => {
    const t = catalogo.textos[i];
    if (!palabras.every((palabra) => t.includes(palabra))) return;
    const codigo = normalizar(p.ARTICULO);
    if (codigo === buscado) exactos.push(p);
    else if (codigo.startsWith(buscado)) empiezan.push(p);
    else resto.push(p);
  });
  return [...exactos, ...empiezan, ...resto];
}

/**
 * Precio y disponible de este momento de los productos que se van a
 * ingresar (una consulta por producto, todas a la vez). Lo que no se pueda
 * traer queda como está en la lista guardada. Lo traído se guarda en la lista.
 * Devuelve { código: producto }.
 */
export async function traerActualizados(codigos, { esperaMaxima = 6000 } = {}) {
  const control = new AbortController();
  const limite = setTimeout(() => control.abort(), esperaMaxima);
  const resultados = await Promise.all(
    codigos.map(async (codigo) => {
      try {
        const respuesta = await fetch(
          `${Conexion.url}/productos/${encodeURIComponent(codigo)}/`,
          { signal: control.signal },
        );
        if (!respuesta.ok) return null;
        const datos = await respuesta.json();
        const lista = Array.isArray(datos) ? datos : [datos];
        return lista.find((p) => p?.ARTICULO === codigo) || null;
      } catch {
        return null;
      }
    }),
  );
  clearTimeout(limite);
  const porCodigo = {};
  resultados.forEach((p) => {
    if (p) porCodigo[p.ARTICULO] = p;
  });
  // Lo traído queda en la lista guardada
  if (enMemoria && Object.keys(porCodigo).length) {
    enMemoria.productos.forEach((p, i) => {
      const nuevo = porCodigo[p.ARTICULO];
      if (!nuevo) return;
      enMemoria.productos[i] = { ...p, ...nuevo };
      enMemoria.textos[i] = normalizar(`${nuevo.ARTICULO} ${nuevo.DESCRIPCION}`);
    });
    guardar();
  }
  return porCodigo;
}
