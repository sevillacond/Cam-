# OctoCam — Documento de Requisitos do Produto (PRD)

> Cliente multiplataforma para LightNVR | Versão 2.0 | 26/12/2026

| Campo | Definição |
|---|---|
| Status | Proposta para implementação e validação |
| Idioma | Português brasileiro (pt-BR) |
| Produto | OctoCam |
| Backend | LightNVR existente |
| Desenvolvimento assistido | Google AI Studio / Gemini |
| Plataformas | Web, PWA, Android, iOS, Android TV, Google TV, LG webOS e Samsung Tizen |
| Referência | https://github.com/opensensor/lightNVR |

## 1. Resumo executivo

O OctoCam será um cliente independente de videomonitoramento para servidores LightNVR. O cenário inicial contempla um servidor Debian na rede local com câmeras Hikvision e Intelbras Mibo já cadastradas e operacionais. O aplicativo deverá consumir os recursos existentes, sem cadastrar novamente as câmeras, duplicar gravações ou instalar outro NVR.

A experiência será otimizada para toque em celulares e tablets, mouse em computadores e controle remoto em televisores. O funcionamento básico será local, sem dependência de Gemini, Firebase ou serviços externos em tempo de execução.

## 2. Objetivos e indicadores

- Reutilizar autenticação, permissões, streams, gravações e eventos do LightNVR.
- Permitir visualização rápida e confiável de múltiplas câmeras.
- Compartilhar código entre plataformas sem comprometer a reprodução nativa.
- Facilitar instalação, configuração, diagnóstico e atualização.
- Preservar privacidade e segurança das imagens.

| Indicador | Meta inicial de engenharia, sujeita a testes |
|---|---|
| Primeiro vídeo em LAN | Até 5 s em condições adequadas |
| Latência WebRTC | Até 2 s quando suportado |
| Latência HLS | Até 15 s, conforme configuração |
| Mosaico MVP | 4 streams simultâneos em dispositivos homologados |
| Recuperação após falha transitória | Até 30 s após restabelecimento |
| Estabilidade | Sessão contínua de 8 h sem falha crítica |

Medir p50/p95 de inicialização, latência, reconexões, CPU, memória e consumo de banda; registrar hardware, codec, resolução e versão. Não tratar metas como resultados já obtidos.

## 3. Escopo e limites

**MVP:** cadastro de servidores, autenticação, descoberta das câmeras pela API, visualização ao vivo, mosaicos, favoritos, gravações, diagnóstico, PWA e prova de conceito em TV.

**Evolução:** pacotes mobile e TV, timeline avançada, eventos, PTZ, áudio, rodízio, notificações, pareamento e múltiplos servidores simultâneos.

**Fora do escopo inicial:** substituir LightNVR, implementar gravação própria, acessar diretamente câmeras, reconhecimento facial, armazenamento em nuvem, administração completa do NVR e transcodificação obrigatória. Recursos não oferecidos pela versão instalada deverão ser ocultados ou sinalizados como indisponíveis.

## 4. Personas e jornadas

| Persona | Necessidade |
|---|---|
| Morador | Consultar câmeras rapidamente pelo celular ou TV |
| Operador | Monitorar mosaicos e recuperar gravações |
| Administrador | Configurar servidores, usuários e diagnosticar falhas |

Jornada inicial: instalar → cadastrar URL do servidor → testar conexão → autenticar → sincronizar câmeras autorizadas → selecionar mosaico → abrir câmera em tela cheia → consultar gravações.

Na TV, oferecer teclado virtual do sistema, foco inicial previsível e possibilidade futura de pareamento por QR Code com token temporário, desde que exista mecanismo seguro compatível no servidor.

## 5. Arquitetura

```mermaid
flowchart TD
    A[Câmeras Hikvision e Mibo] --> B[LightNVR existente no Debian]
    B --> C[API e distribuição de mídia autorizadas]
    C --> D[SDK OctoCam]
    D --> E[Web e PWA]
    D --> F[Android e iOS]
    D --> G[Android TV e Google TV]
    D --> H[LG webOS]
    D --> I[Samsung Tizen]
```

O LightNVR permanece como fonte de verdade. O OctoCam mantém somente preferências locais, perfis de conexão e sessões protegidas. Um proxy reverso opcional poderá resolver origem, HTTPS e encaminhamento de WebSocket, sem contornar autenticação. Um compositor de mosaicos no servidor será considerado apenas se os limites de hardware das TVs justificarem sua implantação.

## 6. Stack e decisões técnicas

| Camada | Proposta |
|---|---|
| Monorepo | pnpm workspaces, TypeScript estrito |
| Interface | React, Vite, Tailwind CSS, Lucide |
| Estado | Zustand; TanStack Query para dados remotos |
| Integração | SDK TypeScript, contratos OpenAPI quando disponíveis |
| Mobile | Capacitor com plugins nativos quando necessário |
| Android TV | Adaptador Android com Media3 quando necessário |
| LG | Aplicativo webOS, player compatível com o modelo |
| Samsung | Aplicativo Tizen, AVPlay quando suportado |
| Streaming | WebRTC, HLS nativo/hls.js e MSE conforme capacidades |
| Testes | Vitest, Playwright e testes em dispositivos físicos |
| CI/CD | GitHub Actions, builds por plataforma |
| Infraestrutura opcional | Caddy ou Nginx, Docker Compose |

Fixar versões de dependências após validar SDKs oficiais, motores JavaScript de TVs antigas e compatibilidade de codecs. Não presumir que Capacitor sozinho atende Android TV.

## 7. Requisitos funcionais

Prioridades: P0 = MVP obrigatório; P1 = evolução prioritária; P2 = opcional.

| ID | Requisito | Prioridade | Critério de aceite |
|---|---|---|---|
| RF-01 | Cadastro de servidores por URL, nome e perfil | P0 | Validar URL, conexão, autenticação e compatibilidade |
| RF-02 | Login, sessão, logout e expiração | P0 | Respeitar permissões e não registrar segredos |
| RF-03 | Sincronizar câmeras autorizadas | P0 | Listar câmeras reais sem recadastro |
| RF-04 | Visualização ao vivo | P0 | Reproduzir stream real e sinalizar falhas |
| RF-05 | Mosaicos 1, 2 e 4 | P0 | Selecionar, ampliar e liberar players ao sair |
| RF-06 | Mosaicos 6, 9 e 16 | P1 | Habilitar somente quando dispositivo suportar |
| RF-07 | Favoritos, grupos e ordem local | P0 | Persistir preferências por servidor e usuário |
| RF-08 | Gravações por câmera e período | P0 | Listar e reproduzir arquivos autorizados |
| RF-09 | Timeline, busca e filtros | P1 | Navegar por intervalos disponíveis e lacunas |
| RF-10 | Eventos de movimento e objetos | P1 | Exibir somente eventos fornecidos pelo NVR |
| RF-11 | PTZ e áudio | P1 | Disponibilizar apenas se API, câmera e perfil permitirem |
| RF-12 | Rodízio automático | P1 | Configurar intervalo e pausar em interação |
| RF-13 | Reconexão e diagnóstico | P0 | Recuperar falhas com backoff e indicar estado |
| RF-14 | Navegação por controle remoto | P0 TV | D-pad, OK e Voltar funcionam sem mouse |
| RF-15 | Múltiplos servidores | P1 | Isolar sessões, favoritos e identificadores |
| RF-16 | Notificações | P2 | Consentimento, configuração e entrega validada |
| RF-17 | Pareamento por QR Code | P2 | Token único, expirável e sem senha no QR |
| RF-18 | Exportação de gravações | P2 | Somente quando autorizada pelo servidor |
| RF-19 | PWA instalável | P0 | Shell offline; vídeo exige conexão |
| RF-20 | Configurações de qualidade | P0 | Automático, econômico e alta qualidade quando disponíveis |

## 8. Integração LightNVR e contrato de API

Antes de codificar, identificar versão/tag/commit do servidor, consultar documentação, especificação OpenAPI e implementação real. Validar autenticação, cookies/tokens, CSRF, paginação, formatos de erro, codecs e URLs de mídia. A tabela abaixo é um inventário preliminar herdado da proposta, não um contrato homologado.

| Operação | Rota candidata a verificar |
|---|---|
| Login | POST /api/auth/login |
| Listagem de câmeras | GET /api/streams |
| Gravações | GET /api/recordings |
| Detalhe | GET /api/recordings/{id} |
| Reprodução | GET /api/recordings/play/{id} |
| Status de gravação | GET /api/streams/{name}/recording |
| Sinalização WebRTC | POST /go2rtc/api/webrtc |
| MSE | WebSocket /go2rtc/api/ws |
| HLS, eventos, PTZ, logout | Descobrir na versão instalada |

Não inventar rotas nem assumir que as acima existem em todas as versões. O SDK deverá normalizar respostas, tratar 401/403/404/429/5xx, cancelamento, timeout, paginação e incompatibilidade. Não repetir automaticamente operações de escrita não idempotentes. Registrar matriz de compatibilidade e testes de contrato com fixtures anonimizadas.

## 9. Estratégia de reprodução

| Plataforma | Preferência inicial | Alternativa |
|---|---|---|
| Web moderno | WebRTC | MSE/HLS |
| Android/iOS | WebRTC quando suportado | HLS nativo ou player adaptado |
| Android TV | Player compatível/Media3 | WebRTC ou HLS conforme suporte |
| LG webOS | HLS nativo | WebRTC/MSE se homologado |
| Samsung Tizen | HLS/AVPlay | Outros protocolos homologados |

Detectar capacidades em execução. Priorizar H.264 para compatibilidade; H.265 e codecs de áudio dependem de dispositivo, contêiner e protocolo. Utilizar substream em mosaicos e stream principal em tela cheia somente se disponíveis no NVR. Limitar players ativos, silenciar áudio inicialmente, cancelar conexões fora da tela, respeitar ciclo de vida e evitar reconexões simultâneas em massa. Implementar fallback com timeout, backoff exponencial com jitter e limite de tentativas. Nunca expor RTSP ou go2rtc diretamente como atalho para autorização.

## 10. UX/UI e acessibilidade

Identidade proposta: azul vibrante (#2563EB), fundo escuro (#0B1220), superfícies (#172235), texto claro e estados sem depender apenas de cor. Tema claro opcional no mobile; tema escuro prioritário na TV.

Telas: onboarding, servidores, login, ao vivo, câmera individual, gravações, timeline, eventos, favoritos, configurações e diagnóstico. Estados obrigatórios: carregando, vazio, offline, acesso negado, codec incompatível, sessão expirada e erro recuperável.

Mobile: navegação inferior, alvos de toque de pelo menos 44 px, orientação retrato/paisagem, gestos não obrigatórios. TV: interface a distância, foco destacado, margens de segurança, navegação espacial determinística, sem dependência de hover, retorno ao mosaico preservando foco. Web: teclado, semântica, contraste WCAG AA como meta, layout responsivo.

## 11. Dados e configuração

| Entidade local | Campos conceituais |
|---|---|
| ServerProfile | id, nome, URL local, URL remota opcional, versão detectada |
| Session | referência segura, validade, usuário, servidor |
| CameraRef | servidor, identificador remoto, nome, capacidades |
| Preferences | tema, qualidade, layout, idioma |
| Favorite | usuário, servidor, câmera, posição |
| Diagnostic | data, categoria, código, mensagem sanitizada |

Não persistir URLs com credenciais, senhas em texto puro ou imagens sensíveis em caches offline. Isolar dados por perfil. Guardar segredos no Keychain/Keystore quando disponível; na web preferir sessão protegida pelo servidor; em TV avaliar armazenamento seguro e evitar persistência de senha quando não houver garantia adequada.

## 12. Segurança e privacidade

- HTTPS com certificado confiável; HTTP local apenas como opção explícita de desenvolvimento ou ambiente controlado, com aviso de risco.
- Acesso remoto preferencial via WireGuard/Tailscale, sem abertura direta das portas de câmeras ou go2rtc.
- Respeitar RBAC do LightNVR; ocultar controles não autorizados sem substituir autorização no servidor.
- Validar origem, CORS, CSRF e WebSocket; não desabilitar verificação TLS.
- Não enviar vídeos, credenciais ou dados pessoais ao Gemini ou telemetria externa.
- Sanitizar logs, erros e URLs; excluir dados locais no logout conforme política.
- CSP compatível, revisão de dependências, secret scanning e builds assinados.
- Considerar LGPD, finalidade, acesso mínimo e retenção sob responsabilidade do operador.
- Caso proxy seja necessário, restringir destinos e impedir SSRF e proxy aberto.

## 13. Requisitos não funcionais

Disponibilidade depende do NVR e da rede. O cliente deve degradar de forma controlada, não travar por câmera indisponível, liberar memória e conexões ao mudar de tela e limitar consumo de recursos. Testar perda de rede, mudança Wi-Fi/dados móveis, suspensão, retomada, relógio e fuso horário, gravações ausentes e atualização de versão do servidor. Não armazenar vídeo em cache de Service Worker. Logs locais exportáveis devem ser anonimizados.

## 14. Distribuição e instalação

| Plataforma | Artefato | Ferramenta/condição |
|---|---|---|
| Web/PWA | dist/ | HTTPS, manifest e Service Worker |
| Android | APK/AAB | Android SDK, Gradle, assinatura |
| iOS | IPA | macOS, Xcode, certificados e provisionamento |
| Android TV/Google TV | APK/AAB | Manifest TV, D-pad, testes físicos |
| LG webOS | IPK | webOS SDK/CLI, Developer Mode para testes |
| Samsung Tizen | WGT | Tizen Studio/SDK, certificados e Developer Mode |

Publicação em lojas depende de contas, revisão, políticas e homologação. Não prometer instalação universal por sideload. Documentar modelos/anos suportados e limitações de instalação. Google AI Studio auxilia na geração de código; não substitui SDKs, assinatura e testes físicos.

## 15. Estrutura do repositório

```text
octocam/
├── apps/{web,mobile,tv}/
├── packages/{lightnvr-sdk,auth,streaming,ui,storage,tv-navigation}/
├── platforms/{android,ios,android-tv,webos,tizen}/
├── integrations/lightnvr/
├── deploy/{docker,nginx,caddy}/
├── scripts/
├── tests/{unit,integration,e2e,fixtures}/
├── docs/{API,ARCHITECTURE,COMPATIBILITY,SECURITY,INSTALLATION}.md
├── .github/workflows/
├── .env.example
├── PRD.md
├── AGENTS.md
├── CHANGELOG.md
├── LICENSE
└── README.md
```

A estrutura é conceitual; usar arquivos e diretórios reais conforme os SDKs. Verificar licenças do LightNVR e dependências antes de reutilizar código ou definir licença do OctoCam.

## 16. Roadmap e entregáveis

| Fase | Entregável | Gate de saída |
|---|---|---|
| 0 — Descoberta | Inventário de API, versão e hardware | Contratos e riscos documentados |
| 1 — PoC | Login, lista de câmeras e vídeo real | Reprodução no servidor existente |
| 2 — MVP Web/PWA | Mosaico, favoritos, gravações, diagnóstico | Testes de integração e E2E aprovados |
| 3 — Mobile | Android e iOS | Builds assináveis e testes físicos |
| 4 — TV | Android TV, LG e Samsung | Controle remoto e streaming homologados |
| 5 — Evolução | Eventos, PTZ, rodízio, múltiplos servidores | Capacidades e permissões verificadas |
| 6 — Produção | Releases, documentação, auditoria | Checklist de release aprovado |

## 17. Plano de testes e definição de pronto

- Unitários: SDK, validação de URLs, seleção de protocolo, backoff, foco e preferências.
- Integração: autenticação real, permissões, sessão expirada, streams e gravações.
- E2E: onboarding, mosaico, tela cheia, favoritos, reprodução e logout.
- Segurança: acesso não autorizado, exposição de segredos, CSRF/CORS, TLS e dependências.
- Desempenho: 1/4/9/16 streams conforme hardware, 8 h de operação, rede instável e recuperação.
- Dispositivos: Android, iOS, Android TV, LG e Samsung reais; registrar modelo, ano, OS, codec e resultado.

Uma funcionalidade só estará pronta quando implementada, revisada, testada, documentada e sem defeitos críticos conhecidos. Mocks são permitidos em testes e protótipos claramente identificados, nunca como evidência de integração real. Builds não equivalem a homologação física.

## 18. Riscos e mitigação

| Risco | Mitigação |
|---|---|
| API varia por versão | SDK versionado e testes de contrato |
| TVs limitam decodificadores | Limites adaptativos e compositor opcional |
| Codec incompatível | Detectar suporte, fallback e avaliar transcodificação |
| CORS, cookies ou TLS | Proxy de mesma origem quando necessário |
| Acesso remoto inseguro | VPN, HTTPS e permissões mínimas |
| Eventos/PTZ indisponíveis | Feature flags por capacidade |
| SDKs e assinatura de lojas | Pipeline separado e documentação oficial |
| IA gera integrações fictícias | Exigir evidências, revisão e testes reais |

## 19. Prompt mestre para Google AI Studio

Atue como desenvolvedor sênior e arquiteto especializado em streaming IP, segurança, aplicações multiplataforma e Smart TVs. Assuma o desenvolvimento do OctoCam conforme este PRD. Analise primeiro https://github.com/opensensor/lightNVR e a versão instalada; não invente endpoints. Desenvolva um SDK TypeScript reutilizável, com autenticação e autorização oficiais, e uma prova de conceito com login, listagem e reprodução de câmeras reais. Em seguida implemente o MVP Web/PWA, depois mobile e TV, compartilhando código e criando adaptadores específicos quando necessário.

Utilize React, TypeScript estrito, Vite, Tailwind, Zustand, TanStack Query e Capacitor conforme adequação. Implemente streaming adaptativo, navegação por controle remoto, tratamento de falhas, armazenamento seguro, testes automatizados e documentação em português brasileiro. Não duplique o NVR, não exponha portas internas, não envie dados sensíveis a serviços de IA e não introduza dependência de nuvem para operação básica.

Trabalhe incrementalmente: analise, planeje, implemente, execute testes disponíveis, revise e registre evidências. Mantenha PRD.md, AGENTS.md, README.md, CHANGELOG.md e matriz de compatibilidade atualizados. Não declare testes físicos, builds assinados ou integração real concluídos sem evidências. Quando faltar acesso ao servidor ou ferramenta de compilação, documente o bloqueio e forneça instruções reproduzíveis. Entregue código modular, instalável, auditável e preparado para produção após homologação.

## 20. Pendências para iniciar a implementação

- Confirmar versão/tag do LightNVR instalado, URL local e método de autenticação, sem incluir senhas neste documento.
- Confirmar modelos e anos das TVs LG e Samsung, versões dos sistemas e quantidade desejada de câmeras simultâneas.
- Levantar codecs, resolução, FPS e disponibilidade de substreams das câmeras existentes.
- Disponibilizar ambiente de teste autorizado e usuário com permissões mínimas.
- Definir estratégia de distribuição privada ou pública e licença do cliente.

## 21. Referências técnicas

- LightNVR: https://github.com/opensensor/lightNVR
- go2rtc: https://github.com/AlexxIT/go2rtc
- Google AI Studio: https://aistudio.google.com/
- Capacitor: https://capacitorjs.com/docs
- LG webOS: https://webostv.developer.lge.com/
- Samsung Smart TV: https://developer.samsung.com/smarttv
- Android TV: https://developer.android.com/tv
- Apple Developer: https://developer.apple.com/

**Nota de validação:** este documento consolida a proposta anterior e estabelece requisitos de engenharia. A versão local do LightNVR, os endpoints, os codecs e a compatibilidade física ainda precisam ser verificados. As tecnologias, prioridades, metas e identidade visual são decisões propostas, não resultados de implementação ou homologação.
