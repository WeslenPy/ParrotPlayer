import { Download } from "lucide-react";
import { CollectionPage } from "@/components/collection-page";
import { Message } from "@/components/message";
import { PendingDownloads } from "@/components/pending-downloads";
import { Button } from "@/components/ui/button";
import { countPending, countTracks, formatSize } from "@/lib/format";
import { useLibrary } from "@/stores/library";
import { navigate } from "@/stores/ui";

export function DownloadsView() {
  const downloads = useLibrary((s) => s.downloads);
  const pending = useLibrary((s) => s.pending);
  const size = downloads.reduce((total, d) => total + d.size, 0);
  const subtitle = [
    downloads.length && `${countTracks(downloads.length)}, ${formatSize(size)}`,
    pending.length && countPending(pending.length),
  ];
  return (
    <CollectionPage
      name="downloads"
      kind="Para ouvir offline"
      title="Downloads"
      subtitle={subtitle.filter(Boolean).join(" · ") || undefined}
      tracks={downloads}
      before={
        pending.length > 0 && (
          <PendingDownloads items={pending} hasFinished={downloads.length > 0} />
        )
      }
      empty={
        !pending.length && (
          <Message
            icon={Download}
            title="Nada baixado ainda"
            description="Em Descobrir, toque no ícone de download de uma faixa para ouvir offline."
            action={<Button onClick={() => navigate({ name: "discover" })}>Descobrir músicas</Button>}
          />
        )
      }
    />
  );
}
