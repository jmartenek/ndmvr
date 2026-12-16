import { create } from "zustand";

export interface PadTab {
  label: string;
  value: unknown;
}

export interface PadInsertItem {
  padId: string;
  tab: PadTab;
  replace?: boolean;
}

interface PadsStore {
  pads: Record<string, PadTab[]>;
  insert: (items: PadInsertItem[]) => void;
}

function applyTab(tabs: PadTab[], newTab: PadTab, replace?: boolean): PadTab[] {
  if (replace) return [newTab];

  const exists = tabs.some((t) => t.label === newTab.label);
  return exists ? tabs.map((t) => (t.label === newTab.label ? newTab : t)) : [...tabs, newTab];
}

export const usePadsStore = create<PadsStore>((set) => ({
  pads: { pad1: [] },

  insert: (items) =>
    set((state) => {
      const pads = { ...state.pads };
      for (const { padId, tab, replace } of items) {
        pads[padId] = applyTab(pads[padId] ?? [], tab, replace);
      }
      return { pads };
    }),
}));
