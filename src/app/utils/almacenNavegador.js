"use client";

// Guardar datos grandes en el navegador (IndexedDB). localStorage solo deja
// unos 5 millones de caracteres para toda la app; IndexedDB aguanta mucho más
// y guarda los objetos tal cual. Si el navegador no lo deja usar (modo
// privado, sin espacio), `leer` devuelve null y `guardar` no hace nada.

const BASE = "mg-local";
const TABLA = "datos";

let abriendo = null;
const abrir = () => {
  if (!abriendo) {
    abriendo = new Promise((resolver, rechazar) => {
      if (typeof indexedDB === "undefined") {
        rechazar(new Error("Sin IndexedDB"));
        return;
      }
      const pedido = indexedDB.open(BASE, 1);
      pedido.onupgradeneeded = () => pedido.result.createObjectStore(TABLA);
      pedido.onsuccess = () => resolver(pedido.result);
      pedido.onerror = () => rechazar(pedido.error);
    }).catch((err) => {
      abriendo = null;
      throw err;
    });
  }
  return abriendo;
};

const usar = async (modo, accion) => {
  const base = await abrir();
  return new Promise((resolver, rechazar) => {
    const tx = base.transaction(TABLA, modo);
    const pedido = accion(tx.objectStore(TABLA));
    tx.oncomplete = () => resolver(pedido?.result);
    tx.onerror = () => rechazar(tx.error);
    tx.onabort = () => rechazar(tx.error);
  });
};

export async function leer(clave) {
  try {
    return (await usar("readonly", (t) => t.get(clave))) ?? null;
  } catch {
    return null;
  }
}

export async function guardar(clave, valor) {
  try {
    await usar("readwrite", (t) => t.put(valor, clave));
  } catch {
    // no se pudo guardar: los datos duran mientras la página esté abierta
  }
}
