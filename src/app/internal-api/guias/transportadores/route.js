import { responderLista, RUTAS } from "@/lib/listasPequenas";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
  return responderLista(
    RUTAS.transportadores,
    "El servidor de la aplicación no pudo consultar la API de transportadores",
  );
}
