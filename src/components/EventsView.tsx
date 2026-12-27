import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Film, Info, Play } from 'lucide-react';
import { LightNVRClient } from '../packages/lightnvr-sdk/client';
import { buildDemoEvents } from '../packages/lightnvr-sdk/fixtures';
import type { DetectionEvent } from '../packages/lightnvr-sdk/types';
import { useOctoCamStore } from '../store/useOctoCamStore';

function eventLabel(type: DetectionEvent['type']): string {
  switch (type) {
    case 'person':
      return 'Pessoa';
    case 'vehicle':
      return 'Veículo';
    case 'pet':
      return 'Animal';
    case 'system':
      return 'Sistema';
    default:
      return 'Movimento';
  }
}

export function EventsView() {
  const {
    profiles,
    activeServerId,
    session,
    serverCapabilities,
    openCamera,
    openRecording,
    addDiagnostic,
  } = useOctoCamStore();

  const activeServer = profiles.find((p) => p.id === activeServerId);
  const isDemo = activeServer?.mode === 'demo';
  const [typeFilter, setTypeFilter] = useState<string>('all');

  const eventsAvailable = isDemo || Boolean(serverCapabilities?.events);

  const { data: events = [], isLoading } = useQuery<DetectionEvent[]>({
    queryKey: ['events', activeServerId],
    queryFn: async () => {
      if (isDemo) return buildDemoEvents();
      if (!activeServer || !serverCapabilities?.events) return [];
      const client = new LightNVRClient({
        baseUrl: activeServer.url,
        getToken: () => session?.token,
        onLog: (entry) => addDiagnostic(entry.category, entry.level, entry.code, entry.message),
      });
      return client.getEvents(60);
    },
    enabled: Boolean(activeServer) && eventsAvailable,
  });

  if (!eventsAvailable) {
    return (
      <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#172235] p-8 max-w-2xl space-y-3">
        <div className="flex items-center gap-2.5 text-slate-900 dark:text-white font-semibold">
          <Info className="w-5 h-5 text-[#2563EB] dark:text-[#60A5FA]" aria-hidden="true" />
          <h2>Eventos indisponíveis nesta versão do LightNVR</h2>
        </div>
        <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
          O OctoCam exibe somente eventos fornecidos pelo servidor conectado. Na sondagem atual, o endpoint de detecção não respondeu ou não está habilitado para este perfil.
        </p>
      </div>
    );
  }

  const filtered = events.filter((e) => (typeFilter === 'all' ? true : e.type === typeFilter));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-1.5 pb-4 border-b border-slate-200 dark:border-slate-800/80">
        {[
          { id: 'all', label: 'Todos' },
          { id: 'person', label: 'Pessoa' },
          { id: 'vehicle', label: 'Veículo' },
          { id: 'motion', label: 'Movimento' },
          { id: 'pet', label: 'Animal' },
          { id: 'system', label: 'Sistema' },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTypeFilter(item.id)}
            className={`min-h-[38px] px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
              typeFilter === item.id
                ? 'bg-[#2563EB] text-white'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-[#172235]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="space-y-2.5">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-14 rounded-md bg-slate-200 dark:bg-[#172235] animate-pulse" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center text-sm text-slate-500">
          Nenhum evento encontrado para o filtro selecionado.
        </div>
      ) : (
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#172235] divide-y divide-slate-200 dark:divide-slate-800/70">
          {filtered.map((evt) => (
            <div
              key={evt.id}
              className="flex flex-wrap items-center justify-between gap-4 px-5 py-3.5 hover:bg-slate-50 dark:hover:bg-[#1D2B42]/60 transition-colors"
            >
              <div className="min-w-0 space-y-0.5">
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                  {evt.cameraLabel} · {eventLabel(evt.type)}
                </p>
                <p className="text-xs font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                  {new Date(evt.timestamp).toLocaleDateString('pt-BR')} {new Date(evt.timestamp).toLocaleTimeString('pt-BR')}
                  {typeof evt.confidence === 'number' ? ` · ${Math.round(evt.confidence * 100)}% confiança` : ''}
                  {evt.durationSec ? ` · ${evt.durationSec} s` : ''}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {evt.recordingId && (
                  <button
                    type="button"
                    onClick={() => openRecording({ recordingId: evt.recordingId, streamName: evt.streamName })}
                    className="min-h-[38px] inline-flex items-center gap-1.5 rounded-md border border-[#2563EB]/40 bg-[#2563EB]/10 px-3 text-xs font-medium text-[#2563EB] dark:text-[#60A5FA] hover:bg-[#2563EB]/20 cursor-pointer"
                  >
                    <Film className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Ver gravação</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => openCamera(evt.streamName)}
                  className="min-h-[38px] inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-700 px-3 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1E2D45] cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Ver câmera</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
