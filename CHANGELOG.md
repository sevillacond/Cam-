# CHANGELOG — OctoCam

## [0.6.1] — 2026-12-26

### Documentação
- Criado o guia completo de uso em `docs/USER_GUIDE.md` cobrindo todas as telas, fluxos, atalhos (incluindo `M` para mudo), backup JSON sem credenciais, métricas `p50/p95`, solução de problemas e privacidade.
- Atualizado `README.md` para refletir todos os recursos da `v0.6.0`, comando de sondagem `scripts/verify-lightnvr.mjs` e índice completo da documentação.
- Atualizado `docs/INSTALLATION.md` com sondagem prévia no Debian, instalação PWA (Desktop/Android/iOS) e opção Docker Compose.

## [0.6.0] — 2026-12-26

### Adicionado
- Componente `ErrorBoundary` global e por câmera no mosaico para isolar falhas de renderização em sessões contínuas de 8 h.
- Atalho `M` para alternar mudo/áudio na visualização de câmera individual.
- Checklist de homologação e release (`docs/RELEASE_CHECKLIST.md`) alinhado às fases do PRD.

### Ajustado
- Substituído `__dirname` por `import.meta.dirname` em `vite.config.ts` para eliminar aviso do `configLoader` nativo do Vite.

## [0.5.0] — 2026-12-26

### Adicionado
- Botão **Tela cheia do mosaico** (`requestFullscreen`) em **Ao vivo**, ideal para monitores dedicados e navegadores de TV.
- Atalho direto **Ver gravação** na tela **Eventos**, levando imediatamente à gravação correspondente e filtrando pela câmera no player e na linha do tempo.

## [0.4.0] — 2026-12-26

### Adicionado
- Exportação e importação segura de configurações em **Configurações** (perfis, preferências e favoritos sem senhas nem tokens, com validação de URLs e limites na importação).
- Filtro por período (`Hoje`, `Últimas 24 h`, `Últimos 7 dias`), botão de atualização manual e exportação **CSV** segura (neutralizando injeção de fórmulas) na tela **Gravações**.
- Divisão de bundles (`vendor-react` e `vendor-hls`) em `vite.config.ts` para carregamento inicial mais rápido em Smart TVs e celulares.
- Testes unitários para backup seguro e sanitização de CSV.

## [0.3.0] — 2026-12-26

### Adicionado
- Coletor local em memória de métricas de inicialização (**p50/p95**) e contagem de reconexões por câmera (`src/packages/streaming/metrics.ts`), integrado ao `LiveStreamPlayer` e exibido na tela **Diagnóstico** (e incluído no JSON exportado).
- Verificação periódica de validade da sessão (`GET /api/auth/verify` a cada 5 min) quando conectado a um servidor LightNVR real.
- Script CLI de sondagem local `scripts/verify-lightnvr.mjs` (sem dependências externas e sem gravação de senhas em disco).
- Fixture anonimizada de contrato em `tests/fixtures/lightnvr-sample.json` e rascunho de `LICENSE`.
- Testes unitários de percentil (p50/p95) e métricas locais.

## [0.2.0] — 2026-12-26

### Adicionado
- Reprodutor **MSE over WebSocket** (`go2rtc/api/ws`) em `LiveStreamPlayer.tsx` com negociação fMP4, fila de chunks e descarte automático de buffer acima de 30 s para sessões prolongadas.
- Métodos adicionais no SDK: `verifySession()`, `getSystemStatus()`, `getStreamRecordingStatus()` e `getRecordingDetail()`.
- Seletor `MSE` na tela de câmera individual (`CameraDetailView`).
- Manifestos base para empacotamento multiplataforma: `capacitor.config.ts`, `platforms/webos/appinfo.json`, `platforms/tizen/config.xml` e `platforms/android-tv/AndroidManifest.snippet.xml`.
- Documentação completa em `docs/API.md`, `docs/ARCHITECTURE.md`, `docs/SECURITY.md` e `docs/INSTALLATION.md`.
- Workflow de CI em `.github/workflows/ci.yml` (lint, testes unitários e build de produção).
- Atalhos de teclado no desktop (`1`/`2`/`4`, `R`, `Esc`) e tabela de referência de teclado e controle remoto em **Configurações**.
- Testes de contrato HTTP (`401`, `403`, `404`, `429`, `500`, `probeCapabilities`) com `fetch` simulado.

## [0.1.0] — 2026-12-26

### Adicionado
- SDK TypeScript para LightNVR (`src/packages/lightnvr-sdk/`) baseado nas rotas públicas de `opensensor/lightNVR`.
- Validador de URLs com bloqueio de esquemas inseguros, remoção de credenciais embutidas e alerta explícito para HTTP.
- Sanitização automática de segredos em logs de diagnóstico e armazenamento local sem persistência de senhas ou tokens.
- Streaming adaptativo (`WebRTC` → `HLS` nativo/`hls.js`) com fallback e backoff exponencial com jitter.
- Modo Demonstração Local claramente sinalizado com renderizador canvas sintético para homologação de UX sem acesso à LAN.
- Views completas: Onboarding/Servidores/Login, Mosaico ao vivo (1/2/4/6/9/16 com rodízio), Câmera individual (PTZ, áudio, captura), Gravações e Timeline 24 h com lacunas, Eventos, Favoritos/Grupos/Ordem, Diagnóstico e Configurações.
- Navegação espacial D-pad para Smart TVs (Android TV, Google TV, LG webOS e Samsung Tizen).
- Suporte a PWA instalável com cache offline restrito ao shell da aplicação (`NetworkOnly` para streams e API).
- Modelos de proxy reverso seguro em `deploy/caddy/`, `deploy/nginx/` e `deploy/docker/`.
- Testes unitários para validação de URLs, sanitização, backoff, normalização de respostas e seleção de protocolo.
