export type StreamProtocol = 'webrtc' | 'mse' | 'hls';
export type StreamQuality = 'auto' | 'eco' | 'high';
export type MosaicLayout = 1 | 2 | 4 | 6 | 9 | 16;
export type UserRole = 'admin' | 'operator' | 'viewer';

export interface ServerProfile {
  id: string;
  name: string;
  url: string;
  remoteUrl?: string;
  allowInsecureHttp: boolean;
  detectedVersion?: string;
  mode: 'live' | 'demo';
  createdAt: string;
  lastConnectedAt?: string;
}

export interface SessionState {
  serverId: string;
  username: string;
  role: UserRole;
  /** Mantido exclusivamente em memória (nunca persistido em localStorage/sessionStorage). */
  token?: string;
  authMethod: 'cookie' | 'bearer' | 'demo' | 'none';
  expiresAt?: string;
  authenticatedAt: string;
}

export interface CameraStream {
  id: string;
  name: string;
  displayName: string;
  manufacturer?: string;
  model?: string;
  enabled: boolean;
  recording: boolean;
  online: boolean;
  width: number;
  height: number;
  fps: number;
  codec: 'h264' | 'h265' | 'mjpeg' | string;
  audioCodec?: string;
  hasSubstream: boolean;
  substreamName?: string;
  hasPtz: boolean;
  hasAudio: boolean;
  group?: string;
  demoScene?: 'gate' | 'garage' | 'garden' | 'corridor' | 'porch' | 'street';
  lastError?: string;
}

export interface RecordingItem {
  id: string;
  streamName: string;
  cameraLabel: string;
  startTime: string; // ISO
  endTime: string;   // ISO
  durationSec: number;
  sizeBytes: number;
  codec: string;
  resolution?: string;
  triggerType: 'continuous' | 'motion' | 'object' | 'manual';
  playUrl?: string;
}

export interface DetectionEvent {
  id: string;
  streamName: string;
  cameraLabel: string;
  timestamp: string;
  type: 'motion' | 'person' | 'vehicle' | 'pet' | 'system';
  confidence?: number;
  durationSec?: number;
  recordingId?: string;
}

export interface ServerCapabilities {
  checkedAt: string;
  version: string;
  reachable: boolean;
  authVerify: boolean;
  logout: boolean;
  streams: boolean;
  recordings: boolean;
  recordingExport: boolean;
  webrtc: boolean;
  mse: boolean;
  hls: boolean;
  events: boolean;
  ptz: boolean;
  systemInfo: boolean;
  notes: string[];
}

export interface ClientCapabilities {
  hasWebRTC: boolean;
  hasMSE: boolean;
  hasNativeHLS: boolean;
  supportsH264: boolean;
  supportsH265: boolean;
  recommendedProtocol: StreamProtocol;
  maxRecommendedMosaic: MosaicLayout;
  cpuCores: number;
  isTouchDevice: boolean;
}

export type DiagnosticCategory = 'auth' | 'network' | 'stream' | 'recording' | 'capability' | 'security';
export type DiagnosticLevel = 'info' | 'warning' | 'error';

export interface DiagnosticEntry {
  id: string;
  timestamp: string;
  serverId?: string;
  category: DiagnosticCategory;
  level: DiagnosticLevel;
  code: string;
  message: string;
}

export interface FavoriteItem {
  serverId: string;
  username: string;
  cameraId: string;
  position: number;
  group: string;
}

export interface UserPreferences {
  theme: 'dark' | 'light';
  quality: StreamQuality;
  defaultLayout: MosaicLayout;
  rotationIntervalSec: number;
  rotationEnabled: boolean;
  tvMode: boolean;
  language: 'pt-BR';
  preferredProtocol: StreamProtocol | 'auto';
}

export class LightNVRError extends Error {
  readonly code: string;
  readonly status?: number;
  readonly recoverable: boolean;

  constructor(message: string, code: string, status?: number, recoverable = false) {
    super(message);
    this.name = 'LightNVRError';
    this.code = code;
    this.status = status;
    this.recoverable = recoverable;
  }
}
