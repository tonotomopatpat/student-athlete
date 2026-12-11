import { useEffect, useState } from "react";

export type ThemeChoice = "system" | "light" | "dark";

const KEY = "theme";
const DARK_QUERY = "(prefers-color-scheme: dark)";

/** Nothing saved means dark: the app's default look (feature 13). */
export function storedChoice(): ThemeChoice {
  const value = localStorage.getItem(KEY);
  return value === "light" || value === "system" ? value : "dark";
}

export function resolveTheme(choice: ThemeChoice, systemDark: boolean): "light" | "dark" {
  if (choice === "system") return systemDark ? "dark" : "light";
  return choice;
}

/** Puts the theme on <html>; index.html does the same before the first paint. */
export function applyTheme(choice: ThemeChoice): void {
  const theme = resolveTheme(choice, window.matchMedia(DARK_QUERY).matches);
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "dark" ? "#060607" : "#ffffff");
}

/** Called once at start-up: while the choice is "system", follow the device when it switches. */
export function followDeviceTheme(): void {
  window.matchMedia(DARK_QUERY).addEventListener("change", () => applyTheme(storedChoice()));
}

/** The saved choice (this browser only) and a setter. */
export function useTheme(): [ThemeChoice, (choice: ThemeChoice) => void] {
  const [choice, setChoice] = useState<ThemeChoice>(storedChoice);
  useEffect(() => applyTheme(choice), [choice]);
  const save = (next: ThemeChoice) => {
    localStorage.setItem(KEY, next);
    setChoice(next);
  };
  return [choice, save];
}
