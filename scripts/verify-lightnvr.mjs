#!/usr/bin/env node
/**
 * Script de homologação local para verificar endpoints reais do LightNVR (opensensor/lightNVR)
 * na sua rede local Debian antes de conectar clientes móveis ou Smart TVs.
 *
 * Uso:
 *   node scripts/verify-lightnvr.mjs https://nvr.sua-rede.local
 *
 * Opcional (login em memória via variável de ambiente, sem gravar em disco):
 *   LIGHTNVR_USER=operador LIGHTNVR_PASS=sua_senha node scripts/verify-lightnvr.mjs https://nvr.sua-rede.local
 */

const baseUrl = (process.argv[2] || '').replace(/\/+$/, '');
if (!baseUrl || (!baseUrl.startsWith('http://') && !baseUrl.startsWith('https://'))) {
  console.error('Uso: node scripts/verify-lightnvr.mjs <http(s)://endereco-do-lightnvr>');
  process.exit(1);
}

const username = process.env.LIGHTNVR_USER;
const password = process.env.LIGHTNVR_PASS;
let token = null;

async function check(label, path, init = {}) {
  const headers = { Accept: 'application/json', ...(init.headers || {}) };
  if (token) headers.Authorization = `Bearer ${token}`;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(`${baseUrl}${path}`, { ...init, headers, signal: controller.signal });
    console.log(`${String(res.status).padEnd(4)} ${label.padEnd(28)} ${path}`);
    return res;
  } catch (err) {
    console.log(`ERR  ${label.padEnd(28)} ${path} (${err.name === 'AbortError' ? 'timeout' : err.message})`);
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function main() {
  console.log(`\nOctoCam — Sondagem LightNVR em: ${baseUrl}`);
  if (baseUrl.startsWith('http://')) {
    console.log('Aviso: HTTP sem criptografia. Use apenas em LAN controlada ou via VPN.');
  }
  console.log('');

  await check('Sistema / versão', '/api/system/info');
  await check('Saúde do sistema', '/api/system/status');
  await check('Verificação de sessão', '/api/auth/verify');

  if (username && password) {
    const res = await check('Login', '/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    if (res && res.ok) {
      const data = await res.json().catch(() => ({}));
      token = data.token || data.access_token || null;
      console.log(`     Sessão obtida (${token ? 'token Bearer' : 'cookie'}).`);
    }
  } else {
    console.log('\nDica: defina LIGHTNVR_USER e LIGHTNVR_PASS para testar rotas autenticadas.\n');
  }

  const streamsRes = await check('Listagem de câmeras', '/api/streams');
  if (streamsRes && streamsRes.ok) {
    const data = await streamsRes.json().catch(() => []);
    const list = Array.isArray(data) ? data : data.streams || [];
    console.log(`     ${list.length} câmera(s) retornada(s).`);
  }

  await check('Listagem de gravações', '/api/recordings');
  await check('Eventos de detecção', '/api/detection/events');
  console.log('\nConcluído. Nenhuma senha ou token foi gravado em disco.\n');
}

main();
