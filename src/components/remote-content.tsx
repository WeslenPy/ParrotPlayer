import type { ReactNode } from "react";
import { CircleAlert, SearchX, WifiOff } from "lucide-react";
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
  retry: () => void;
  children: (tracks: Track[]) => ReactNode;
}) {
  const online = useOnline((s) => s.online);
  if (props.data?.length) return props.children(props.data);
  if (props.data) {
    return (
      <Message
        icon={SearchX}
        title="Nada encontrado"
        description="Tente outro termo ou remova os filtros."
      />
    );
  }
  if (!online) {
    return (
      <Message
        icon={WifiOff}
        title="Você está offline"
        description="Sua biblioteca e seus downloads continuam tocando normalmente."
        action={<Button onClick={() => navigate({ name: "library" })}>Abrir biblioteca</Button>}
      />
    );
  }
  if (props.error) {
    return (
      <Message
        icon={CircleAlert}
        title="Não foi possível carregar"
        description={props.error}
        action={<Button onClick={props.retry}>Tentar de novo</Button>}
      />
    );
  }
  return (
    <div className="space-y-2 overflow-hidden px-6 compact:px-4" aria-label="Carregando" aria-busy>
      {Array.from({ length: 12 }, (_, i) => (
        <Skeleton key={i} className="h-12" />
      ))}
    </div>
  );
}
