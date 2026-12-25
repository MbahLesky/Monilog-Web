import { create } from "zustand";

/** Stops of the one short tour. "record" covers steps 2 and 3, on the Add page. */
export type TourStep = "add" | "record" | "balance" | "history" | "analytics" | "settings";

interface UiState {
  tourStep: TourStep | null;
  /** Whether the person really saved a transaction instead of skipping that step. */
  tourRecorded: boolean;
  setTourStep: (step: TourStep | null, options?: { recorded?: boolean }) => void;
}

export const useUiStore = create<UiState>((set) => ({
  tourStep: null,
  tourRecorded: false,
  setTourStep: (tourStep, options) =>
    set((state) => ({
      tourStep,
      tourRecorded: tourStep === null || tourStep === "add" ? false : (options?.recorded ?? state.tourRecorded)
    }))
}));
