import { createContext, useContext, useEffect, useState } from "react";
import { restoreToken, login, register, logout } from "../services/api";

const AuthContext = createContext(null);

export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [ready, setReady] = useState(false);
  const [loggedIn, setLoggedIn] = useState(false);

  // saat app dibuka, cek apakah masih ada token tersimpan
  useEffect(() => {
    restoreToken()
      .then((token) => setLoggedIn(!!token))
      .catch(() => setLoggedIn(false))
      .finally(() => setReady(true));
  }, []);

  const signIn = async (email, password) => {
    await login(email, password);
    setLoggedIn(true);
  };

  const signUp = async (form) => {
    await register(form);
    setLoggedIn(true);
  };

  const signOut = async () => {
    await logout();
    setLoggedIn(false);
  };

  return (
    <AuthContext.Provider value={{ ready, loggedIn, signIn, signUp, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}
