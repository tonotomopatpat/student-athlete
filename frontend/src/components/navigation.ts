import type { ReactNode } from "react";
import { BookIcon, CalendarIcon, CardsIcon, ChartIcon, GridIcon, HomeIcon } from "./Icons";

export interface NavItem {
  to: string;
  label: string;
  icon: (props: { className?: string }) => ReactNode;
  /** In the phone's bottom bar; the rest move to the phone's top bar. */
  tab: boolean;
}

/** Add a page here and the top bar, tab bar and footer all pick it up. */
export const NAV: NavItem[] = [
  { to: "/today", label: "Today", icon: HomeIcon, tab: true },
  { to: "/study", label: "Study", icon: BookIcon, tab: true },
  { to: "/learn", label: "Subjects", icon: GridIcon, tab: true },
  { to: "/flashcards", label: "Flashcards", icon: CardsIcon, tab: true },
  { to: "/plan", label: "Plan", icon: CalendarIcon, tab: true },
  { to: "/progress", label: "Progress", icon: ChartIcon, tab: false },
];
