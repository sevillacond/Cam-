export interface UrlValidationResult {
  valid: boolean;
  normalizedUrl: string;
  protocol?: 'http:' | 'https:';
  isInsecureHttp: boolean;
  hadEmbeddedCredentials: boolean;
  isLocalNetwork: boolean;
  warning?: string;
  error?: string;
}

const SENSITIVE_PARAM_PATTERN = /^(token|password|passwd|pass|secret|api[_-]?key|key|auth|authorization|cookie|session|jwt)$/i;

export function isLocalOrPrivateHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (host === 'localhost' || host === '127.0.0.1' || host === '::1' || host.endsWith('.local') || host.endsWith('.lan')) {
    return true;
  }
  if (/^10\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(host)) return true;
  if (/^192\.168\.\d{1,3}\.\d{1,3}$/.test(host)) return true;
  const match172 = host.match(/^172\.(\d{1,3})\.\d{1,3}\.\d{1,3}$/);
  if (match172) {
    const secondOctet = Number(match172[1]);
    if (secondOctet >= 16 && secondOctet <= 31) return true;
  }
  // Faixa Tailscale CGNAT (100.64.0.0/10)
  const matchTailscale = host.match(/^100\.(\d{1,3})\.\d{1,3}\.\d{1,3}$/);
  if (matchTailscale) {
    const secondOctet = Number(matchTailscale[1]);
    if (secondOctet >= 64 && secondOctet <= 127) return true;
  }
  return false;
}

export function validateServerUrl(rawInput: string): UrlValidationResult {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      valid: false,
      normalizedUrl: '',
      isInsecureHttp: false,
      hadEmbeddedCredentials: false,
      isLocalNetwork: false,
      error: 'Informe o endereço do servidor LightNVR.',
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      valid: false,
      normalizedUrl: '',
      isInsecureHttp: false,
      hadEmbeddedCredentials: false,
      isLocalNetwork: false,
      error: 'URL inválida. Utilize o formato https://nvr.exemplo.local ou http://192.168.x.x:8080.',
    };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return {
      valid: false,
      normalizedUrl: '',
      isInsecureHttp: false,
      hadEmbeddedCredentials: false,
      isLocalNetwork: false,
      error: 'Apenas protocolos HTTP e HTTPS são permitidos.',
    };
  }

  const hadEmbeddedCredentials = Boolean(parsed.username || parsed.password);
  parsed.username = '';
  parsed.password = '';
  parsed.search = '';
  parsed.hash = '';

  const normalizedUrl = parsed.toString().replace(/\/+$/, '');
  const isInsecureHttp = parsed.protocol === 'http:';
  const isLocalNetwork = isLocalOrPrivateHost(parsed.hostname);

  const warnings: string[] = [];
  if (hadEmbeddedCredentials) {
    warnings.push('Credenciais embutidas na URL foram removidas por segurança. Utilize a tela de login.');
  }
  if (isInsecureHttp) {
    warnings.push(
      isLocalNetwork
        ? 'Conexão HTTP sem criptografia. Recomendada apenas em rede local controlada ou via VPN (WireGuard/Tailscale).'
        : 'Atenção: conexão HTTP fora da rede local expõe credenciais e imagens em texto claro. Use HTTPS.'
    );
  }

  return {
    valid: true,
    normalizedUrl,
    protocol: parsed.protocol,
    isInsecureHttp,
    hadEmbeddedCredentials,
    isLocalNetwork,
    warning: warnings.length > 0 ? warnings.join(' ') : undefined,
  };
}

/** Remove credenciais, tokens e parâmetros sensíveis de URLs ou mensagens de log. */
export function sanitizeMessage(input: string): string {
  if (!input) return '';
  return input
    .replace(/(https?:\/\/)([^:@/\s]+):([^@/\s]+)@/gi, '$1[redigido]@')
    .replace(/(bearer\s+)[a-zA-Z0-9\-._~+/]+=*/gi, '$1[redigido]')
    .replace(/((?:password|passwd|token|api[_-]?key|secret|session)\s*[:=]\s*)["']?[^"'\s,&}]+["']?/gi, '$1[redigido]');
}

export function sanitizeUrlForLog(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    parsed.username = '';
    parsed.password = '';
    for (const key of Array.from(parsed.searchParams.keys())) {
      if (SENSITIVE_PARAM_PATTERN.test(key)) {
        parsed.searchParams.set(key, '[redigido]');
      }
    }
    return parsed.toString();
  } catch {
    return sanitizeMessage(rawUrl);
  }
}

export function isSafeMediaUrl(rawUrl: string | undefined): boolean {
  if (!rawUrl) return false;
  try {
    const parsed = new URL(rawUrl, typeof window !== 'undefined' ? window.location.origin : 'https://localhost');
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}
