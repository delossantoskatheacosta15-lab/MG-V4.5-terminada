"use client";

// Lista de clientes guardada en el navegador (IndexedDB: son unos 15.000
// clientes, no caben en localStorage), para que buscar un cliente no traiga
// la lista completa (10 MB) cada vez. La API solo se usa:
//  - la primera vez (o la primera vez del día), para traer la lista;
//  - con el botón "Actualizar" del buscador;
//  - al elegir un cliente, para traer sus datos de ese momento
//    (ver `traerClienteActualizado`).

import { Conexion } from "@/conexion";
import { leer, guardar } from "@/app/utils/almacenNavegador";

const CLAVE = "clientes:v1";

// Lo que usan el buscador de clientes y las guías; lo demás no se guarda
const CAMPOS = [
  "CLIENTE",
  "NOMBREALIAS",
  "DIRECCION",
  "VENDEDOR",
  "NOMVENDEDOR",
  "CIUDAD",
  "DEPARTAMENTO",
  "CODCIU",
  "CODDEPT",
  "TELEFONO1",
  "E_MAIL",
  "SALDO",
];

const soloCampos = (c) => Object.fromEntries(CAMPOS.map((f) => [f, c?.[f] ?? null]));

let enMemoria = null; // { hora, clientes }
let pidiendo = null;

const sinRepetidos = (lista) => {
  const vistos = new Set();
  return lista.filter((c) => {
    if (!c?.CLIENTE || vistos.has(c.CLIENTE)) return false;
    vistos.add(c.CLIENTE);
    return true;
  });
};

// campos=buscador: la versión liviana (70% menos datos), que ya trae todos
// los CAMPOS de arriba. refrescar=1 (botón "Actualizar"): la lista nueva del
// backend y no la copia que guarda el servidor de la app.
const pedirAlServidor = async (refrescar = false) => {
  const respuesta = await fetch(
    `${Conexion.url}/clientes/listar/?campos=buscador${refrescar ? "&refrescar=1" : ""}`,
  );
  if (!respuesta.ok) throw new Error(`Error ${respuesta.status}`);
  const datos = await respuesta.json();
  if (!Array.isArray(datos) || !datos.length) {
    throw new Error("La lista de clientes llegó vacía");
  }
  enMemoria = { hora: Date.now(), clientes: sinRepetidos(datos).map(soloCampos) };
  guardar(CLAVE, enMemoria);
  return enMemoria;
};

// Se guarda un momento después, sin frenar lo que esté haciendo el usuario
let guardarPendiente = null;
const guardarLuego = () => {
  if (guardarPendiente) return;
  guardarPendiente = setTimeout(() => {
    guardarPendiente = null;
    if (enMemoria) guardar(CLAVE, enMemoria);
  }, 300);
};

const esDeHoy = (hora) => new Date(hora).toDateString() === new Date().toDateString();

/** Lo que haya ya en memoria, sin esperar (para mostrar de una vez). */
export const clientesYaCargados = () => enMemoria;

/**
 * La lista de clientes. Si ya está guardada se usa esa (aunque se esté
 * trayendo una nueva por ser de otro día); si no hay ninguna, se espera a la
 * del servidor. `forzar` la vuelve a pedir (botón "Actualizar").
 * `alActualizar` se llama cuando llega una lista nueva traída por detrás.
 */
export async function obtenerClientes({ forzar = false, alActualizar } = {}) {
  if (!enMemoria) {
    const guardado = await leer(CLAVE);
    if (!enMemoria && guardado?.clientes?.length) enMemoria = guardado;
  }
  const pedir = () => {
    if (!pidiendo) {
      pidiendo = pedirAlServidor(forzar).finally(() => {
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
      .catch((err) => console.warn("No se pudo actualizar la lista de clientes:", err));
  }
  return enMemoria;
}

/**
 * Los datos de este momento de un cliente (al elegirlo). Si no se pueden
 * traer, devuelve null y se usa lo guardado. Lo traído queda en la lista.
 */
export async function traerClienteActualizado(codigo, { esperaMaxima = 5000 } = {}) {
  const control = new AbortController();
  const limite = setTimeout(() => control.abort(), esperaMaxima);
  try {
    const respuesta = await fetch(
      `${Conexion.url}/clientes/listar/${encodeURIComponent(codigo)}/`,
      { signal: control.signal },
    );
    if (!respuesta.ok) return null;
    const datos = await respuesta.json();
    const cliente = (Array.isArray(datos) ? datos : [datos]).find(
      (c) => c?.CLIENTE === codigo,
    );
    if (!cliente) return null;
    if (enMemoria) {
      const i = enMemoria.clientes.findIndex((c) => c.CLIENTE === codigo);
      if (i >= 0) {
        enMemoria.clientes[i] = soloCampos(cliente);
        guardarLuego();
      }
    }
    return cliente;
  } catch {
    return null;
  } finally {
    clearTimeout(limite);
  }
}
