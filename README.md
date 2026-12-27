# ParrotPlayer

Player de música híbrido para desktop e Android: toca o que está no aparelho e o que está na internet, na mesma fila e nas mesmas playlists.

- **Online:** faixas completas do [Audius](https://audius.co) e rádios do [Radio Browser](https://www.radio-browser.info). Não precisa de conta nem de chave de API.
- **YouTube, YouTube Music e SoundCloud** (só no desktop): busca e reprodução com o [yt-dlp](https://github.com/yt-dlp/yt-dlp), que já vem no instalador e se atualiza sozinho na frequência escolhida em Configurações. Essas faixas tocam só online.
- **Offline:** pastas locais (MP3, FLAC, OGG, Opus, WAV, M4A, AAC, WebM) e downloads de faixas do Audius liberadas pelo artista.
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

A interface tem três formatos: abas embaixo em celulares, trilho lateral no celular deitado e barra lateral em tablets e no desktop. Os limites estão em `src/index.css` (`compact` e `rail`).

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
- `src/pet/habits.ts`: o que o papagaio faz e quando; `src/pet/senses.ts` percebe o que mudou no app e `src/components/pet/` desenha e move
- `src/lib/audius.ts`, `src/lib/radio.ts`: fontes online
- `src/lib/providers.ts`: sites disponíveis em Descobrir
- `src-tauri/src/providers.rs`: busca e endereço do áudio no YouTube, YouTube Music e SoundCloud
- `src-tauri/src/ytdlp.rs`: execução e atualização do yt-dlp
- `scripts/fetch-ytdlp.mjs`: baixa o yt-dlp que vai no instalador
- `src-tauri/src/library.rs`: leitura de pastas, tags e capas
- `src-tauri/src/downloads.rs`: downloads
- `src-tauri/src/settings.rs`: pasta de downloads e atualização do yt-dlp (só no desktop)
- `src/stores/preferences.ts`: preferências que só a interface usa
- `src/lib/theme.ts`: tema escuro ou claro; as cores estão em `src/index.css`
- `src-tauri/gen/android/app/src/main/java/`: serviço de reprodução e plugin do Android

Os dados ficam em `%APPDATA%\com.parrotplayer.desktop` no Windows. Os downloads também, a menos que você escolha outra pasta em Configurações (ícone de engrenagem). As páginas só acessam pastas que você adicionou e as faixas baixadas.
