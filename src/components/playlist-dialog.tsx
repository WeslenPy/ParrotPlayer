import { useState } from "react";
import type { FormEvent } from "react";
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
import { useCollection } from "@/stores/collection";
import { navigate, useUi } from "@/stores/ui";

const close = () => useUi.setState({ playlistDialog: null });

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
      <DialogHeader>
        <DialogTitle>{playlist ? "Renomear playlist" : "Nova playlist"}</DialogTitle>
        <DialogDescription>
          {track ? `Começa com “${track.title}”.` : "Pode misturar faixas online e do seu aparelho."}
        </DialogDescription>
      </DialogHeader>
      <Input
        autoFocus
        value={name}
        maxLength={80}
        placeholder="Nome da playlist"
        aria-label="Nome da playlist"
        onChange={(e) => setName(e.target.value)}
      />
      <DialogFooter>
        <Button type="button" variant="outline" onClick={close}>
          Cancelar
        </Button>
        <Button type="submit" disabled={!name.trim()}>
          {playlist ? "Renomear" : "Criar playlist"}
        </Button>
      </DialogFooter>
    </form>
  );
}

function DeleteForm({ playlist }: { playlist: Playlist }) {
  function confirm() {
    navigate({ name: "playlists" });
    useCollection.getState().deletePlaylist(playlist.id);
    close();
  }
  return (
    <>
      <DialogHeader>
        <DialogTitle>Excluir “{playlist.name}”?</DialogTitle>
        <DialogDescription>
          A playlist some de vez. Seus arquivos de música e downloads ficam onde estão.
        </DialogDescription>
      </DialogHeader>
      <DialogFooter>
        <Button variant="outline" onClick={close}>
          Cancelar
        </Button>
        <Button variant="destructive" onClick={confirm}>
          Excluir playlist
        </Button>
      </DialogFooter>
    </>
  );
}

export function PlaylistDialog() {
  const dialog = useUi((s) => s.playlistDialog);
  return (
    <Dialog open={dialog !== null} onOpenChange={(open) => !open && close()}>
      <DialogContent>
        {dialog?.mode === "create" && <NameForm track={dialog.track} />}
        {dialog?.mode === "rename" && <NameForm playlist={dialog.playlist} />}
        {dialog?.mode === "delete" && <DeleteForm playlist={dialog.playlist} />}
      </DialogContent>
    </Dialog>
  );
}
