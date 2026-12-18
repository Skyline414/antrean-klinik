import { createContext, useContext, useEffect, useState } from "react";
import { ToastAndroid } from "react-native";
import {
  restoreToken,
  login,
  register,
  logout,
  setUnauthorizedHandler,
} from "../services/api";

const AuthContext = createContext(null);

export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [ready, setReady] = useState(false);
  const [loggedIn, setLoggedIn] = useState(false);
  const [expired, setExpired] = useState(false);

  // saat app dibuka, cek apakah masih ada token tersimpan
  useEffect(() => {
    restoreToken()
      .then((token) => setLoggedIn(!!token))
      .catch(() => setLoggedIn(false))
      .finally(() => setReady(true));
  }, []);

  // token kadaluwarsa layout otomatis kembali ke login
  useEffect(() => {
    setUnauthorizedHandler(async () => {
      await logout();
      setExpired(true);
      setLoggedIn(false);
      ToastAndroid.show("Sesi habis, silakan masuk lagi", ToastAndroid.LONG);
    });
  }, []);

  const signIn = async (email, password) => {
    await login(email, password);
    setExpired(false);
    setLoggedIn(true);
  };

  const signUp = async (form) => {
    await register(form);
    setExpired(false);
    setLoggedIn(true);
  };

  const signOut = async () => {
    await logout();
    setLoggedIn(false);
  };

  return (
    <AuthContext.Provider value={{ ready, loggedIn, expired, signIn, signUp, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}
