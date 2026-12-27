# Guia de Instalação e Empacotamento — OctoCam

## 0. Homologação prévia do servidor LightNVR

Antes de conectar celulares ou Smart TVs, verifique as rotas disponíveis no servidor Debian (nenhuma senha ou token é gravado em disco):

```bash
# Sondagem básica
node scripts/verify-lightnvr.mjs https://nvr.sua-rede.local

# Opcional: incluir teste autenticado em memória
LIGHTNVR_USER=operador LIGHTNVR_PASS=sua_senha node scripts/verify-lightnvr.mjs https://nvr.sua-rede.local
```

## 1. Web / PWA (pronto para uso)

```bash
npm install
npm run build
```

O build gera `dist/` com `manifest.webmanifest` e Service Worker (apenas shell offline, com `NetworkOnly` para API e vídeo). Publique atrás de **HTTPS** usando:

- `deploy/caddy/Caddyfile` (Caddy com TLS e proxy na mesma origem)
- `deploy/nginx/octocam.conf` (Nginx)
- `deploy/docker/docker-compose.yml` (execução conteinerizada)

### Como instalar como aplicativo (PWA)

- **Desktop / Android (Chrome, Edge)**: abra o endereço HTTPS do OctoCam e clique no botão de instalação na barra superior (ou no ícone de instalação da barra de endereços).
- **iOS / iPadOS (Safari)**: toque em **Compartilhar** e depois em **Adicionar à Tela de Início**.

Após conectar, siga o [Guia de Uso (`docs/USER_GUIDE.md`)](USER_GUIDE.md) para configurar favoritos, mosaicos, backup e Modo Smart TV.

## 2. Android e iOS (Capacitor — pendente SDKs locais)

O arquivo `capacitor.config.ts` já está preparado na raiz. Em uma máquina com Android SDK / Xcode:

```bash
npm install @capacitor/core @capacitor/cli @capacitor/android @capacitor/ios
npx cap add android
npx cap add ios
npm run build && npx cap sync
```

## 3. Android TV / Google TV

Utilize o trecho de referência em `platforms/android-tv/AndroidManifest.snippet.xml` (`LEANBACK_LAUNCHER`, `screenOrientation="landscape"`, `usesCleartextTraffic="false"`). Teste em hardware físico com controle remoto D-pad.

## 4. LG webOS (`.ipk`)

Copie `platforms/webos/appinfo.json` para o diretório `dist/` e empacote com o `ares-cli` oficial:

```bash
ares-package dist/
ares-install --device <nome-da-tv> br.octocam.webos_0.1.0_all.ipk
```

## 5. Samsung Tizen (`.wgt`)

Importe `dist/` junto com `platforms/tizen/config.xml` no Tizen Studio, assine com certificado de desenvolvedor e teste no Developer Mode da TV.

