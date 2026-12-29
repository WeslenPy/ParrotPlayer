import { useState } from "react";
import { Search } from "lucide-react";
import { Message } from "@/components/message";
import { PlayActions } from "@/components/play-actions";
import { RemoteContent } from "@/components/remote-content";
import { PetButton } from "@/components/pet/pet-button";
import { SettingsButton } from "@/components/settings-button";
import { TrackList } from "@/components/track-list";
import { Chips, SearchInput, ViewHeader } from "@/components/view-header";
import { useCompact } from "@/hooks/use-compact";
import { useDebounced } from "@/hooks/use-debounced";
import { useRemote } from "@/hooks/use-remote";
import { GENRES, searchTracks, trending } from "@/lib/audius";
import { backend } from "@/lib/backend";
import { hasResolver } from "@/lib/platform";
import { PROVIDERS, providerLabel } from "@/lib/providers";
import type { ResolvedSource } from "@/lib/types";
import { useUi } from "@/stores/ui";
import { Home } from "@/views/home";

const setSearch = (search: string) => useUi.setState({ search });

function ProviderChips() {
  const provider = useUi((s) => s.provider);
  if (!hasResolver) return null;
  return (
    <Chips
      label="Site"
      value={provider}
      onChange={(value) => useUi.setState({ provider: value })}
      options={PROVIDERS}
    />
  );
}

/** "" lists every genre; null, on wide screens, is the home page. */
function Audius() {
  const search = useUi((s) => s.search);
  const compact = useCompact();
  const [chosen, setGenre] = useState<string | null>(null);
  const genre = chosen || null;
  const query = useDebounced(search.trim());
  const { data, error, retrying, retry } = useRemote(
    query ? `search:${query}` : `trending:${genre}`,
    (signal) => (query ? searchTracks(query, signal) : trending(genre, signal)),
  );

  const genres = (
    <Chips
      label="Gênero"
      value={compact ? genre : chosen}
      onChange={setGenre}
      options={[
        ...(compact
          ? [{ value: null, label: "Tudo" }]
          : [
              { value: null, label: "Início" },
              { value: "", label: "Em alta" },
            ]),
        ...GENRES.map((g) => ({ value: g, label: g })),
      ]}
    />
  );
  if (!compact && !query && chosen === null) {
    return (
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="space-y-3 bg-linear-to-b from-primary/25 to-transparent px-6 pt-6 pb-8">
          <ProviderChips />
          {genres}
        </div>
        <Home showGenre={setGenre} />
      </div>
    );
  }

  return (
    <>
      <ViewHeader
        title={query ? `Resultados para “${query}”` : (genre ?? "Em alta na semana")}
        subtitle="Artistas independentes no Audius"
        search={
          compact && (
            <SearchInput
              history
              value={search}
              onChange={setSearch}
              placeholder="Buscar no Audius"
            />
          )
        }
        actions={
          <>
            <PlayActions tracks={data ?? []} />
            {compact && <PetButton />}
            {compact && <SettingsButton />}
          </>
        }
      >
        <ProviderChips />
        {!query && genres}
      </ViewHeader>
      <RemoteContent data={data} error={error} retrying={retrying} retry={retry}>
        {(tracks) => <TrackList key={`${query}|${genre}`} tracks={tracks} />}
      </RemoteContent>
    </>
  );
}

function Site({ provider }: { provider: ResolvedSource }) {
  const search = useUi((s) => s.search);
  const compact = useCompact();
  const label = providerLabel(provider);
  // Each search may start a program, so wait for the typing to settle.
  const query = useDebounced(search.trim(), 700);
  const ready = Boolean(query);
  const { data, error, retrying, retry } = useRemote(ready ? `${provider}:${query}` : "idle", () =>
    ready ? backend.searchProvider(provider, query) : Promise.resolve([]),
  );

  return (
    <>
      <ViewHeader
        title={query ? `Resultados para “${query}”` : label}
        subtitle={query ? label : "Busque por música ou artista"}
        search={
          compact && (
            <SearchInput
              history
              value={search}
              onChange={setSearch}
              placeholder={`Buscar no ${label}`}
            />
          )
        }
        actions={
          <>
            <PlayActions tracks={data ?? []} />
            {compact && <PetButton />}
            {compact && <SettingsButton />}
          </>
        }
      >
        <ProviderChips />
      </ViewHeader>
      {ready ? (
        <RemoteContent data={data} error={error} retrying={retrying} retry={retry}>
          {(tracks) => <TrackList key={query} tracks={tracks} />}
        </RemoteContent>
      ) : (
        <Message
          icon={Search}
          title={`Busque no ${label}`}
          description="Digite o nome de uma música ou de um artista."
        />
      )}
    </>
  );
}

export function DiscoverView() {
  const provider = useUi((s) => s.provider);
  return provider === "audius" ? <Audius /> : <Site key={provider} provider={provider} />;
}
