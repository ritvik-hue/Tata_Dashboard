import { createContext, useContext, useEffect, type ReactNode } from "react";

type Theme = "dark" | "light";
// Forced dark mode for now. ThemeToggle is hidden from UI; theme system kept
// in place so we can re-enable later without re-plumbing.
const ThemeCtx = createContext<{ theme: Theme; toggle: () => void }>({ theme: "dark", toggle: () => {} });

export function ThemeProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove("light");
    root.classList.add("dark");
  }, []);

  return (
    <ThemeCtx.Provider value={{ theme: "dark", toggle: () => {} }}>
      {children}
    </ThemeCtx.Provider>
  );
}

export const useTheme = () => useContext(ThemeCtx);
