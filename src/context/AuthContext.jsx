import React, { createContext, useContext, useState, useEffect } from "react";
import { authRequest } from "../api/auth";

export const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState(null);

  useEffect(() => {
    let active = true;
    // Remove the previous mock database, which contained plaintext passwords.
    try {
      localStorage.removeItem("yt_clone_users_db");
      localStorage.removeItem("yt_clone_current_user");
    } catch { /* Cookie authentication also works when localStorage is disabled. */ }

    const restore = async () => {
      try {
        const { user } = await authRequest("/me");
        if (active) { setCurrentUser(user); setAuthError(null); }
      } catch (error) {
        if (active) {
          if (error.status === 401) setCurrentUser(null);
          setAuthError(error.status === 401 ? null : error.message);
        }
      } finally {
        if (active) setLoading(false);
      }
    };
    restore();
    window.addEventListener("focus", restore);
    return () => {
      active = false;
      window.removeEventListener("focus", restore);
    };
  }, []);

  const perform = async (path, method, data) => {
    setAuthError(null);
    try {
      const result = await authRequest(path, method, data);
      setCurrentUser(path === "/logout" ? null : result.user);
      return { success: true, user: result.user };
    } catch (error) {
      if (error.status === 401) setCurrentUser(null);
      setAuthError(error.message);
      return { success: false, error: error.message };
    }
  };

  const value = {
    currentUser, isAuthenticated: !!currentUser, loading, authError, setAuthError,
    login: (email, password) => perform("/login", "post", { email, password }),
    signup: (data) => perform("/register", "post", data),
    logout: () => perform("/logout", "post", {}),
    updateProfileData: (data) => perform("/profile", "patch", data),
    savePassword: async (data) => {
      const result = await authRequest("/password", "post", data);
      setCurrentUser(result.user);
      return result;
    },
    googleSignIn: async ({ link = false } = {}) => {
      try {
        const { url } = await authRequest("/google/start", "post", { link });
        window.location.assign(url);
        return { success: true };
      } catch (error) {
        return { success: false, error: error.message };
      }
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used within an AuthProvider");
  return context;
};

export default AuthContext;
