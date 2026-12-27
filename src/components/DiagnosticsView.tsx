import { useState } from 'react';
import { Download, RefreshCw, Trash2 } from 'lucide-react';
import { clearStreamMetrics, getStreamMetricsSummary } from '../packages/streaming/metrics';
import { useOctoCamStore } from '../store/useOctoCamStore';

export function DiagnosticsView() {
  const {
    profiles,
    activeServerId,
    serverCapabilities,
    clientCapabilities,
    diagnostics,
    clearDiagnostics,
  } = useOctoCamStore();

  const activeServer = profiles.find((p) => p.id === activeServerId);
  const [, setTick] = useState(0);
  const streamMetrics = getStreamMetricsSummary();

  const exportSanitizedLogs = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      mode: activeServer?.mode ?? 'unknown',
      serverVersion: serverCapabilities?.version ?? 'unknown',
      clientCapabilities,
      serverCapabilities,
      streamMetrics,
      entries: diagnostics.map(({ id: _id, serverId: _sid, ...rest }) => rest),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `octocam-diagnostico-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const serverRows = serverCapabilities
    ? [
        { label: 'Servidor acessível', ok: serverCapabilities.reachable },
        { label: 'Versão / sistema (/api/system/info)', ok: serverCapabilities.systemInfo },
        { label: 'Verificação de sessão (/api/auth/verify)', ok: serverCapabilities.authVerify },
        { label: 'Lista de câmeras (/api/streams)', ok: serverCapabilities.streams },
        { label: 'Gravações (/api/recordings)', ok: serverCapabilities.recordings },
        { label: 'Sinalização WebRTC (go2rtc)', ok: serverCapabilities.webrtc },
        { label: 'HLS', ok: serverCapabilities.hls },
        { label: 'Eventos de detecção', ok: serverCapabilities.events },
        { label: 'Controle PTZ', ok: serverCapabilities.ptz },
      ]
    : [];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Capacidades do cliente */}
        <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#172235] p-5 space-y-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Capacidades deste dispositivo
          </h2>
          <dl className="divide-y divide-slate-200 dark:divide-slate-800/70 text-xs">
            <div className="py-2.5 flex justify-between gap-3">
              <dt className="text-slate-500 dark:text-slate-400">WebRTC</dt>
              <dd className="font-mono text-slate-900 dark:text-white">{clientCapabilities.hasWebRTC ? 'Suportado' : 'Indisponível'}</dd>
            </div>
            <div className="py-2.5 flex justify-between gap-3">
              <dt className="text-slate-500 dark:text-slate-400">MSE (Media Source Extensions)</dt>
              <dd className="font-mono text-slate-900 dark:text-white">{clientCapabilities.hasMSE ? 'Suportado' : 'Indisponível'}</dd>
            </div>
            <div className="py-2.5 flex justify-between gap-3">
              <dt className="text-slate-500 dark:text-slate-400">HLS nativo</dt>
              <dd className="font-mono text-slate-900 dark:text-white">{clientCapabilities.hasNativeHLS ? 'Sim' : 'Via hls.js'}</dd>
            </div>
            <div className="py-2.5 flex justify-between gap-3">
              <dt className="text-slate-500 dark:text-slate-400">Decodificação H.264 / H.265</dt>
              <dd className="font-mono text-slate-900 dark:text-white">
                {clientCapabilities.supportsH264 ? 'H.264 ✓' : 'H.264 —'} · {clientCapabilities.supportsH265 ? 'H.265 ✓' : 'H.265 —'}
              </dd>
            </div>
            <div className="py-2.5 flex justify-between gap-3">
              <dt className="text-slate-500 dark:text-slate-400">Protocolo recomendado</dt>
              <dd className="font-mono uppercase text-[#2563EB] dark:text-[#60A5FA] font-medium">
                {clientCapabilities.recommendedProtocol}
              </dd>
            </div>
            <div className="py-2.5 flex justify-between gap-3">
              <dt className="text-slate-500 dark:text-slate-400">Mosaico máximo recomendado</dt>
              <dd className="font-mono tabular-nums text-slate-900 dark:text-white">
                {clientCapabilities.maxRecommendedMosaic} streams ({clientCapabilities.cpuCores} núcleos)
              </dd>
            </div>
          </dl>
        </section>

        {/* Matriz do servidor LightNVR */}
        <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#172235] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Matriz de compatibilidade LightNVR
            </h2>
            {serverCapabilities && (
              <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                {serverCapabilities.version}
              </span>
            )}
          </div>
          {serverRows.length === 0 ? (
            <p className="text-xs text-slate-500">Nenhuma sondagem executada nesta sessão.</p>
          ) : (
            <dl className="divide-y divide-slate-200 dark:divide-slate-800/70 text-xs">
              {serverRows.map((row) => (
                <div key={row.label} className="py-2 flex justify-between gap-3">
                  <dt className="text-slate-600 dark:text-slate-300">{row.label}</dt>
                  <dd
                    className={`font-mono font-medium ${
                      row.ok ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'
                    }`}
                  >
                    {row.ok ? 'Detectado' : 'Indisponível'}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </section>
      </div>

      {/* Métricas locais medidas nesta sessão (PRD §2) */}
      <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#172235] overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-slate-200 dark:border-slate-800/80">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Desempenho medido nesta sessão (p50 / p95)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Medição local em memória desde a abertura da tela. Nenhum dado é enviado para fora do dispositivo.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTick((t) => t + 1)}
              className="min-h-[38px] inline-flex items-center gap-1.5 rounded-md border border-slate-300 dark:border-slate-700 px-3 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1E2D45] cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Atualizar</span>
            </button>
            <button
              type="button"
              onClick={() => {
                clearStreamMetrics();
                setTick((t) => t + 1);
              }}
              className="min-h-[38px] inline-flex items-center gap-1.5 rounded-md border border-slate-300 dark:border-slate-700 px-3 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1E2D45] cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Zerar</span>
            </button>
          </div>
        </div>
        {streamMetrics.length === 0 ? (
          <p className="p-6 text-xs text-slate-500">
            Abra o mosaico ao vivo para coletar amostras reais de inicialização e reconexões.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="px-4 py-2.5">Câmera</th>
                  <th className="px-4 py-2.5">Protocolo</th>
                  <th className="px-4 py-2.5 text-right">Amostras</th>
                  <th className="px-4 py-2.5 text-right">p50</th>
                  <th className="px-4 py-2.5 text-right">p95</th>
                  <th className="px-4 py-2.5 text-right">Reconexões</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800/70">
                {streamMetrics.map((m) => (
                  <tr key={m.cameraId}>
                    <td className="px-4 py-2.5 font-medium text-slate-900 dark:text-slate-100">{m.cameraLabel}</td>
                    <td className="px-4 py-2.5 font-mono uppercase text-slate-600 dark:text-slate-300">{m.protocol}</td>
                    <td className="px-4 py-2.5 font-mono tabular-nums text-right text-slate-600 dark:text-slate-300">{m.samples}</td>
                    <td className="px-4 py-2.5 font-mono tabular-nums text-right text-slate-900 dark:text-white">
                      {m.p50Ms !== null ? `${m.p50Ms} ms` : '—'}
                    </td>
                    <td className="px-4 py-2.5 font-mono tabular-nums text-right text-slate-900 dark:text-white">
                      {m.p95Ms !== null ? `${m.p95Ms} ms` : '—'}
                    </td>
                    <td className="px-4 py-2.5 font-mono tabular-nums text-right text-slate-600 dark:text-slate-300">
                      {m.reconnectCount}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Log local sanitizado */}
      <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#172235] overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-slate-200 dark:border-slate-800/80">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Registros locais sanitizados
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Senhas, tokens e parâmetros sensíveis são redigidos automaticamente antes de gravar ou exportar.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={exportSanitizedLogs}
              className="min-h-[38px] inline-flex items-center gap-1.5 rounded-md border border-slate-300 dark:border-slate-700 px-3 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1E2D45] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Exportar JSON</span>
            </button>
            <button
              type="button"
              onClick={clearDiagnostics}
              className="min-h-[38px] inline-flex items-center gap-1.5 rounded-md border border-slate-300 dark:border-slate-700 px-3 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#1E2D45] cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Limpar</span>
            </button>
          </div>
        </div>

        {diagnostics.length === 0 ? (
          <p className="p-6 text-xs text-slate-500">Nenhum evento de diagnóstico registrado.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                  <th className="px-4 py-2.5">Horário</th>
                  <th className="px-4 py-2.5">Nível</th>
                  <th className="px-4 py-2.5">Código</th>
                  <th className="px-4 py-2.5">Mensagem</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800/70">
                {diagnostics.map((entry) => (
                  <tr key={entry.id}>
                    <td className="px-4 py-2.5 font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {new Date(entry.timestamp).toLocaleTimeString('pt-BR')}
                    </td>
                    <td
                      className={`px-4 py-2.5 font-medium whitespace-nowrap ${
                        entry.level === 'error'
                          ? 'text-rose-600 dark:text-rose-400'
                          : entry.level === 'warning'
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {entry.level === 'error' ? 'Erro' : entry.level === 'warning' ? 'Aviso' : 'Info'}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-slate-700 dark:text-slate-300 whitespace-nowrap">
                      {entry.code}
                    </td>
                    <td className="px-4 py-2.5 text-slate-800 dark:text-slate-200">
                      {entry.message}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
