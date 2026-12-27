import type {
  DiagnosticEntry,
  FavoriteItem,
  ServerProfile,
  UserPreferences,
} from '../lightnvr-sdk/types';
import { sanitizeMessage } from '../lightnvr-sdk/urlValidator';

const KEYS = {
  profiles: 'octocam:profiles:v1',
  preferences: 'octocam:preferences:v1',
  favorites: 'octocam:favorites:v1',
  diagnostics: 'octocam:diagnostics:v1',
} as const;

export const DEFAULT_PREFERENCES: UserPreferences = {
  theme: 'dark',
  quality: 'auto',
  defaultLayout: 4,
  rotationIntervalSec: 15,
  rotationEnabled: false,
  tvMode: false,
  language: 'pt-BR',
  preferredProtocol: 'auto',
};

function safeRead<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite(key: string, value: unknown): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Armazenamento cheio ou indisponível (modo privado)
  }
}

/**
 * Nunca persiste senhas, tokens ou credenciais embutidas na URL (PRD §11).
 * A sessão ativa reside apenas em memória no Zustand store.
 */
export function loadProfiles(): ServerProfile[] {
  return safeRead<ServerProfile[]>(KEYS.profiles, []);
}

export function saveProfiles(profiles: ServerProfile[]): void {
  const sanitized = profiles.map((p) => ({
    ...p,
    url: p.url.replace(/(https?:\/\/)([^:@/\s]+:[^@/\s]+@)/i, '$1'),
    remoteUrl: p.remoteUrl ? p.remoteUrl.replace(/(https?:\/\/)([^:@/\s]+:[^@/\s]+@)/i, '$1') : undefined,
  }));
  safeWrite(KEYS.profiles, sanitized);
}

export function loadPreferences(): UserPreferences {
  return { ...DEFAULT_PREFERENCES, ...safeRead<Partial<UserPreferences>>(KEYS.preferences, {}) };
}

export function savePreferences(prefs: UserPreferences): void {
  safeWrite(KEYS.preferences, prefs);
}

export function loadFavorites(): FavoriteItem[] {
  return safeRead<FavoriteItem[]>(KEYS.favorites, []);
}

export function saveFavorites(favorites: FavoriteItem[]): void {
  safeWrite(KEYS.favorites, favorites);
}

export function loadDiagnostics(): DiagnosticEntry[] {
  return safeRead<DiagnosticEntry[]>(KEYS.diagnostics, []);
}

export function saveDiagnostics(entries: DiagnosticEntry[]): void {
  const trimmed = entries.slice(0, 120).map((e) => ({
    ...e,
    message: sanitizeMessage(e.message),
  }));
  safeWrite(KEYS.diagnostics, trimmed);
}

export function clearServerLocalData(serverId: string): void {
  const favorites = loadFavorites().filter((f) => f.serverId !== serverId);
  saveFavorites(favorites);
  const diagnostics = loadDiagnostics().filter((d) => d.serverId !== serverId);
  saveDiagnostics(diagnostics);
}

export interface OctoCamBackupPayload {
  schemaVersion: 1;
  exportedAt: string;
  profiles: ServerProfile[];
  preferences: UserPreferences;
  favorites: FavoriteItem[];
}

export function buildConfigBackup(
  profiles: ServerProfile[],
  preferences: UserPreferences,
  favorites: FavoriteItem[]
): OctoCamBackupPayload {
  return {
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    profiles: profiles
      .filter((p) => p.mode === 'live')
      .map((p) => ({
        id: p.id,
        name: p.name,
        url: p.url.replace(/(https?:\/\/)([^:@/\s]+:[^@/\s]+@)/i, '$1'),
        remoteUrl: p.remoteUrl ? p.remoteUrl.replace(/(https?:\/\/)([^:@/\s]+:[^@/\s]+@)/i, '$1') : undefined,
        allowInsecureHttp: Boolean(p.allowInsecureHttp),
        detectedVersion: p.detectedVersion,
        mode: 'live' as const,
        createdAt: p.createdAt,
      })),
    preferences,
    favorites,
  };
}

export function parseConfigBackup(
  rawJson: string,
  validateUrlFn: (u: string) => { valid: boolean; normalizedUrl: string; isInsecureHttp: boolean }
): { ok: true; data: OctoCamBackupPayload } | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: 'Arquivo JSON inválido.' };
  }
  if (!parsed || typeof parsed !== 'object') {
    return { ok: false, error: 'Formato de backup não reconhecido.' };
  }
  const obj = parsed as Record<string, unknown>;
  if (obj.schemaVersion !== 1 || !Array.isArray(obj.profiles)) {
    return { ok: false, error: 'Versão de backup incompatível ou sem lista de perfis.' };
  }

  const profiles: ServerProfile[] = [];
  for (const item of obj.profiles) {
    if (!item || typeof item !== 'object') continue;
    const p = item as Record<string, unknown>;
    if (typeof p.url !== 'string') continue;
    const check = validateUrlFn(p.url);
    if (!check.valid) continue;
    const remoteCheck = typeof p.remoteUrl === 'string' && p.remoteUrl.trim() ? validateUrlFn(p.remoteUrl) : null;
    profiles.push({
      id: typeof p.id === 'string' && p.id.trim() ? p.id.trim() : `srv_${Date.now()}_${profiles.length}`,
      name: typeof p.name === 'string' && p.name.trim() ? p.name.trim().slice(0, 80) : 'Servidor LightNVR',
      url: check.normalizedUrl,
      remoteUrl: remoteCheck?.valid ? remoteCheck.normalizedUrl : undefined,
      allowInsecureHttp: check.isInsecureHttp,
      detectedVersion: typeof p.detectedVersion === 'string' ? p.detectedVersion : undefined,
      mode: 'live',
      createdAt: typeof p.createdAt === 'string' ? p.createdAt : new Date().toISOString(),
    });
  }

  const rawPrefs = (obj.preferences && typeof obj.preferences === 'object' ? obj.preferences : {}) as Partial<UserPreferences>;
  const allowedLayouts = [1, 2, 4, 6, 9, 16];
  const preferences: UserPreferences = {
    theme: rawPrefs.theme === 'light' ? 'light' : 'dark',
    quality: rawPrefs.quality === 'eco' || rawPrefs.quality === 'high' ? rawPrefs.quality : 'auto',
    defaultLayout: allowedLayouts.includes(Number(rawPrefs.defaultLayout)) ? (Number(rawPrefs.defaultLayout) as UserPreferences['defaultLayout']) : 4,
    rotationIntervalSec: Math.max(5, Math.min(120, Number(rawPrefs.rotationIntervalSec) || 15)),
    rotationEnabled: Boolean(rawPrefs.rotationEnabled),
    tvMode: Boolean(rawPrefs.tvMode),
    language: 'pt-BR',
    preferredProtocol:
      rawPrefs.preferredProtocol === 'webrtc' || rawPrefs.preferredProtocol === 'mse' || rawPrefs.preferredProtocol === 'hls'
        ? rawPrefs.preferredProtocol
        : 'auto',
  };

  const favorites: FavoriteItem[] = Array.isArray(obj.favorites)
    ? obj.favorites
        .filter((f): f is FavoriteItem => Boolean(f && typeof f === 'object' && typeof (f as FavoriteItem).serverId === 'string' && typeof (f as FavoriteItem).cameraId === 'string'))
        .map((f, idx) => ({
          serverId: String(f.serverId),
          username: typeof f.username === 'string' ? f.username : 'operador',
          cameraId: String(f.cameraId),
          position: typeof f.position === 'number' ? f.position : idx,
          group: typeof f.group === 'string' ? f.group : 'Favoritas',
        }))
    : [];

  return {
    ok: true,
    data: {
      schemaVersion: 1,
      exportedAt: typeof obj.exportedAt === 'string' ? obj.exportedAt : new Date().toISOString(),
      profiles,
      preferences,
      favorites,
    },
  };
}

/** Neutraliza injeção de fórmulas em planilhas ao exportar CSV de metadados. */
export function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}
