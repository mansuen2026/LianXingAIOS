import type { NavigationItem } from "./NavigationTypes";

export const navigationItems: readonly NavigationItem[] = [
  { workspace: "dashboard", label: "Dashboard", available: true },
  { workspace: "chat", label: "Chat", available: true },
  { workspace: "projects", label: "Projects", available: true },
  { workspace: "tasks", label: "Tasks", available: false },
  { workspace: "memory", label: "Memory", available: false },
  { workspace: "settings", label: "Settings", available: false },
  { workspace: "about", label: "About", available: false },
];
