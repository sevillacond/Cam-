import assert from 'node:assert/strict';
import test from 'node:test';
import { computeBackoffDelay, shouldRetryAttempt } from '../backoff.ts';
import { isMosaicSupported, selectPlaybackOrder } from '../capabilities.ts';
import { LightNVRClient, normalizeEvent, normalizeRecording, normalizeStream } from '../client.ts';
import { LightNVRError } from '../types.ts';
import { isLocalOrPrivateHost, isSafeMediaUrl, sanitizeMessage, sanitizeUrlForLog, validateServerUrl } from '../urlValidator.ts';

test('validateServerUrl aceita HTTPS e remove credenciais embutidas', () => {
  const res = validateServerUrl('https://admin:segredo123@nvr.exemplo.local:8443/?token=abc#hash');
  assert.equal(res.valid, true);
  assert.equal(res.normalizedUrl, 'https://nvr.exemplo.local:8443');
  assert.equal(res.hadEmbeddedCredentials, true);
  assert.equal(res.isInsecureHttp, false);
});

test('validateServerUrl rejeita esquemas perigosos', () => {
  assert.equal(validateServerUrl('javascript:alert(1)').valid, false);
  assert.equal(validateServerUrl('file:///etc/passwd').valid, false);
  assert.equal(validateServerUrl('ftp://192.168.1.10').valid, false);
});

test('validateServerUrl alerta HTTP local e identifica LAN/Tailscale', () => {
  const res = validateServerUrl('http://192.168.1.50:8080/');
  assert.equal(res.valid, true);
  assert.equal(res.isInsecureHttp, true);
  assert.equal(res.isLocalNetwork, true);
  assert.ok(res.warning && res.warning.includes('HTTP'));
  assert.equal(isLocalOrPrivateHost('100.100.10.5'), true);
  assert.equal(isLocalOrPrivateHost('example.com'), false);
});

test('sanitizeMessage e sanitizeUrlForLog redigem segredos', () => {
  assert.equal(
    sanitizeMessage('Erro em https://user:pass@192.168.1.2/api Bearer eyJhbGciOiJIUzI1'),
    'Erro em https://[redigido]@192.168.1.2/api Bearer [redigido]'
  );
  assert.equal(
    sanitizeUrlForLog('https://nvr.local/api/streams?token=secreto&page=1'),
    'https://nvr.local/api/streams?token=%5Bredigido%5D&page=1'
  );
  assert.equal(isSafeMediaUrl('javascript:alert(1)'), false);
  assert.equal(isSafeMediaUrl('https://nvr.local/api/recordings/play/1'), true);
});

test('computeBackoffDelay respeita crescimento exponencial e limite máximo', () => {
  const d0 = computeBackoffDelay(0, { baseDelayMs: 1000, maxDelayMs: 8000, jitterRatio: 0 });
  const d2 = computeBackoffDelay(2, { baseDelayMs: 1000, maxDelayMs: 8000, jitterRatio: 0 });
  const d10 = computeBackoffDelay(10, { baseDelayMs: 1000, maxDelayMs: 8000, jitterRatio: 0 });
  assert.equal(d0, 1000);
  assert.equal(d2, 4000);
  assert.equal(d10, 8000);
  assert.equal(shouldRetryAttempt(5, { maxAttempts: 6 }), true);
  assert.equal(shouldRetryAttempt(6, { maxAttempts: 6 }), false);
});

test('selectPlaybackOrder e isMosaicSupported respeitam capacidades', () => {
  const caps = {
    hasWebRTC: true,
    hasMSE: false,
    hasNativeHLS: false,
    supportsH264: true,
    supportsH265: false,
    recommendedProtocol: 'webrtc' as const,
    maxRecommendedMosaic: 6 as const,
    cpuCores: 4,
    isTouchDevice: false,
  };
  assert.deepEqual(selectPlaybackOrder('auto', caps, { webrtc: true, mse: true, hls: true }), ['webrtc', 'hls']);
  assert.deepEqual(selectPlaybackOrder('hls', caps, { webrtc: true, mse: false, hls: true }), ['hls', 'webrtc']);
  assert.equal(isMosaicSupported(4, 4), true);
  assert.equal(isMosaicSupported(9, 6), false);
});

test('normalizadores do SDK mapeiam payloads LightNVR', () => {
  const stream = normalizeStream({ name: 'portao', width: 1920, height: 1080, fps: 15, codec: 'H264', enabled: 1, record: 1 }, 0);
  assert.equal(stream.enabled, true);
  assert.equal(stream.recording, true);
  assert.equal(stream.codec, 'h264');

  const rec = normalizeRecording({ id: '42', stream_name: 'portao', duration: 120, size_bytes: 1024, type: 'motion' }, 0);
  assert.equal(rec.id, '42');
  assert.equal(rec.triggerType, 'motion');

  const evt = normalizeEvent({ id: '9', stream_name: 'garagem', type: 'person_detected', confidence: 0.9 }, 0);
  assert.equal(evt.type, 'person');
});

test('LightNVRClient trata 401/403/404/429/500 corretamente', async () => {
  const originalFetch = globalThis.fetch;
  let unauthorizedCalled = 0;

  const client = new LightNVRClient({
    baseUrl: 'https://nvr.local',
    onUnauthorized: () => {
      unauthorizedCalled += 1;
    },
  });

  try {
    globalThis.fetch = async () => new Response('unauthorized', { status: 401 });
    await assert.rejects(() => client.getStreams(), (err: unknown) => {
      assert.ok(err instanceof LightNVRError);
      assert.equal(err.status, 401);
      assert.equal(err.recoverable, false);
      return true;
    });
    assert.equal(unauthorizedCalled, 1);

    globalThis.fetch = async () => new Response('forbidden', { status: 403 });
    await assert.rejects(() => client.getStreams(), (err: unknown) => {
      assert.ok(err instanceof LightNVRError);
      assert.equal(err.status, 403);
      assert.equal(err.recoverable, false);
      return true;
    });

    globalThis.fetch = async () => new Response('rate limit', { status: 429 });
    await assert.rejects(() => client.getStreams(), (err: unknown) => {
      assert.ok(err instanceof LightNVRError);
      assert.equal(err.status, 429);
      assert.equal(err.recoverable, true);
      return true;
    });

    globalThis.fetch = async () => new Response('server error', { status: 500 });
    await assert.rejects(() => client.getRecordings(), (err: unknown) => {
      assert.ok(err instanceof LightNVRError);
      assert.equal(err.status, 500);
      assert.equal(err.recoverable, true);
      return true;
    });
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('LightNVRClient probeCapabilities detecta recursos e lida com 404 de eventos', async () => {
  const originalFetch = globalThis.fetch;
  const client = new LightNVRClient({ baseUrl: 'https://nvr.local' });

  try {
    globalThis.fetch = async (input) => {
      const url = String(input);
      if (url.endsWith('/api/system/info')) {
        return new Response(JSON.stringify({ version: '1.4.2' }), {
          status: 200,
          headers: { 'content-type': 'application/json' },
        });
      }
      if (url.endsWith('/api/detection/events')) {
        return new Response('not found', { status: 404 });
      }
      return new Response('{}', {
        status: 401,
        headers: { 'content-type': 'application/json' },
      });
    };

    const caps = await client.probeCapabilities();
    assert.equal(caps.reachable, true);
    assert.equal(caps.version, '1.4.2');
    assert.equal(caps.streams, true);
    assert.equal(caps.recordings, true);
    assert.equal(caps.events, false);
    assert.equal(caps.authVerify, true);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('LightNVRClient gera URLs corretas de mídia', () => {
  const client = new LightNVRClient({ baseUrl: 'https://nvr.local:8443/' });
  assert.equal(client.getWebRtcUrl('portao 1'), 'https://nvr.local:8443/go2rtc/api/webrtc?src=portao%201');
  assert.equal(client.getMseWsUrl('portao 1'), 'wss://nvr.local:8443/go2rtc/api/ws?src=portao%201');
  assert.equal(client.getHlsUrl('portao 1'), 'https://nvr.local:8443/hls/portao%201.m3u8');
  assert.equal(client.getRecordingPlayUrl('rec/1'), 'https://nvr.local:8443/api/recordings/play/rec%2F1');
});

test('métricas locais calculam p50/p95 e contabilizam reconexões', async () => {
  const { clearStreamMetrics, computePercentile, getStreamMetricsSummary, recordStreamReconnect, recordStreamStartup } = await import('../../streaming/metrics.ts');
  clearStreamMetrics();
  assert.equal(computePercentile([], 50), null);
  assert.equal(computePercentile([100, 200, 300, 400, 1000], 50), 300);
  assert.equal(computePercentile([100, 200, 300, 400, 1000], 95), 1000);

  recordStreamStartup('cam1', 'Portão', 'webrtc', 420);
  recordStreamStartup('cam1', 'Portão', 'webrtc', 680);
  recordStreamReconnect('cam1', 'Portão', 'hls');

  const summary = getStreamMetricsSummary();
  assert.equal(summary.length, 1);
  assert.equal(summary[0].samples, 2);
  assert.equal(summary[0].reconnectCount, 1);
  assert.equal(summary[0].p50Ms, 420);
  assert.equal(summary[0].p95Ms, 680);
  clearStreamMetrics();
});

test('backup seguro remove credenciais e neutraliza CSV', async () => {
  const { buildConfigBackup, escapeCsvCell, parseConfigBackup } = await import('../../storage/localStore.ts');
  const payload = buildConfigBackup(
    [
      {
        id: 's1',
        name: 'NVR Casa',
        url: 'https://admin:12345@nvr.local',
        allowInsecureHttp: false,
        mode: 'live',
        createdAt: '2026-12-26T00:00:00.000Z',
      },
      {
        id: 'demo-local-debian',
        name: 'Demo',
        url: 'https://demo.octocam.local',
        allowInsecureHttp: false,
        mode: 'demo',
        createdAt: '2026-12-26T00:00:00.000Z',
      },
    ],
    {
      theme: 'dark',
      quality: 'auto',
      defaultLayout: 4,
      rotationIntervalSec: 15,
      rotationEnabled: false,
      tvMode: false,
      language: 'pt-BR',
      preferredProtocol: 'auto',
    },
    []
  );

  assert.equal(payload.profiles.length, 1);
  assert.equal(payload.profiles[0].url, 'https://nvr.local');

  const imported = parseConfigBackup(
    JSON.stringify({
      ...payload,
      profiles: [
        ...payload.profiles,
        { id: 'bad', name: 'Bad', url: 'javascript:alert(1)', mode: 'live', allowInsecureHttp: false, createdAt: '' },
      ],
      preferences: { ...payload.preferences, rotationIntervalSec: 999 },
    }),
    validateServerUrl
  );

  assert.equal(imported.ok, true);
  if (imported.ok) {
    assert.equal(imported.data.profiles.length, 1);
    assert.equal(imported.data.preferences.rotationIntervalSec, 120);
  }

  assert.equal(escapeCsvCell('=CMD|calc'), `"'=CMD|calc"`);
  assert.equal(escapeCsvCell('Portão "A"'), `"Portão ""A"""`);
});
