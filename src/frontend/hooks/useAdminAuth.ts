import { useState, useEffect } from "react";

const KEY = "hacktown_admin_authed";
const ADMIN_PASSWORD = import.meta.env.VITE_ADMIN_PASSWORD ?? "admin";

export function useAdminAuth() {
  const [authed, setAuthed] = useState(() => sessionStorage.getItem(KEY) === "1");

  const login = (password: string): boolean => {
    if (password === ADMIN_PASSWORD) {
      sessionStorage.setItem(KEY, "1");
      setAuthed(true);
      return true;
    }
    return false;
  };

  const logout = () => {
    sessionStorage.removeItem(KEY);
    setAuthed(false);
  };

  return { authed, login, logout };
}
