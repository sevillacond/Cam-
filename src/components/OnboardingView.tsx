import { useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Lock,
  MonitorPlay,
  Plus,
  RefreshCw,
  Server,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { LightNVRClient } from '../packages/lightnvr-sdk/client';
import { LightNVRError, type ServerProfile } from '../packages/lightnvr-sdk/types';
import { validateServerUrl } from '../packages/lightnvr-sdk/urlValidator';
import { useOctoCamStore } from '../store/useOctoCamStore';
import { PWAInstallButton } from '../pwa/PWAComponents';

export function OnboardingView() {
  const {
    profiles,
    activeServerId,
    addOrUpdateProfile,
    removeProfile,
    setActiveServer,
    setSession,
    setServerCapabilities,
    setCameras,
    enterDemoMode,
    addDiagnostic,
  } = useOctoCamStore();

  const liveProfiles = profiles.filter((p) => p.mode === 'live');
  const selectedProfile = liveProfiles.find((p) => p.id === activeServerId) ?? null;

  const [step, setStep] = useState<'select' | 'add' | 'login'>(
    selectedProfile ? 'login' : liveProfiles.length > 0 ? 'select' : 'add'
  );

  // Formulário de cadastro de servidor
  const [serverName, setServerName] = useState('Debian NVR Local');
  const [serverUrl, setServerUrl] = useState('');
  const [remoteUrl, setRemoteUrl] = useState('');
  const [allowHttp, setAllowHttp] = useState(false);
  const [probeState, setProbeState] = useState<'idle' | 'testing' | 'ok' | 'error'>('idle');
  const [probeMessage, setProbeMessage] = useState('');
  const [detectedVersion, setDetectedVersion] = useState<string | undefined>();

  // Formulário de login
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const urlCheck = validateServerUrl(serverUrl);
  const remoteCheck = remoteUrl.trim() ? validateServerUrl(remoteUrl) : null;

  const handleTestConnection = async () => {
    setProbeMessage('');
    if (!urlCheck.valid) {
      setProbeState('error');
      setProbeMessage(urlCheck.error ?? 'URL inválida.');
      return;
    }
    if (urlCheck.isInsecureHttp && !allowHttp) {
      setProbeState('error');
      setProbeMessage('Marque a confirmação abaixo para permitir HTTP em rede local controlada.');
      return;
    }

    setProbeState('testing');
    try {
      const client = new LightNVRClient({
        baseUrl: urlCheck.normalizedUrl,
        onLog: (entry) => addDiagnostic(entry.category, entry.level, entry.code, entry.message),
      });
      const caps = await client.probeCapabilities();
      setServerCapabilities(caps);
      setDetectedVersion(caps.version);
      if (caps.reachable) {
        setProbeState('ok');
        setProbeMessage(`Servidor respondeu (${caps.version}). Pronto para autenticar.`);
      } else {
        setProbeState('error');
        setProbeMessage(caps.notes.join(' ') || 'Servidor inacessível pelo navegador.');
      }
    } catch (err) {
      setProbeState('error');
      setProbeMessage(err instanceof Error ? err.message : 'Falha ao testar conexão.');
    }
  };

  const handleSaveServer = (e: FormEvent) => {
    e.preventDefault();
    if (!urlCheck.valid) {
      setProbeState('error');
      setProbeMessage(urlCheck.error ?? 'URL inválida.');
      return;
    }
    if (urlCheck.isInsecureHttp && !allowHttp) {
      setProbeState('error');
      setProbeMessage('Confirme o risco de usar HTTP antes de salvar o perfil.');
      return;
    }
    if (remoteCheck && !remoteCheck.valid) {
      setProbeState('error');
      setProbeMessage(`URL remota inválida: ${remoteCheck.error}`);
      return;
    }

    const profile: ServerProfile = {
      id: `srv_${Date.now()}`,
      name: serverName.trim() || 'Servidor LightNVR',
      url: urlCheck.normalizedUrl,
      remoteUrl: remoteCheck?.valid ? remoteCheck.normalizedUrl : undefined,
      allowInsecureHttp: urlCheck.isInsecureHttp,
      detectedVersion,
      mode: 'live',
      createdAt: new Date().toISOString(),
    };

    addOrUpdateProfile(profile);
    setActiveServer(profile.id);
    addDiagnostic('network', 'info', 'PROFILE_SAVED', `Perfil "${profile.name}" salvo (${profile.url}).`);
    setAuthError(null);
    setStep('login');
  };

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedProfile) return;
    setAuthError(null);
    setAuthLoading(true);

    try {
      const client = new LightNVRClient({
        baseUrl: selectedProfile.url,
        onLog: (entry) => addDiagnostic(entry.category, entry.level, entry.code, entry.message),
      });
      const session = await client.login(selectedProfile.id, username, password);
      const tokenClient = new LightNVRClient({
        baseUrl: selectedProfile.url,
        getToken: () => session.token,
        onLog: (entry) => addDiagnostic(entry.category, entry.level, entry.code, entry.message),
      });

      const [caps, streams] = await Promise.all([
        tokenClient.probeCapabilities(),
        tokenClient.getStreams().catch(() => []),
      ]);

      setSession(session);
      setServerCapabilities(caps);
      setCameras(streams);
      addOrUpdateProfile({
        ...selectedProfile,
        detectedVersion: caps.version,
        lastConnectedAt: new Date().toISOString(),
      });
      setPassword('');
    } catch (err) {
      if (err instanceof LightNVRError) {
        setAuthError(err.message);
        addDiagnostic('auth', 'error', err.code, err.message);
      } else {
        setAuthError('Não foi possível autenticar no servidor LightNVR.');
      }
    } finally {
      setAuthLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F6FA] dark:bg-[#0B1220] text-[#0B1220] dark:text-[#E8EEF8]">
      <header className="flex items-center justify-between gap-6 px-6 md:px-10 py-5 border-b border-slate-200 dark:border-slate-800/80">
        <span className="text-lg font-bold tracking-tight whitespace-nowrap shrink-0">
          OctoCam
        </span>
        <div className="flex items-center gap-3">
          <PWAInstallButton compact />
          <button
            type="button"
            onClick={enterDemoMode}
            data-tv-focusable="true"
            className="min-h-[40px] px-4 py-2 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:bg-slate-200/60 dark:hover:bg-[#172235] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Abrir demonstração local
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-6 md:p-10">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
          {/* Coluna editorial esquerda */}
          <div className="lg:col-span-5 space-y-6">
            <div className="space-y-3">
              <p className="text-xs font-medium text-[#2563EB] dark:text-[#60A5FA]">
                Cliente para LightNVR
              </p>
              <h1
                className="text-3xl md:text-4xl font-bold tracking-tight leading-tight text-slate-900 dark:text-white"
                style={{ textWrap: 'balance' }}
              >
                Videomonitoramento local, rápido e direto do seu servidor.
              </h1>
              <p className="text-sm md:text-[15px] text-slate-600 dark:text-slate-400 leading-relaxed max-w-md">
                Conecte-se ao seu servidor LightNVR na rede local ou via VPN para acompanhar mosaicos ao vivo, consultar gravações e diagnosticar streams sem duplicar configurações.
              </p>
            </div>

            <div className="space-y-3 pt-4 border-t border-slate-200 dark:border-slate-800/80 text-xs text-slate-600 dark:text-slate-400">
              <div className="flex items-start gap-3">
                <ShieldCheck className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA] shrink-0 mt-0.5" aria-hidden="true" />
                <span>Credenciais e sessões não são salvas em texto claro no navegador.</span>
              </div>
              <div className="flex items-start gap-3">
                <MonitorPlay className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA] shrink-0 mt-0.5" aria-hidden="true" />
                <span>Compatível com Web, PWA, toque móvel e navegação por controle remoto de TV.</span>
              </div>
              <div className="flex items-start gap-3">
                <Lock className="w-4 h-4 text-[#2563EB] dark:text-[#60A5FA] shrink-0 mt-0.5" aria-hidden="true" />
                <span>Sem dependência de nuvem ou serviços de IA em tempo de execução.</span>
              </div>
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={enterDemoMode}
                data-tv-focusable="true"
                className="inline-flex items-center gap-2 text-sm font-medium text-[#2563EB] dark:text-[#60A5FA] hover:underline cursor-pointer"
              >
                <span>Validar interface com câmeras de demonstração</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-500">
                Usa dados locais simulados para teste de mosaicos, timeline e controle remoto.
              </p>
            </div>
          </div>

          {/* Coluna funcional direita */}
          <div className="lg:col-span-7 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#172235] p-6 md:p-8">
            {liveProfiles.length > 0 && (
              <div className="flex items-center gap-2 pb-5 mb-6 border-b border-slate-200 dark:border-slate-800/80">
                <button
                  type="button"
                  onClick={() => setStep('select')}
                  className={`min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    step === 'select'
                      ? 'bg-[#2563EB] text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  Servidores ({liveProfiles.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setProbeState('idle');
                    setProbeMessage('');
                    setStep('add');
                  }}
                  className={`min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    step === 'add'
                      ? 'bg-[#2563EB] text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  Novo servidor
                </button>
                {selectedProfile && (
                  <button
                    type="button"
                    onClick={() => setStep('login')}
                    className={`min-h-[38px] px-3 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      step === 'login'
                        ? 'bg-[#2563EB] text-white'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    Entrar
                  </button>
                )}
              </div>
            )}

            {step === 'select' && liveProfiles.length > 0 && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                    Escolha um servidor
                  </h2>
                  <button
                    type="button"
                    onClick={() => setStep('add')}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#2563EB] dark:text-[#60A5FA] hover:underline cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Adicionar</span>
                  </button>
                </div>

                <div className="divide-y divide-slate-200 dark:divide-slate-800/80">
                  {liveProfiles.map((profile) => (
                    <div
                      key={profile.id}
                      className="py-3.5 flex items-center justify-between gap-4"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setActiveServer(profile.id);
                          setAuthError(null);
                          setStep('login');
                        }}
                        data-tv-focusable="true"
                        className="flex-1 text-left flex items-center gap-3 min-w-0 cursor-pointer group"
                      >
                        <Server className="w-4 h-4 text-slate-400 group-hover:text-[#60A5FA] shrink-0" aria-hidden="true" />
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
                            {profile.name}
                          </p>
                          <p className="text-xs font-mono text-slate-500 dark:text-slate-400 truncate tabular-nums">
                            {profile.url}
                            {profile.detectedVersion ? ` · ${profile.detectedVersion}` : ''}
                          </p>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => removeProfile(profile.id)}
                        className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-md text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer"
                        aria-label={`Remover servidor ${profile.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {step === 'add' && (
              <form onSubmit={handleSaveServer} className="space-y-5">
                <div>
                  <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                    Cadastrar servidor LightNVR
                  </h2>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Informe o endereço HTTPS (recomendado) ou HTTP na rede local controlada.
                  </p>
                </div>

                <div className="space-y-4">
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      Nome do perfil
                    </span>
                    <input
                      type="text"
                      value={serverName}
                      onChange={(e) => setServerName(e.target.value)}
                      placeholder="Ex.: Debian Casa Principal"
                      required
                      className="w-full min-h-[44px] rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1220] px-3.5 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      URL do servidor LightNVR
                    </span>
                    <input
                      type="url"
                      value={serverUrl}
                      onChange={(e) => {
                        setServerUrl(e.target.value);
                        setProbeState('idle');
                      }}
                      placeholder="https://nvr.sua-rede.local ou http://192.168.1.50:8080"
                      required
                      className="w-full min-h-[44px] rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1220] px-3.5 text-sm font-mono text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      URL remota opcional (WireGuard / Tailscale)
                    </span>
                    <input
                      type="url"
                      value={remoteUrl}
                      onChange={(e) => setRemoteUrl(e.target.value)}
                      placeholder="https://debian-nvr.tailnet.ts.net"
                      className="w-full min-h-[44px] rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1220] px-3.5 text-sm font-mono text-slate-900 dark:text-white placeholder:text-slate-400 focus:border-[#2563EB] focus:outline-none"
                    />
                  </label>

                  {serverUrl.trim() && urlCheck.warning && (
                    <div className="rounded-md border border-amber-500/40 bg-amber-500/10 p-3.5 text-xs text-amber-800 dark:text-amber-200 space-y-2">
                      <div className="flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" aria-hidden="true" />
                        <p className="leading-relaxed">{urlCheck.warning}</p>
                      </div>
                      {urlCheck.isInsecureHttp && (
                        <label className="flex items-center gap-2 pt-1 cursor-pointer select-none">
                          <input
                            type="checkbox"
                            checked={allowHttp}
                            onChange={(e) => setAllowHttp(e.target.checked)}
                            className="w-4 h-4 rounded border-amber-500/60 accent-[#2563EB]"
                          />
                          <span>Compreendo o risco e desejo usar HTTP neste ambiente controlado.</span>
                        </label>
                      )}
                    </div>
                  )}

                  {probeMessage && (
                    <div
                      role="status"
                      className={`rounded-md border px-3.5 py-2.5 text-xs leading-relaxed ${
                        probeState === 'ok'
                          ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200'
                          : 'border-rose-500/40 bg-rose-500/10 text-rose-800 dark:text-rose-200'
                      }`}
                    >
                      {probeMessage}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-2">
                  <button
                    type="button"
                    onClick={handleTestConnection}
                    disabled={probeState === 'testing'}
                    data-tv-focusable="true"
                    className="min-h-[44px] inline-flex items-center gap-2 rounded-md border border-slate-300 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-[#1E2D45] transition-colors disabled:opacity-60 cursor-pointer"
                  >
                    <RefreshCw className={`w-4 h-4 ${probeState === 'testing' ? 'animate-spin' : ''}`} aria-hidden="true" />
                    <span>{probeState === 'testing' ? 'Testando...' : 'Testar conexão'}</span>
                  </button>
                  <button
                    type="submit"
                    data-tv-focusable="true"
                    className="min-h-[44px] inline-flex items-center gap-2 rounded-md bg-[#2563EB] px-5 py-2 text-sm font-medium text-white hover:bg-[#1D4ED8] transition-colors cursor-pointer"
                  >
                    <span>Salvar e continuar</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </form>
            )}

            {step === 'login' && selectedProfile && (
              <form onSubmit={handleLogin} className="space-y-5">
                <div>
                  <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                    Entrar em {selectedProfile.name}
                  </h2>
                  <p className="mt-1 text-xs font-mono text-slate-500 dark:text-slate-400">
                    {selectedProfile.url}
                  </p>
                </div>

                {selectedProfile.allowInsecureHttp && (
                  <div className="flex items-start gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-200">
                    <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>Conexão HTTP local ativa. Utilize HTTPS ou VPN sempre que possível.</span>
                  </div>
                )}

                <div className="space-y-4">
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      Usuário do LightNVR
                    </span>
                    <input
                      type="text"
                      autoComplete="username"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      required
                      className="w-full min-h-[44px] rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1220] px-3.5 text-sm text-slate-900 dark:text-white focus:border-[#2563EB] focus:outline-none"
                    />
                  </label>

                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      Senha
                    </span>
                    <input
                      type="password"
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      className="w-full min-h-[44px] rounded-md border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-[#0B1220] px-3.5 text-sm text-slate-900 dark:text-white focus:border-[#2563EB] focus:outline-none"
                    />
                  </label>
                </div>

                {authError && (
                  <div
                    role="alert"
                    className="rounded-md border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-800 dark:text-rose-200"
                  >
                    {authError}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setStep('select')}
                    className="text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                  >
                    Trocar servidor
                  </button>
                  <button
                    type="submit"
                    disabled={authLoading}
                    data-tv-focusable="true"
                    className="min-h-[44px] inline-flex items-center gap-2 rounded-md bg-[#2563EB] px-6 py-2 text-sm font-medium text-white hover:bg-[#1D4ED8] transition-colors disabled:opacity-60 cursor-pointer"
                  >
                    {authLoading && <RefreshCw className="w-4 h-4 animate-spin" aria-hidden="true" />}
                    <span>{authLoading ? 'Autenticando...' : 'Autenticar'}</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
