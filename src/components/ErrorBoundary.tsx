import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
  fallbackTitle?: string;
  compact?: boolean;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

/**
 * Isola falhas inesperadas de renderização para evitar tela branca em sessões
 * contínuas de monitoramento (PRD §2 — estabilidade de 8 h).
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Não envia stack traces ou dados sensíveis a serviços externos.
  }

  private handleReset = () => {
    this.setState({ hasError: false });
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    if (this.props.compact) {
      return (
        <div className="w-full h-full flex flex-col items-center justify-center bg-[#0B1220] text-slate-200 gap-2 p-4 text-center">
          <AlertTriangle className="w-5 h-5 text-amber-400" aria-hidden="true" />
          <p className="text-xs font-medium">
            {this.props.fallbackTitle ?? 'Falha isolada nesta câmera'}
          </p>
          <button
            type="button"
            onClick={this.handleReset}
            className="min-h-[34px] inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-[#172235] px-3 text-[11px] font-medium text-slate-100 hover:bg-[#1E2D45] cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Recuperar</span>
          </button>
        </div>
      );
    }

    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F4F6FA] dark:bg-[#0B1220] p-6">
        <div className="max-w-md w-full rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-[#172235] p-6 text-center space-y-4">
          <AlertTriangle className="w-8 h-8 text-amber-500 mx-auto" aria-hidden="true" />
          <div className="space-y-1">
            <h1 className="text-base font-semibold text-slate-900 dark:text-white">
              {this.props.fallbackTitle ?? 'Ocorreu uma falha inesperada'}
            </h1>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              O erro foi contido localmente. Tente recuperar a visualização ou recarregue a página.
            </p>
          </div>
          <div className="flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={this.handleReset}
              className="min-h-[42px] inline-flex items-center gap-2 rounded-md bg-[#2563EB] px-4 text-xs font-medium text-white hover:bg-[#1D4ED8] cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              <span>Tentar novamente</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
}
