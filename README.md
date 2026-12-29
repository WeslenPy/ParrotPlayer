# ParrotPlayer

Player de música híbrido para desktop e Android: toca o que está no aparelho e o que está na internet, na mesma fila e nas mesmas playlists.

- **Online:** faixas completas do [Audius](https://audius.co) e rádios do [Radio Browser](https://www.radio-browser.info). Não precisa de conta nem de chave de API.
- **YouTube, YouTube Music e SoundCloud**: busca e reprodução com o [yt-dlp](https://github.com/yt-dlp/yt-dlp), que já vem no aplicativo e se atualiza sozinho na frequência escolhida em Configurações. Também dá para baixar as faixas para ouvir offline.
- **Offline:** pastas locais (MP3, FLAC, OGG, Opus, WAV, M4A, AAC, WebM) e downloads de faixas do YouTube, YouTube Music, SoundCloud e Audius (menos as pagas).
- **Híbrido:** uma faixa baixada toca sempre do disco. Sem conexão, a fila pula o que só existe online.

## Rodar

Requer Node 22+, pnpm, Rust estável e os [pré-requisitos do Tauri](https://tauri.app/start/prerequisites/).

```sh
pnpm install
pnpm tauri dev     # desenvolvimento
pnpm tauri build   # instalador em src-tauri/target/release/bundle
```

O Tauri baixa o yt-dlp para `src-tauri/binaries` antes de compilar, conferindo o SHA-256. Para usar o `cargo` diretamente em um clone novo, rode antes `node scripts/fetch-ytdlp.mjs`.

`pnpm dev` abre só a interface no navegador, sem pastas locais nem downloads.

### Android

Requer também o Android Studio, com SDK e NDK, e os alvos do Rust:

```sh
rustup target add aarch64-linux-android armv7-linux-androideabi i686-linux-android x86_64-linux-android
export NDK_HOME="$ANDROID_HOME/ndk/<versão>"
pnpm tauri android dev                              # aparelho ou emulador
pnpm tauri android build --debug --apk --target aarch64   # APK para testar no celular
pnpm tauri android build --aab                      # Play Store; exige assinatura
```

A assinatura segue o [guia do Tauri](https://tauri.app/distribute/sign/android/). No Android o áudio toca em um serviço nativo (Media3), que continua com a tela apagada e aparece na notificação de mídia. A biblioteca vem do índice de músicas do próprio sistema, depois que você permite o acesso.

O yt-dlp do Android vem da biblioteca [youtubedl-android](https://github.com/yausername/youtubedl-android), que inclui Python e QuickJS e soma cerca de 18 MB por arquitetura; prefira um APK por arquitetura (`--split-per-abi`). Ela usa a licença GPL-3.0, que passa a valer para o APK se você o distribuir. A Play Store costuma recusar aplicativos que extraem áudio do YouTube.

A interface tem três formatos: abas embaixo em celulares, trilho lateral no celular deitado e barra lateral em tablets e no desktop. Os limites estão em `src/index.css` (`compact` e `rail`).

## Publicar

Cada push na `main` gera os instaladores de Windows e Linux e um APK por arquitetura e um universal (maior, serve em qualquer uma delas), e cria a tag e a release no GitHub (`.github/workflows/build.yml`). Pull requests só compilam. Para assinar os APKs, cadastre estes segredos no repositório; sem eles a release falha:

| Segredo | Conteúdo |
| --- | --- |
| `ANDROID_KEYSTORE_BASE64` | arquivo `.jks` em base64 (`base64 -w0 arquivo.jks`) |
| `ANDROID_KEYSTORE_PASSWORD` | senha do keystore e da chave (a mesma) |
| `ANDROID_KEY_ALIAS` | alias da chave |

Use sempre o mesmo keystore: o Android recusa atualizações com outra assinatura.

### Atualização automática

O aplicativo procura uma versão nova ao abrir e uma vez por dia, e a baixa enquanto é usado. No computador, só instala quando o usuário pede; depois reabre na mesma faixa e posição. No Android, baixa no Wi-Fi e, depois que o usuário permite na primeira vez, instala sozinho após 5 minutos fora da tela sem tocar nem baixar nada (Android 12 ou mais novo; nos anteriores, pede um toque).

No MSI, que instala para todos os usuários, o Windows pede permissão com o aplicativo ainda aberto e tocando. Se ela for recusada, nada muda; se for aceita, o aplicativo fecha e reabre no fim, mesmo que a instalação falhe (`src-tauri/src/updates/msi.rs`).

Os instaladores de Windows (`…-setup.exe` e `….msi`) trazem o WebView2 completo e funcionam sem internet, por isso passam de 300 MB. A release tem também os `…-update.exe` e `…-update.msi`, de uns 30 MB e sem o WebView2, que só servem para o aplicativo se atualizar. Na primeira compilação local, o Tauri baixa o WebView2 (cerca de 300 MB). As imagens das telas de instalação ficam em `src-tauri/icons/installer`.

A release inclui `latest.json` (computador) e `android.json`, que os aplicativos instalados leem. Os instaladores de Windows e Linux são assinados com uma chave própria, diferente do keystore. Para criá-la, uma única vez:

```sh
pnpm tauri signer generate -w ~/.tauri/parrotplayer.key
```

Copie o conteúdo de `parrotplayer.key.pub` para `plugins.updater.pubkey`, em `src-tauri/tauri.conf.json`, e cadastre os segredos; sem eles a release falha:

| Segredo | Conteúdo |
| --- | --- |
| `TAURI_SIGNING_PRIVATE_KEY` | conteúdo de `parrotplayer.key` |
| `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` | senha da chave |

Guarde uma cópia da chave e da senha. Sem elas, quem já tem o aplicativo não recebe mais atualizações e precisa reinstalar.

## Testar

```sh
pnpm test
pnpm build
cargo test --lib --manifest-path src-tauri/Cargo.toml
# busca real nos sites; precisa de rede e do yt-dlp no PATH
cargo test --lib --manifest-path src-tauri/Cargo.toml -- --ignored
```

## Atalhos

| Tecla | Ação |
| --- | --- |
| Espaço | Tocar ou pausar |
| Ctrl + ← / → | Faixa anterior / próxima |
| M | Silenciar |

As teclas de mídia do teclado também funcionam.

## Estrutura

- `src/stores/player.ts`: reprodução e escolha entre disco e rede (`resolveSource`)
- `src/engine/`: saída de áudio, com um motor para desktop e outro para Android
- `src/lib/queue.ts`: regras da fila, sem dependência de interface
- `src/pet/habits.ts`: o que o papagaio faz e quando; `src/pet/senses.ts` percebe o que mudou no app e `src/components/pet/` desenha e move. Ele só dança quando o som começa de fato (`hears`), não no play. A dança segue o estilo (funk, trap, rap, samba, forró/sertanejo/latina, rock, eletrônica, calma), que `src/pet/styles.ts` deduz do gênero, das tags ou do título; sem pistas, cada faixa tem a sua. Ao ser desligado nas configurações, morre em cena (`death`). Sem sementes nem para a comida mais barata e sem música, voa de tempos em tempos até o botão de play e o bica (`peck-play`); não toca nada sozinho
- `src/pet/care.ts`: fome, peso e sementes do papagaio (comidas com preço e valores nutricionais, ritmo da fome). O quanto uma comida engorda sai da gordura e das calorias dela (`richnessOf`). Não há barra: a barriga e uma frase mostram a saciedade. O que passa do limite engorda; tempo e música emagrecem. Gordo, dança e anda devagar e erra as piruetas (`weigh` e `loadOf` em `habits.ts`). Dançar, andar e voar cansam (`exert`): magro, aguenta 15 minutos de dança; no peso máximo, 20 segundos. Sem energia, para e descansa mesmo com música, e dormindo se recupera mais rápido. Cansado, reage ao usuário e ao app mais devagar e com menos força (`perform` e `wearied`). A felicidade (`joy`) sobe com carinho, comida, música e roupa nova e cai com fome, doença e irritação. Irritado por cliques demais, fica bravo (`angry`) até passar 12 segundos em paz ou comer; insistir só prolonga. Na tela dele, puxar o rabo (`src/pet/pull.ts`) arranca uma pena: fica furioso e xinga em um balão (`plucked`). Segurado e sacudido (`src/pet/shake.ts`), fica tonto e depois furioso, com 25 segundos de mágoa. No Android, os sensores fazem o mesmo (`src/pet/tumble.ts` e `src/components/pet/phone-motion.ts`): inclinado, ele se equilibra ou escorrega; chacoalhado, bate de um lado para o outro da tela até ficar tonto e bravo. Posto para dormir na tela dele (`asleep`), ignora o app e a música, sente menos fome e só acorda pelo botão ou com um toque; `src/pet/wardrobe.ts` tem as roupas, cores e preços, e `src/components/pet/accessories.tsx`, os desenhos. A tela é `src/views/pet.tsx`: abre pelo menu, pelo botão em Descobrir no celular ou segurando o papagaio parado
- `src/components/pet/lost-signal.tsx`: o papagaio brigando com o roteador quando falta internet ou o servidor não responde. As verificações dele são reais: testa a internet (`hasInternet`, em `src/stores/online.ts`) e refaz a busca
- `src/lib/notify.ts`: avisos trazidos pelo papagaio; cada um escolhe uma pose de `src/pet/habits.ts`. `src/components/parrot-toast.tsx` os desenha, com um ícone no lugar dele quando está desligado
- `src/components/pet/dialog-scene.tsx`: o papagaio no topo dos diálogos. Nos de playlist, dança o estilo que o nome sugere (`src/pet/styles.ts`)
- `src/components/cover-picker.tsx`: capa das playlists, que pode vir das faixas, de uma foto (`src/lib/cover-image.ts` a reduz e ela fica salva com a playlist) ou de um desenho do papagaio (`src/components/playlist-cover.tsx`)
- `src/components/sortable-list.tsx`: listas que se reordenam arrastando (no toque, segurando antes; no teclado, Alt com as setas). A ordem da biblioteca é `order`, em `src/stores/collection.ts`
- `src/lib/audius.ts`, `src/lib/radio.ts`: fontes online
- `src/lib/providers.ts`: sites disponíveis em Descobrir
- `src-tauri/src/providers.rs`: busca e endereço do áudio no YouTube, YouTube Music e SoundCloud
- `src-tauri/src/ytdlp.rs`: atualização e erros do yt-dlp; a execução fica em `ytdlp/desktop.rs` (programa ao lado do aplicativo) e `ytdlp/android.rs` (ponte para `YtDlpPlugin.kt`)
- `scripts/fetch-ytdlp.mjs`: baixa o yt-dlp que vai no instalador e no APK
- `src/lib/not-music.ts`: palpite do que não é música na biblioteca (gravações, mensagens de voz, toques, podcasts, áudios de menos de 1 minuto), para ocultar de uma vez. Ocultar, também deslizando a faixa para a esquerda (`src/components/swipe-row.tsx`), não apaga o arquivo: os ids ficam em `hidden`, em `src/stores/library.ts`
- `src-tauri/src/library.rs`: leitura de pastas, tags e capas
- `src-tauri/src/downloads.rs`: downloads, direto do Audius e com o yt-dlp nos outros sites. Os que não terminaram ficam em `pending`, em `src/stores/library.ts`, salvos entre sessões: os interrompidos continuam ao abrir o app com internet, e os que falharam esperam o usuário
- `src-tauri/src/cache.rs`: músicas online (menos rádios) guardadas depois de 30 segundos de reprodução (`keepPlayed`, em `src/stores/player.ts`), para não repetir o stream. YouTube, YouTube Music e SoundCloud passam pelo yt-dlp, como nos downloads. No Android, só guarda nas redes que o usuário escolheu (`keepOn`; por padrão, Wi-Fi) e para se a rede mudar no meio. Não expiram; o usuário as apaga ou desliga em Configurações
- `src-tauri/src/updates.rs`: procura, baixa e guarda versões novas do aplicativo; a instalação fica em `updates/desktop.rs` (instaladores assinados, pelo atualizador do Tauri) e `updates/android.rs` (APK, por `UpdaterPlugin.kt` e `UpdateJob.kt`). A interface está em `src/stores/updates.ts`, e a retomada da música em `saveForRestart`, em `src/stores/persistence.ts`
- `src-tauri/installer.nsh`: encerra o yt-dlp antes de o instalador do Windows trocar os arquivos
- `scripts/release-manifest.mjs`: escreve `latest.json` e `android.json`
- `src-tauri/src/m4a.rs`: transforma o AAC baixado em pedaços em um M4A comum, sem recodificar nem precisar do ffmpeg, para a duração e a barra de avanço funcionarem
- `src-tauri/src/settings.rs`: pasta de downloads (só no desktop) e atualização do yt-dlp e do aplicativo
- `src/stores/preferences.ts`: preferências que só a interface usa
- `src/lib/theme.ts`: tema escuro ou claro; as cores estão em `src/index.css`
- `src-tauri/gen/android/app/src/main/java/`: serviço de reprodução e plugins do Android (player, yt-dlp e atualização)

Os dados ficam em `%APPDATA%\com.parrotplayer.desktop` no Windows. Os downloads também, a menos que você escolha outra pasta em Configurações (ícone de engrenagem). As páginas só acessam pastas que você adicionou e as faixas baixadas.
