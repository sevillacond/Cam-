import type { StreamProtocol } from '../lightnvr-sdk/types';

export interface StreamMetricRecord {
  cameraId: string;
  cameraLabel: string;
  protocol: StreamProtocol;
  startupSamplesMs: number[];
  reconnectCount: number;
  lastStartupMs?: number;
  lastUpdatedAt: string;
}

const MAX_SAMPLES = 40;
const store = new Map<string, StreamMetricRecord>();

function computePercentile(samples: number[], p: number): number | null {
  if (samples.length === 0) return null;
  const sorted = [...samples].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return Math.round(sorted[idx]);
}

export function recordStreamStartup(
  cameraId: string,
  cameraLabel: string,
  protocol: StreamProtocol,
  startupMs: number
): void {
  const safeMs = Math.max(0, Math.round(startupMs));
  const current = store.get(cameraId);
  if (current) {
    current.protocol = protocol;
    current.lastStartupMs = safeMs;
    current.startupSamplesMs = [...current.startupSamplesMs, safeMs].slice(-MAX_SAMPLES);
    current.lastUpdatedAt = new Date().toISOString();
  } else {
    store.set(cameraId, {
      cameraId,
      cameraLabel,
      protocol,
      startupSamplesMs: [safeMs],
      reconnectCount: 0,
      lastStartupMs: safeMs,
      lastUpdatedAt: new Date().toISOString(),
    });
  }
}

export function recordStreamReconnect(
  cameraId: string,
  cameraLabel: string,
  protocol: StreamProtocol
): void {
  const current = store.get(cameraId);
  if (current) {
    current.protocol = protocol;
    current.reconnectCount += 1;
    current.lastUpdatedAt = new Date().toISOString();
  } else {
    store.set(cameraId, {
      cameraId,
      cameraLabel,
      protocol,
      startupSamplesMs: [],
      reconnectCount: 1,
      lastUpdatedAt: new Date().toISOString(),
    });
  }
}

export function getStreamMetricsSummary() {
  return Array.from(store.values()).map((r) => ({
    cameraId: r.cameraId,
    cameraLabel: r.cameraLabel,
    protocol: r.protocol,
    samples: r.startupSamplesMs.length,
    lastStartupMs: r.lastStartupMs ?? null,
    p50Ms: computePercentile(r.startupSamplesMs, 50),
    p95Ms: computePercentile(r.startupSamplesMs, 95),
    reconnectCount: r.reconnectCount,
    lastUpdatedAt: r.lastUpdatedAt,
  }));
}

export function clearStreamMetrics(): void {
  store.clear();
}

export { computePercentile };
