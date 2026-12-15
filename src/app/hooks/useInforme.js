"use client";

// Informes que el servidor tarda varios segundos en armar.
//
// Muestra de una vez la última respuesta (la de esta pestaña o la que tenga
// guardada el servidor de la app, aunque la haya pedido otra persona) y, si ya
// no es reciente, trae la nueva por detrás. `hora` dice de cuándo son los datos.

import { useCallback, useEffect, useRef, useState } from "react";

const RECIENTE_MS = 30 * 1000;
const memoria = new Map(); // ruta -> { datos, hora }

const aLista = (result) => {
  if (Array.isArray(result)) return result;
  if (Array.isArray(result?.data)) return result.data;
  if (result && typeof result === "object") {
    return Object.values(result).find(Array.isArray) || [];
  }
  return [];
};

const esReciente = (informe) => Date.now() - informe.hora.getTime() < RECIENTE_MS;

async function pedir(ruta, guardado) {
  const response = await fetch(`/api${ruta}/${guardado ? "?guardado=1" : ""}`);
  if (!response.ok) throw new Error(`El servidor respondió HTTP ${response.status}.`);
  const datos = aLista(await response.json());
  const informe = {
    datos,
    hora: new Date(Number(response.headers.get("X-Datos-Fecha")) || Date.now()),
  };
  memoria.set(ruta, informe);
  return informe;
}

const SIN_DATOS = [];

/** @param {string} ruta  p. ej. "/pedidos/informes/..." (sin "/" al final) */
export default function useInforme(ruta) {
  const [informe, setInforme] = useState(() => memoria.get(ruta) ?? null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState(null);
  const turnoRef = useRef(0);

  const cargar = useCallback(
    async (forzar) => {
      const turno = ++turnoRef.current;
      const vigente = () => turno === turnoRef.current;
      setCargando(true);
      setError(null);
      try {
        let actual = memoria.get(ruta);
        if (!actual && !forzar) {
          actual = await pedir(ruta, true);
          if (vigente()) setInforme(actual);
        }
        if (vigente() && (forzar || !esReciente(actual))) {
          actual = await pedir(ruta, false);
        }
        if (vigente()) setInforme(actual);
      } catch (e) {
        if (!vigente()) return;
        console.warn("No se pudo cargar el informe:", e.message);
        setError(e);
      } finally {
        if (vigente()) setCargando(false);
      }
    },
    [ruta],
  );

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    cargar(false);
    return () => {
      turnoRef.current += 1;
    };
  }, [cargar]);

  const actualizar = useCallback(() => cargar(true), [cargar]);

  return {
    datos: informe?.datos ?? SIN_DATOS,
    hora: informe?.hora ?? null,
    cargando,
    error,
    actualizar,
  };
}
