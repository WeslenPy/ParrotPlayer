import { useState } from "react";
import { RemoteContent } from "@/components/remote-content";
import { CardGrid } from "@/components/track-card";
import { TrackList } from "@/components/track-list";
import { Chips, SearchInput, ViewHeader } from "@/components/view-header";
import { useCompact } from "@/hooks/use-compact";
import { useDebounced } from "@/hooks/use-debounced";
import { useRemote } from "@/hooks/use-remote";
import { COUNTRIES, TAGS, searchStations } from "@/lib/radio";

const TAG_LABELS: Record<string, string> = {
  mpb: "MPB",
  classical: "clássica",
  electronic: "eletrônica",
  news: "notícias",
};

export function RadioView() {
  const compact = useCompact();
  const [search, setSearch] = useState("");
  const [country, setCountry] = useState("BR");
  const [tag, setTag] = useState<string | null>(null);
  const name = useDebounced(search.trim());
  const key = `radio:${country}|${tag}|${name}`;
  const { data, error, retrying, retry } = useRemote(key, (signal) =>
    searchStations({ name, country, tag }, signal),
  );

  return (
    <div className={compact ? "contents" : "flex min-h-0 flex-1 flex-col overflow-y-auto"}>
      <ViewHeader
        title="Rádios"
        subtitle="As mais ouvidas primeiro, via Radio Browser"
        search={<SearchInput value={search} onChange={setSearch} placeholder="Buscar rádio" />}
      >
        <div className="space-y-2">
          <Chips
            label="País"
            value={country}
            onChange={setCountry}
            options={COUNTRIES.map((c) => ({ value: c.code, label: c.label }))}
          />
          <Chips
            label="Estilo"
            value={tag}
            onChange={setTag}
            options={[
              { value: null, label: "todos os estilos" },
              ...TAGS.map((t) => ({ value: t, label: TAG_LABELS[t] ?? t })),
            ]}
          />
        </div>
      </ViewHeader>
      <RemoteContent data={data} error={error} retrying={retrying} retry={retry}>
        {(stations) =>
          compact ? (
            <TrackList key={key} tracks={stations} />
          ) : (
            <CardGrid tracks={stations} />
          )
        }
      </RemoteContent>
    </div>
  );
}
