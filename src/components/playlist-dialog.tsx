import { useState } from "react";
import type { FormEvent } from "react";
import { DialogScene } from "@/components/pet/dialog-scene";
import type { Cue } from "@/components/pet/dialog-scene";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { Playlist, Track } from "@/lib/types";
import { danceTo } from "@/pet/habits";
import { styleOf } from "@/pet/styles";
import type { Style } from "@/pet/styles";
import { useCollection } from "@/stores/collection";
import { navigate, useUi } from "@/stores/ui";

const touch = "px-4 compact:h-11";
const close = () => useUi.setState({ playlistDialog: null });

const STYLE_LINES: Record<Style, string> = {
  funk: "Solta o batidão!",
  trap: "Já botei os óculos.",
  rap: "Mão pra cima!",
  samba: "Olha o samba no pé!",
  forro: "Bora arrastar o pé!",
  rock: "Bora bater cabeça!",
  electronic: "Aumenta esse som!",
  calm: "Ah, que paz…",
};

/** It dances to the style that the name suggests. */
function cueOf(name: string, playlist?: Playlist): Cue {
  if (!name) {
    return { key: "empty", look: { body: "still", head: "tilt", wings: "scratch" }, line: "Qual vai ser o nome?" };
  }
  if (name === playlist?.name) {
    return { key: "same", look: { body: "still", head: "down", props: "glasses" }, line: "Hora de trocar a plaquinha." };
  }
  const style = styleOf({ id: "", source: "local", title: name, genre: name, artist: "", duration: 0 });
  if (style) return { key: style, look: danceTo(style), line: STYLE_LINES[style] };
  return { key: "named", look: { body: "sway", head: "nod", eyes: "happy", beak: "sing", props: "notes" }, line: "Gostei desse nome!" };
}

const DELETE_CUES = {
  ask: { key: "ask", look: { body: "sit", head: "droop", eyes: "half" }, line: "Tem certeza mesmo?" },
  confirm: { key: "confirm", look: { body: "sit", head: "droop", eyes: "wide", props: "broken" }, line: "Adeus, musiquinhas…" },
  cancel: { key: "cancel", look: { body: "sway", wings: "up", eyes: "happy", props: "heart" }, line: "Ufa! Ela fica." },
} satisfies Record<string, Cue>;

function NameForm({ playlist, track }: { playlist?: Playlist; track?: Track }) {
  const [name, setName] = useState(playlist?.name ?? "");
  const { createPlaylist, renamePlaylist } = useCollection.getState();

  function submit(event: FormEvent) {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    if (playlist) renamePlaylist(playlist.id, trimmed);
    else {
      const id = createPlaylist(trimmed, track ? [track] : []);
      // Adding a track should not take the user away from the current list.
      if (!track) navigate({ name: "playlist", id });
    }
    close();
  }

  return (
    <form onSubmit={submit} className="grid gap-4">
      <DialogScene cue={cueOf(name.trim(), playlist)} />
      <DialogHeader>
        <DialogTitle>{playlist ? "Renomear playlist" : "Nova playlist"}</DialogTitle>
        <DialogDescription>
          {playlist
            ? "Só o nome muda; as faixas continuam nela."
            : track
              ? `Começa com “${track.title}”.`
              : "Pode misturar faixas online e do seu aparelho."}
        </DialogDescription>
      </DialogHeader>
      <Input
        autoFocus
        value={name}
        maxLength={80}
        className="h-10 compact:h-11"
        placeholder="Nome da playlist"
        aria-label="Nome da playlist"
        onChange={(e) => setName(e.target.value)}
      />
      <DialogFooter>
        <Button type="button" variant="outline" size="lg" className={touch} onClick={close}>
          Cancelar
        </Button>
        <Button type="submit" size="lg" className={touch} disabled={!name.trim()}>
          {playlist ? "Renomear" : "Criar playlist"}
        </Button>
      </DialogFooter>
    </form>
  );
}

function DeleteForm({ playlist }: { playlist: Playlist }) {
  /** The button under the pointer. */
  const [near, setNear] = useState<keyof typeof DELETE_CUES>("ask");
  const watch = (cue: typeof near) => ({
    onPointerEnter: () => setNear(cue),
    onPointerLeave: () => setNear("ask"),
  });
  function confirm() {
    navigate({ name: "playlists" });
    useCollection.getState().deletePlaylist(playlist.id);
    close();
  }
  return (
    <>
      <DialogScene cue={DELETE_CUES[near]} />
      <DialogHeader>
        <DialogTitle>Excluir “{playlist.name}”?</DialogTitle>
        <DialogDescription>
          A playlist some de vez. Seus arquivos de música e downloads ficam onde estão.
        </DialogDescription>
      </DialogHeader>
      <DialogFooter>
        <Button variant="outline" size="lg" className={touch} onClick={close} {...watch("cancel")}>
          Cancelar
        </Button>
        <Button variant="destructive" size="lg" className={touch} onClick={confirm} {...watch("confirm")}>
          Excluir playlist
        </Button>
      </DialogFooter>
    </>
  );
}

export function PlaylistDialog() {
  const current = useUi((s) => s.playlistDialog);
  // Stays while the dialog fades out, or it would shrink.
  const [dialog, setDialog] = useState(current);
  if (current && current !== dialog) setDialog(current);
  return (
    <Dialog open={current !== null} onOpenChange={(open) => !open && close()}>
      <DialogContent className="*:data-[slot=dialog-close]:rounded-full *:data-[slot=dialog-close]:bg-popover/80 *:data-[slot=dialog-close]:hover:bg-popover compact:*:data-[slot=dialog-close]:size-9">
        {dialog?.mode === "create" && <NameForm track={dialog.track} />}
        {dialog?.mode === "rename" && <NameForm playlist={dialog.playlist} />}
        {dialog?.mode === "delete" && <DeleteForm playlist={dialog.playlist} />}
      </DialogContent>
    </Dialog>
  );
}
