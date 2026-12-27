import {
  LightNVRError,
  type CameraStream,
  type DetectionEvent,
  type RecordingItem,
  type ServerCapabilities,
  type SessionState,
  type UserRole,
} from './types';
import { sanitizeMessage, sanitizeUrlForLog, validateServerUrl } from './urlValidator';

export interface LightNVRClientOptions {
  baseUrl: string;
  timeoutMs?: number;
  getToken?: () => string | undefined;
  onUnauthorized?: () => void;
  onLog?: (entry: {
    category: 'auth' | 'network' | 'stream' | 'recording' | 'capability' | 'security';
    level: 'info' | 'warning' | 'error';
    code: string;
    message: string;
  }) => void;
}

export type PtzDirection = 'up' | 'down' | 'left' | 'right' | 'zoom_in' | 'zoom_out' | 'stop' | 'home';

/**
 * Cliente TypeScript oficial do OctoCam para LightNVR (opensensor/lightNVR).
 * Não inventa rotas nem repete operações de escrita não idempotentes.
 */
export class LightNVRClient {
  readonly baseUrl: string;
  private readonly timeoutMs: number;
  private readonly getToken?: () => string | undefined;
  private readonly onUnauthorized?: () => void;
  private readonly onLog?: LightNVRClientOptions['onLog'];

  constructor(options: LightNVRClientOptions) {
    const validated = validateServerUrl(options.baseUrl);
    if (!validated.valid) {
      throw new LightNVRError(validated.error ?? 'URL inválida.', 'INVALID_URL', undefined, false);
    }
    this.baseUrl = validated.normalizedUrl;
    this.timeoutMs = options.timeoutMs ?? 8000;
    this.getToken = options.getToken;
    this.onUnauthorized = options.onUnauthorized;
    this.onLog = options.onLog;
  }

  private log(
    category: 'auth' | 'network' | 'stream' | 'recording' | 'capability' | 'security',
    level: 'info' | 'warning' | 'error',
    code: string,
    message: string
  ) {
    this.onLog?.({ category, level, code, message: sanitizeMessage(message) });
  }

  private async request<T>(
    path: string,
    init: RequestInit = {},
    allowUnauthorizedCallback = true
  ): Promise<T> {
    const url = `${this.baseUrl}${path}`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    const headers = new Headers(init.headers);
    if (!headers.has('Accept')) headers.set('Accept', 'application/json');
    if (init.body && !headers.has('Content-Type')) {
      headers.set('Content-Type', 'application/json');
    }
    const token = this.getToken?.();
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }

    try {
      const response = await fetch(url, {
        ...init,
        headers,
        credentials: 'include',
        signal: init.signal ?? controller.signal,
      });

      if (!response.ok) {
        const message = this.mapHttpStatus(response.status, path);
        if (response.status === 401 && allowUnauthorizedCallback) {
          this.onUnauthorized?.();
        }
        const recoverable = response.status === 429 || response.status >= 500;
        throw new LightNVRError(message, `HTTP_${response.status}`, response.status, recoverable);
      }

      if (response.status === 204) {
        return undefined as T;
      }

      const contentType = response.headers.get('content-type') ?? '';
      if (!contentType.includes('application/json')) {
        return (await response.text()) as unknown as T;
      }

      return (await response.json()) as T;
    } catch (error) {
      if (error instanceof LightNVRError) {
        throw error;
      }
      if (error instanceof DOMException && error.name === 'AbortError') {
        throw new LightNVRError(
          `Tempo limite atingido ao consultar ${sanitizeUrlForLog(url)}.`,
          'TIMEOUT',
          undefined,
          true
        );
      }
      throw new LightNVRError(
        'Não foi possível conectar ao servidor LightNVR. Verifique a URL, HTTPS/CORS ou conectividade de rede local.',
        'NETWORK_ERROR',
        undefined,
        true
      );
    } finally {
      clearTimeout(timer);
    }
  }

  private mapHttpStatus(status: number, path: string): string {
    switch (status) {
      case 401:
        return 'Sessão expirada ou credenciais inválidas.';
      case 403:
        return 'Acesso negado para este perfil de usuário.';
      case 404:
        return `Recurso não encontrado nesta versão do LightNVR (${path}).`;
      case 429:
        return 'Limite de requisições atingido. Aguarde alguns segundos.';
      default:
        return status >= 500
          ? `Erro interno no servidor LightNVR (${status}).`
          : `Falha na requisição (${status}).`;
    }
  }

  /**
   * Sondagem de capacidades reais do servidor LightNVR sem inventar endpoints.
   */
  async probeCapabilities(): Promise<ServerCapabilities> {
    const notes: string[] = [];
    const caps: ServerCapabilities = {
      checkedAt: new Date().toISOString(),
      version: 'Desconhecida',
      reachable: false,
      authVerify: false,
      logout: false,
      streams: false,
      recordings: false,
      recordingExport: false,
      webrtc: false,
      mse: false,
      hls: false,
      events: false,
      ptz: false,
      systemInfo: false,
      notes,
    };

    try {
      const info = await this.request<Record<string, unknown>>('/api/system/info', {}, false);
      caps.reachable = true;
      caps.systemInfo = true;
      const version =
        (typeof info?.version === 'string' && info.version) ||
        (typeof (info?.versions as Record<string, unknown> | undefined)?.lightnvr === 'string'
          ? String((info.versions as Record<string, unknown>).lightnvr)
          : undefined);
      if (version) caps.version = version;
    } catch (err) {
      if (err instanceof LightNVRError && err.status === 401) {
        caps.reachable = true;
        caps.systemInfo = true;
        notes.push('Servidor acessível (autenticação necessária para ler versão).');
      } else if (err instanceof LightNVRError && err.status === 404) {
        caps.reachable = true;
        notes.push('Endpoint /api/system/info ausente nesta versão.');
      } else {
        notes.push('Servidor inacessível pelo navegador (verifique URL, certificado TLS ou CORS).');
      }
    }

    if (caps.reachable) {
      try {
        await this.request('/api/auth/verify', {}, false);
        caps.authVerify = true;
      } catch (err) {
        if (err instanceof LightNVRError && (err.status === 401 || err.status === 403)) {
          caps.authVerify = true;
        }
      }

      try {
        await this.request('/api/system/status', {}, false);
        caps.systemInfo = true;
      } catch (err) {
        if (err instanceof LightNVRError && (err.status === 401 || err.status === 403)) {
          caps.systemInfo = true;
        }
      }

      try {
        await this.request('/api/streams', {}, false);
        caps.streams = true;
      } catch (err) {
        if (err instanceof LightNVRError && (err.status === 401 || err.status === 403)) {
          caps.streams = true;
        }
      }

      try {
        await this.request('/api/recordings', {}, false);
        caps.recordings = true;
        caps.hls = true;
      } catch (err) {
        if (err instanceof LightNVRError && (err.status === 401 || err.status === 403)) {
          caps.recordings = true;
          caps.hls = true;
        }
      }

      try {
        await this.request('/api/detection/events', {}, false);
        caps.events = true;
      } catch (err) {
        if (err instanceof LightNVRError && (err.status === 401 || err.status === 403)) {
          caps.events = true;
        } else {
          notes.push('Eventos de detecção não detectados em /api/detection/events.');
        }
      }

      // Assume sinalização go2rtc apenas se o proxy do LightNVR responder
      caps.webrtc = caps.streams;
      caps.mse = caps.streams;
    }

    this.log(
      'capability',
      caps.reachable ? 'info' : 'warning',
      caps.reachable ? 'PROBE_OK' : 'PROBE_UNREACHABLE',
      caps.reachable
        ? `LightNVR respondendo (versão: ${caps.version}).`
        : 'Servidor LightNVR inacessível na sondagem inicial.'
    );

    return caps;
  }

  async login(serverId: string, username: string, password: string): Promise<SessionState> {
    if (!username.trim() || !password) {
      throw new LightNVRError('Informe usuário e senha.', 'INVALID_CREDENTIALS', undefined, false);
    }

    const payload = await this.request<Record<string, unknown>>(
      '/api/auth/login',
      {
        method: 'POST',
        body: JSON.stringify({ username: username.trim(), password }),
      },
      false
    );

    const token =
      typeof payload?.token === 'string'
        ? payload.token
        : typeof payload?.access_token === 'string'
          ? payload.access_token
          : undefined;

    const rawRole = String(payload?.role ?? (payload?.user as Record<string, unknown> | undefined)?.role ?? 'viewer').toLowerCase();
    const role: UserRole = rawRole.includes('admin')
      ? 'admin'
      : rawRole.includes('oper')
        ? 'operator'
        : 'viewer';

    this.log('auth', 'info', 'LOGIN_OK', `Sessão iniciada para "${username.trim()}" (perfil: ${role}).`);

    return {
      serverId,
      username: username.trim(),
      role,
      token,
      authMethod: token ? 'bearer' : 'cookie',
      expiresAt: typeof payload?.expires_at === 'string' ? payload.expires_at : undefined,
      authenticatedAt: new Date().toISOString(),
    };
  }

  async logout(): Promise<void> {
    try {
      await this.request('/api/auth/logout', { method: 'POST' }, false);
      this.log('auth', 'info', 'LOGOUT_OK', 'Sessão encerrada no servidor LightNVR.');
    } catch {
      this.log('auth', 'warning', 'LOGOUT_LOCAL_ONLY', 'Sessão removida localmente.');
    }
  }

  async verifySession(): Promise<{ valid: boolean; mustChangePassword?: boolean }> {
    const raw = await this.request<Record<string, unknown>>('/api/auth/verify', {}, false);
    return {
      valid: true,
      mustChangePassword: Boolean(raw?.must_change_password),
    };
  }

  async getSystemStatus(): Promise<Record<string, unknown>> {
    return this.request<Record<string, unknown>>('/api/system/status');
  }

  async getStreams(): Promise<CameraStream[]> {
    const raw = await this.request<unknown>('/api/streams');
    const items = Array.isArray(raw)
      ? raw
      : Array.isArray((raw as Record<string, unknown>)?.streams)
        ? ((raw as Record<string, unknown>).streams as unknown[])
        : [];

    return items.map((item, idx) => normalizeStream(item as Record<string, unknown>, idx));
  }

  async getStreamRecordingStatus(streamName: string): Promise<{ recording: boolean; raw?: Record<string, unknown> }> {
    const encoded = encodeURIComponent(streamName);
    const raw = await this.request<Record<string, unknown>>(`/api/streams/${encoded}/recording`);
    return {
      recording: Boolean(raw?.recording ?? raw?.active ?? raw?.record),
      raw,
    };
  }

  async getRecordingDetail(recordingId: string): Promise<RecordingItem> {
    const encoded = encodeURIComponent(recordingId);
    const raw = await this.request<Record<string, unknown>>(`/api/recordings/${encoded}`);
    const rec = normalizeRecording(raw, 0);
    return {
      ...rec,
      playUrl: this.getRecordingPlayUrl(rec.id),
    };
  }

  async getRecordings(params?: { stream?: string; start?: string; end?: string; limit?: number }): Promise<RecordingItem[]> {
    const query = new URLSearchParams();
    if (params?.stream) query.set('stream', params.stream);
    if (params?.start) query.set('start', params.start);
    if (params?.end) query.set('end', params.end);
    if (params?.limit) query.set('limit', String(params.limit));

    const suffix = query.toString() ? `?${query.toString()}` : '';
    const raw = await this.request<unknown>(`/api/recordings${suffix}`);
    const items = Array.isArray(raw)
      ? raw
      : Array.isArray((raw as Record<string, unknown>)?.recordings)
        ? ((raw as Record<string, unknown>).recordings as unknown[])
        : [];

    return items.map((item, idx) => {
      const rec = normalizeRecording(item as Record<string, unknown>, idx);
      return {
        ...rec,
        playUrl: `${this.baseUrl}/api/recordings/play/${encodeURIComponent(rec.id)}`,
      };
    });
  }

  async getEvents(limit = 50): Promise<DetectionEvent[]> {
    const raw = await this.request<unknown>(`/api/detection/events?limit=${limit}`);
    const items = Array.isArray(raw)
      ? raw
      : Array.isArray((raw as Record<string, unknown>)?.events)
        ? ((raw as Record<string, unknown>).events as unknown[])
        : [];

    return items.map((item, idx) => normalizeEvent(item as Record<string, unknown>, idx));
  }

  async movePtz(streamName: string, direction: PtzDirection): Promise<void> {
    const encoded = encodeURIComponent(streamName);
    if (direction === 'home') {
      await this.request(`/api/streams/${encoded}/ptz/home`, { method: 'POST' });
      return;
    }
    await this.request(`/api/streams/${encoded}/ptz/move`, {
      method: 'POST',
      body: JSON.stringify({ direction }),
    });
  }

  getWebRtcUrl(streamName: string): string {
    return `${this.baseUrl}/go2rtc/api/webrtc?src=${encodeURIComponent(streamName)}`;
  }

  getMseWsUrl(streamName: string): string {
    const wsBase = this.baseUrl.replace(/^http/i, 'ws');
    return `${wsBase}/go2rtc/api/ws?src=${encodeURIComponent(streamName)}`;
  }

  getHlsUrl(streamName: string): string {
    return `${this.baseUrl}/hls/${encodeURIComponent(streamName)}.m3u8`;
  }

  getRecordingPlayUrl(recordingId: string): string {
    return `${this.baseUrl}/api/recordings/play/${encodeURIComponent(recordingId)}`;
  }
}

export function normalizeStream(raw: Record<string, unknown>, index: number): CameraStream {
  const name = String(raw.name ?? raw.id ?? `camera_${index + 1}`);
  const enabled = raw.enabled === undefined ? true : Boolean(raw.enabled && raw.enabled !== 0);
  const recording = Boolean(raw.record || raw.recording || raw.detection_based_recording);
  const online = raw.online === undefined ? enabled : Boolean(raw.online);

  return {
    id: String(raw.id ?? name),
    name,
    displayName: String(raw.display_name ?? raw.label ?? name),
    manufacturer: typeof raw.manufacturer === 'string' ? raw.manufacturer : undefined,
    model: typeof raw.model === 'string' ? raw.model : undefined,
    enabled,
    recording,
    online,
    width: Number(raw.width) || 1920,
    height: Number(raw.height) || 1080,
    fps: Number(raw.fps) || 15,
    codec: String(raw.codec ?? 'h264').toLowerCase(),
    audioCodec: typeof raw.audio_codec === 'string' ? raw.audio_codec : undefined,
    hasSubstream: Boolean(raw.substream_url || raw.substream_name || raw.has_substream),
    substreamName: typeof raw.substream_name === 'string' ? raw.substream_name : undefined,
    hasPtz: Boolean(raw.ptz_enabled || raw.has_ptz),
    hasAudio: Boolean(raw.audio_enabled || raw.has_audio),
    group: typeof raw.group === 'string' ? raw.group : undefined,
  };
}

export function normalizeRecording(raw: Record<string, unknown>, index: number): RecordingItem {
  const id = String(raw.id ?? `rec_${index + 1}`);
  const streamName = String(raw.stream_name ?? raw.stream ?? 'camera');
  const startTime = typeof raw.start_time === 'string' ? raw.start_time : new Date().toISOString();
  const durationSec = Number(raw.duration ?? raw.duration_sec) || 60;
  const endTime =
    typeof raw.end_time === 'string'
      ? raw.end_time
      : new Date(new Date(startTime).getTime() + durationSec * 1000).toISOString();

  const rawTrigger = String(raw.trigger_type ?? raw.type ?? 'continuous').toLowerCase();
  const triggerType: RecordingItem['triggerType'] = rawTrigger.includes('object')
    ? 'object'
    : rawTrigger.includes('motion')
      ? 'motion'
      : rawTrigger.includes('manual')
        ? 'manual'
        : 'continuous';

  return {
    id,
    streamName,
    cameraLabel: String(raw.camera_label ?? raw.stream_name ?? streamName),
    startTime,
    endTime,
    durationSec,
    sizeBytes: Number(raw.size_bytes ?? raw.size) || 0,
    codec: String(raw.codec ?? 'h264').toLowerCase(),
    resolution: typeof raw.resolution === 'string' ? raw.resolution : undefined,
    triggerType,
  };
}

export function normalizeEvent(raw: Record<string, unknown>, index: number): DetectionEvent {
  const rawType = String(raw.type ?? raw.label ?? 'motion').toLowerCase();
  const type: DetectionEvent['type'] = rawType.includes('person')
    ? 'person'
    : rawType.includes('vehicle') || rawType.includes('car')
      ? 'vehicle'
      : rawType.includes('pet') || rawType.includes('dog')
        ? 'pet'
        : rawType.includes('system')
          ? 'system'
          : 'motion';

  return {
    id: String(raw.id ?? `evt_${index + 1}`),
    streamName: String(raw.stream_name ?? raw.stream ?? 'camera'),
    cameraLabel: String(raw.camera_label ?? raw.stream_name ?? 'Câmera'),
    timestamp: typeof raw.timestamp === 'string' ? raw.timestamp : new Date().toISOString(),
    type,
    confidence: typeof raw.confidence === 'number' ? raw.confidence : undefined,
    durationSec: typeof raw.duration_sec === 'number' ? raw.duration_sec : undefined,
    recordingId: typeof raw.recording_id === 'string' ? raw.recording_id : undefined,
  };
}
