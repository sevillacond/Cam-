# Guia de Uso — OctoCam (v0.6.0)

Manual prático para operadores, moradores e administradores que utilizam o **OctoCam** como cliente de videomonitoramento conectado a um servidor **LightNVR** (`opensensor/lightNVR`).

---

## 1. Modos de operação

O OctoCam funciona em dois modos bem identificados:

- **Servidor LightNVR real**: conecta diretamente ao endereço do seu LightNVR na rede local (LAN) ou via VPN privada (WireGuard/Tailscale).
- **Modo Demonstração Local**: exibe dados e vídeo sintéticos gerados no próprio navegador para testar telas, mosaicos, linha do tempo e atalhos sem precisar de acesso à LAN. Enquanto ativo, uma faixa de aviso permanece visível no topo da aplicação.

> O OctoCam nunca acessa câmeras RTSP diretamente, não substitui o servidor LightNVR e não armazena cópias de vídeo no navegador.

---

## 2. Primeiro acesso e cadastro de servidor

Na tela inicial (quando não há sessão ativa):

1. **Cadastrar servidor LightNVR**:
   - Informe um nome amigável (ex.: `Casa — Debian`) e a URL base (ex.: `https://nvr.sua-rede.local`).
   - Apenas esquemas `http://` e `https://` são aceitos. Credenciais embutidas na URL (`usuario:senha@host`), query strings e fragmentos são removidos automaticamente.
   - Se utilizar `http://` (sem TLS), o app exibe um alerta explícito e exige confirmação consciente do risco antes de conectar — recomendado apenas em LAN controlada ou sobre VPN.
2. **Testar conexão / Sondagem**:
   - O cliente verifica automaticamente quais rotas estão disponíveis nesta versão do servidor (`/api/system/info`, `/api/system/status`, `/api/auth/verify`, `/api/streams`, `/api/recordings`, `/api/detection/events`).
3. **Entrar com suas credenciais**:
   - Faça login com usuário e senha do LightNVR (use contas de permissão mínima para moradores e TVs).
   - O token de sessão permanece **somente em memória** durante a aba aberta; ele nunca é salvo em `localStorage` ou `sessionStorage`.
   - Enquanto conectado a um servidor real, o app valida a sessão automaticamente a cada **5 minutos** (`GET /api/auth/verify`). Se expirar (`401`), você será redirecionado ao login.
4. **Ou explorar em Demonstração**:
   - Caso esteja fora da rede local, inicie o **Modo Demonstração Local** para validar a navegação.

---

## 3. Navegação principal

- **Desktop**: barra lateral à esquerda com **Ao vivo**, **Gravações**, **Eventos**, **Favoritos**, **Diagnóstico** e **Configurações**, além do nome do servidor e usuário ativos.
- **Celular / Tablet**: barra inferior fixa com 5 acessos rápidos (**Ao vivo**, **Gravações**, **Eventos**, **Status** e **Ajustes**). Os favoritos podem ser gerenciados na versão desktop ou alternados diretamente pelo ícone de estrela em cada câmera.
- **Smart TV**: ative o **Modo Smart TV** em **Configurações** para navegação completa por controle remoto (D-pad).

---

## 4. Ao vivo (Mosaico)

A tela **Ao vivo** concentra as transmissões simultâneas:

- **Filtros de grupo e busca**: alterne entre `Todas`, `Favoritas` ou grupos atribuídos às câmeras e pesquise por nome ou identificador.
- **Layouts de mosaico**:
  - `1`, `2` e `4` câmeras estão sempre habilitados.
  - `6`, `9` e `16` são liberados conforme a capacidade detectada do dispositivo (número de núcleos de CPU).
- **Qualidade do stream**:
  - `Automático`: usa substream nos mosaicos e qualidade principal ao ampliar.
  - `Econômico`: prioriza substream para poupar banda e CPU.
  - `Alta`: prioriza o stream principal.
- **Rodízio automático**: quando há mais câmeras do que vagas no mosaico atual, clique em **Rodízio** para alternar páginas automaticamente (intervalo configurável de 5 s a 120 s em **Configurações**). Passar o mouse sobre a grade pausa o rodízio temporariamente.
- **Paginação manual**: use as setas `<` e `>` ao lado do contador de páginas quando houver múltiplas páginas.
- **Tela cheia do mosaico**: clique no ícone de expandir na barra de controles para modo *wallboard* em monitores dedicados ou navegadores de TV (`requestFullscreen`).
- **Sincronizar câmeras**: clique no ícone de atualizar (ou pressione `R`) para recarregar a lista e capacidades do servidor.
- **Isolamento de falhas**: cada câmera no mosaico é protegida por um `ErrorBoundary` próprio. Se uma transmissão falhar na renderização, as demais continuam funcionando normalmente.
- **Metadados no rodapé**: cada quadro mostra estado (`Ao vivo`, `Conectando`, `Reconectando`, `Sessão expirada`, `Codec incompatível` ou `Offline`), codec, resolução, protocolo ativo e indicador `Gravando` quando o NVR estiver gravando.

---

## 5. Câmera individual

Ao clicar em uma câmera no mosaico (ou em **Ver câmera** nos Eventos / **Favoritos**):

- **Protocolo de vídeo**: no rodapé do player, escolha manualmente entre **WebRTC**, **MSE** ou **HLS** para depuração ou preferência de rede. Clique novamente no botão ativo para voltar à seleção automática.
- **Áudio**: quando a câmera possui áudio habilitado, use o botão **Ativar áudio / Silenciar** ou pressione a tecla **`M`**. As câmeras iniciam silenciadas por padrão para respeitar as políticas de autoplay dos navegadores.
- **Capturar quadro**: clique em **Capturar** para salvar um arquivo `.png` local da imagem exibida. Em servidores externos sem cabeçalho CORS compatível, o navegador pode bloquear a captura.
- **Favoritar**: clique na estrela para fixar a câmera nos seus favoritos.
- **Controle PTZ**: exibido somente quando a câmera suporta PTZ, o servidor disponibiliza o recurso e o perfil do usuário não é `viewer`. Inclui setas direcionais, posição inicial (`Home`) e `Zoom - / Zoom +`.
- **Detalhes técnicos**: exibe identificador do stream no LightNVR, codec de vídeo, disponibilidade de substream, codec de áudio e grupo.

---

## 6. Gravações e linha do tempo

A tela **Gravações** consulta os arquivos já mantidos pelo LightNVR:

- **Filtros**: combine **câmera**, **tipo de gravação** (`Contínua`, `Movimento`, `Objeto`, `Manual`), **período** (`Hoje`, `Últimas 24 h`, `Últimos 7 dias`) e **busca** por câmera ou ID.
- **Atualização manual**: clique no botão de atualizar ao lado da busca para consultar novos clipes.
- **Reprodutor autorizado**: clique em qualquer linha da tabela (ou barra da linha do tempo) para reproduzir o arquivo direto via `/api/recordings/play/{id}`. No Modo Demonstração, é exibida apenas uma prévia informativa.
- **Linha do tempo de 24 h**: exibe graficamente os trechos gravados e as lacunas sem gravação, com cores por origem:
  - Azul: `Contínua`
  - Âmbar: `Movimento`
  - Verde: `Objeto`
- **Exportar lista CSV**: clique em **CSV** para baixar a listagem filtrada. O arquivo é sanitizado contra injeção de fórmulas em planilhas.
- **Baixar vídeo**: quando o servidor suporta exportação em modo real, o botão de download aparece na coluna **Ações** da tabela.

---

## 7. Eventos de detecção

A tela **Eventos** exibe ocorrências reportadas pelo servidor LightNVR:

- Se a sua versão do LightNVR não expõe ou não habilitou o endpoint `/api/detection/events`, a tela informa claramente a indisponibilidade (o app não simula eventos em servidores reais).
- Filtre por **Todos**, **Pessoa**, **Veículo**, **Movimento**, **Animal** ou **Sistema**.
- Cada evento oferece:
  - **Ver gravação** (quando o servidor retorna `recordingId`): abre **Gravações** já filtrado na câmera e com o clipe selecionado.
  - **Ver câmera**: abre a visualização ao vivo da câmera correspondente.

---

## 8. Favoritos, grupos e ordem local

Na tela **Favoritos** (disponível na barra lateral desktop):

- Marque ou desmarque câmeras como favoritas.
- Atribua cada favorita a um grupo: `Acesso`, `Garagem`, `Externas`, `Internas` ou `Favoritas`.
- Reordene a exibição no mosaico com as setas para cima e para baixo.
- Todas essas preferências ficam salvas localmente e **isoladas por servidor e por usuário**.

---

## 9. Diagnóstico e compatibilidade

Use a tela **Diagnóstico** ao homologar um novo servidor, celular ou Smart TV:

- **Capacidades deste dispositivo**: informa suporte a WebRTC, MSE, HLS nativo vs. `hls.js`, decodificação H.264/H.265, protocolo recomendado e limite sugerido de mosaico com base na CPU.
- **Matriz de compatibilidade LightNVR**: resultado da última sondagem real das rotas do servidor e versão detectada.
- **Desempenho medido nesta sessão (p50 / p95)**: tabela em memória com quantidade de amostras, latência mediana (`p50`), percentil `p95` de inicialização e total de reconexões por câmera. Use **Atualizar** ou **Zerar** conforme necessário.
- **Registros locais sanitizados**: log de eventos com redação automática de senhas, tokens e cabeçalhos `Bearer`. Clique em **Exportar JSON** para compartilhar um relatório técnico anonimizado (inclui métricas e matriz de compatibilidade).

---

## 10. Configurações e backup

Na tela **Configurações**:

- **Tema**: alterne entre **Escuro** (padrão recomendado para TVs) e **Claro**.
- **Modo Smart TV**: ativa margens seguras, foco visível reforçado e navegação espacial D-pad.
- **Instalar aplicativo (PWA)**: botão exibido quando o navegador suporta instalação. No iOS/iPadOS, o botão abre o passo a passo via **Compartilhar → Adicionar à Tela de Início**.
- **Streaming e mosaico**: defina protocolo preferido (`Automático`, `WebRTC`, `MSE`, `HLS`), qualidade padrão, mosaico inicial (`1`, `2` ou `4`) e intervalo do rodízio (`5` a `120 s`).
- **Servidores e sessão ativa**: confira usuário, papel e modo atual; troque de servidor, remova perfis salvos ou clique em **Encerrar sessão**.
- **Exportar e importar backup JSON**: transfere perfis de servidor, preferências e favoritos entre dispositivos. **Senhas e tokens nunca são incluídos**, e URLs importadas passam por validação de segurança.

---

## 11. Atalhos de teclado e controle remoto

| Ação | Desktop | Smart TV / Controle remoto |
|---|---|---|
| Alternar mosaico para 1, 2 ou 4 câmeras | `1` / `2` / `4` (em **Ao vivo**) | — |
| Sincronizar câmeras | `R` (em **Ao vivo**) | Botão atualizar |
| Alternar mudo / áudio | `M` (em **Câmera individual**, com áudio) | Botão de áudio |
| Navegar entre câmeras e botões | `Tab` / `Shift+Tab` | Setas (`D-pad`) no Modo TV |
| Abrir câmera / confirmar | `Enter` | `Enter` / `OK` |
| Voltar ao mosaico | `Esc` | `Esc` / Voltar (webOS `461` · Tizen `10009`) |

---

## 12. Solução de problemas rápida

| Sintoma | O que verificar |
|---|---|
| Não conecta ao LightNVR pelo navegador | Confirme se está na LAN ou VPN, verifique CORS/proxy reverso em `deploy/` e teste as rotas com `node scripts/verify-lightnvr.mjs <url>`. |
| Erro de conteúdo misto (Mixed Content) | Se o OctoCam estiver em HTTPS, o LightNVR também precisa responder via HTTPS (use Caddy ou Nginx em mesma origem). |
| Câmera exibe aviso de codec incompatível | Alguns navegadores e TVs não decodificam **H.265 (HEVC)** em WebRTC; teste **HLS** ou habilite substream **H.264** no LightNVR. |
| Sessão cai após algum tempo | Comportamento esperado quando o token expira no servidor (`401`). Faça login novamente. |
| Mosaicos 6, 9 ou 16 desabilitados | Bloqueados preventivamente quando o dispositivo tem poucos núcleos de CPU para evitar travamentos. |
| Captura de quadro PNG falha | Ocorre quando o stream é servido de outra origem sem headers CORS permissivos. |
| Eventos não aparecem | Sua versão do LightNVR pode não disponibilizar `/api/detection/events` ou a conta não tem permissão. |

---

## 13. Privacidade e dados salvos localmente

- **Salvo no navegador (`localStorage`)**: perfis de servidor (somente nome, URL sanitizada e modo), preferências de interface, favoritos/grupos/ordem local e logs sanitizados de diagnóstico.
- **Nunca salvo em disco no cliente**: senhas, tokens Bearer, cabeçalhos de autorização e trechos de vídeo/áudio (o Service Worker usa `NetworkOnly` para `/api/`, `/go2rtc/`, `/hls/` e mídia).
