import { useState } from "react";
import { ChevronLeft, ListMusic, ListPlus, Plus } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Cover } from "@/components/cover";
import { addToPlaylist, useTrackActions } from "@/components/track-actions";
import type { TrackAction } from "@/components/track-actions";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import type { Track } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useCollection } from "@/stores/collection";
import { openPlaylistDialog, useUi } from "@/stores/ui";

const close = () => useUi.setState({ trackSheet: null });

function Option(props: {
  icon: LucideIcon;
  label: string;
  onClick: () => void;
  destructive?: boolean;
}) {
  return (
    <button
      type="button"
      onClick={props.onClick}
      className={cn(
        "flex h-12 w-full shrink-0 items-center gap-4 rounded-lg px-3 text-base outline-none focus-visible:ring-2 focus-visible:ring-ring active:bg-muted",
        props.destructive && "text-destructive",
      )}
    >
      <props.icon className="size-5 shrink-0 opacity-80" aria-hidden />
      <span className="truncate">{props.label}</span>
    </button>
  );
}

function Options({ track, playlistId }: { track: Track; playlistId?: string }) {
  const [choosing, setChoosing] = useState(false);
  const playlists = useCollection((s) => s.playlists);
  const { queue, collection, file } = useTrackActions(track, playlistId);
  const option = ({ run, ...action }: TrackAction) => (
    <Option
      key={action.label}
      {...action}
      onClick={() => {
        run();
        close();
      }}
    />
  );

  if (choosing) {
    return (
      <>
        <Option icon={ChevronLeft} label="Voltar" onClick={() => setChoosing(false)} />
        <Option
          icon={Plus}
          label="Nova playlist"
          onClick={() => openPlaylistDialog({ mode: "create", track })}
        />
        {playlists.map((p) => (
          <Option
            key={p.id}
            icon={ListMusic}
            label={p.name}
            onClick={() => {
              addToPlaylist(p, track);
              close();
            }}
          />
        ))}
      </>
    );
  }
  return (
    <>
      {queue.map(option)}
      {collection.map(option)}
      <Option icon={ListPlus} label="Adicionar à playlist" onClick={() => setChoosing(true)} />
      {file.map(option)}
    </>
  );
}

export function TrackSheet() {
  const target = useUi((s) => s.trackSheet);
  return (
    <Sheet open={target !== null} onOpenChange={(open) => !open && close()}>
      <SheetContent
        side="bottom"
        showCloseButton={false}
        className="mx-auto max-h-[85%] max-w-lg gap-2 rounded-t-2xl p-3"
      >
        {target && (
          <>
            <div className="flex items-center gap-3 border-b px-2 pt-1 pb-3">
              <Cover track={target.track} className="size-12" />
              <div className="min-w-0">
                <SheetTitle className="truncate">{target.track.title}</SheetTitle>
                <SheetDescription className="truncate">{target.track.artist}</SheetDescription>
              </div>
            </div>
            <div className="flex min-h-0 flex-col overflow-y-auto overscroll-contain">
              <Options track={target.track} playlistId={target.playlistId} />
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
