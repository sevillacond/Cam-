import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, Film, Play, RefreshCw, Search } from 'lucide-react';
import { LightNVRClient } from '../packages/lightnvr-sdk/client';
import { buildDemoRecordings } from '../packages/lightnvr-sdk/fixtures';
import type { RecordingItem } from '../packages/lightnvr-sdk/types';
import { isSafeMediaUrl } from '../packages/lightnvr-sdk/urlValidator';
import { escapeCsvCell } from '../packages/storage/localStore';
import { useOctoCamStore } from '../store/useOctoCamStore';

function formatBytes(bytes: number): string {
  if (!bytes) return '—';
  const mb = bytes / (1024 * 1024);
  if (mb >= 1024) return `${(mb / 1024).toFixed(2)} GB`;
  return `${Math.round(mb)} MB`;
}

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m} min ${String(s).padStart(2, '0')} s`;
}

function triggerLabel(type: RecordingItem['triggerType']): string {
  switch (type) {
    case 'object':
      return 'Objeto';
    case 'motion':
      return 'Movimento';
    case 'manual':
      return 'Manual';
    default:
      return 'Contínua';
  }
}

export function RecordingsView() {
  const {
    cameras,
    profiles,
    activeServerId,
    session,
    serverCapabilities,
    pendingRecordingTarget,
    clearPendingRecording,
    addDiagnostic,
  } = useOctoCamStore();

  const activeServer = profiles.find((p) => p.id === activeServerId);
  const isDemo = activeServer?.mode === 'demo';

  const [cameraFilter, setCameraFilter] = useState<string>('all');
  const [triggerFilter, setTriggerFilter] = useState<string>('all');
  const [rangeFilter, setRangeFilter] = useState<'today' | '24h' | '7d'>('today');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    if (!pendingRecordingTarget) return;
    if (pendingRecordingTarget.streamName) {
      setCameraFilter(pendingRecordingTarget.streamName);
    }
    if (pendingRecordingTarget.recordingId) {
      setSelectedId(pendingRecordingTarget.recordingId);
    }
    clearPendingRecording();
  }, [pendingRecordingTarget, clearPendingRecording]);

  const rangeStartIso = useMemo(() => {
    const now = new Date();
    if (rangeFilter === 'today') {
      const start = new Date(now);
      start.setHours(0, 0, 0, 0);
      return start.toISOString();
    }
    const ms = rangeFilter === '24h' ? 24 * 60 * 60 * 1000 : 7 * 24 * 60 * 60 * 1000;
    return new Date(now.getTime() - ms).toISOString();
  }, [rangeFilter]);

  const { data: recordings = [], isLoading, error, refetch, isFetching } = useQuery<RecordingItem[]>({
    queryKey: ['recordings', activeServerId, cameraFilter, rangeFilter],
    queryFn: async () => {
      if (isDemo) return buildDemoRecordings();
      if (!activeServer) return [];
      const client = new LightNVRClient({
        baseUrl: activeServer.url,
        getToken: () => session?.token,
        onLog: (entry) => addDiagnostic(entry.category, entry.level, entry.code, entry.message),
      });
      return client.getRecordings({
        stream: cameraFilter !== 'all' ? cameraFilter : undefined,
        start: rangeStartIso,
        limit: 100,
      });
    },
    enabled: Boolean(activeServer),
  });

  const handleExportCsv = () => {
    const header = ['id', 'camera', 'inicio', 'fim', 'duracao_seg', 'origem', 'codec', 'tamanho_bytes'];
    const rows = filtered.map((r) =>
      [r.id, r.cameraLabel, r.startTime, r.endTime, r.durationSec, r.triggerType, r.codec, r.sizeBytes]
        .map(escapeCsvCell)
        .join(',')
    );
    const blob = new Blob([[header.join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `octocam-gravacoes-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return recordings
      .filter((r) => (cameraFilter === 'all' ? true : r.streamName === cameraFilter))
      .filter((r) => (triggerFilter === 'all' ? true : r.triggerType === triggerFilter))
      .filter((r) => (!q ? true : r.cameraLabel.toLowerCase().includes(q) || r.id.toLowerCase().includes(q)))
      .sort((a, b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime());
  }, [recordings, cameraFilter, triggerFilter, search]);

  const selected = filtered.find((r) => r.id === selectedId) ?? filtered[0] ?? null;

  // Calcula segmentos proporcionais dentro da janela de 24h (RF-09)
  const timelineSegments = useMemo(() => {
    const dayStart = new Date();
    dayStart.setHours(0, 0, 0, 0);
    const totalMs = 24 * 60 * 60 * 1000;
    return filtered.map((rec) => {
      const start = Math.max(0, new Date(rec.startTime).getTime() - dayStart.getTime());
      const end = Math.min(totalMs, new Date(rec.endTime).getTime() - dayStart.getTime());
      return {
        rec,
        leftPct: (start / totalMs) * 100,
        widthPct: Math.max(0.6, ((end - start) / totalMs) * 100),
      };
    });
  }, [filtered]);

  return (
    <div className="space-y-6">
      {/* Filtros */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800/80">
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filtrar por câmera"
            value={cameraFilter}
            onChange={(e) => setCameraFilter(e.target.value)}
            className="min-h-[40px] rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#172235] px-3 text-xs font-medium text-slate-800 dark:text-slate-100"
          >
            <option value="all">Todas as câmeras</option>
            {cameras.map((c) => (
              <option key={c.id} value={c.name}>
                {c.displayName}
              </option>
            ))}
          </select>

          <select
            aria-label="Filtrar por tipo de gravação"
            value={triggerFilter}
            onChange={(e) => setTriggerFilter(e.target.value)}
            className="min-h-[40px] rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#172235] px-3 text-xs font-medium text-slate-800 dark:text-slate-100"
          >
            <option value="all">Todos os tipos</option>
            <option value="continuous">Contínua</option>
            <option value="motion">Movimento</option>
            <option value="object">Objeto</option>
            <option value="manual">Manual</option>
          </select>

          <select
            aria-label="Filtrar por período"
            value={rangeFilter}
            onChange={(e) => setRangeFilter(e.target.value as 'today' | '24h' | '7d')}
            className="min-h-[40px] rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#172235] px-3 text-xs font-medium text-slate-800 dark:text-slate-100"
          >
            <option value="today">Hoje</option>
            <option value="24h">Últimas 24 h</option>
            <option value="7d">Últimos 7 dias</option>
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2 flex-1 justify-end">
          <div className="relative min-w-[180px] max-w-xs flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar gravação..."
              className="w-full min-h-[40px] rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#172235] pl-9 pr-3 text-xs text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filtered.length === 0}
            className="min-h-[40px] inline-flex items-center gap-1.5 rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#172235] px-3 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1E2D45] disabled:opacity-40 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>CSV</span>
          </button>
          <button
            type="button"
            onClick={() => refetch()}
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#172235] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1E2D45] cursor-pointer"
            aria-label="Atualizar gravações"
          >
            <RefreshCw className={`w-4 h-4 ${isFetching ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-14 rounded-md bg-slate-200 dark:bg-[#172235] animate-pulse" />
          ))}
        </div>
      ) : error ? (
        <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-5 text-sm text-rose-800 dark:text-rose-200">
          Não foi possível consultar as gravações no LightNVR. Verifique permissões e conectividade.
        </div>
      ) : (
        <>
          {/* Reprodutor da gravação selecionada */}
          {selected && (
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#172235] overflow-hidden">
              <div className="aspect-video max-h-[380px] w-full bg-[#070C16] flex items-center justify-center">
                {!isDemo && isSafeMediaUrl(selected.playUrl) ? (
                  <video
                    key={selected.id}
                    src={selected.playUrl}
                    controls
                    playsInline
                    className="w-full h-full object-contain"
                  />
                ) : (
                  <div className="text-center space-y-2 p-6 text-slate-300">
                    <Film className="w-8 h-8 text-[#60A5FA] mx-auto" aria-hidden="true" />
                    <p className="text-sm font-semibold">{selected.cameraLabel}</p>
                    <p className="text-xs font-mono text-slate-400 tabular-nums">
                      {new Date(selected.startTime).toLocaleTimeString('pt-BR')} – {new Date(selected.endTime).toLocaleTimeString('pt-BR')} · {formatDuration(selected.durationSec)} · {selected.codec.toUpperCase()}
                    </p>
                    <p className="text-xs text-slate-500 max-w-md mx-auto pt-1">
                      Prévia do modo demonstração local. Conectado a um servidor LightNVR real, este player reproduz diretamente o arquivo autorizado via /api/recordings/play/{selected.id}.
                    </p>
                  </div>
                )}
              </div>

              {/* Timeline 24h com lacunas visíveis (RF-09) */}
              <div className="p-4 border-t border-slate-200 dark:border-slate-800/80 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-slate-800 dark:text-slate-200">
                    Linha do tempo (intervalos disponíveis e lacunas)
                  </span>
                  <div className="flex items-center gap-4 text-[11px] text-slate-500 dark:text-slate-400">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm bg-[#2563EB]" aria-hidden="true" />
                      Contínua
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm bg-amber-500" aria-hidden="true" />
                      Movimento
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500" aria-hidden="true" />
                      Objeto
                    </span>
                  </div>
                </div>

                <div className="relative h-9 rounded-md bg-slate-100 dark:bg-[#0B1220] border border-slate-200 dark:border-slate-800 overflow-hidden">
                  {timelineSegments.map(({ rec, leftPct, widthPct }) => {
                    const color =
                      rec.triggerType === 'object'
                        ? 'bg-emerald-500'
                        : rec.triggerType === 'motion'
                          ? 'bg-amber-500'
                          : 'bg-[#2563EB]';
                    const isActive = rec.id === selected.id;
                    return (
                      <button
                        key={rec.id}
                        type="button"
                        onClick={() => setSelectedId(rec.id)}
                        title={`${rec.cameraLabel} · ${new Date(rec.startTime).toLocaleTimeString('pt-BR')} (${triggerLabel(rec.triggerType)})`}
                        style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                        className={`absolute top-1 bottom-1 rounded-sm ${color} cursor-pointer transition-opacity ${
                          isActive ? 'opacity-100 ring-2 ring-white' : 'opacity-70 hover:opacity-100'
                        }`}
                      />
                    );
                  })}
                </div>
                <div className="flex justify-between text-[11px] font-mono text-slate-500 dark:text-slate-400 tabular-nums">
                  <span>00:00</span>
                  <span>06:00</span>
                  <span>12:00</span>
                  <span>18:00</span>
                  <span>24:00</span>
                </div>
              </div>
            </div>
          )}

          {/* Lista de arquivos */}
          {filtered.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center text-sm text-slate-500 dark:text-slate-400">
              Nenhuma gravação disponível para os filtros selecionados.
            </div>
          ) : (
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#172235] overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-medium">
                    <th className="px-4 py-3">Câmera</th>
                    <th className="px-4 py-3">Início</th>
                    <th className="px-4 py-3">Duração</th>
                    <th className="px-4 py-3">Origem</th>
                    <th className="px-4 py-3">Codec</th>
                    <th className="px-4 py-3 text-right">Tamanho</th>
                    <th className="px-4 py-3 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800/70">
                  {filtered.map((rec) => {
                    const isActive = rec.id === selected?.id;
                    return (
                      <tr
                        key={rec.id}
                        className={`transition-colors ${
                          isActive
                            ? 'bg-[#2563EB]/10'
                            : 'hover:bg-slate-50 dark:hover:bg-[#1D2B42]/60'
                        }`}
                      >
                        <td className="px-4 py-3 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                          {rec.cameraLabel}
                        </td>
                        <td className="px-4 py-3 font-mono tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {new Date(rec.startTime).toLocaleDateString('pt-BR')} {new Date(rec.startTime).toLocaleTimeString('pt-BR')}
                        </td>
                        <td className="px-4 py-3 font-mono tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {formatDuration(rec.durationSec)}
                        </td>
                        <td className="px-4 py-3 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                          {triggerLabel(rec.triggerType)}
                        </td>
                        <td className="px-4 py-3 font-mono uppercase text-slate-600 dark:text-slate-400 whitespace-nowrap">
                          {rec.codec}
                        </td>
                        <td className="px-4 py-3 font-mono tabular-nums text-right text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {formatBytes(rec.sizeBytes)}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setSelectedId(rec.id)}
                              className="min-h-[34px] inline-flex items-center gap-1 rounded px-2.5 text-xs font-medium text-[#2563EB] dark:text-[#60A5FA] hover:bg-[#2563EB]/10 cursor-pointer"
                            >
                              <Play className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>Reproduzir</span>
                            </button>
                            {!isDemo && serverCapabilities?.recordingExport && isSafeMediaUrl(rec.playUrl) && (
                              <a
                                href={rec.playUrl}
                                download
                                className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded text-slate-500 hover:text-slate-900 dark:hover:text-white"
                                aria-label={`Exportar gravação ${rec.id}`}
                              >
                                <Download className="w-3.5 h-3.5" />
                              </a>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
