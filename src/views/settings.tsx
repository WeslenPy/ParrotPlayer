import { useEffect, useId } from "react";
import type { ReactNode } from "react";
import { CircleArrowUp, FolderOpen, FolderPlus, LoaderCircle, RefreshCw, RotateCcw, Trash2, X } from "lucide-react";
import { hasMotion } from "@/components/pet/phone-motion";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { Chips, ViewHeader } from "@/components/view-header";
import { openExternal } from "@/lib/backend";
import type { AppUpdate, Networks, UpdateInterval } from "@/lib/backend";
import { hasResolver, isAndroid, isNative } from "@/lib/platform";
import { countTracks, formatSize } from "@/lib/format";
import { PROVIDERS } from "@/lib/providers";
import { THEMES } from "@/lib/theme";
import { useCache } from "@/stores/cache";
import { useLibrary } from "@/stores/library";
import { usePreferences } from "@/stores/preferences";
import { useSettings } from "@/stores/settings";
import { useUi } from "@/stores/ui";
import { useUpdates } from "@/stores/updates";

function Section({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="mb-2 font-semibold">
        {title}
      </h2>
      <div className="divide-y rounded-lg bg-secondary/50 px-4">{children}</div>
    </section>
  );
}

function Row(props: { title: string; description?: ReactNode; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-4">
      <div className="min-w-0 flex-1 basis-60">
        <p className="text-sm font-medium">{props.title}</p>
        {props.description && (
          <p className="text-sm break-words text-muted-foreground">{props.description}</p>
        )}
      </div>
      {props.children && <div className="flex max-w-full min-w-0 flex-wrap items-center gap-2">{props.children}</div>}
    </div>
  );
}

function Toggle(props: {
  title: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  const id = useId();
  return (
    <div className="flex items-center justify-between gap-6 py-4">
      <div className="min-w-0">
        <p id={id} className="text-sm font-medium">
          {props.title}
        </p>
        <p id={`${id}-description`} className="text-sm text-muted-foreground">
          {props.description}
        </p>
      </div>
      <Switch
        checked={props.checked}
        onCheckedChange={props.onChange}
        aria-labelledby={id}
        aria-describedby={`${id}-description`}
      />
    </div>
  );
}

function Appearance() {
  const theme = usePreferences((s) => s.theme);
  const pet = usePreferences((s) => s.pet);
  const petWanders = usePreferences((s) => s.petWanders);
  const petMotion = usePreferences((s) => s.petMotion);
  return (
    <Section title="Aparência">
      <Row title="Tema" description="Cores da interface.">
        <Chips
          label="Tema"
          value={theme}
          options={THEMES}
          onChange={(theme) => usePreferences.setState({ theme })}
        />
      </Row>
      <Toggle
        title="Mostrar o papagaio"
        description="Ele dança com a música e reage ao que você faz. Arraste para mudar de lugar."
        checked={pet}
        onChange={(pet) => usePreferences.setState({ pet })}
      />
      {pet && (
        <Toggle
          title="Deixar passear"
          description="De vez em quando ele anda ou voa para outro canto da tela."
          checked={petWanders}
          onChange={(petWanders) => usePreferences.setState({ petWanders })}
        />
      )}
      {pet && hasMotion && (
        <Toggle
          title="Sentir o movimento do celular"
          description="Ele se equilibra quando você inclina o celular e fica tonto, depois bravo, se você chacoalhar."
          checked={petMotion}
          onChange={(petMotion) => usePreferences.setState({ petMotion })}
        />
      )}
    </Section>
  );
}

function Downloads() {
  const settings = useSettings((s) => s.settings);
  const { pickDownloadDir, resetDownloadDir, openDownloadDir } = useSettings.getState();
  if (!settings) return null;
  return (
    <Section title="Downloads">
      <Row
        title="Pasta de downloads"
        description={<span className="select-text">{settings.downloadDir}</span>}
      >
        <Button variant="ghost" onClick={() => void openDownloadDir()}>
          <FolderOpen /> Abrir
        </Button>
        {settings.customDownloadDir && (
          <Button variant="ghost" onClick={() => void resetDownloadDir()}>
            <RotateCcw /> Usar a padrão
          </Button>
        )}
        <Button onClick={() => void pickDownloadDir()}>Escolher pasta</Button>
      </Row>
      <p className="py-3 text-xs text-muted-foreground">
        A mudança vale para os próximos downloads. Os que você já tem ficam onde estão e continuam
        tocando.
      </p>
    </Section>
  );
}

function LocalMusic() {
  const { folders, ready, scanning, addMusic, removeFolder, rescan } = useLibrary();
  const rescanOnStart = usePreferences((s) => s.rescanOnStart);
  return (
    <Section title="Músicas locais">
      {!isAndroid &&
        folders.map((folder) => (
          <div key={folder} className="flex items-center gap-3 py-2">
            <span className="min-w-0 flex-1 text-sm break-words select-text">{folder}</span>
            <Button
              variant="ghost"
              size="icon"
              disabled={scanning}
              title="Tirar da biblioteca"
              aria-label={`Tirar ${folder} da biblioteca`}
              onClick={() => void removeFolder(folder)}
            >
              <X />
            </Button>
          </div>
        ))}
      <Row
        title={isAndroid ? "Músicas do aparelho" : "Pastas de música"}
        description={
          isAndroid
            ? "O Android informa quais músicas existem no aparelho."
            : "Os arquivos ficam onde estão; o aplicativo só os lê."
        }
      >
        {ready && (
          <Button variant="ghost" disabled={scanning} onClick={() => void rescan()}>
            <RefreshCw className={scanning ? "animate-spin" : undefined} /> Atualizar
          </Button>
        )}
        {!(isAndroid && ready) && (
          <Button disabled={scanning} onClick={() => void addMusic()}>
            {scanning ? <LoaderCircle className="animate-spin" /> : <FolderPlus />}
            {isAndroid ? "Permitir acesso" : "Adicionar pasta"}
          </Button>
        )}
      </Row>
      <Toggle
        title="Atualizar ao abrir"
        description="Procura músicas novas ou alteradas sempre que o aplicativo abre."
        checked={rescanOnStart}
        onChange={(rescanOnStart) => usePreferences.setState({ rescanOnStart })}
      />
    </Section>
  );
}

const NETWORKS: { value: Networks; label: string }[] = [
  { value: "wifi", label: "Só Wi-Fi" },
  { value: "mobile", label: "Só dados móveis" },
  { value: "any", label: "Wi-Fi e dados móveis" },
];

function Playback() {
  const restoreQueue = usePreferences((s) => s.restoreQueue);
  const keepStreams = usePreferences((s) => s.keepStreams);
  const keepOn = usePreferences((s) => s.keepOn);
  const kept = Object.values(useCache((s) => s.cached));
  const size = kept.reduce((total, t) => total + t.size, 0);
  return (
    <Section title="Reprodução">
      <Toggle
        title="Continuar de onde parou"
        description="Ao abrir, traz de volta a fila e a posição da última vez."
        checked={restoreQueue}
        onChange={(restoreQueue) => usePreferences.setState({ restoreQueue })}
      />
      {isNative && (
        <Toggle
          title="Guardar o que você ouve"
          description="Músicas online ouvidas por mais de 30 segundos ficam salvas e depois tocam sem usar internet. Na primeira vez, gasta mais dados."
          checked={keepStreams}
          onChange={(keepStreams) => usePreferences.setState({ keepStreams })}
        />
      )}
      {isAndroid && keepStreams && (
        <Row
          title="Redes para guardar"
          description="Em outra rede a música toca normalmente, mas não é salva."
        >
          <Chips
            label="Redes para guardar"
            value={keepOn}
            options={NETWORKS}
            onChange={(keepOn) => usePreferences.setState({ keepOn })}
          />
        </Row>
      )}
      {kept.length > 0 && (
        <Row title="Músicas guardadas" description={`${countTracks(kept.length)}, ${formatSize(size)}`}>
          <Button variant="ghost" onClick={() => void useCache.getState().clear()}>
            <Trash2 /> Apagar todas
          </Button>
        </Row>
      )}
    </Section>
  );
}

const UPDATE_INTERVALS: { value: UpdateInterval; label: string }[] = [
  { value: "sixHours", label: "A cada 6 horas" },
  { value: "daily", label: "Todo dia" },
  { value: "weekly", label: "Toda semana" },
  { value: "never", label: "Nunca" },
];

function Online() {
  const provider = usePreferences((s) => s.provider);
  const settings = useSettings((s) => s.settings);
  return (
    <Section title="Descobrir">
      <Row title="Site inicial" description="Onde a busca começa quando o aplicativo abre.">
        <Chips
          label="Site inicial"
          value={provider}
          options={PROVIDERS}
          onChange={(provider) => {
            usePreferences.setState({ provider });
            useUi.setState({ provider });
          }}
        />
      </Row>
      {settings && (
        <Row
          title="Atualizar o yt-dlp"
          description="É o programa que acessa YouTube, YouTube Music e SoundCloud. Versões antigas costumam parar de funcionar."
        >
          <Chips
            label="Atualizar o yt-dlp"
            value={settings.ytdlpUpdates}
            options={UPDATE_INTERVALS}
            onChange={(interval) => void useSettings.getState().setYtdlpUpdates(interval)}
          />
        </Row>
      )}
    </Section>
  );
}

const RELEASES = "https://github.com/WeslenPy/ParrotPlayer/releases";

function describePhase({ current, phase }: AppUpdate) {
  switch (phase.kind) {
    case "idle":
      return `Você usa a versão ${current}.`;
    case "checking":
      return "Procurando uma versão nova…";
    case "downloading":
      return `Baixando a versão ${phase.version}. Pode continuar usando o aplicativo.`;
    case "ready":
      return `A versão ${phase.version} está pronta. Você usa a ${current}.`;
  }
}

function Updates() {
  const { info, installing, check, install, setAutomatic } = useUpdates();
  if (!info) return null;
  const { kind } = info.phase;
  const busy = kind === "checking" || kind === "downloading";
  const release = kind === "ready" ? `${RELEASES}/latest` : `${RELEASES}/tag/v${info.current}`;
  return (
    <Section title="Atualizações">
      <Row title="ParrotPlayer" description={<span role="status">{describePhase(info)}</span>}>
        <Button variant="ghost" onClick={() => openExternal(release)}>
          Ver novidades
        </Button>
        {kind === "ready" ? (
          <Button disabled={installing} onClick={() => void install()}>
            {installing ? <LoaderCircle className="animate-spin" /> : <CircleArrowUp />}
            {isAndroid ? "Atualizar" : "Reiniciar e atualizar"}
          </Button>
        ) : (
          <Button disabled={busy} onClick={() => void check()}>
            <RefreshCw className={busy ? "animate-spin" : undefined} /> Procurar agora
          </Button>
        )}
      </Row>
      <Toggle
        title="Baixar atualizações automaticamente"
        description={
          isAndroid
            ? "Baixa no Wi-Fi. No Android 12 ou mais novo, instala quando o aplicativo está fora da tela e sem tocar nada, depois que você permitir na primeira vez."
            : "Baixa enquanto você usa o aplicativo. Só instala quando você pedir."
        }
        checked={info.automatic}
        onChange={(automatic) => void setAutomatic(automatic)}
      />
    </Section>
  );
}

export function SettingsView() {
  useEffect(() => {
    if (hasResolver) void useSettings.getState().load();
  }, []);

  return (
    <>
      <ViewHeader title="Configurações" />
      <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-8 compact:px-4">
        <div className="max-w-3xl space-y-8">
          <Appearance />
          {hasResolver && !isAndroid && <Downloads />}
          {isNative && <LocalMusic />}
          <Playback />
          {hasResolver && <Online />}
          <Updates />
        </div>
      </div>
    </>
  );
}
