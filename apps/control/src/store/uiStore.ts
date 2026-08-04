import { create } from "zustand";

export type Selection =
  | { kind: "item"; itemId: string; rundownId: string; templateId: string; name: string; props: Record<string, unknown> }
  | { kind: "adhoc"; templateId: string; props: Record<string, unknown> };

interface UiState {
  selectedFolderId: string | null;
  selectedRundownId: string | null;
  selection: Selection | null;
  liveEdit: boolean;
  previewChannelId: string;

  setSelectedFolder: (id: string | null) => void;
  setSelectedRundown: (id: string | null) => void;
  select: (selection: Selection | null) => void;
  patchDraftProps: (patch: Record<string, unknown>) => void;
  toggleLiveEdit: () => void;
}

export const useUiStore = create<UiState>((set) => ({
  selectedFolderId: null,
  selectedRundownId: null,
  selection: null,
  liveEdit: false,
  previewChannelId: `preview:${crypto.randomUUID()}`,

  setSelectedFolder: (id) => set({ selectedFolderId: id }),
  setSelectedRundown: (id) => set({ selectedRundownId: id }),
  select: (selection) => set({ selection }),
  patchDraftProps: (patch) =>
    set((state) => (state.selection ? { selection: { ...state.selection, props: { ...state.selection.props, ...patch } } } : {})),
  toggleLiveEdit: () => set((state) => ({ liveEdit: !state.liveEdit })),
}));
