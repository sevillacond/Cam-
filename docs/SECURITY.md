# Segurança e Privacidade — OctoCam

## Salvaguardas implementadas no cliente

- **Sessões em memória**: tokens Bearer nunca são gravados em `localStorage` ou `sessionStorage`.
- **Validação de URL**: bloqueia esquemas `javascript:`, `data:`, `file:` e `ftp:`; remove credenciais embutidas (`usuario:senha@host`) e query strings sensíveis antes de salvar perfis.
- **Aviso explícito para HTTP**: conexões HTTP sem TLS exigem confirmação consciente do risco e são desaconselhadas fora de LAN controlada ou VPN (WireGuard/Tailscale).
- **Sanitização de logs**: mensagens de erro e URLs passam por redação automática de senhas, tokens, chaves e cabeçalhos `Bearer` antes de armazenamento ou exportação JSON.
- **Zero cache de vídeo no PWA**: o Service Worker aplica `NetworkOnly` para `/api/`, `/go2rtc/`, `/hls/` e extensões de mídia (`.m3u8`, `.ts`, `.mp4`, `.m4s`, `.mkv`, `.webm`).
- **Proxies de exemplo sem proxy aberto**: os arquivos em `deploy/caddy/` e `deploy/nginx/` fixam o destino em `127.0.0.1:8080`, sem aceitar URL arbitrária do cliente.

## Recomendações para implantação no Debian

1. Exponha o servidor apenas via **HTTPS** ou **VPN privada** (WireGuard / Tailscale).
2. Não abra portas RTSP das câmeras nem a porta interna do `go2rtc` no roteador.
3. Crie usuários com **permissões mínimas** no LightNVR para moradores e televisores.
4. Considere requisitos de privacidade (LGPD): finalidade legítima, acesso restrito e retenção mínima configurada no NVR.
