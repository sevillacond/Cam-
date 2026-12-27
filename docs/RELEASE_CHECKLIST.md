# Checklist de Homologação e Release — OctoCam

Baseado nas fases e critérios de aceite do PRD v2.0. Marque cada item somente após evidência real.

## Fase 0 — Descoberta no Debian / LAN
- [ ] Confirmar versão/tag/commit do `opensensor/lightNVR` instalado.
- [ ] Executar `node scripts/verify-lightnvr.mjs <url-do-lightnvr>` (e registrar status HTTP de cada rota).
- [ ] Listar codecs (`H.264`/`H.265`), resoluções, FPS e disponibilidade de substream das câmeras Hikvision e Intelbras Mibo.
- [ ] Confirmar modelos, anos e versões de sistema das TVs LG webOS e Samsung Tizen.

## Fase 1 — Prova de Conceito Real
- [ ] Login real via `POST /api/auth/login` com usuário de permissão mínima.
- [ ] Sincronização das câmeras reais via `GET /api/streams`.
- [ ] Reprodução de vídeo real em WebRTC (ou fallback MSE/HLS) com primeiro quadro ≤ 5 s na LAN.
- [ ] Reprodução de gravação autorizada via `GET /api/recordings/play/{id}`.

## Fase 2 — MVP Web / PWA
- [x] Build de produção (`npm run build`) sem erros.
- [x] Verificação TypeScript (`npm run lint`) sem erros.
- [x] Testes unitários do SDK, sanitização, métricas e backup (`npx tsx --test`).
- [ ] Teste E2E em rede local com proxy reverso HTTPS (`deploy/caddy/Caddyfile` ou `deploy/nginx/octocam.conf`).
- [ ] Instalação como PWA e confirmação de shell offline sem cache de vídeo.
- [ ] Sessão contínua de 8 h sem falha crítica (acompanhar p50/p95 e reconexões em **Diagnóstico**).

## Fase 3 — Mobile (Android / iOS)
- [ ] Gerar projetos nativos com `capacitor.config.ts` e SDKs locais.
- [ ] Validar toque ≥ 44 px, rotação retrato/paisagem e retomada após suspensão/troca Wi-Fi ↔ dados móveis.

## Fase 4 — Smart TVs (Android TV, LG webOS, Samsung Tizen)
- [ ] Android TV: empacotar com `platforms/android-tv/AndroidManifest.snippet.xml` e validar D-pad/Voltar.
- [ ] LG webOS: empacotar `.ipk` com `platforms/webos/appinfo.json` e validar tecla Voltar (`461`).
- [ ] Samsung Tizen: empacotar `.wgt` com `platforms/tizen/config.xml` e validar tecla Voltar (`10009`).
- [ ] Validar limite simultâneo de decodificadores em hardware real (1 / 2 / 4 câmeras).

## Fase 5 — Segurança e Produção
- [ ] Confirmar ausência de portas RTSP / `go2rtc` expostas diretamente na internet.
- [ ] Acesso remoto restrito via WireGuard ou Tailscale.
- [ ] Revisar licença final em `LICENSE` frente às licenças do LightNVR e dependências.
- [ ] Auditoria de dependências (`npm audit` / `bun audit`) antes da publicação.
