import { create } from "zustand";
import { backend } from "@/lib/backend";
import type { Settings, UpdateInterval } from "@/lib/backend";
import { notify } from "@/lib/notify";

interface SettingsState {
  /** Null until loaded. */
  settings: Settings | null;
  load: () => Promise<void>;
  pickDownloadDir: () => Promise<void>;
  resetDownloadDir: () => Promise<void>;
  openDownloadDir: () => Promise<void>;
  setYtdlpUpdates: (interval: UpdateInterval) => Promise<void>;
}

/** Settings kept by the backend, on desktop only. */
export const useSettings = create<SettingsState>((set) => {
  async function run(failure: string, action: () => Promise<Settings | null | void>) {
    try {
      const settings = await action();
      if (settings) set({ settings });
    } catch (error) {
      notify.bad({ pose: "failed", title: failure, description: String(error) });
    }
  }
  const change = "Não foi possível alterar a configuração";

  return {
    settings: null,
    load: () => run("Não foi possível ler as configurações", backend.getSettings),
    pickDownloadDir: () => run(change, backend.pickDownloadDir),
    resetDownloadDir: () => run(change, backend.resetDownloadDir),
    openDownloadDir: () => run("Não foi possível abrir a pasta", backend.openDownloadDir),
    setYtdlpUpdates: (interval) => run(change, () => backend.setYtdlpUpdates(interval)),
  };
});
