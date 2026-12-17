"use client";
import { create } from "zustand";
import {
  createJSONStorage,
  persist,
  type StateStorage,
} from "zustand/middleware";
import { openDB } from "idb";
import { z } from "zod";
import { catalogEntrySchema } from "./schemas";
import { titleKey, type Title, type Progress, type Source } from "./types";
let dbPromise: ReturnType<typeof openDB> | undefined;
function db() {
  return (dbPromise ??= openDB("streamline", 1, {
    upgrade(db) {
      db.createObjectStore("settings");
    },
  }));
}
let writes = Promise.resolve();
const storage: StateStorage = {
  async getItem(name) {
    try {
      return (await (await db()).get("settings", name)) || null;
    } catch {
      return null;
    }
  },
  setItem(name, value) {
    writes = writes
      .then(async () => {
        await (await db()).put("settings", value, name);
      })
      .catch(() => {
        if (typeof window !== "undefined")
          window.dispatchEvent(new Event("streamline-storage-error"));
      });
    return writes;
  },
  async removeItem(name) {
    await writes;
    await (await db()).delete("settings", name);
  },
};
const prefsSchema = z.object({
  cleanOnly: z.boolean(),
  language: z.string().min(2).max(20),
  subtitles: z.boolean(),
  quality: z.number().int().min(180).max(4320),
  autoplay: z.boolean(),
  country: z.string().regex(/^[A-Z]{2}$/),
});
const defaults = {
  cleanOnly: true,
  language: "en",
  subtitles: false,
  quality: 2160,
  autoplay: false,
  country: "US",
};
interface Store {
  hydrated: boolean;
  watchlist: Title[];
  history: Record<string, Progress>;
  recent: string[];
  prefs: typeof defaults;
  providerOrder: string[];
  disabled: string[];
  customSources: Source[];
  successes: Record<string, number>;
  stats: Record<string, { success: number; failure: number }>;
  health: Record<
    string,
    { ok: boolean; message: string; checkedAt: number; lastSuccess?: number }
  >;
  setHydrated: () => void;
  toggleWatch: (title: Title) => void;
  saveProgress: (p: Progress) => void;
  removeProgress: (key: string) => void;
  preferences: (p: Partial<typeof defaults>) => void;
  addRecent: (q: string) => void;
  toggleProvider: (id: string) => void;
  reorder: (id: string, direction: number) => void;
  addSource: (s: Source) => void;
  removeSource: (id: string) => void;
  recordPlayback: (s: Source, ok: boolean) => void;
  setHealth: (id: string, result: { ok: boolean; message: string }) => void;
  clear: () => void;
}
const initial = {
  watchlist: [] as Title[],
  history: {} as Record<string, Progress>,
  recent: [] as string[],
  prefs: defaults,
  providerOrder: ["mux", "catalog", "personal"],
  disabled: [] as string[],
  customSources: [] as Source[],
  successes: {} as Record<string, number>,
  stats: {} as Store["stats"],
  health: {} as Store["health"],
};
export const useLibrary = create<Store>()(
  persist(
    (set) => ({
      ...initial,
      hydrated: false,
      setHydrated: () => set({ hydrated: true }),
      toggleWatch: (title) =>
        set((s) => ({
          watchlist: s.watchlist.some((t) => titleKey(t) === titleKey(title))
            ? s.watchlist.filter((t) => titleKey(t) !== titleKey(title))
            : [...s.watchlist, title],
        })),
      saveProgress: (p) =>
        set((s) => ({ history: { ...s.history, [p.key]: p } })),
      removeProgress: (key) =>
        set((s) => {
          const history = { ...s.history };
          delete history[key];
          return { history };
        }),
      preferences: (p) => set((s) => ({ prefs: { ...s.prefs, ...p } })),
      addRecent: (q) =>
        set((s) => ({
          recent: [q, ...s.recent.filter((t) => t !== q)].slice(0, 8),
        })),
      toggleProvider: (id) =>
        set((s) => ({
          disabled: s.disabled.includes(id)
            ? s.disabled.filter((x) => x !== id)
            : [...s.disabled, id],
        })),
      reorder: (id, direction) =>
        set((s) => {
          const order = [...s.providerOrder],
            i = order.indexOf(id),
            j = i + direction;
          if (j >= 0 && j < order.length)
            [order[i], order[j]] = [order[j], order[i]];
          return { providerOrder: order };
        }),
      addSource: (source) =>
        set((s) => ({
          customSources: [
            ...s.customSources.filter((x) => x.id !== source.id),
            source,
          ],
        })),
      removeSource: (id) =>
        set((s) => ({
          customSources: s.customSources.filter((x) => x.id !== id),
        })),
      recordPlayback: (source, ok) =>
        set((s) => {
          const stat = s.stats[source.providerId] || { success: 0, failure: 0 };
          return {
            successes: ok
              ? {
                  ...s.successes,
                  [source.id]: (s.successes[source.id] || 0) + 1,
                }
              : s.successes,
            stats: {
              ...s.stats,
              [source.providerId]: {
                success: stat.success + Number(ok),
                failure: stat.failure + Number(!ok),
              },
            },
          };
        }),
      setHealth: (id, result) =>
        set((s) => ({
          health: {
            ...s.health,
            [id]: {
              ...result,
              checkedAt: Date.now(),
              lastSuccess: result.ok ? Date.now() : s.health[id]?.lastSuccess,
            },
          },
        })),
      clear: () => set({ ...initial, hydrated: true }),
    }),
    {
      name: "library-v1",
      storage: createJSONStorage(() => storage),
      partialize: ({ hydrated, ...state }) => {
        void hydrated;
        return state;
      },
      onRehydrateStorage: () => (state) => state?.setHydrated(),
    },
  ),
);
export function exportPreferences() {
  const s = useLibrary.getState();
  return JSON.stringify(
    {
      version: 1,
      prefs: s.prefs,
      providerOrder: s.providerOrder,
      disabled: s.disabled,
    },
    null,
    2,
  );
}
export function importPreferences(text: string) {
  if (text.length > 100000) throw new Error("Preference file is too large.");
  const parsed = z
    .object({
      version: z.literal(1),
      prefs: prefsSchema,
      providerOrder: z
        .array(z.enum(["mux", "catalog", "personal"]))
        .length(3)
        .refine((v) => new Set(v).size === 3),
      disabled: z.array(z.enum(["mux", "catalog", "personal"])).max(3),
    })
    .parse(JSON.parse(text));
  useLibrary.setState({
    prefs: parsed.prefs,
    providerOrder: parsed.providerOrder,
    disabled: parsed.disabled,
  });
}
export function personalSource(input: unknown): Source {
  const entry = catalogEntrySchema.parse(input);
  return {
    ...entry,
    providerId: "personal",
    providerName: "Personal source",
    validation: "unverified",
    airplay: "unknown",
    reliability: 0.5,
  };
}
