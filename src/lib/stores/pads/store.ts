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

export const usePadsStore = create<PadsStore>((set) => ({
  pads: { pad1: [], pad2: [], pad3: [], pad4: [] },

  insert: (items) =>
    set((state) => {
      const next = { ...state.pads };
      for (const { padId, tab, replace } of items) {
        if (replace) {
          next[padId] = [tab];
          continue;
        }
        const list = [...(next[padId] ?? [])];
        const idx = list.findIndex((t) => t.label === tab.label);
        if (idx !== -1) list[idx] = tab;
        else list.push(tab);
        next[padId] = list;
      }
      return { pads: next };
    }),
}));
