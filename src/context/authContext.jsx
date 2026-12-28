"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import Cookies from "js-cookie";

const AuthContext = createContext({
  login: (authTokens) => {}, //POR AHORA NO SE ESTA UTILIZANDO
  logout: () => {},
});

// La sesión se guarda en una cookie y en el navegador: nunca con la clave del
// usuario (el servidor la devuelve al iniciar sesión, y la app no la necesita).
const CAMPOS_SECRETOS = ["PER_Clave", "CLAVE", "clave", "password", "PASSWORD"];
const sinClave = (datos) => {
  if (Array.isArray(datos)) return datos.map(sinClave);
  if (!datos || typeof datos !== "object") return datos;
  const limpio = { ...datos };
  for (const campo of CAMPOS_SECRETOS) delete limpio[campo];
  if (limpio.user && typeof limpio.user === "object") limpio.user = sinClave(limpio.user);
  return limpio;
};
const tieneClave = (datos) => JSON.stringify(sinClave(datos)) !== JSON.stringify(datos);

export const AuthProvider = ({ children }) => {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  // const [loading] = useState(true);
  const [auth, setAuth] = useState(null);
  const [cliente, setCliente] = useState({});
  const [pedido, setPedido] = useState({});
  const [caja, setCaja] = useState({});

  const login = useCallback(function (authTokens) {
    const sesion = sinClave(authTokens);
    Cookies.set("authTokens", JSON.stringify(sesion));
    localStorage.setItem("auth", JSON.stringify(sesion));
    setAuth(sesion);
  }, []);

  const logout = useCallback(
    function () {
      router.push("/");
      Cookies.remove("authTokens");
      localStorage.removeItem("auth");

      setAuth(null);
    },
    [router]
  );

  useEffect(() => {
    const storedAuth = localStorage.getItem("auth");
    const cookieAuth = Cookies.get("authTokens");
    let authRestaurada = null;

    for (const candidato of [storedAuth, cookieAuth]) {
      if (!candidato) continue;

      try {
        const authParseada = JSON.parse(candidato);
        if (authParseada && typeof authParseada === "object") {
          authRestaurada = authParseada;
          break;
        }
      } catch {
        // Se intenta la otra fuente de sesión antes de limpiar los datos inválidos.
      }
    }

    if (authRestaurada) {
      // Sesiones guardadas antes de este cambio: se les quita la clave
      if (tieneClave(authRestaurada)) {
        authRestaurada = sinClave(authRestaurada);
        localStorage.setItem("auth", JSON.stringify(authRestaurada));
        Cookies.set("authTokens", JSON.stringify(authRestaurada));
      }
      setAuth(authRestaurada);
    } else if (storedAuth || cookieAuth) {
      localStorage.removeItem("auth");
      Cookies.remove("authTokens");
    }

    // Pago en curso (Pedidos Caja -> Pago -> Recibo): no se pierde al recargar
    try {
      const pago = JSON.parse(localStorage.getItem("pago") || "null");
      if (pago && typeof pago === "object") setCaja(pago);
    } catch {
      localStorage.removeItem("pago");
    }

    setLoading(false);
  }, []);

  const value = useMemo(
    () => ({
      auth,
      cliente,
      setCliente,
      pedido,
      setPedido,
      caja,
      setCaja,
      loading,
      login,
      logout,
    }),
    [auth, cliente, pedido, caja, login, logout, loading]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => useContext(AuthContext);
