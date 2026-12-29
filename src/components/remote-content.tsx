import type { ReactNode } from "react";
import { SearchX } from "lucide-react";
import { LostConnection, useLost } from "@/components/lost-connection";
import { Message } from "@/components/message";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { Track } from "@/lib/types";
import { useOnline } from "@/stores/online";
import { navigate } from "@/stores/ui";

/** Loading, offline, failure and empty states shared by the online views. */
export function RemoteContent(props: {
  data?: Track[];
  error?: string;
  retrying?: boolean;
  retry: () => void;
  children: (tracks: Track[]) => ReactNode;
}) {
  const online = useOnline((s) => s.online);
  const { data, error } = props;
  const { lost, recover } = useLost(!data && (!online || error !== undefined));
  if (lost) {
    return (
      <LostConnection
        error={error}
        // Back online there may be no error, just nothing yet.
        checking={!data && online && (!!props.retrying || error === undefined)}
        found={!!data}
        onCheck={props.retry}
        onDone={recover}
        offlineAction={
          <Button onClick={() => navigate({ name: "library" })}>Abrir biblioteca</Button>
        }
      />
    );
  }
  if (data?.length) return props.children(data);
  if (data) {
    return (
      <Message
        icon={SearchX}
        title="Nada encontrado"
        description="Tente outro termo ou remova os filtros."
      />
    );
  }
  // Only shows when it takes a while: a quick answer would make it blink.
  return (
    <div
      className="animate-in space-y-2 overflow-hidden px-6 fill-mode-both fade-in delay-300 compact:px-4"
      aria-label="Carregando"
      aria-busy
    >
      {Array.from({ length: 12 }, (_, i) => (
        <Skeleton key={i} className="h-12" />
      ))}
    </div>
  );
}
