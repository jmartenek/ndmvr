import { create } from "zustand";

export interface WorkspaceWindowState {
  id: string;
  menuName?: string;
  left?: number;
  top?: number;
  scale?: number;
}

interface WorkspaceLayoutStore {
  windows: WorkspaceWindowState[];
  setWindows: (
    updater:
      | WorkspaceWindowState[]
      | ((prev: WorkspaceWindowState[]) => WorkspaceWindowState[]),
  ) => void;
  updateWindowOverlay: (
    id: string,
    patch: { left: number; top: number; scale: number },
  ) => void;
}

export const useWorkspaceLayoutStore = create<WorkspaceLayoutStore>((set) => ({
  windows: [{ id: crypto.randomUUID() }],

  setWindows: (updater) =>
    set((state) => ({
      windows: typeof updater === "function" ? updater(state.windows) : updater,
    })),

  updateWindowOverlay: (id, patch) =>
    set((state) => ({
      windows: state.windows.map((win) =>
        win.id === id ? { ...win, ...patch } : win,
      ),
    })),
}));
