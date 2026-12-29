import { create } from "zustand";
import { backend } from "@/lib/backend";
import type { AppUpdate } from "@/lib/backend";
import { notify } from "@/lib/notify";
import { isAndroid, isNative } from "@/lib/platform";
import { useLibrary } from "./library";
import { saveForRestart, saveNow } from "./persistence";

/** Last version the user was told about, so that each is announced only once. */
const TOLD_KEY = "parrotplayer.update";

interface UpdatesState {
  /** Null until loaded, and always in the browser. */
  info: AppUpdate | null;
  installing: boolean;
  init: () => Promise<void>;
  check: () => Promise<void>;
  install: () => Promise<void>;
  setAutomatic: (automatic: boolean) => Promise<void>;
}

/** The version that only waits to be installed. */
export const readyVersion = ({ info }: Pick<UpdatesState, "info">) =>
  info?.phase.kind === "ready" ? info.phase.version : null;

/** New versions of the app, which the backend finds and downloads. */
export const useUpdates = create<UpdatesState>((set, get) => {
  function receive(info: AppUpdate) {
    set({ info });
    const version = readyVersion({ info });
    if (!version || localStorage.getItem(TOLD_KEY) === version) return;
    localStorage.setItem(TOLD_KEY, version);
    const downloading = Object.keys(useLibrary.getState().progress).length > 0;
    notify.good({
      pose: "new-music",
      title: `Versão ${version} pronta`,
      description: downloading
        ? "Atualize quando quiser. O download em andamento recomeça depois."
        : isAndroid
          ? "Atualize quando quiser. O aplicativo fecha para instalar."
          : "Atualize quando quiser. O aplicativo reabre onde você parou.",
      action: { label: "Atualizar", onClick: () => void get().install() },
      duration: 12_000,
    });
  }

  return {
    info: null,
    installing: false,

    async init() {
      if (!isNative) return;
      await backend.onAppUpdate(receive);
      receive(await backend.getAppUpdate());
    },

    async check() {
      try {
        const info = await backend.checkAppUpdate();
        receive(info);
        if (info.phase.kind === "idle") {
          notify.good({ pose: "playlist-changed", title: "Você já tem a versão mais nova" });
        }
      } catch (error) {
        notify.bad({ pose: "failed", title: "Não foi possível procurar atualizações", description: String(error) });
      }
    },

    async install() {
      if (get().installing) return;
      set({ installing: true });
      try {
        await saveForRestart();
        // From here on the app usually ends.
        await backend.installAppUpdate();
      } catch (error) {
        notify.bad({ pose: "failed", title: "Não foi possível atualizar", description: String(error) });
      }
      // Still here: the user gave up, or it failed.
      set({ installing: false });
      await saveNow().catch(() => {});
    },

    async setAutomatic(automatic) {
      try {
        set({ info: await backend.setAppUpdates(automatic) });
      } catch (error) {
        notify.bad({ pose: "failed", title: "Não foi possível alterar a configuração", description: String(error) });
      }
    },
  };
});
