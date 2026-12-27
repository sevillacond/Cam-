# Matriz de Compatibilidade — OctoCam

| Recurso | Web Moderno | PWA Instalável | Android / iOS (futuro) | Android TV (futuro) | LG webOS (futuro) | Samsung Tizen (futuro) |
|---|---|---|---|---|---|---|
| Mosaico 1 / 2 / 4 | Implementado | Implementado | Pendente SDK | Pendente SDK | Pendente SDK | Pendente SDK |
| Mosaico 6 / 9 / 16 | Condicionado à CPU | Condicionado à CPU | Não homologado | Não homologado | Não homologado | Não homologado |
| WebRTC (go2rtc) | Implementado (requer NVR real) | Implementado | Pendente teste físico | Avaliar Media3 | Validar modelo/ano | Validar modelo/ano |
| HLS (`hls.js` / nativo) | Implementado | Implementado | Pendente teste físico | Pendente teste físico | Preferencial (nativo) | Preferencial (AVPlay) |
| Controle remoto (D-pad) | Implementado (Modo TV) | Implementado | N/A | Pendente teste físico | Pendente teste físico (`461`) | Pendente teste físico (`10009`) |
| Shell offline sem vídeo | Implementado | Implementado | Pendente | Pendente | Pendente | Pendente |

## Status de validação do LightNVR

| Versão / Tag LightNVR | Servidor Debian | Câmeras | Status |
|---|---|---|---|
| A confirmar pelo usuário | LAN local | Hikvision / Intelbras Mibo | Pendente conexão real |

## Endpoints verificados na referência pública (`opensensor/lightNVR`)

- `POST /api/auth/login`
- `GET /api/auth/verify`
- `POST /api/auth/logout`
- `GET /api/system/info`
- `GET /api/streams`
- `GET /api/recordings`
- `GET /api/recordings/play/{id}`
- `POST /api/streams/{name}/ptz/move`
- `POST /go2rtc/api/webrtc`
- `WebSocket /go2rtc/api/ws`
- `GET /hls/{name}.m3u8`
