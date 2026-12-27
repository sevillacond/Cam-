import type {
  CameraStream,
  DetectionEvent,
  RecordingItem,
  ServerCapabilities,
  ServerProfile,
} from './types';

/**
 * Fixtures exclusivamente para o Modo Demonstração Local e testes unitários.
 * Nunca são misturadas com sessões reais do LightNVR.
 */
export const DEMO_SERVER_PROFILE: ServerProfile = {
  id: 'demo-local-debian',
  name: 'Demonstração Local (Debian NVR)',
  url: 'https://demo.octocam.local',
  allowInsecureHttp: false,
  detectedVersion: 'Demo / Simulação de UI',
  mode: 'demo',
  createdAt: '2026-12-26T10:00:00.000Z',
  lastConnectedAt: new Date().toISOString(),
};

export const DEMO_CAPABILITIES: ServerCapabilities = {
  checkedAt: new Date().toISOString(),
  version: 'Simulação local (sem NVR real)',
  reachable: true,
  authVerify: true,
  logout: true,
  streams: true,
  recordings: true,
  recordingExport: true,
  webrtc: true,
  mse: true,
  hls: true,
  events: true,
  ptz: true,
  systemInfo: true,
  notes: [
    'Ambiente de demonstração local ativo. Nenhuma imagem real é transmitida.',
    'Para conectar ao seu LightNVR no Debian, cadastre o perfil em Servidores.',
  ],
};

export const DEMO_CAMERAS: CameraStream[] = [
  {
    id: 'portao_principal',
    name: 'portao_principal',
    displayName: 'Portão Principal',
    manufacturer: 'Hikvision',
    model: 'DS-2CD1023G0E-I',
    enabled: true,
    recording: true,
    online: true,
    width: 1920,
    height: 1080,
    fps: 15,
    codec: 'h264',
    audioCodec: 'pcmu',
    hasSubstream: true,
    substreamName: 'portao_principal_sub',
    hasPtz: true,
    hasAudio: true,
    group: 'Acesso',
    demoScene: 'gate',
  },
  {
    id: 'garagem_coberta',
    name: 'garagem_coberta',
    displayName: 'Garagem Coberta',
    manufacturer: 'Intelbras Mibo',
    model: 'iM4 C',
    enabled: true,
    recording: true,
    online: true,
    width: 1920,
    height: 1080,
    fps: 20,
    codec: 'h264',
    audioCodec: 'aac',
    hasSubstream: true,
    substreamName: 'garagem_coberta_sub',
    hasPtz: false,
    hasAudio: true,
    group: 'Garagem',
    demoScene: 'garage',
  },
  {
    id: 'quintal_jardim',
    name: 'quintal_jardim',
    displayName: 'Quintal e Jardim',
    manufacturer: 'Hikvision',
    model: 'DS-2CD1143G0-I',
    enabled: true,
    recording: true,
    online: true,
    width: 2560,
    height: 1440,
    fps: 15,
    codec: 'h265',
    hasSubstream: true,
    substreamName: 'quintal_jardim_sub',
    hasPtz: false,
    hasAudio: false,
    group: 'Externas',
    demoScene: 'garden',
  },
  {
    id: 'corredor_lateral',
    name: 'corredor_lateral',
    displayName: 'Corredor Lateral',
    manufacturer: 'Intelbras Mibo',
    model: 'iM5 SC',
    enabled: true,
    recording: true,
    online: true,
    width: 1920,
    height: 1080,
    fps: 15,
    codec: 'h264',
    hasSubstream: true,
    substreamName: 'corredor_lateral_sub',
    hasPtz: false,
    hasAudio: true,
    group: 'Externas',
    demoScene: 'corridor',
  },
  {
    id: 'varanda_entrada',
    name: 'varanda_entrada',
    displayName: 'Varanda de Entrada',
    manufacturer: 'Hikvision',
    model: 'DS-2CD1023G0E-I',
    enabled: true,
    recording: true,
    online: true,
    width: 1920,
    height: 1080,
    fps: 15,
    codec: 'h264',
    hasSubstream: true,
    substreamName: 'varanda_entrada_sub',
    hasPtz: false,
    hasAudio: false,
    group: 'Acesso',
    demoScene: 'porch',
  },
  {
    id: 'rua_calcada',
    name: 'rua_calcada',
    displayName: 'Rua e Calçada',
    manufacturer: 'Intelbras Mibo',
    model: 'iM7 Full Color',
    enabled: true,
    recording: false,
    online: false,
    width: 1920,
    height: 1080,
    fps: 15,
    codec: 'h264',
    hasSubstream: true,
    hasPtz: true,
    hasAudio: true,
    group: 'Externas',
    demoScene: 'street',
    lastError: 'Falha transitória de rede RTSP (simulada para teste de recuperação).',
  },
];

export function buildDemoRecordings(): RecordingItem[] {
  const base = new Date();
  base.setHours(0, 0, 0, 0);
  const at = (hours: number, mins: number) => {
    const d = new Date(base.getTime());
    d.setHours(hours, mins, 0, 0);
    return d.toISOString();
  };
  const end = (iso: string, durationSec: number) =>
    new Date(new Date(iso).getTime() + durationSec * 1000).toISOString();

  const specs: Array<{
    id: string;
    streamName: string;
    label: string;
    h: number;
    m: number;
    dur: number;
    sizeMb: number;
    codec: string;
    res: string;
    trigger: RecordingItem['triggerType'];
  }> = [
    { id: 'rec_demo_01', streamName: 'portao_principal', label: 'Portão Principal', h: 0, m: 30, dur: 1800, sizeMb: 280, codec: 'h264', res: '1920×1080', trigger: 'continuous' },
    { id: 'rec_demo_02', streamName: 'portao_principal', label: 'Portão Principal', h: 2, m: 15, dur: 900, sizeMb: 145, codec: 'h264', res: '1920×1080', trigger: 'motion' },
    { id: 'rec_demo_03', streamName: 'portao_principal', label: 'Portão Principal', h: 6, m: 45, dur: 1200, sizeMb: 196, codec: 'h264', res: '1920×1080', trigger: 'object' },
    { id: 'rec_demo_04', streamName: 'portao_principal', label: 'Portão Principal', h: 8, m: 10, dur: 2400, sizeMb: 390, codec: 'h264', res: '1920×1080', trigger: 'continuous' },
    { id: 'rec_demo_05', streamName: 'portao_principal', label: 'Portão Principal', h: 11, m: 20, dur: 600, sizeMb: 98, codec: 'h264', res: '1920×1080', trigger: 'object' },
    { id: 'rec_demo_06', streamName: 'garagem_coberta', label: 'Garagem Coberta', h: 1, m: 0, dur: 2700, sizeMb: 410, codec: 'h264', res: '1920×1080', trigger: 'continuous' },
    { id: 'rec_demo_07', streamName: 'garagem_coberta', label: 'Garagem Coberta', h: 7, m: 20, dur: 900, sizeMb: 162, codec: 'h264', res: '1920×1080', trigger: 'object' },
    { id: 'rec_demo_08', streamName: 'garagem_coberta', label: 'Garagem Coberta', h: 10, m: 5, dur: 1500, sizeMb: 240, codec: 'h264', res: '1920×1080', trigger: 'motion' },
    { id: 'rec_demo_09', streamName: 'quintal_jardim', label: 'Quintal e Jardim', h: 5, m: 30, dur: 1800, sizeMb: 320, codec: 'h265', res: '2560×1440', trigger: 'continuous' },
    { id: 'rec_demo_10', streamName: 'quintal_jardim', label: 'Quintal e Jardim', h: 9, m: 40, dur: 480, sizeMb: 86, codec: 'h265', res: '2560×1440', trigger: 'motion' },
    { id: 'rec_demo_11', streamName: 'corredor_lateral', label: 'Corredor Lateral', h: 3, m: 50, dur: 420, sizeMb: 68, codec: 'h264', res: '1920×1080', trigger: 'motion' },
    { id: 'rec_demo_12', streamName: 'varanda_entrada', label: 'Varanda de Entrada', h: 12, m: 0, dur: 960, sizeMb: 154, codec: 'h264', res: '1920×1080', trigger: 'object' },
  ];

  return specs.map((s) => {
    const startTime = at(s.h, s.m);
    return {
      id: s.id,
      streamName: s.streamName,
      cameraLabel: s.label,
      startTime,
      endTime: end(startTime, s.dur),
      durationSec: s.dur,
      sizeBytes: s.sizeMb * 1024 * 1024,
      codec: s.codec,
      resolution: s.res,
      triggerType: s.trigger,
    };
  });
}

export function buildDemoEvents(): DetectionEvent[] {
  const now = Date.now();
  const ago = (mins: number) => new Date(now - mins * 60_000).toISOString();

  return [
    { id: 'evt_01', streamName: 'portao_principal', cameraLabel: 'Portão Principal', timestamp: ago(8), type: 'person', confidence: 0.94, durationSec: 12, recordingId: 'rec_demo_05' },
    { id: 'evt_02', streamName: 'garagem_coberta', cameraLabel: 'Garagem Coberta', timestamp: ago(24), type: 'vehicle', confidence: 0.91, durationSec: 28, recordingId: 'rec_demo_07' },
    { id: 'evt_03', streamName: 'quintal_jardim', cameraLabel: 'Quintal e Jardim', timestamp: ago(51), type: 'motion', confidence: 0.82, durationSec: 9, recordingId: 'rec_demo_10' },
    { id: 'evt_04', streamName: 'varanda_entrada', cameraLabel: 'Varanda de Entrada', timestamp: ago(79), type: 'person', confidence: 0.89, durationSec: 16, recordingId: 'rec_demo_12' },
    { id: 'evt_05', streamName: 'corredor_lateral', cameraLabel: 'Corredor Lateral', timestamp: ago(132), type: 'pet', confidence: 0.78, durationSec: 7, recordingId: 'rec_demo_11' },
    { id: 'evt_06', streamName: 'rua_calcada', cameraLabel: 'Rua e Calçada', timestamp: ago(185), type: 'system', durationSec: 0 },
  ];
}
