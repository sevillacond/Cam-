# AGENTS.md — Diretrizes de Engenharia OctoCam

1. **Idioma**: toda interface e documentação em português brasileiro (`pt-BR`).
2. **Fonte de verdade**: nunca inventar rotas do LightNVR. Validar contra a versão instalada (`GET /api/system/info`) e documentar divergências em `docs/COMPATIBILITY.md`.
3. **Honestidade técnica**: nunca declarar testes físicos, builds assinados ou integração LAN concluídos sem evidência real. Fixtures de demonstração devem permanecer claramente identificadas.
4. **Segurança**:
   - Nunca persistir senhas ou tokens em `localStorage`/`sessionStorage`.
   - Nunca colocar vídeo, streams ou respostas `/api/` em cache do Service Worker.
   - Nunca expor RTSP ou `go2rtc` diretamente sem autenticação/proxy restrito.
   - Nunca enviar imagens, credenciais ou dados pessoais a APIs de IA.
5. **Verificação mínima por mudança**: `npm run lint`, `npm run build` e testes unitários (`npx tsx --test src/packages/lightnvr-sdk/__tests__/sdk.test.ts`).
