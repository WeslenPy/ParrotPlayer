import { Download } from "lucide-react";
import { CollectionPage } from "@/components/collection-page";
import { Message } from "@/components/message";
import { Button } from "@/components/ui/button";
import { countTracks, formatSize } from "@/lib/format";
import { useLibrary } from "@/stores/library";
import { navigate } from "@/stores/ui";

export function DownloadsView() {
  const downloads = useLibrary((s) => s.downloads);
  const size = downloads.reduce((total, d) => total + d.size, 0);
  return (
    <CollectionPage
      name="downloads"
      kind="Para ouvir offline"
      title="Downloads"
      subtitle={
        downloads.length ? `${countTracks(downloads.length)}, ${formatSize(size)}` : undefined
      }
      tracks={downloads}
      empty={
        <Message
          icon={Download}
          title="Nada baixado ainda"
          description="Em Descobrir, toque no ícone de download de uma faixa para ouvir offline. No Audius, ele só aparece quando o artista libera."
          action={<Button onClick={() => navigate({ name: "discover" })}>Descobrir músicas</Button>}
        />
      }
    />
  );
}
