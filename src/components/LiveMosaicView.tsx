import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RefreshCw,
  Search,
  Star,
} from 'lucide-react';
import { isMosaicSupported } from '../packages/lightnvr-sdk/capabilities';
import type { MosaicLayout, StreamProtocol, StreamQuality } from '../packages/lightnvr-sdk/types';
import { LiveStreamPlayer, type PlayerStatus } from '../packages/streaming/LiveStreamPlayer';
import { useOctoCamStore } from '../store/useOctoCamStore';
import { ErrorBoundary } from './ErrorBoundary';

const LAYOUTS: MosaicLayout[] = [1, 2, 4, 6, 9, 16];

function getGridClass(layout: MosaicLayout): string {
  switch (layout) {
    case 1:
      return 'grid-cols-1';
    case 2:
      return 'grid-cols-1 md:grid-cols-2';
    case 4:
      return 'grid-cols-1 sm:grid-cols-2';
    case 6:
      return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3';
    case 9:
      return 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3';
    case 16:
      return 'grid-cols-2 lg:grid-cols-4';
  }
}

function statusLabel(status: PlayerStatus): string {
  switch (status) {
    case 'playing':
      return 'Ao vivo';
    case 'connecting':
      return 'Conectando';
    case 'reconnecting':
      return 'Reconectando';
    case 'auth-error':
      return 'Sessão expirada';
    case 'codec-error':
      return 'Codec incompatível';
    default:
      return 'Offline';
  }
}

export function LiveMosaicView({ onRefresh }: { onRefresh?: () => void }) {
  const {
    cameras,
    cameraOrder,
    favorites,
    activeServerId,
    session,
    mosaicLayout,
    activeGroup,
    searchQuery,
    rotationPage,
    rotationPaused,
    preferences,
    clientCapabilities,
    lastFocusedCameraId,
    setMosaicLayout,
    setActiveGroup,
    setSearchQuery,
    setRotationPage,
    setRotationPaused,
    openCamera,
    toggleFavorite,
    updatePreferences,
    setQuality,
  } = useOctoCamStore();

  const [tileStatus, setTileStatus] = useState<Record<string, { status: PlayerStatus; proto: StreamProtocol }>>({});
  const mosaicRef = useRef<HTMLDivElement | null>(null);
  const [isFullscreenWall, setIsFullscreenWall] = useState(false);

  useEffect(() => {
    const onFsChange = () => setIsFullscreenWall(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleWallFullscreen = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (mosaicRef.current?.requestFullscreen) {
        await mosaicRef.current.requestFullscreen();
      }
    } catch {
      // Navegador ou iframe bloqueou fullscreen
    }
  };

  // Restaura foco ao retornar de tela cheia (requisito de TV RF-14)
  useEffect(() => {
    if (!lastFocusedCameraId || !preferences.tvMode) return;
    const el = document.querySelector<HTMLElement>(`[data-camera-id="${lastFocusedCameraId}"]`);
    el?.focus();
  }, [lastFocusedCameraId, preferences.tvMode]);

  const userFavIds = useMemo(
    () =>
      new Set(
        favorites
          .filter((f) => f.serverId === activeServerId && f.username === session?.username)
          .map((f) => f.cameraId)
      ),
    [favorites, activeServerId, session?.username]
  );

  const groups = useMemo(() => {
    const set = new Set<string>(['Todas', 'Favoritas']);
    cameras.forEach((c) => {
      if (c.group) set.add(c.group);
    });
    return Array.from(set);
  }, [cameras]);

  const orderedCameras = useMemo(() => {
    const rank = new Map(cameraOrder.map((id, i) => [id, i]));
    return [...cameras].sort((a, b) => (rank.get(a.id) ?? 999) - (rank.get(b.id) ?? 999));
  }, [cameras, cameraOrder]);

  const filteredCameras = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orderedCameras.filter((cam) => {
      if (activeGroup === 'Favoritas' && !userFavIds.has(cam.id)) return false;
      if (activeGroup !== 'Todas' && activeGroup !== 'Favoritas' && cam.group !== activeGroup) return false;
      if (q && !cam.displayName.toLowerCase().includes(q) && !cam.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [orderedCameras, activeGroup, userFavIds, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filteredCameras.length / mosaicLayout));
  const safePage = Math.min(rotationPage, totalPages - 1);
  const visibleCameras = filteredCameras.slice(safePage * mosaicLayout, (safePage + 1) * mosaicLayout);

  // Rodízio automático configurável (RF-12)
  useEffect(() => {
    if (!preferences.rotationEnabled || rotationPaused || totalPages <= 1) return;
    const id = window.setInterval(() => {
      setRotationPage((safePage + 1) % totalPages);
    }, preferences.rotationIntervalSec * 1000);
    return () => window.clearInterval(id);
  }, [preferences.rotationEnabled, rotationPaused, totalPages, safePage, preferences.rotationIntervalSec, setRotationPage]);

  return (
    <div className="space-y-5">
      {/* Barra de controles do mosaico */}
      <div className="flex flex-col gap-4 pb-4 border-b border-slate-200 dark:border-slate-800/80">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Grupos / favoritos */}
          <div className="flex items-center gap-1 overflow-x-auto pb-1 sm:pb-0">
            {groups.map((grp) => (
              <button
                key={grp}
                type="button"
                onClick={() => setActiveGroup(grp)}
                data-tv-focusable="true"
                className={`min-h-[38px] px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  activeGroup === grp
                    ? 'bg-[#2563EB] text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-[#172235]'
                }`}
              >
                {grp}
              </button>
            ))}
          </div>

          {/* Controles de mosaico (1, 2, 4 obrigatórios; 6, 9, 16 por capacidade) */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-0.5 p-1 rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#172235]">
              {LAYOUTS.map((layout) => {
                const supported = isMosaicSupported(layout, clientCapabilities.maxRecommendedMosaic);
                return (
                  <button
                    key={layout}
                    type="button"
                    disabled={!supported}
                    onClick={() => setMosaicLayout(layout)}
                    title={
                      supported
                        ? `Exibir mosaico de ${layout} câmeras`
                        : `Desabilitado: hardware detectado (${clientCapabilities.cpuCores} núcleos) recomenda até ${clientCapabilities.maxRecommendedMosaic} streams.`
                    }
                    data-tv-focusable={supported ? 'true' : undefined}
                    className={`min-w-[34px] min-h-[32px] px-2 rounded text-xs font-mono tabular-nums font-medium transition-colors whitespace-nowrap shrink-0 ${
                      mosaicLayout === layout
                        ? 'bg-[#2563EB] text-white'
                        : supported
                          ? 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1E2D45] cursor-pointer'
                          : 'text-slate-400 dark:text-slate-600 cursor-not-allowed'
                    }`}
                  >
                    {layout}
                  </button>
                );
              })}
            </div>

            <select
              aria-label="Qualidade do stream"
              value={preferences.quality}
              onChange={(e) => setQuality(e.target.value as StreamQuality)}
              data-tv-focusable="true"
              className="min-h-[40px] rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#172235] px-2.5 text-xs font-medium text-slate-800 dark:text-slate-200 focus:border-[#2563EB] focus:outline-none cursor-pointer"
            >
              <option value="auto">Qualidade: Automático</option>
              <option value="eco">Qualidade: Econômico</option>
              <option value="high">Qualidade: Alta</option>
            </select>

            <button
              type="button"
              onClick={() =>
                updatePreferences({ rotationEnabled: !preferences.rotationEnabled })
              }
              data-tv-focusable="true"
              className={`min-h-[40px] inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                preferences.rotationEnabled
                  ? 'border-[#2563EB] bg-[#2563EB]/15 text-[#2563EB] dark:text-[#60A5FA]'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-[#172235] text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1E2D45]'
              }`}
            >
              {preferences.rotationEnabled ? (
                <Pause className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>Rodízio</span>
            </button>

            <button
              type="button"
              onClick={toggleWallFullscreen}
              data-tv-focusable="true"
              className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#172235] text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1E2D45] transition-colors cursor-pointer"
              aria-label={isFullscreenWall ? 'Sair da tela cheia do mosaico' : 'Mosaico em tela cheia'}
              title={isFullscreenWall ? 'Sair da tela cheia' : 'Tela cheia do mosaico'}
            >
              {isFullscreenWall ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>

            {onRefresh && (
              <button
                type="button"
                onClick={onRefresh}
                data-tv-focusable="true"
                className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#172235] text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#1E2D45] transition-colors cursor-pointer"
                aria-label="Sincronizar câmeras"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Busca e paginação */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar câmera..."
              className="w-full min-h-[38px] rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#172235] pl-9 pr-3 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-3 text-xs text-slate-600 dark:text-slate-400 tabular-nums">
            <span>
              {filteredCameras.length} {filteredCameras.length === 1 ? 'câmera' : 'câmeras'}
            </span>
            {totalPages > 1 && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setRotationPage((safePage - 1 + totalPages) % totalPages)}
                  className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#172235] hover:bg-slate-100 dark:hover:bg-[#1E2D45] cursor-pointer"
                  aria-label="Página anterior"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="font-mono px-1">
                  {safePage + 1}/{totalPages}
                </span>
                <button
                  type="button"
                  onClick={() => setRotationPage((safePage + 1) % totalPages)}
                  className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#172235] hover:bg-slate-100 dark:hover:bg-[#1E2D45] cursor-pointer"
                  aria-label="Próxima página"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Grade de mosaico */}
      {visibleCameras.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 bg-white/50 dark:bg-[#172235]/40 p-12 text-center space-y-2">
          <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
            Nenhuma câmera encontrada neste filtro.
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Limpe a busca, escolha outro grupo ou verifique as permissões da conta no LightNVR.
          </p>
        </div>
      ) : (
        <div
          ref={mosaicRef}
          className={`grid ${getGridClass(mosaicLayout)} gap-3 ${isFullscreenWall ? 'bg-[#0B1220] p-3 content-center min-h-screen' : ''}`}
          onMouseEnter={() => preferences.rotationEnabled && setRotationPaused(true)}
          onMouseLeave={() => preferences.rotationEnabled && setRotationPaused(false)}
        >
          {visibleCameras.map((camera) => {
            const isFav = userFavIds.has(camera.id);
            const liveMeta = tileStatus[camera.id];
            const stateText = liveMeta ? statusLabel(liveMeta.status) : camera.online ? 'Conectando' : 'Offline';

            return (
              <div
                key={camera.id}
                className="group relative rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800 bg-[#0B1220] flex flex-col"
              >
                {/* Área de vídeo 16:9 */}
                <button
                  type="button"
                  onClick={() => openCamera(camera.id)}
                  data-camera-id={camera.id}
                  data-tv-focusable="true"
                  className="relative w-full aspect-video text-left cursor-pointer focus-visible:z-10"
                  aria-label={`Abrir ${camera.displayName} em tela cheia`}
                >
                  <ErrorBoundary compact fallbackTitle={`Falha em ${camera.displayName}`}>
                    <LiveStreamPlayer
                      camera={camera}
                      quality={preferences.quality}
                      isFullscreen={mosaicLayout === 1}
                      muted
                      onStatusChange={(status, proto) =>
                        setTileStatus((prev) =>
                          prev[camera.id]?.status === status && prev[camera.id]?.proto === proto
                            ? prev
                            : { ...prev, [camera.id]: { status, proto } }
                        )
                      }
                    />
                  </ErrorBoundary>
                  {/* Scrim inferior discreto para metadados em contraste WCAG AA */}
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 h-14 bg-gradient-to-t from-black/80 via-black/35 to-transparent" />
                </button>

                {/* Rodapé editorial limpo (zero pill boxes) */}
                <div className="flex items-center justify-between gap-2 px-3 py-2.5 bg-white dark:bg-[#172235] border-t border-slate-200 dark:border-slate-800/80">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {camera.displayName}
                    </p>
                    <p className="text-[11px] font-mono text-slate-500 dark:text-slate-400 truncate tabular-nums">
                      <span
                        className={
                          stateText === 'Ao vivo'
                            ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                            : stateText === 'Reconectando'
                              ? 'text-amber-600 dark:text-amber-400 font-medium'
                              : 'text-slate-500 dark:text-slate-400'
                        }
                      >
                        {stateText}
                      </span>
                      <span aria-hidden="true"> · </span>
                      <span>{camera.codec.toUpperCase()}</span>
                      <span aria-hidden="true"> · </span>
                      <span>
                        {camera.width}×{camera.height}
                      </span>
                      {liveMeta && (
                        <>
                          <span aria-hidden="true"> · </span>
                          <span>{liveMeta.proto.toUpperCase()}</span>
                        </>
                      )}
                      {camera.recording && (
                        <>
                          <span aria-hidden="true"> · </span>
                          <span className="text-rose-600 dark:text-rose-400">Gravando</span>
                        </>
                      )}
                    </p>
                  </div>

                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleFavorite(camera.id)}
                      data-tv-focusable="true"
                      className={`min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-md transition-colors cursor-pointer ${
                        isFav
                          ? 'text-amber-500 hover:bg-amber-500/10'
                          : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1E2D45]'
                      }`}
                      aria-label={isFav ? `Remover ${camera.displayName} dos favoritos` : `Favoritar ${camera.displayName}`}
                    >
                      <Star className={`w-4 h-4 ${isFav ? 'fill-current' : ''}`} />
                    </button>
                    <button
                      type="button"
                      onClick={() => openCamera(camera.id)}
                      data-tv-focusable="true"
                      className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-md text-slate-400 hover:text-[#2563EB] dark:hover:text-[#60A5FA] hover:bg-slate-100 dark:hover:bg-[#1E2D45] transition-colors cursor-pointer"
                      aria-label={`Ampliar ${camera.displayName}`}
                    >
                      <Maximize2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
