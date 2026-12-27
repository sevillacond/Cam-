# Arquitetura — OctoCam

O OctoCam atua exclusivamente como cliente do LightNVR existente. Nenhuma câmera é recadastrada, nenhuma gravação é duplicada e nenhum serviço externo de nuvem ou IA é exigido em tempo de execução.

```text
Câmeras (Hikvision / Intelbras Mibo)
  └── LightNVR (Debian local)
        ├── API REST (/api/*)
        ├── Proxy WebRTC / MSE (/go2rtc/*)
        └── Segmentos HLS (/hls/*)
              └── OctoCam (Web / PWA / Mobile / TV)
                    ├── src/packages/lightnvr-sdk/   (contratos, validações, backoff)
                    ├── src/packages/streaming/      (WebRTC -> MSE -> HLS + canvas demo)
                    ├── src/packages/storage/        (preferências, favoritos, logs sanitizados)
                    ├── src/packages/tv-navigation/  (foco espacial D-pad e teclas de TV)
                    └── src/store/                   (Zustand; sessão apenas em memória)
```

## Estratégia de reprodução e ciclo de vida

1. **Prioridade adaptativa**: WebRTC → MSE (WebSocket fMP4 com limpeza de buffer > 30 s) → HLS (`hls.js` ou nativo).
2. **Substream em mosaicos**: usa `substreamName` quando disponível no modo `Automático` (fora de tela cheia) ou `Econômico`, reduzindo banda e uso de decodificadores.
3. **Ciclo de vida**: conexões são encerradas ao sair da câmera, trocar de aba (`visibilitychange`) ou desmontar componentes.
4. **Reconexão**: backoff exponencial com jitter (1 s até 30 s, limite de 6 tentativas) para evitar reconexões em massa.
