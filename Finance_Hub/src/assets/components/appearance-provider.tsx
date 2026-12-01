import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

export type AppearanceMode = "light" | "dark" | "system";
export type AppearancePalette = "emerald" | "ocean" | "berry" | "amber" | "rose";

type AppearanceContextValue = {
  mode: AppearanceMode;
  palette: AppearancePalette;
  resolvedMode: "light" | "dark";
  setMode: (mode: AppearanceMode) => void;
  setPalette: (palette: AppearancePalette) => void;
};

const MODE_KEY = "familypurse-appearance-mode";
const PALETTE_KEY = "familypurse-appearance-palette";
const MODES: AppearanceMode[] = ["light", "dark", "system"];
const PALETTES: AppearancePalette[] = ["emerald", "ocean", "berry", "amber", "rose"];

const AppearanceContext = createContext<AppearanceContextValue | null>(null);

function readStored<T extends string>(key: string, allowed: readonly T[], fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const value = window.localStorage.getItem(key);
    return allowed.includes(value as T) ? (value as T) : fallback;
  } catch {
    return fallback;
  }
}

function systemMode(): "light" | "dark" {
  if (typeof window === "undefined") return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

export function AppearanceProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<AppearanceMode>(() => readStored(MODE_KEY, MODES, "system"));
  const [palette, setPaletteState] = useState<AppearancePalette>(() => readStored(PALETTE_KEY, PALETTES, "emerald"));
  const [systemPreference, setSystemPreference] = useState<"light" | "dark">(systemMode);
  const resolvedMode = mode === "system" ? systemPreference : mode;

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const update = () => setSystemPreference(media.matches ? "dark" : "light");
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle("dark", resolvedMode === "dark");
    root.dataset.palette = palette;
    root.style.colorScheme = resolvedMode;
    const themeMeta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    themeMeta?.setAttribute("content", resolvedMode === "dark" ? "#15151a" : "#faf9f7");
  }, [palette, resolvedMode]);

  const setMode = (nextMode: AppearanceMode) => {
    setModeState(nextMode);
    try { window.localStorage.setItem(MODE_KEY, nextMode); } catch { /* storage can be unavailable */ }
  };

  const setPalette = (nextPalette: AppearancePalette) => {
    setPaletteState(nextPalette);
    try { window.localStorage.setItem(PALETTE_KEY, nextPalette); } catch { /* storage can be unavailable */ }
  };

  const value = useMemo(
    () => ({ mode, palette, resolvedMode, setMode, setPalette }),
    [mode, palette, resolvedMode],
  );

  return <AppearanceContext.Provider value={value}>{children}</AppearanceContext.Provider>;
}

export function useAppearance() {
  const context = useContext(AppearanceContext);
  if (!context) throw new Error("useAppearance must be used inside AppearanceProvider");
  return context;
}

export const appearanceStorage = { mode: MODE_KEY, palette: PALETTE_KEY } as const;