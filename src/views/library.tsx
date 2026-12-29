import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { AudioLines, Eye, EyeOff, Folder, FolderOpen, FolderPlus, ListChecks, LoaderCircle, RefreshCw, SearchX, Trash2, X } from "lucide-react";
import { toast } from "sonner";
import { CollectionPage } from "@/components/collection-page";
import { Message } from "@/components/message";
import { hideFromLibrary } from "@/components/track-actions";
import { SearchInput } from "@/components/view-header";
import { Button } from "@/components/ui/button";
import { useCompact } from "@/hooks/use-compact";
import { countTracks, normalize } from "@/lib/format";
import { notMusic } from "@/lib/not-music";
import { notify } from "@/lib/notify";
import { isAndroid } from "@/lib/platform";
import type { Track } from "@/lib/types";
import { useLibrary } from "@/stores/library";
import { useUi } from "@/stores/ui";
import type { LibrarySelection } from "@/stores/ui";

const select = (librarySelection: LibrarySelection | null) => useUi.setState({ librarySelection });

function start(show: LibrarySelection["show"], chosen: Track[] = []) {
  // On phones they would cover the bar of the selection.
  toast.dismiss();
  select({ show, ids: new Set(chosen.map((t) => t.id)) });
}

function toggle(id: string) {
  const selection = useUi.getState().librarySelection;
  if (!selection) return;
  const ids = new Set(selection.ids);
  if (!ids.delete(id)) ids.add(id);
  select({ ...selection, ids });
}

/** Stays on top of the list while several tracks are being chosen. */
function SelectionBar({ selection, visible }: { selection: LibrarySelection; visible: Track[] }) {
  const { show, ids } = selection;
  const all = visible.length > 0 && visible.every((t) => ids.has(t.id));

  function apply() {
    const { found, unhide } = useLibrary.getState();
    const chosen = found.filter((t) => ids.has(t.id));
    if (show === "hidden") {
      unhide([...ids]);
      notify.good({ pose: "new-music", title: `${countTracks(chosen.length)} de volta à biblioteca` });
    } else hideFromLibrary(chosen);
    select(null);
  }

  return (
    <div role="toolbar" aria-label="Seleção" className="flex shrink-0 flex-wrap items-center gap-2 border-b bg-secondary px-4 py-2 compact:px-2">
      <Button variant="ghost" size="icon-lg" title="Cancelar" aria-label="Cancelar seleção" onClick={() => select(null)}>
        <X className="size-5" />
      </Button>
      <p role="status" className="min-w-0 flex-1 truncate text-sm font-medium tabular-nums">
        {ids.size.toLocaleString("pt-BR")} {ids.size === 1 ? "selecionada" : "selecionadas"}
      </p>
      <Button
        variant="ghost"
        size="lg"
        disabled={!visible.length}
        onClick={() => {
          const next = new Set(ids);
          for (const { id } of visible) {
            if (all) next.delete(id);
            else next.add(id);
          }
          select({ show, ids: next });
        }}
      >
        {all ? "Desmarcar" : "Marcar tudo"}
      </Button>
      <Button variant={show === "hidden" ? "default" : "destructive"} size="lg" disabled={!ids.size} onClick={apply}>
        {show === "hidden" ? <Eye /> : <Trash2 />}
        {show === "hidden" ? "Mostrar" : "Ocultar"}
      </Button>
    </div>
  );
}

const TITLES = { suspects: "Não parece música", hidden: "Ocultas" };

export function LibraryView() {
  const { ready, folders, found, hidden, tracks: library, scanning, addMusic, removeFolder, rescan } = useLibrary();
  const selection = useUi((s) => s.librarySelection);
  const show = selection?.show ?? "all";
  const compact = useCompact();
  const [search, setSearch] = useState("");
  const query = useDeferredValue(normalize(search.trim()));

  // Leaving the screen gives up on the selection.
  useEffect(() => () => select(null), []);

  const hiddenTracks = useMemo(() => {
    const out = new Set(hidden);
    return found.filter((t) => out.has(t.id));
  }, [found, hidden]);
  const suspects = useMemo(() => library.filter((t) => notMusic(t) !== null), [library]);
  const tracks = { all: library, suspects, hidden: hiddenTracks }[show];

  const indexed = useMemo(
    () =>
      tracks.map((track) => ({
        track,
        text: normalize(`${track.title} ${track.artist} ${track.album ?? ""}`),
      })),
    [tracks],
  );
  const visible = useMemo(
    () => (query ? indexed.filter((t) => t.text.includes(query)).map((t) => t.track) : tracks),
    [indexed, tracks, query],
  );

  const addButton = (
    <Button disabled={scanning} onClick={() => void addMusic()}>
      {scanning ? <LoaderCircle className="animate-spin" /> : <FolderPlus />}
      {isAndroid ? "Permitir acesso" : "Adicionar pasta"}
    </Button>
  );

  const title = show !== "all" ? TITLES[show] : compact ? "Biblioteca" : "Músicas locais";

  if (!ready) {
    return (
      <CollectionPage
        name="library"
        kind="Sua biblioteca"
        title={title}
        tracks={[]}
        empty={
          <Message
            icon={FolderOpen}
            title="Traga suas músicas"
            description={
              isAndroid
                ? "Permita o acesso às músicas do aparelho. Elas aparecem aqui e tocam sem internet."
                : "Escolha uma pasta com MP3, FLAC, OGG, Opus, WAV ou M4A. Os arquivos ficam onde estão."
            }
            action={addButton}
          />
        }
      />
    );
  }

  const toolbar = (
    <div className="flex flex-wrap items-center gap-2">
      {folders.map((folder) => (
        <span
          key={folder}
          title={folder}
          className="flex h-7 max-w-64 items-center gap-1.5 rounded-lg bg-secondary pl-2.5 text-xs"
        >
          <Folder className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
          <span className="truncate">{folder.split(/[\\/]/).filter(Boolean).pop()}</span>
          <Button
            variant="ghost"
            size="icon-xs"
            disabled={scanning}
            aria-label={`Tirar ${folder} da biblioteca`}
            onClick={() => void removeFolder(folder)}
          >
            <X />
          </Button>
        </span>
      ))}
      {!isAndroid && (
        <Button variant="ghost" size="sm" disabled={scanning} onClick={() => void addMusic()}>
          <FolderPlus /> Adicionar pasta
        </Button>
      )}
      <Button
        variant="ghost"
        size="sm"
        disabled={scanning}
        onClick={() => void rescan()}
        className="compact:-ml-2 compact:h-9"
      >
        <RefreshCw className={scanning ? "animate-spin" : undefined} /> Atualizar
      </Button>
      {library.length > 0 && (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => start("all")}
          className="compact:h-9"
        >
          <ListChecks /> Selecionar
        </Button>
      )}
      {suspects.length > 0 && (
        <Button
          variant="ghost"
          size="sm"
          title="Gravações, mensagens de voz, toques e outros áudios"
          onClick={() => start("suspects", suspects)}
          className="compact:h-9"
        >
          <AudioLines /> Não é música ({suspects.length.toLocaleString("pt-BR")})
        </Button>
      )}
      {hiddenTracks.length > 0 && (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => start("hidden")}
          className="compact:h-9"
        >
          <EyeOff /> Ocultas ({hiddenTracks.length.toLocaleString("pt-BR")})
        </Button>
      )}
    </div>
  );

  const subtitle = {
    all: countTracks(library.length),
    suspects: "Desmarque o que quer manter",
    hidden: "Escolha o que volta",
  }[show];

  const page = (
    <CollectionPage
      name="library"
      kind="Sua biblioteca"
      title={title}
      subtitle={scanning ? "Lendo suas pastas…" : subtitle}
      tracks={visible}
      onRemove={(track) => hideFromLibrary([track])}
      selection={selection ? { ids: selection.ids, toggle, note: notMusic } : undefined}
      search={
        <SearchInput value={search} onChange={setSearch} placeholder="Buscar na biblioteca" />
      }
      toolbar={!selection && toolbar}
      empty={
        !scanning && (
          <Message
            icon={SearchX}
            title={query ? "Nada encontrado" : "Nenhuma música encontrada"}
            description={
              query
                ? "Busque por título, artista ou álbum."
                : isAndroid
                  ? "Copie músicas para a pasta Music do aparelho e toque em Atualizar."
                  : "Se as músicas estão em um disco externo, conecte-o e clique em Atualizar."
            }
          />
        )
      }
    />
  );
  return (
    <>
      {selection && <SelectionBar selection={selection} visible={visible} />}
      {page}
    </>
  );
}
