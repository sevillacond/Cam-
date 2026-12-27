import { useEffect } from 'react';

interface TVNavigationOptions {
  enabled: boolean;
  onBack?: () => void;
  containerSelector?: string;
}

/**
 * Navegação espacial determinística para Android TV, Google TV, LG webOS e Samsung Tizen (RF-14).
 * Suporta D-pad (setas), OK (Enter) e Voltar (Escape / Backspace fora de inputs / XF86Back).
 */
export function useTVNavigation({
  enabled,
  onBack,
  containerSelector = '[data-tv-focusable="true"]',
}: TVNavigationOptions) {
  useEffect(() => {
    if (!enabled || typeof document === 'undefined') return;

    document.documentElement.classList.add('tv-mode');

    const getFocusables = (): HTMLElement[] =>
      Array.from(document.querySelectorAll<HTMLElement>(containerSelector)).filter((el) => {
        const rect = el.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0 && !el.hasAttribute('disabled');
      });

    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const isEditing =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable;

      // Teclas de retorno de Smart TVs (LG webOS 461, Samsung Tizen 10009, Escape)
      const isBackKey =
        event.key === 'Escape' ||
        event.key === 'GoBack' ||
        event.key === 'BrowserBack' ||
        event.keyCode === 461 ||
        event.keyCode === 10009;

      if (isBackKey) {
        if (onBack) {
          event.preventDefault();
          onBack();
        }
        return;
      }

      if (isEditing) return;

      const directionMap: Record<string, 'up' | 'down' | 'left' | 'right'> = {
        ArrowUp: 'up',
        ArrowDown: 'down',
        ArrowLeft: 'left',
        ArrowRight: 'right',
      };
      const dir = directionMap[event.key];
      if (!dir) return;

      const elements = getFocusables();
      if (elements.length === 0) return;

      const current = document.activeElement as HTMLElement | null;
      const currentIdx = current ? elements.indexOf(current) : -1;

      if (currentIdx === -1) {
        event.preventDefault();
        elements[0].focus();
        return;
      }

      const curRect = elements[currentIdx].getBoundingClientRect();
      const curCx = curRect.left + curRect.width / 2;
      const curCy = curRect.top + curRect.height / 2;

      let bestEl: HTMLElement | null = null;
      let bestScore = Number.POSITIVE_INFINITY;

      for (let i = 0; i < elements.length; i++) {
        if (i === currentIdx) continue;
        const rect = elements[i].getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const dx = cx - curCx;
        const dy = cy - curCy;

        const inDirection =
          (dir === 'right' && dx > 12) ||
          (dir === 'left' && dx < -12) ||
          (dir === 'down' && dy > 12) ||
          (dir === 'up' && dy < -12);

        if (!inDirection) continue;

        const primary = dir === 'left' || dir === 'right' ? Math.abs(dx) : Math.abs(dy);
        const secondary = dir === 'left' || dir === 'right' ? Math.abs(dy) : Math.abs(dx);
        const score = primary + secondary * 2.2;

        if (score < bestScore) {
          bestScore = score;
          bestEl = elements[i];
        }
      }

      if (bestEl) {
        event.preventDefault();
        bestEl.focus();
        bestEl.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.documentElement.classList.remove('tv-mode');
    };
  }, [enabled, onBack, containerSelector]);
}
