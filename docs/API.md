# Contrato de API — LightNVR SDK (`src/packages/lightnvr-sdk/`)

Todas as rotas abaixo derivam da documentação pública de `opensensor/lightNVR`. Antes de colocar em produção, valide cada item contra a versão instalada no seu Debian pela tela **Diagnóstico**.

| Operação | Método e rota | Método no SDK | Status de homologação |
|---|---|---|---|
| Login | `POST /api/auth/login` | `login()` | Referência pública (pendente LAN) |
| Verificar sessão | `GET /api/auth/verify` | `verifySession()` | Referência pública (pendente LAN) |
| Logout | `POST /api/auth/logout` | `logout()` | Referência pública (pendente LAN) |
| Informações e versão | `GET /api/system/info` | `probeCapabilities()` | Referência pública (pendente LAN) |
| Saúde do sistema | `GET /api/system/status` | `getSystemStatus()` | Referência pública (pendente LAN) |
| Lista de câmeras | `GET /api/streams` | `getStreams()` | Referência pública (pendente LAN) |
| Status de gravação | `GET /api/streams/{name}/recording` | `getStreamRecordingStatus()` | Referência pública (pendente LAN) |
| Lista de gravações | `GET /api/recordings` | `getRecordings()` | Referência pública (pendente LAN) |
| Detalhe de gravação | `GET /api/recordings/{id}` | `getRecordingDetail()` | Referência pública (pendente LAN) |
| Reprodução | `GET /api/recordings/play/{id}` | `getRecordingPlayUrl()` | Referência pública (pendente LAN) |
| Eventos de detecção | `GET /api/detection/events` | `getEvents()` | Opcional (ocultado se ausente) |
| PTZ movimento / home | `POST /api/streams/{name}/ptz/move` / `home` | `movePtz()` | Opcional (exige RBAC + câmera) |
| Sinalização WebRTC | `POST /go2rtc/api/webrtc?src={name}` | `getWebRtcUrl()` | Via proxy autenticado LightNVR |
| MSE (fMP4 WebSocket) | `WS /go2rtc/api/ws?src={name}` | `getMseWsUrl()` | Via proxy autenticado LightNVR |
| HLS | `GET /hls/{name}.m3u8` | `getHlsUrl()` | Via proxy autenticado LightNVR |

## Tratamento de erros

- `401`: dispara `onUnauthorized()` e limpa sessão em memória.
- `403`: exibe aviso de permissão insuficiente sem tentar contorno.
- `404`: marca o recurso como ausente nesta versão do servidor durante sondagem.
- `429` / `5xx` / `TIMEOUT`: marcados como recuperáveis (`recoverable = true`) apenas para leituras e reconexões de mídia. Operações de escrita não são repetidas automaticamente.
