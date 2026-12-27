import { useDeferredValue, useMemo, useState } from "react";
import { Folder, FolderOpen, FolderPlus, LoaderCircle, RefreshCw, SearchX, X } from "lucide-react";
import { CollectionPage } from "@/components/collection-page";
import { Message } from "@/components/message";
import { SearchInput } from "@/components/view-header";
import { Button } from "@/components/ui/button";
import { useCompact } from "@/hooks/use-compact";
import { countTracks, normalize } from "@/lib/format";
import { isAndroid } from "@/lib/platform";
import { useLibrary } from "@/stores/library";

export function LibraryView() {
  const { ready, folders, tracks, scanning, addMusic, removeFolder, rescan } = useLibrary();
  const compact = useCompact();
  const [search, setSearch] = useState("");
  const query = useDeferredValue(normalize(search.trim()));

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

  const title = compact ? "Biblioteca" : "Músicas locais";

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
    </div>
  );

  return (
    <CollectionPage
      name="library"
      kind="Sua biblioteca"
      title={title}
      subtitle={scanning ? "Lendo suas pastas…" : countTracks(tracks.length)}
      tracks={visible}
      search={
        <SearchInput value={search} onChange={setSearch} placeholder="Buscar na biblioteca" />
      }
      toolbar={toolbar}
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
}
