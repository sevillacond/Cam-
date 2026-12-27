import { useCallback, useEffect } from 'react';
import {
  Activity,
  Bell,
  Film,
  Grid2x2,
  Settings,
  Star,
} from 'lucide-react';
import { LightNVRClient } from './packages/lightnvr-sdk/client';
import { useTVNavigation } from './packages/tv-navigation/useTVNavigation';
import { OfflineBanner, PWAInstallButton } from './pwa/PWAComponents';
import { useOctoCamStore, type AppView } from './store/useOctoCamStore';
import { CameraDetailView } from './components/CameraDetailView';
import { DiagnosticsView } from './components/DiagnosticsView';
import { EventsView } from './components/EventsView';
import { FavoritesView } from './components/FavoritesView';
import { LiveMosaicView } from './components/LiveMosaicView';
import { OnboardingView } from './components/OnboardingView';
import { RecordingsView } from './components/RecordingsView';
import { SettingsView } from './components/SettingsView';

const NAV_ITEMS: Array<{ id: Exclude<AppView, 'camera'>; label: string; shortLabel: string; icon: typeof Grid2x2 }> = [
  { id: 'live', label: 'Ao vivo', shortLabel: 'Ao vivo', icon: Grid2x2 },
  { id: 'recordings', label: 'Gravações', shortLabel: 'Gravações', icon: Film },
  { id: 'events', label: 'Eventos', shortLabel: 'Eventos', icon: Bell },
  { id: 'favorites', label: 'Favoritos', shortLabel: 'Favoritos', icon: Star },
  { id: 'diagnostics', label: 'Diagnóstico', shortLabel: 'Status', icon: Activity },
  { id: 'settings', label: 'Configurações', shortLabel: 'Ajustes', icon: Settings },
];

const VIEW_TITLE: Record<AppView, string> = {
  live: 'Mosaico ao vivo',
  camera: 'Câmera individual',
  recordings: 'Gravações e linha do tempo',
  events: 'Eventos de detecção',
  favorites: 'Favoritos e grupos',
  diagnostics: 'Diagnóstico e compatibilidade',
  settings: 'Configurações e servidores',
};

export default function App() {
  const {
    view,
    session,
    profiles,
    activeServerId,
    preferences,
    setView,
    closeCamera,
    setCameras,
    setServerCapabilities,
    setMosaicLayout,
    addDiagnostic,
    logout,
  } = useOctoCamStore();

  const activeServer = profiles.find((p) => p.id === activeServerId) ?? null;

  useTVNavigation({
    enabled: Boolean(session) && preferences.tvMode,
    onBack: () => {
      if (view === 'camera') {
        closeCamera();
      } else if (view !== 'live') {
        setView('live');
      }
    },
  });

  const handleSyncCameras = useCallback(async () => {
    if (!activeServer) return;
    if (activeServer.mode === 'demo') {
      addDiagnostic('stream', 'info', 'DEMO_SYNC', 'Lista de câmeras de demonstração atualizada.');
      return;
    }
    try {
      const client = new LightNVRClient({
        baseUrl: activeServer.url,
        getToken: () => session?.token,
        onLog: (entry) => addDiagnostic(entry.category, entry.level, entry.code, entry.message),
      });
      const [streams, caps] = await Promise.all([
        client.getStreams(),
        client.probeCapabilities(),
      ]);
      setCameras(streams);
      setServerCapabilities(caps);
      addDiagnostic('stream', 'info', 'STREAMS_SYNCED', `${streams.length} câmera(s) sincronizada(s) do LightNVR.`);
    } catch (err) {
      addDiagnostic(
        'network',
        'error',
        'SYNC_FAILED',
        err instanceof Error ? err.message : 'Falha ao sincronizar câmeras.'
      );
    }
  }, [activeServer, session?.token, setCameras, setServerCapabilities, addDiagnostic]);

  useEffect(() => {
    if (!session) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditing =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable;
      if (isEditing || e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === '1' && view === 'live') {
        setMosaicLayout(1);
      } else if (e.key === '2' && view === 'live') {
        setMosaicLayout(2);
      } else if (e.key === '4' && view === 'live') {
        setMosaicLayout(4);
      } else if ((e.key === 'r' || e.key === 'R') && view === 'live') {
        handleSyncCameras();
      } else if (e.key === 'Escape' && !preferences.tvMode) {
        if (view === 'camera') closeCamera();
        else if (view !== 'live') setView('live');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [session, view, preferences.tvMode, setMosaicLayout, handleSyncCameras, closeCamera, setView]);

  // Verifica validade da sessão periodicamente quando conectado a um servidor LightNVR real
  useEffect(() => {
    if (!session || !activeServer || activeServer.mode !== 'live') return;
    const interval = window.setInterval(async () => {
      try {
        const client = new LightNVRClient({
          baseUrl: activeServer.url,
          getToken: () => session.token,
          onUnauthorized: () => {
            addDiagnostic('auth', 'warning', 'SESSION_EXPIRED', 'Sessão expirada no servidor LightNVR. Faça login novamente.');
            logout();
          },
        });
        await client.verifySession();
      } catch {
        // falhas transitórias de rede não encerram a sessão imediatamente
      }
    }, 5 * 60 * 1000);
    return () => window.clearInterval(interval);
  }, [session, activeServer, addDiagnostic, logout]);

  if (!session || !activeServer) {
    return (
      <>
        <OnboardingView />
        <OfflineBanner />
      </>
    );
  }

  return (
    <div
      className={`min-h-screen flex bg-[#F4F6FA] dark:bg-[#0B1220] text-[#0B1220] dark:text-[#E8EEF8] ${
        preferences.tvMode ? 'p-4 md:p-6' : ''
      }`}
    >
      {/* Sidebar desktop */}
      <aside className="hidden md:flex md:flex-col md:w-60 shrink-0 border-r border-slate-200 dark:border-slate-800/80 bg-white dark:bg-[#0E1729]">
        <div className="px-6 py-5 border-b border-slate-200 dark:border-slate-800/80">
          <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
            OctoCam
          </span>
        </div>

        <nav aria-label="Navegação principal" className="flex-1 p-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = view === item.id || (view === 'camera' && item.id === 'live');
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setView(item.id)}
                data-tv-focusable="true"
                className={`w-full min-h-[44px] flex items-center gap-3 px-3.5 rounded-md text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#2563EB] text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#172235]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 dark:border-slate-800/80 text-xs text-slate-500 dark:text-slate-400 space-y-1">
          <p className="font-medium text-slate-800 dark:text-slate-200 truncate">
            {activeServer.name}
          </p>
          <p className="font-mono text-[11px] truncate">
            {session.username} · {activeServer.mode === 'demo' ? 'Demonstração' : 'Conectado'}
          </p>
        </div>
      </aside>

      {/* Área principal */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top bar compacto (≤ 56px no mobile) */}
        <header className="sticky top-0 z-30 h-14 md:h-16 flex items-center justify-between gap-4 px-4 md:px-8 border-b border-slate-200 dark:border-slate-800/80 bg-white/95 dark:bg-[#0B1220]/95 backdrop-blur-sm">
          <div className="flex items-center gap-3 min-w-0">
            <span className="md:hidden text-base font-bold tracking-tight whitespace-nowrap shrink-0">
              OctoCam
            </span>
            <h1 className="hidden md:block text-base font-semibold text-slate-900 dark:text-white truncate">
              {VIEW_TITLE[view]}
            </h1>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <PWAInstallButton compact />
            <button
              type="button"
              onClick={() => setView('settings')}
              className="min-h-[38px] text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              {activeServer.mode === 'demo' ? 'Conectar NVR real' : activeServer.name}
            </button>
          </div>
        </header>

        {/* Banner explícito quando em Modo Demonstração Local */}
        {activeServer.mode === 'demo' && (
          <div className="px-4 md:px-8 py-2 border-b border-amber-500/30 bg-amber-500/10 text-xs text-amber-800 dark:text-amber-200">
            Ambiente de demonstração local — dados simulados apenas para validação de interface e navegação. Para vídeo real, cadastre seu servidor LightNVR em Configurações.
          </div>
        )}

        <main className="flex-1 p-4 md:p-8 pb-24 md:pb-8 max-w-[1600px] w-full mx-auto">
          {view === 'live' && <LiveMosaicView onRefresh={handleSyncCameras} />}
          {view === 'camera' && <CameraDetailView />}
          {view === 'recordings' && <RecordingsView />}
          {view === 'events' && <EventsView />}
          {view === 'favorites' && <FavoritesView />}
          {view === 'diagnostics' && <DiagnosticsView />}
          {view === 'settings' && <SettingsView />}
        </main>
      </div>

      {/* Navegação inferior móvel (h-16, alvos ≥ 44px) */}
      <nav
        aria-label="Navegação móvel"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 grid grid-cols-5 h-16 pb-safe border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-[#0E1729]/95 backdrop-blur-md"
      >
        {NAV_ITEMS.filter((i) => i.id !== 'favorites').map((item) => {
          const Icon = item.icon;
          const active = view === item.id || (view === 'camera' && item.id === 'live');
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setView(item.id)}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium cursor-pointer ${
                active
                  ? 'text-[#2563EB] dark:text-[#60A5FA]'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-5 h-5" aria-hidden="true" />
              <span className="truncate max-w-full px-1">{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>

      <OfflineBanner />
    </div>
  );
}
