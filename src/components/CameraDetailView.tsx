import { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Camera,
  ChevronLeft,
  Home,
  Star,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { LightNVRClient, type PtzDirection } from '../packages/lightnvr-sdk/client';
import type { StreamProtocol } from '../packages/lightnvr-sdk/types';
import { LiveStreamPlayer, type PlayerStatus } from '../packages/streaming/LiveStreamPlayer';
import { useOctoCamStore } from '../store/useOctoCamStore';

export function CameraDetailView() {
  const {
    cameras,
    selectedCameraId,
    profiles,
    activeServerId,
    session,
    favorites,
    serverCapabilities,
    closeCamera,
    toggleFavorite,
    addDiagnostic,
  } = useOctoCamStore();

  const camera = cameras.find((c) => c.id === selectedCameraId);
  const activeServer = profiles.find((p) => p.id === activeServerId);
  const isDemo = activeServer?.mode === 'demo';

  const mediaRef = useRef<HTMLVideoElement | HTMLCanvasElement | null>(null);
  const [muted, setMuted] = useState(true);
  const [forcedProtocol, setForcedProtocol] = useState<StreamProtocol | undefined>(undefined);
  const [status, setStatus] = useState<PlayerStatus>('connecting');
  const [activeProto, setActiveProto] = useState<StreamProtocol>('webrtc');
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (!camera?.hasAudio) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditing =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable;
      if (isEditing || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === 'm' || e.key === 'M') {
        setMuted((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [camera?.hasAudio]);

  if (!camera) {
    return (
      <div className="p-8 text-center space-y-3">
        <p className="text-sm text-slate-500">Câmera não encontrada.</p>
        <button
          type="button"
          onClick={closeCamera}
          className="min-h-[44px] px-4 rounded-md bg-[#2563EB] text-white text-sm font-medium cursor-pointer"
        >
          Voltar ao mosaico
        </button>
      </div>
    );
  }

  const isFav = favorites.some(
    (f) => f.serverId === activeServerId && f.username === session?.username && f.cameraId === camera.id
  );
  const canPtz = camera.hasPtz && (serverCapabilities?.ptz ?? false) && session?.role !== 'viewer';

  const showToast = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => setFeedback(null), 2600);
  };

  const handlePtz = async (direction: PtzDirection) => {
    if (!canPtz || !activeServer) return;
    if (isDemo) {
      showToast(`Comando PTZ (${direction}) registrado em demonstração.`);
      return;
    }
    try {
      const client = new LightNVRClient({
        baseUrl: activeServer.url,
        getToken: () => session?.token,
        onLog: (entry) => addDiagnostic(entry.category, entry.level, entry.code, entry.message),
      });
      await client.movePtz(camera.name, direction);
      showToast(`PTZ: ${direction}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Falha ao enviar comando PTZ.');
    }
  };

  const handleSnapshot = () => {
    const el = mediaRef.current;
    if (!el) return;
    try {
      const canvas = document.createElement('canvas');
      if (el instanceof HTMLCanvasElement) {
        canvas.width = el.width;
        canvas.height = el.height;
        canvas.getContext('2d')?.drawImage(el, 0, 0);
      } else {
        canvas.width = el.videoWidth || 1280;
        canvas.height = el.videoHeight || 720;
        canvas.getContext('2d')?.drawImage(el, 0, 0, canvas.width, canvas.height);
      }
      const link = document.createElement('a');
      link.download = `octocam-${camera.name}-${Date.now()}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
      showToast('Captura salva localmente.');
    } catch {
      showToast('Navegador bloqueou captura de quadro por CORS.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={closeCamera}
            data-tv-focusable="true"
            className="min-h-[42px] inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#172235] px-3 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-[#1E2D45] cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            <span>Voltar ao mosaico</span>
          </button>
          <div className="min-w-0">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white truncate">
              {camera.displayName}
            </h2>
            <p className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
              {camera.manufacturer ? `${camera.manufacturer} · ` : ''}
              {camera.model ? `${camera.model} · ` : ''}
              {camera.width}×{camera.height} · {camera.fps} fps · {camera.codec.toUpperCase()}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => toggleFavorite(camera.id)}
            data-tv-focusable="true"
            className={`min-h-[42px] inline-flex items-center gap-1.5 rounded-md border px-3 text-xs font-medium cursor-pointer ${
              isFav
                ? 'border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-300'
                : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#172235] text-slate-700 dark:text-slate-200'
            }`}
          >
            <Star className={`w-4 h-4 ${isFav ? 'fill-current' : ''}`} aria-hidden="true" />
            <span>{isFav ? 'Favorita' : 'Favoritar'}</span>
          </button>
          {camera.hasAudio && (
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              data-tv-focusable="true"
              className="min-h-[42px] inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#172235] px-3 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              <span>{muted ? 'Ativar áudio' : 'Silenciar'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={handleSnapshot}
            data-tv-focusable="true"
            className="min-h-[42px] inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#172235] px-3 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <Camera className="w-4 h-4" aria-hidden="true" />
            <span>Capturar</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Player principal */}
        <div className="xl:col-span-9 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800 bg-[#070C16]">
          <div className="aspect-video w-full">
            <LiveStreamPlayer
              camera={camera}
              quality="high"
              isFullscreen
              muted={muted}
              forcedProtocol={forcedProtocol}
              onStatusChange={(s, p) => {
                setStatus(s);
                setActiveProto(p);
              }}
              onVideoElement={(el) => {
                mediaRef.current = el;
              }}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 bg-white dark:bg-[#172235] border-t border-slate-200 dark:border-slate-800/80 text-xs">
            <div className="flex items-center gap-3 font-mono tabular-nums text-slate-600 dark:text-slate-300">
              <span>Estado: <strong className="text-slate-900 dark:text-white">{status === 'playing' ? 'Ao vivo' : status}</strong></span>
              <span aria-hidden="true">·</span>
              <span>Protocolo: <strong className="text-slate-900 dark:text-white">{activeProto.toUpperCase()}</strong></span>
              {camera.recording && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-rose-600 dark:text-rose-400 font-medium">Gravando no NVR</span>
                </>
              )}
            </div>
            <div className="flex items-center gap-1">
              {(['webrtc', 'mse', 'hls'] as StreamProtocol[]).map((proto) => (
                <button
                  key={proto}
                  type="button"
                  onClick={() => setForcedProtocol(forcedProtocol === proto ? undefined : proto)}
                  className={`min-h-[34px] px-2.5 rounded text-[11px] font-mono font-medium cursor-pointer transition-colors ${
                    (forcedProtocol ?? activeProto) === proto
                      ? 'bg-[#2563EB] text-white'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1E2D45]'
                  }`}
                >
                  {proto.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Painel lateral: PTZ e especificações */}
        <div className="xl:col-span-3 space-y-4">
          {feedback && (
            <div role="status" className="rounded-md border border-[#2563EB]/40 bg-[#2563EB]/10 px-3.5 py-2.5 text-xs text-slate-800 dark:text-blue-200">
              {feedback}
            </div>
          )}

          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#172235] p-5 space-y-4">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Controle PTZ
            </h3>
            {canPtz ? (
              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-2 max-w-[196px] mx-auto">
                  <div />
                  <button
                    type="button"
                    onClick={() => handlePtz('up')}
                    data-tv-focusable="true"
                    className="min-h-[44px] flex items-center justify-center rounded-md border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-[#1E2D45] cursor-pointer"
                    aria-label="Mover para cima"
                  >
                    <ArrowUp className="w-4 h-4" />
                  </button>
                  <div />
                  <button
                    type="button"
                    onClick={() => handlePtz('left')}
                    data-tv-focusable="true"
                    className="min-h-[44px] flex items-center justify-center rounded-md border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-[#1E2D45] cursor-pointer"
                    aria-label="Mover para esquerda"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePtz('home')}
                    data-tv-focusable="true"
                    className="min-h-[44px] flex items-center justify-center rounded-md border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-[#1E2D45] cursor-pointer"
                    aria-label="Posição inicial"
                  >
                    <Home className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePtz('right')}
                    data-tv-focusable="true"
                    className="min-h-[44px] flex items-center justify-center rounded-md border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-[#1E2D45] cursor-pointer"
                    aria-label="Mover para direita"
                  >
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <div />
                  <button
                    type="button"
                    onClick={() => handlePtz('down')}
                    data-tv-focusable="true"
                    className="min-h-[44px] flex items-center justify-center rounded-md border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-[#1E2D45] cursor-pointer"
                    aria-label="Mover para baixo"
                  >
                    <ArrowDown className="w-4 h-4" />
                  </button>
                  <div />
                </div>
                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-200 dark:border-slate-800/80">
                  <button
                    type="button"
                    onClick={() => handlePtz('zoom_out')}
                    data-tv-focusable="true"
                    className="min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-md border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-[#1E2D45] cursor-pointer"
                  >
                    <ZoomOut className="w-4 h-4" aria-hidden="true" />
                    <span>Zoom -</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePtz('zoom_in')}
                    data-tv-focusable="true"
                    className="min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-md border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-100 dark:hover:bg-[#1E2D45] cursor-pointer"
                  >
                    <ZoomIn className="w-4 h-4" aria-hidden="true" />
                    <span>Zoom +</span>
                  </button>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                Indisponível para esta câmera ou perfil de acesso no LightNVR.
              </p>
            )}
          </div>

          <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#172235] p-5 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Detalhes técnicos
            </h3>
            <dl className="divide-y divide-slate-200 dark:divide-slate-800/70 text-xs">
              <div className="py-2 flex justify-between gap-3">
                <dt className="text-slate-500 dark:text-slate-400">Identificador</dt>
                <dd className="font-mono text-slate-900 dark:text-slate-100">{camera.name}</dd>
              </div>
              <div className="py-2 flex justify-between gap-3">
                <dt className="text-slate-500 dark:text-slate-400">Codec vídeo</dt>
                <dd className="font-mono text-slate-900 dark:text-slate-100 uppercase">{camera.codec}</dd>
              </div>
              <div className="py-2 flex justify-between gap-3">
                <dt className="text-slate-500 dark:text-slate-400">Substream</dt>
                <dd className="text-slate-900 dark:text-slate-100">
                  {camera.hasSubstream ? 'Disponível' : 'Não detectado'}
                </dd>
              </div>
              <div className="py-2 flex justify-between gap-3">
                <dt className="text-slate-500 dark:text-slate-400">Áudio</dt>
                <dd className="text-slate-900 dark:text-slate-100">
                  {camera.hasAudio ? (camera.audioCodec?.toUpperCase() ?? 'Suportado') : 'Desabilitado'}
                </dd>
              </div>
              <div className="py-2 flex justify-between gap-3">
                <dt className="text-slate-500 dark:text-slate-400">Grupo</dt>
                <dd className="text-slate-900 dark:text-slate-100">{camera.group ?? 'Sem grupo'}</dd>
              </div>
            </dl>
          </div>
        </div>
      </div>
    </div>
  );
}
