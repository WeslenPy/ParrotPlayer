import { createElement } from "react";
import { toast } from "sonner";
import { DeliveredToast, DownloadingToast, ParrotToast } from "@/components/parrot-toast";
import type { ToastAction, Tone } from "@/components/parrot-toast";
import type { Reaction } from "@/pet/habits";
import { useUi } from "@/stores/ui";
import type { Track } from "./types";

interface Notice {
  /** What the parrot does while it tells this. */
  pose: Reaction;
  title: string;
  description?: string;
  /** Shows its cover, when there is no action. */
  track?: Track;
  action?: ToastAction;
  /** In ms. */
  duration?: number;
}

const show = (tone: Tone, { duration = 4500, ...notice }: Notice) =>
  toast.custom((id) => createElement(ParrotToast, { id, tone, ...notice }), { duration });

export const notify = {
  good: (notice: Notice) => show("good", notice),
  info: (notice: Notice) => show("info", notice),
  /** Stays longer, since there is a reason to read. */
  bad: (notice: Notice) => show("bad", { duration: 7000, ...notice }),
};

/** One for all downloads: the parrot leaves with the box and comes back with it. */
const DOWNLOADS = "downloads";
let delivered: Track[] = [];
const forget = () => void (delivered = []);

export function notifyDownloading() {
  // The screen of the downloads already shows it.
  if (useUi.getState().view.name === "downloads") return;
  forget();
  toast.custom((id) => createElement(DownloadingToast, { id }), { id: DOWNLOADS, duration: 5000 });
}

export function notifyDelivered(track: Track) {
  delivered = [...delivered, track];
  const tracks = delivered;
  toast.custom((id) => createElement(DeliveredToast, { id, tracks }), {
    id: DOWNLOADS,
    duration: 6000,
    onAutoClose: forget,
    onDismiss: forget,
  });
}
