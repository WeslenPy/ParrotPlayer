import { useCallback, useState } from "react";
import type { ReactNode } from "react";
import { Message } from "@/components/message";
import { LostSignal } from "@/components/pet/lost-signal";
import { Button } from "@/components/ui/button";
import { useOnline } from "@/stores/online";

/**
 * Keeps the message on screen from the failure until the parrot has celebrated
 * the return, instead of taking it away during each attempt.
 */
export function useLost(broken: boolean) {
  const [lost, setLost] = useState(broken);
  if (broken && !lost) setLost(true);
  return { lost: lost || broken, recover: useCallback(() => setLost(false), []) };
}

/** No connection, or no answer. Tries again by itself. */
export function LostConnection(props: {
  error?: string;
  checking: boolean;
  found: boolean;
  onCheck: () => void;
  onDone: () => void;
  /** Something to do without a connection. */
  offlineAction?: ReactNode;
}) {
  const { error, checking, found, onCheck, onDone } = props;
  const online = useOnline((s) => s.online);
  let title = "Não foi possível carregar";
  let description = error ?? "Buscando de novo.";
  if (found) {
    title = "Conexão de volta";
    description = "Já vai aparecer aqui.";
  } else if (!online) {
    title = "Você está offline";
    description = "Sua biblioteca e seus downloads continuam tocando normalmente.";
  }
  const busy = checking || found;
  return (
    <Message
      art={<LostSignal checking={checking} found={found} onCheck={onCheck} onDone={onDone} />}
      title={title}
      description={description}
      action={
        online ? (
          <Button onClick={onCheck} disabled={busy} className="min-w-32">
            {busy ? "Carregando…" : "Tentar de novo"}
          </Button>
        ) : (
          props.offlineAction
        )
      }
    />
  );
}
