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

export const AuthProvider = ({ children }) => {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  // const [loading] = useState(true);
  const [auth, setAuth] = useState(null);
  const [cliente, setCliente] = useState({});
  const [pedido, setPedido] = useState({});
  const [caja, setCaja] = useState({});

  const login = useCallback(function (authTokens) {
    Cookies.set("authTokens", JSON.stringify(authTokens));
    localStorage.setItem("auth", JSON.stringify(authTokens));
    setAuth(authTokens);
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
