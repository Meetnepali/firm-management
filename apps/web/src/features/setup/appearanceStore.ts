import { create } from "zustand";

export type Theme = "light" | "dark" | "system";
export type Density = "comfortable" | "compact";
export type FontSize = "small" | "default" | "large";

export interface AppearancePreference {
  theme: Theme;
  density: Density;
  fontSize: FontSize;
}

interface AppearanceState extends AppearancePreference {
  /** When the preference was last saved in this session, for the confirmation text. */
  savedAt: number | null;
  save: (preference: AppearancePreference) => void;
}

/** Appearance preference (would be `user_preferences` on the server). In memory only; it does not restyle the app yet. */
export const useAppearance = create<AppearanceState>()((set) => ({
  theme: "light",
  density: "comfortable",
  fontSize: "default",
  savedAt: null,
  save: (preference) => set({ ...preference, savedAt: Date.now() }),
}));
