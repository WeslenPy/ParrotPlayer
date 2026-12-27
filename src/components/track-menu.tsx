import { Ellipsis, EllipsisVertical, ListPlus, Plus } from "lucide-react";
import { addToPlaylist, useTrackActions } from "@/components/track-actions";
import type { TrackAction } from "@/components/track-actions";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useCompact } from "@/hooks/use-compact";
import type { Track } from "@/lib/types";
import { useCollection } from "@/stores/collection";
import { openPlaylistDialog, useUi } from "@/stores/ui";

const renderAction = ({ icon: Icon, label, run, destructive }: TrackAction) => (
  <DropdownMenuItem key={label} variant={destructive ? "destructive" : "default"} onClick={run}>
    <Icon /> {label}
  </DropdownMenuItem>
);

function Items({ track, playlistId }: { track: Track; playlistId?: string }) {
  const playlists = useCollection((s) => s.playlists);
  const { queue, collection, file } = useTrackActions(track, playlistId);
  return (
    <>
      {queue.map(renderAction)}
      <DropdownMenuSeparator />
      {collection.map(renderAction)}
      <DropdownMenuSub>
        <DropdownMenuSubTrigger>
          <ListPlus /> Adicionar à playlist
        </DropdownMenuSubTrigger>
        <DropdownMenuSubContent className="max-h-72 w-52">
          <DropdownMenuItem onClick={() => openPlaylistDialog({ mode: "create", track })}>
            <Plus /> Nova playlist
          </DropdownMenuItem>
          {playlists.length > 0 && <DropdownMenuSeparator />}
          {playlists.map((p) => (
            <DropdownMenuItem key={p.id} onClick={() => addToPlaylist(p, track)}>
              <span className="truncate">{p.name}</span>
            </DropdownMenuItem>
          ))}
        </DropdownMenuSubContent>
      </DropdownMenuSub>
      {file.length > 0 && <DropdownMenuSeparator />}
      {file.map(renderAction)}
    </>
  );
}

/** A dropdown with a pointer; a bottom sheet, easier to reach, on phones. */
export function TrackMenu({ track, playlistId }: { track: Track; playlistId?: string }) {
  const compact = useCompact();
  const label = `Opções de ${track.title}`;
  if (compact) {
    return (
      <Button
        variant="ghost"
        aria-label={label}
        onClick={() => useUi.setState({ trackSheet: { track, playlistId } })}
        className="size-11 text-muted-foreground"
      >
        <EllipsisVertical className="size-5" />
      </Button>
    );
  }
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant="ghost" size="icon-sm" aria-label={label} />}
      >
        <Ellipsis />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <Items track={track} playlistId={playlistId} />
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
