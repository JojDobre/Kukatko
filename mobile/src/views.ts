import type { ComponentType } from "react";
import type { ScreenProps } from "@/screens/types";
import HomeView from "@/screens/home";

/** Obrazovky appky podľa názvu, ktorý vráti server (/api/app/page). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const VIEWS: Record<string, ComponentType<ScreenProps<any>>> = {
  home: HomeView,
};
