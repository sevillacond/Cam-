import { useRef, useState, type ChangeEvent } from 'react';
import { Download, LogOut, Moon, Server, Sun, Tv, Upload } from 'lucide-react';
import type { MosaicLayout, StreamProtocol, StreamQuality } from '../packages/lightnvr-sdk/types';
import { validateServerUrl } from '../packages/lightnvr-sdk/urlValidator';
import { buildConfigBackup, parseConfigBackup, saveFavorites } from '../packages/storage/localStore';
import { PWAInstallButton } from '../pwa/PWAComponents';
import { useOctoCamStore } from '../store/useOctoCamStore';

export function SettingsView() {
  const {
    profiles,
    activeServerId,
    session,
    preferences,
    favorites,
    updatePreferences,
    addOrUpdateProfile,
    addDiagnostic,
    logout,
    setActiveServer,
    removeProfile,
  } = useOctoCamStore();

  const activeServer = profiles.find((p) => p.id === activeServerId);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [backupFeedback, setBackupFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  const handleExportBackup = () => {
    const payload = buildConfigBackup(profiles, preferences, favorites);
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `octocam-config-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setBackupFeedback({ ok: true, text: 'Configurações exportadas sem senhas ou tokens.' });
  };

  const handleImportBackup = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const text = await file.text();
    const result = parseConfigBackup(text, validateServerUrl);
    if (!result.ok) {
      setBackupFeedback({ ok: false, text: result.error });
      return;
    }
    result.data.profiles.forEach((p) => addOrUpdateProfile(p));
    updatePreferences(result.data.preferences);
    if (result.data.favorites.length > 0) {
      const merged = [...favorites];
      for (const fav of result.data.favorites) {
        if (!merged.some((f) => f.serverId === fav.serverId && f.username === fav.username && f.cameraId === fav.cameraId)) {
          merged.push(fav);
        }
      }
      saveFavorites(merged);
      useOctoCamStore.setState({ favorites: merged });
    }
    addDiagnostic('security', 'info', 'CONFIG_IMPORTED', `Backup importado (${result.data.profiles.length} perfil(is)).`);
    setBackupFeedback({
      ok: true,
      text: `Importado com sucesso: ${result.data.profiles.length} perfil(is) e preferências.`,
    });
  };

  return (
    <div className="space-y-8 max-w-4xl">
      {/* Aparência e exibição */}
      <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#172235] p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Aparência e experiência
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Tema escuro prioritário em TVs; tema claro opcional para uso móvel e desktop.
            </p>
          </div>
          <PWAInstallButton compact />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-200 dark:border-slate-800/80">
          <div className="space-y-1.5">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Tema</span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => updatePreferences({ theme: 'dark' })}
                className={`min-h-[42px] inline-flex items-center justify-center gap-2 rounded-md border text-xs font-medium cursor-pointer transition-colors ${
                  preferences.theme === 'dark'
                    ? 'border-[#2563EB] bg-[#2563EB] text-white'
                    : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                <Moon className="w-4 h-4" aria-hidden="true" />
                <span>Escuro</span>
              </button>
              <button
                type="button"
                onClick={() => updatePreferences({ theme: 'light' })}
                className={`min-h-[42px] inline-flex items-center justify-center gap-2 rounded-md border text-xs font-medium cursor-pointer transition-colors ${
                  preferences.theme === 'light'
                    ? 'border-[#2563EB] bg-[#2563EB] text-white'
                    : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                <Sun className="w-4 h-4" aria-hidden="true" />
                <span>Claro</span>
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Modo Smart TV (D-pad / Controle remoto)
            </span>
            <button
              type="button"
              onClick={() => updatePreferences({ tvMode: !preferences.tvMode })}
              className={`w-full min-h-[42px] inline-flex items-center justify-center gap-2 rounded-md border text-xs font-medium cursor-pointer transition-colors ${
                preferences.tvMode
                  ? 'border-[#2563EB] bg-[#2563EB] text-white'
                  : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
              }`}
            >
              <Tv className="w-4 h-4" aria-hidden="true" />
              <span>{preferences.tvMode ? 'Modo TV ativado' : 'Ativar modo TV'}</span>
            </button>
          </div>
        </div>
      </section>

      {/* Preferências de streaming */}
      <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#172235] p-6 space-y-5">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">
          Streaming e mosaico
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <label className="space-y-1.5">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Protocolo preferido
            </span>
            <select
              value={preferences.preferredProtocol}
              onChange={(e) => updatePreferences({ preferredProtocol: e.target.value as StreamProtocol | 'auto' })}
              className="w-full min-h-[42px] rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1220] px-3 text-xs text-slate-900 dark:text-white"
            >
              <option value="auto">Automático (WebRTC → HLS)</option>
              <option value="webrtc">WebRTC</option>
              <option value="mse">MSE</option>
              <option value="hls">HLS</option>
            </select>
          </label>

          <label className="space-y-1.5">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Qualidade padrão
            </span>
            <select
              value={preferences.quality}
              onChange={(e) => updatePreferences({ quality: e.target.value as StreamQuality })}
              className="w-full min-h-[42px] rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1220] px-3 text-xs text-slate-900 dark:text-white"
            >
              <option value="auto">Automático</option>
              <option value="eco">Econômico (substream)</option>
              <option value="high">Alta qualidade</option>
            </select>
          </label>

          <label className="space-y-1.5">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Mosaico inicial
            </span>
            <select
              value={preferences.defaultLayout}
              onChange={(e) => updatePreferences({ defaultLayout: Number(e.target.value) as MosaicLayout })}
              className="w-full min-h-[42px] rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1220] px-3 text-xs font-mono text-slate-900 dark:text-white"
            >
              <option value={1}>1 câmera</option>
              <option value={2}>2 câmeras</option>
              <option value={4}>4 câmeras</option>
            </select>
          </label>

          <label className="space-y-1.5">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
              Intervalo do rodízio (s)
            </span>
            <input
              type="number"
              min={5}
              max={120}
              value={preferences.rotationIntervalSec}
              onChange={(e) =>
                updatePreferences({ rotationIntervalSec: Math.max(5, Math.min(120, Number(e.target.value) || 15)) })
              }
              className="w-full min-h-[42px] rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1220] px-3 text-xs font-mono tabular-nums text-slate-900 dark:text-white"
            />
          </label>
        </div>
      </section>

      {/* Servidores e sessão */}
      <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#172235] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Servidores e sessão ativa
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Usuário: <strong className="text-slate-800 dark:text-slate-200">{session?.username}</strong> · Perfil: <strong className="text-slate-800 dark:text-slate-200">{session?.role}</strong> · Modo: <strong className="text-slate-800 dark:text-slate-200">{activeServer?.mode === 'demo' ? 'Demonstração local' : 'Servidor real'}</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={logout}
            className="min-h-[42px] inline-flex items-center gap-2 rounded-md border border-rose-500/40 bg-rose-500/10 px-4 text-xs font-medium text-rose-700 dark:text-rose-300 hover:bg-rose-500/20 cursor-pointer"
          >
            <LogOut className="w-4 h-4" aria-hidden="true" />
            <span>Encerrar sessão</span>
          </button>
        </div>

        <div className="divide-y divide-slate-200 dark:divide-slate-800/70 pt-2 border-t border-slate-200 dark:border-slate-800/80">
          {profiles.map((p) => (
            <div key={p.id} className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2.5 min-w-0">
                <Server className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="font-medium text-slate-900 dark:text-white truncate">
                    {p.name}
                    {p.id === activeServerId ? ' (ativo)' : ''}
                  </p>
                  <p className="font-mono text-slate-500 dark:text-slate-400 truncate">
                    {p.url}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {p.id !== activeServerId && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveServer(p.id);
                      logout();
                    }}
                    className="min-h-[36px] px-3 rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 cursor-pointer"
                  >
                    Trocar
                  </button>
                )}
                {p.mode === 'live' && (
                  <button
                    type="button"
                    onClick={() => removeProfile(p.id)}
                    className="min-h-[36px] px-3 rounded-md text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                  >
                    Remover
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Guia de atalhos e controle remoto */}
      <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#172235] p-6 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Atalhos de teclado e controle remoto
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Funciona sem mouse no desktop e com D-pad em Android TV, LG webOS e Samsung Tizen.
          </p>
        </div>
        <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 divide-y sm:divide-y-0 divide-slate-200 dark:divide-slate-800/70 text-xs">
          <div className="py-2 flex items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800/70">
            <dt className="text-slate-600 dark:text-slate-300">Alternar mosaico (1, 2 ou 4)</dt>
            <dd className="font-mono text-slate-900 dark:text-white">1 / 2 / 4</dd>
          </div>
          <div className="py-2 flex items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800/70">
            <dt className="text-slate-600 dark:text-slate-300">Sincronizar câmeras</dt>
            <dd className="font-mono text-slate-900 dark:text-white">R</dd>
          </div>
          <div className="py-2 flex items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800/70">
            <dt className="text-slate-600 dark:text-slate-300">Navegar entre câmeras (Modo TV)</dt>
            <dd className="font-mono text-slate-900 dark:text-white">Setas (D-pad)</dd>
          </div>
          <div className="py-2 flex items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800/70">
            <dt className="text-slate-600 dark:text-slate-300">Abrir câmera / confirmar</dt>
            <dd className="font-mono text-slate-900 dark:text-white">Enter / OK</dd>
          </div>
          <div className="py-2 flex items-center justify-between gap-4 border-b sm:border-b-0 border-slate-200 dark:border-slate-800/70">
            <dt className="text-slate-600 dark:text-slate-300">Voltar ao mosaico</dt>
            <dd className="font-mono text-slate-900 dark:text-white">Esc / Voltar</dd>
          </div>
          <div className="py-2 flex items-center justify-between gap-4">
            <dt className="text-slate-600 dark:text-slate-300">Teclas nativas webOS / Tizen</dt>
            <dd className="font-mono text-slate-900 dark:text-white">461 / 10009</dd>
          </div>
        </dl>
      </section>
      {/* Backup seguro de configurações (sem credenciais) */}
      <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#172235] p-6 space-y-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Exportar e importar configurações
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Transfira perfis de servidor, preferências e favoritos entre dispositivos sem incluir senhas ou tokens.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleExportBackup}
            className="min-h-[42px] inline-flex items-center gap-2 rounded-md border border-slate-300 dark:border-slate-700 px-4 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-[#1E2D45] cursor-pointer"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span>Exportar backup JSON</span>
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="min-h-[42px] inline-flex items-center gap-2 rounded-md border border-slate-300 dark:border-slate-700 px-4 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-[#1E2D45] cursor-pointer"
          >
            <Upload className="w-4 h-4" aria-hidden="true" />
            <span>Importar backup JSON</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportBackup}
            className="hidden"
          />
        </div>
        {backupFeedback && (
          <p
            role="status"
            className={`text-xs ${
              backupFeedback.ok
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            {backupFeedback.text}
          </p>
        )}
      </section>
    </div>
  );
}
