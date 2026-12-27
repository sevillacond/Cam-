import { useEffect, useRef, useState } from 'react';
import Hls from 'hls.js';
import { AlertTriangle, RefreshCw, ShieldAlert, VideoOff } from 'lucide-react';
import { computeBackoffDelay, shouldRetryAttempt } from '../lightnvr-sdk/backoff';
import { selectPlaybackOrder } from '../lightnvr-sdk/capabilities';
import { LightNVRClient } from '../lightnvr-sdk/client';
import type {
  CameraStream,
  StreamProtocol,
  StreamQuality,
} from '../lightnvr-sdk/types';
import { useOctoCamStore } from '../../store/useOctoCamStore';
import { renderDemoCameraFrame } from './demoCanvasRenderer';
import { recordStreamReconnect, recordStreamStartup } from './metrics';

export type PlayerStatus = 'connecting' | 'playing' | 'reconnecting' | 'offline' | 'codec-error' | 'auth-error';

interface LiveStreamPlayerProps {
  camera: CameraStream;
  quality: StreamQuality;
  muted?: boolean;
  isFullscreen?: boolean;
  forcedProtocol?: StreamProtocol;
  onStatusChange?: (status: PlayerStatus, protocol: StreamProtocol) => void;
  onVideoElement?: (el: HTMLVideoElement | HTMLCanvasElement | null) => void;
}

export function LiveStreamPlayer({
  camera,
  quality,
  muted = true,
  isFullscreen = false,
  forcedProtocol,
  onStatusChange,
  onVideoElement,
}: LiveStreamPlayerProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const {
    profiles,
    activeServerId,
    session,
    serverCapabilities,
    clientCapabilities,
    preferences,
    addDiagnostic,
    logout,
  } = useOctoCamStore();

  const activeServer = profiles.find((p) => p.id === activeServerId) ?? null;
  const isDemo = activeServer?.mode === 'demo';

  const [status, setStatus] = useState<PlayerStatus>(camera.online ? 'connecting' : 'offline');
  const [activeProtocol, setActiveProtocol] = useState<StreamProtocol>(
    forcedProtocol ??
      (preferences.preferredProtocol !== 'auto'
        ? preferences.preferredProtocol
        : clientCapabilities.recommendedProtocol)
  );
  const [retryToken, setRetryToken] = useState(0);
  const [errorMessage, setErrorMessage] = useState<string | null>(camera.lastError ?? null);

  // Seleciona substream em mosaicos / modo econômico e stream principal em tela cheia (PRD §9)
  const useSubstream =
    camera.hasSubstream &&
    Boolean(camera.substreamName) &&
    (quality === 'eco' || (quality === 'auto' && !isFullscreen));
  const streamTarget = useSubstream && camera.substreamName ? camera.substreamName : camera.name;

  useEffect(() => {
    onStatusChange?.(status, activeProtocol);
  }, [status, activeProtocol, onStatusChange]);

  // Fluxo DEMO explícito (canvas local, zero rede externa)
  useEffect(() => {
    if (!isDemo) return;
    if (!camera.online) {
      setStatus('offline');
      setErrorMessage(camera.lastError ?? 'Câmera indisponível.');
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    onVideoElement?.(canvas);
    setActiveProtocol(forcedProtocol ?? clientCapabilities.recommendedProtocol);
    setStatus('connecting');

    const demoStartAt = performance.now();
    const startTimer = window.setTimeout(() => {
      setStatus('playing');
      setErrorMessage(null);
      recordStreamStartup(
        camera.id,
        camera.displayName,
        forcedProtocol ?? clientCapabilities.recommendedProtocol,
        performance.now() - demoStartAt
      );
    }, 280);

    let raf = 0;
    let lastDraw = 0;
    const start = performance.now();
    const targetIntervalMs = isFullscreen ? 66 : 140; // ~15fps fullscreen / ~7fps mosaico para baixo uso de CPU

    const draw = (now: number) => {
      if (now - lastDraw >= targetIntervalMs) {
        const rect = canvas.getBoundingClientRect();
        const w = Math.max(320, Math.round(rect.width));
        const h = Math.max(180, Math.round(rect.height));
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
        }
        renderDemoCameraFrame(ctx, w, h, camera, (now - start) / 1000);
        lastDraw = now;
      }
      raf = window.requestAnimationFrame(draw);
    };

    raf = window.requestAnimationFrame(draw);

    return () => {
      window.clearTimeout(startTimer);
      window.cancelAnimationFrame(raf);
      onVideoElement?.(null);
    };
  }, [isDemo, camera, isFullscreen, forcedProtocol, clientCapabilities.recommendedProtocol, retryToken, onVideoElement]);

  // Fluxo REAL conectado ao LightNVR (WebRTC -> MSE -> HLS com fallback e backoff exponencial)
  useEffect(() => {
    if (isDemo || !activeServer || !camera.online) {
      if (!isDemo && !camera.online) {
        setStatus('offline');
      }
      return;
    }

    const video = videoRef.current;
    if (!video) return;
    onVideoElement?.(video);

    let cancelled = false;
    let pc: RTCPeerConnection | null = null;
    let hls: Hls | null = null;
    let ws: WebSocket | null = null;
    let mediaSource: MediaSource | null = null;
    let mseObjectUrl: string | null = null;
    let retryTimer: number | null = null;
    let attempt = 0;

    const protocolOrder = forcedProtocol
      ? [forcedProtocol]
      : selectPlaybackOrder(preferences.preferredProtocol, clientCapabilities, {
          webrtc: serverCapabilities?.webrtc ?? true,
          mse: serverCapabilities?.mse ?? true,
          hls: serverCapabilities?.hls ?? true,
        });

    if (protocolOrder.length === 0) {
      setStatus('codec-error');
      setErrorMessage('Nenhum protocolo compatível disponível entre o dispositivo e o servidor LightNVR.');
      return;
    }

    const client = new LightNVRClient({
      baseUrl: activeServer.url,
      getToken: () => session?.token,
      onUnauthorized: () => {
        setStatus('auth-error');
        setErrorMessage('Sessão expirada. Faça login novamente.');
        logout();
      },
      onLog: (entry) => addDiagnostic(entry.category, entry.level, entry.code, entry.message),
    });

    const cleanupMedia = () => {
      if (retryTimer) {
        window.clearTimeout(retryTimer);
        retryTimer = null;
      }
      if (pc) {
        pc.close();
        pc = null;
      }
      if (ws) {
        ws.onopen = null;
        ws.onmessage = null;
        ws.onerror = null;
        ws.onclose = null;
        ws.close();
        ws = null;
      }
      if (mseObjectUrl) {
        URL.revokeObjectURL(mseObjectUrl);
        mseObjectUrl = null;
      }
      mediaSource = null;
      if (hls) {
        hls.destroy();
        hls = null;
      }
      video.srcObject = null;
      video.removeAttribute('src');
      video.load();
    };

    const scheduleReconnect = (idx: number, reason: string) => {
      if (cancelled) return;
      if (idx + 1 < protocolOrder.length) {
        startProtocol(idx + 1);
        return;
      }
      if (!shouldRetryAttempt(attempt)) {
        setStatus('offline');
        setErrorMessage(reason || 'Limite de tentativas de reconexão atingido.');
        return;
      }
      const delay = computeBackoffDelay(attempt);
      attempt += 1;
      recordStreamReconnect(camera.id, camera.displayName, protocolOrder[idx] ?? 'hls');
      setStatus('reconnecting');
      setErrorMessage(`${reason} Nova tentativa em ${Math.round(delay / 1000)} s.`);
      addDiagnostic('stream', 'warning', 'STREAM_RETRY', `${camera.displayName}: ${reason} (backoff ${delay} ms).`);
      retryTimer = window.setTimeout(() => startProtocol(0), delay);
    };

    const startProtocol = async (idx: number) => {
      if (cancelled) return;
      cleanupMedia();

      const attemptStartedAt = performance.now();
      const proto: StreamProtocol = protocolOrder[idx] ?? 'hls';
      setActiveProtocol(proto);
      setStatus(attempt > 0 ? 'reconnecting' : 'connecting');
      setErrorMessage(null);

      try {
        if (proto === 'webrtc') {
          pc = new RTCPeerConnection({ iceServers: [] });
          pc.addTransceiver('video', { direction: 'recvonly' });
          if (camera.hasAudio && !muted) {
            pc.addTransceiver('audio', { direction: 'recvonly' });
          }

          pc.ontrack = (event) => {
            if (cancelled) return;
            video.srcObject = event.streams[0];
            video.play().catch(() => {});
            setStatus('playing');
            recordStreamStartup(camera.id, camera.displayName, 'webrtc', performance.now() - attemptStartedAt);
            attempt = 0;
          };

          pc.onconnectionstatechange = () => {
            if (!pc || cancelled) return;
            if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected') {
              scheduleReconnect(idx, 'Conexão WebRTC interrompida.');
            }
          };

          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);

          const res = await fetch(client.getWebRtcUrl(streamTarget), {
            method: 'POST',
            headers: {
              'Content-Type': 'application/sdp',
              ...(session?.token ? { Authorization: `Bearer ${session.token}` } : {}),
            },
            credentials: 'include',
            body: offer.sdp,
          });

          if (res.status === 401 || res.status === 403) {
            setStatus('auth-error');
            setErrorMessage('Acesso negado ou sessão expirada para esta câmera.');
            return;
          }
          if (!res.ok) {
            throw new Error(`WebRTC indisponível (${res.status})`);
          }

          const answerSdp = await res.text();
          await pc.setRemoteDescription({ type: 'answer', sdp: answerSdp });
          return;
        }

        if (proto === 'mse' && clientCapabilities.hasMSE) {
          mediaSource = new MediaSource();
          mseObjectUrl = URL.createObjectURL(mediaSource);
          video.src = mseObjectUrl;

          mediaSource.addEventListener(
            'sourceopen',
            () => {
              if (cancelled || !mediaSource) return;
              const wsUrl = client.getMseWsUrl(streamTarget);
              ws = new WebSocket(wsUrl);
              ws.binaryType = 'arraybuffer';

              let sourceBuffer: SourceBuffer | null = null;
              const queue: ArrayBuffer[] = [];

              const flushQueue = () => {
                if (!sourceBuffer || sourceBuffer.updating || queue.length === 0) return;
                const chunk = queue.shift();
                if (!chunk) return;
                try {
                  sourceBuffer.appendBuffer(chunk);
                } catch {
                  scheduleReconnect(idx, 'Buffer MSE cheio ou codec não suportado.');
                }
              };

              ws.onopen = () => {
                const codecs = [
                  'avc1.640029',
                  'avc1.64002A',
                  'avc1.4D401F',
                  'avc1.42E01E',
                  ...(clientCapabilities.supportsH265 ? ['hvc1.1.6.L93.B0'] : []),
                  'mp4a.40.2',
                ].join(',');
                ws?.send(JSON.stringify({ type: 'mse', value: codecs }));
              };

              ws.onmessage = (event) => {
                if (cancelled || !mediaSource) return;
                if (typeof event.data === 'string') {
                  try {
                    const msg = JSON.parse(event.data) as { type?: string; value?: string };
                    if (msg.type === 'mse' && msg.value) {
                      if (!MediaSource.isTypeSupported(msg.value)) {
                        scheduleReconnect(idx, `Codec MSE não suportado (${msg.value}).`);
                        return;
                      }
                      sourceBuffer = mediaSource.addSourceBuffer(msg.value);
                      sourceBuffer.mode = 'segments';
                      sourceBuffer.addEventListener('updateend', () => {
                        // Evita crescimento ilimitado de memória em sessões de 8h (PRD §2)
                        if (sourceBuffer && !sourceBuffer.updating && sourceBuffer.buffered.length > 0) {
                          const end = sourceBuffer.buffered.end(0);
                          const start = sourceBuffer.buffered.start(0);
                          if (end - start > 30) {
                            try {
                              sourceBuffer.remove(start, end - 10);
                              return;
                            } catch {
                              // ignora se não puder remover agora
                            }
                          }
                        }
                        flushQueue();
                      });
                      setStatus('playing');
                      recordStreamStartup(camera.id, camera.displayName, 'mse', performance.now() - attemptStartedAt);
                      attempt = 0;
                      video.play().catch(() => {});
                    } else if (msg.type === 'error') {
                      scheduleReconnect(idx, msg.value ?? 'Erro reportado pelo servidor MSE.');
                    }
                  } catch {
                    // mensagem de controle ignorada
                  }
                  return;
                }

                if (event.data instanceof ArrayBuffer) {
                  queue.push(event.data);
                  if (queue.length > 60) {
                    queue.splice(0, queue.length - 30);
                  }
                  flushQueue();
                }
              };

              ws.onerror = () => scheduleReconnect(idx, 'Falha na conexão WebSocket MSE.');
              ws.onclose = () => {
                if (!cancelled) {
                  scheduleReconnect(idx, 'Conexão MSE encerrada.');
                }
              };
            },
            { once: true }
          );
          return;
        }

        // Fallback HLS (nativo Safari/webOS ou hls.js)
        const hlsUrl = client.getHlsUrl(streamTarget);
        if (clientCapabilities.hasNativeHLS) {
          video.src = hlsUrl;
          video.onloadeddata = () => {
            if (!cancelled) {
              setStatus('playing');
              recordStreamStartup(camera.id, camera.displayName, 'hls', performance.now() - attemptStartedAt);
              attempt = 0;
            }
          };
          video.onerror = () => scheduleReconnect(idx, 'Falha ao carregar HLS nativo.');
          await video.play().catch(() => {});
          return;
        }

        if (Hls.isSupported()) {
          hls = new Hls({
            lowLatencyMode: true,
            maxBufferLength: 6,
            xhrSetup: (xhr) => {
              xhr.withCredentials = true;
              if (session?.token) {
                xhr.setRequestHeader('Authorization', `Bearer ${session.token}`);
              }
            },
          });
          hls.loadSource(hlsUrl);
          hls.attachMedia(video);
          hls.on(Hls.Events.MANIFEST_PARSED, () => {
            if (!cancelled) {
              video.play().catch(() => {});
              setStatus('playing');
              recordStreamStartup(camera.id, camera.displayName, 'hls', performance.now() - attemptStartedAt);
              attempt = 0;
            }
          });
          hls.on(Hls.Events.ERROR, (_evt, data) => {
            if (data.fatal) {
              scheduleReconnect(idx, 'Falha crítica no stream HLS.');
            }
          });
          return;
        }

        setStatus('codec-error');
        setErrorMessage('Navegador sem suporte a WebRTC ou HLS.');
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Erro ao negociar vídeo.';
        scheduleReconnect(idx, msg);
      }
    };

    const handleVisibility = () => {
      if (document.hidden) {
        cleanupMedia();
      } else if (!cancelled) {
        startProtocol(0);
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    startProtocol(0);

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', handleVisibility);
      cleanupMedia();
      onVideoElement?.(null);
    };
  }, [
    isDemo,
    activeServer,
    camera.online,
    camera.displayName,
    camera.hasAudio,
    streamTarget,
    muted,
    forcedProtocol,
    preferences.preferredProtocol,
    clientCapabilities,
    serverCapabilities,
    session?.token,
    retryToken,
    addDiagnostic,
    logout,
    onVideoElement,
  ]);

  const isH265Warning =
    camera.codec.toLowerCase() === 'h265' && !clientCapabilities.supportsH265 && !isDemo;

  return (
    <div className="relative w-full h-full bg-[#070C16] overflow-hidden">
      {isDemo ? (
        <canvas
          ref={canvasRef}
          className="w-full h-full object-cover block"
          aria-label={`Prévia demonstrativa da câmera ${camera.displayName}`}
        />
      ) : (
        <video
          ref={videoRef}
          muted={muted}
          playsInline
          autoPlay
          className="w-full h-full object-cover block"
          aria-label={`Vídeo ao vivo da câmera ${camera.displayName}`}
        />
      )}

      {status === 'connecting' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0B1220]/85 text-slate-300 gap-2 p-4 text-center">
          <RefreshCw className="w-5 h-5 animate-spin text-[#60A5FA]" aria-hidden="true" />
          <span className="text-xs font-medium">Conectando ({activeProtocol.toUpperCase()})</span>
        </div>
      )}

      {status === 'reconnecting' && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0B1220]/88 text-amber-200 gap-2 p-4 text-center">
          <RefreshCw className="w-5 h-5 animate-spin text-amber-400" aria-hidden="true" />
          <span className="text-xs font-medium">Reconectando</span>
          {errorMessage && <p className="text-[11px] text-slate-300 max-w-xs">{errorMessage}</p>}
        </div>
      )}

      {(status === 'offline' || status === 'codec-error' || status === 'auth-error') && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0B1220] text-slate-200 gap-2.5 p-4 text-center">
          {status === 'auth-error' ? (
            <ShieldAlert className="w-6 h-6 text-rose-400" aria-hidden="true" />
          ) : status === 'codec-error' ? (
            <AlertTriangle className="w-6 h-6 text-amber-400" aria-hidden="true" />
          ) : (
            <VideoOff className="w-6 h-6 text-slate-400" aria-hidden="true" />
          )}
          <span className="text-sm font-semibold">
            {status === 'auth-error'
              ? 'Acesso negado ou sessão expirada'
              : status === 'codec-error'
                ? 'Codec ou protocolo incompatível'
                : 'Câmera indisponível'}
          </span>
          {errorMessage && <p className="text-xs text-slate-400 max-w-xs leading-relaxed">{errorMessage}</p>}
          {status !== 'auth-error' && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setRetryToken((n) => n + 1);
              }}
              data-tv-focusable="true"
              className="mt-1 inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-[#172235] px-3 py-1.5 text-xs font-medium text-slate-100 hover:bg-[#1E2D45] transition-colors cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Tentar novamente</span>
            </button>
          )}
        </div>
      )}

      {isH265Warning && status === 'playing' && (
        <div className="absolute top-2 left-2 rounded-md bg-amber-950/90 border border-amber-500/40 px-2 py-1 text-[11px] text-amber-200">
          H.265 sem aceleração detectada neste navegador
        </div>
      )}
    </div>
  );
}
