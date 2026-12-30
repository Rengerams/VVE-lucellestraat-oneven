import React from 'react';
import { AlertTriangle, RefreshCw, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  title?: string;
  description?: string;
  retryLabel?: string;
  secondaryActionLabel?: string;
  onSecondaryAction?: () => void;
  fullScreen?: boolean;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

const CHUNK_ERROR_RE =
  /Failed to fetch dynamically imported module|Importing a module script failed|ChunkLoadError|Loading chunk/i;

function isChunkLoadError(message: string): boolean {
  return CHUNK_ERROR_RE.test(message);
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Er trad een onverwachte weergavefout op.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('ErrorBoundary caught error:', error, info.componentStack);
    const msg = error?.message || '';
    if (isChunkLoadError(msg)) {
      try {
        const key = 'vve-chunk-recover-ts';
        const last = Number(window.sessionStorage.getItem(key) || '0');
        if (Date.now() - last > 15000) {
          window.sessionStorage.setItem(key, String(Date.now()));
          void this.handleClearCacheReload();
        }
      } catch {
        // Ignore storage restrictions
      }
    }
  }

  private handleReset = (): void => {
    if (isChunkLoadError(this.state.message)) {
      void this.handleClearCacheReload();
      return;
    }
    this.setState({ hasError: false, message: '' });
  };

  private handleClearCacheReload = async (): Promise<void> => {
    try {
      if ('serviceWorker' in navigator) {
        const regs = await navigator.serviceWorker.getRegistrations();
        await Promise.all(regs.map((r) => r.unregister()));
      }
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
    } catch {
      // Proceed with reload even if cache clearing is blocked
    }
    window.location.reload();
  };

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const {
      title = 'Onderdeel kon niet worden geladen',
      description = 'Er ging iets mis bij het weergeven van dit scherm. Probeer het opnieuw.',
      retryLabel = 'Opnieuw proberen',
      secondaryActionLabel,
      onSecondaryAction,
      fullScreen = false,
    } = this.props;

    return (
      <div
        role="alert"
        className={`flex items-center justify-center ${
          fullScreen
            ? 'fixed inset-0 z-40 bg-[#F8F7F4] text-[#1C1917] safe-p-4'
            : 'min-h-[260px] w-full rounded-lg border border-amber-200 bg-amber-50/70 p-6 text-stone-900'
        }`}
      >
        <div className="max-w-md space-y-4 rounded-xl border border-stone-200 bg-white p-6 text-center shadow-sm">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-amber-100 text-amber-800">
            <AlertTriangle className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h2 className="text-base font-semibold text-stone-900">{title}</h2>
            <p className="text-sm leading-relaxed text-stone-600">{description}</p>
            {this.state.message && (
              <p className="rounded bg-stone-100 px-3 py-1.5 font-mono text-[11px] text-stone-500 break-words">
                {this.state.message}
              </p>
            )}
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
            <button
              type="button"
              onClick={this.handleReset}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#1E3A8A] px-4 py-2 text-xs font-medium text-white hover:bg-[#172D6E]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{retryLabel}</span>
            </button>
            <button
              type="button"
              onClick={this.handleClearCacheReload}
              className="inline-flex items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-xs font-medium text-stone-800 hover:bg-stone-50"
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Cache vernieuwen &amp; herladen</span>
            </button>
            {secondaryActionLabel && onSecondaryAction && (
              <button
                type="button"
                onClick={onSecondaryAction}
                className="inline-flex items-center rounded-lg border border-stone-300 bg-white px-4 py-2 text-xs font-medium text-stone-800 hover:bg-stone-50"
              >
                {secondaryActionLabel}
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }
}
