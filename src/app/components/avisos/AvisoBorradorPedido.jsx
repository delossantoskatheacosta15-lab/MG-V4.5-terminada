"use client";

// Al entrar a la aplicación (por ejemplo, después de que se apagó el PC o se
// cerró el navegador mientras se editaba un pedido) revisa si quedaron
// cambios sin guardar y ofrece volver al pedido para continuar donde iba.
// Los borradores los guarda la página del pedido (pedidosC) en el navegador
// con la clave "pedidoEdicion:<pedido>".

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import Swal from "sweetalert2";
import { esc } from "@/app/utils/escaparHtml";

const PREFIJO = "pedidoEdicion:";
const MAXIMO_MS = 7 * 24 * 60 * 60 * 1000; // igual que en pedidosC

function borradorMasReciente() {
  let elegido = null;
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const clave = localStorage.key(i);
      if (!clave?.startsWith(PREFIJO)) continue;
      let borrador = null;
      try {
        borrador = JSON.parse(localStorage.getItem(clave));
      } catch {
        borrador = null;
      }
      const fecha = new Date(borrador?.fecha).getTime();
      const cambios = Object.keys(borrador?.rowsEditados || {}).length;
      if (!fecha || Date.now() - fecha > MAXIMO_MS || cambios === 0) continue;
      if (!elegido || fecha > elegido.fecha) {
        elegido = { pedido: clave.slice(PREFIJO.length), fecha, cambios };
      }
    }
  } catch {
    return null;
  }
  return elegido;
}

async function esperarSinAvisos() {
  for (let i = 0; i < 40 && Swal.isVisible(); i++) {
    await new Promise((r) => setTimeout(r, 250));
  }
}

export default function AvisoBorradorPedido() {
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    // En la página del pedido la pregunta la hace la propia página
    if (pathname?.includes("/pedidos/pedidosC")) return;
    let cancelado = false;

    const revisar = async () => {
      await new Promise((r) => setTimeout(r, 800));
      if (cancelado) return;
      const borrador = borradorMasReciente();
      if (!borrador) return;
      await esperarSinAvisos();
      if (cancelado) return;

      const cuando = new Date(borrador.fecha).toLocaleString("es-CO", {
        dateStyle: "short",
        timeStyle: "short",
      });
      const respuesta = await Swal.fire({
        icon: "question",
        title: "Tienes un pedido a medio editar",
        html: `<p>En el pedido <strong>${esc(borrador.pedido)}</strong> quedaron <strong>${esc(borrador.cambios)}</strong> cambio(s) sin guardar (${esc(cuando)}).</p><p>¿Quieres continuar donde ibas?</p>`,
        showCancelButton: true,
        confirmButtonText: "Sí, continuar",
        cancelButtonText: "Descartar cambios",
        confirmButtonColor: "#00796b",
        cancelButtonColor: "#37474f",
        allowOutsideClick: false,
        allowEscapeKey: false,
      });

      if (respuesta.isConfirmed) {
        router.push(
          `/start/pedidos/pedidosC/?pedidoId=${encodeURIComponent(borrador.pedido)}&recuperar=1`,
        );
      } else if (respuesta.dismiss === Swal.DismissReason.cancel) {
        try {
          localStorage.removeItem(PREFIJO + borrador.pedido);
        } catch {
          // sin acceso al almacenamiento
        }
      }
    };

    revisar();
    return () => {
      cancelado = true;
    };
    // Solo al entrar a la aplicación (el layout se monta una vez por carga)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return null;
}
