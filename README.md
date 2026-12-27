# OctoCam — Cliente Multiplataforma para LightNVR

Cliente independente de videomonitoramento construído em **React + TypeScript estrito + Vite + Tailwind CSS + Zustand + TanStack Query + hls.js**, projetado para consumir servidores **LightNVR** (`opensensor/lightNVR`) já instalados em rede local ou via VPN (WireGuard/Tailscale).

> Novo por aqui? Consulte o **[Guia de Uso completo (`docs/USER_GUIDE.md`)](docs/USER_GUIDE.md)** para o passo a passo de cada tela, atalhos e solução de problemas.

## O que está implementado (`v0.6.0`)

- **SDK TypeScript reutilizável** (`src/packages/lightnvr-sdk/`):
  - Validação e normalização de URLs com remoção automática de credenciais embutidas e alerta explícito para HTTP.
  - Sondagem de capacidades (`probeCapabilities`) sem inventar rotas.
  - Autenticação (`POST /api/auth/login`), verificação periódica de sessão (`GET /api/auth/verify` a cada 5 min), logout (`POST /api/auth/logout`), sistema (`GET /api/system/info` e `/status`), câmeras (`GET /api/streams`), status de gravação, gravações (`GET /api/recordings`), eventos (`GET /api/detection/events`) e PTZ (`POST /api/streams/{name}/ptz/move`).
  - Backoff exponencial com jitter e limite de tentativas (`backoff.ts`).
  - Detecção de capacidades de decodificação (`H.264`, `H.265`, `WebRTC`, `MSE`, `HLS` nativo).
- **Streaming adaptativo** (`src/packages/streaming/LiveStreamPlayer.tsx`):
  - **WebRTC** (`go2rtc/api/webrtc`), **MSE over WebSocket** (`go2rtc/api/ws` com descarte de buffer acima de 30 s) e **HLS** (`hls.js` ou nativo) com fallback automático e seletor manual na câmera individual.
  - Seleção de substream em mosaicos/modo econômico e stream principal em tela cheia.
  - Liberação de conexões ao sair da tela ou ocultar a aba e coleta local de métricas **p50/p95** e reconexões (`metrics.ts`).
- **Interface responsiva + Modo TV + Resiliência**:
  - Desktop com barra lateral, mobile com navegação inferior (alvos de toque ≥ 44 px) e **Modo Smart TV** com navegação espacial D-pad (`Arrow*`, `Enter`, `Escape` / webOS `461` / Tizen `10009`).
  - Atalhos de desktop: `1`/`2`/`4` (mosaico), `R` (sincronizar), `M` (mudo/áudio na câmera) e `Esc` (voltar).
  - Tema escuro padrão (`#0B1220` / `#172235` / `#2563EB`) e tema claro opcional.
  - Mosaicos `1`, `2` e `4` habilitados por padrão; `6`, `9` e `16` conforme hardware detectado, com **tela cheia do mosaico** (`requestFullscreen`) e rodízio automático.
  - `ErrorBoundary` global e por câmera no mosaico para sessões contínuas.
  - Gravações com filtros por câmera/tipo/período (`Hoje`, `Últimas 24 h`, `Últimos 7 dias`), **linha do tempo de 24 h** com lacunas e exportação **CSV** segura.
  - Eventos com atalho direto **Ver gravação** (quando o servidor informa `recordingId`).
  - Favoritos, grupos e ordenação local isolados por servidor e usuário, com **backup/importação JSON** sem senhas nem tokens.
  - Diagnóstico com matriz de compatibilidade do servidor, métricas locais `p50/p95` e exportação de logs anonimizados em JSON.
- **PWA instalável**:
  - `manifest` completo, ícones PNG (192, 512, maskable com margem de segurança e `apple-touch-icon.png`).
  - Service Worker configurado para cache **exclusivo do shell da aplicação**, com regra `NetworkOnly` para `/api/`, `/go2rtc/`, `/hls/` e arquivos de vídeo (`.m3u8`, `.ts`, `.mp4`, `.m4s`, `.mkv`, `.webm`).
- **Modo Demonstração Local**:
  - Claramente sinalizado como simulação local para validação da interface sem acesso ao servidor Debian.

## Limitações conhecidas e itens pendentes de homologação física

- Este ambiente de build não possui acesso ao seu servidor LightNVR privado na LAN; valide os endpoints e codecs reais com `scripts/verify-lightnvr.mjs` e pela tela **Diagnóstico** ao conectar na rede local.
- Pacotes nativos **Android/iOS (Capacitor)**, **Android TV (Media3)**, **LG webOS (`.ipk`)** e **Samsung Tizen (`.wgt`)** exigem os respectivos SDKs oficiais, certificados de assinatura e testes em dispositivos físicos.

## Como executar localmente

```bash
npm install
npm run dev
```

## Build, lint, testes unitários e sondagem LAN

```bash
npm run build
npm run lint
npx tsx --test src/packages/lightnvr-sdk/__tests__/sdk.test.ts

# Testar endpoints reais do seu LightNVR (sem gravar credenciais em disco)
node scripts/verify-lightnvr.mjs https://nvr.sua-rede.local
```

## Implantação recomendada com proxy reverso (mesma origem)

Para eliminar problemas de CORS, cookies e TLS ao acessar o LightNVR pelo navegador ou Smart TV, utilize os modelos prontos em `deploy/caddy/Caddyfile`, `deploy/nginx/octocam.conf` ou `deploy/docker/docker-compose.yml`.

## Documentação

- [Guia de Uso (`docs/USER_GUIDE.md`)](docs/USER_GUIDE.md) — passo a passo das telas, atalhos, backup e solução de problemas.
- [Guia de Instalação (`docs/INSTALLATION.md`)](docs/INSTALLATION.md) — Web/PWA, proxy reverso, Docker e empacotamento mobile/TV.
- [Contrato de API (`docs/API.md`)](docs/API.md) — rotas do `opensensor/lightNVR` usadas pelo SDK.
- [Arquitetura (`docs/ARCHITECTURE.md`)](docs/ARCHITECTURE.md) — visão geral dos módulos.
- [Compatibilidade (`docs/COMPATIBILITY.md`)](docs/COMPATIBILITY.md) — matriz por plataforma e codec.
- [Segurança e Privacidade (`docs/SECURITY.md`)](docs/SECURITY.md) — salvaguardas no cliente e recomendações no Debian.
- [Checklist de Homologação (`docs/RELEASE_CHECKLIST.md`)](docs/RELEASE_CHECKLIST.md) — critérios por fase do PRD.
- [Changelog (`CHANGELOG.md`)](CHANGELOG.md) — histórico de versões.

