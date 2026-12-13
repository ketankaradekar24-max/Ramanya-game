export type RuntimeTarget = 'desktop-web' | 'mobile-web' | 'capacitor-android' | 'desktop-native';

export interface PlatformInfo {
  target: RuntimeTarget;
  hasTouch: boolean;
  isMobileViewport: boolean;
  isLandscape: boolean;
  pixelRatioCap: number;
}

class PlatformAdapterImpl {
  detect(): PlatformInfo {
    const win = window as Window & {
      Capacitor?: { isNativePlatform?: () => boolean; getPlatform?: () => string };
      electronAPI?: unknown;
      __TAURI__?: unknown;
    };

    const hasTouch =
      'ontouchstart' in window ||
      navigator.maxTouchPoints > 0 ||
      window.matchMedia('(pointer: coarse)').matches;

    const isMobileViewport = window.innerWidth < 1024;
    const isLandscape = window.innerWidth >= window.innerHeight;

    let target: RuntimeTarget = 'desktop-web';
    if (win.Capacitor?.isNativePlatform?.() || win.Capacitor?.getPlatform?.() === 'android') {
      target = 'capacitor-android';
    } else if (win.electronAPI || win.__TAURI__) {
      target = 'desktop-native';
    } else if (hasTouch && (isMobileViewport || /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent))) {
      target = 'mobile-web';
    }

    return {
      target,
      hasTouch,
      isMobileViewport,
      isLandscape,
      pixelRatioCap: target === 'mobile-web' || target === 'capacitor-android' ? 1.75 : 2.0,
    };
  }

  async tryRequestFullscreen(element: HTMLElement): Promise<void> {
    try {
      if (!document.fullscreenElement && element.requestFullscreen) {
        await element.requestFullscreen();
      }
    } catch {
      // Ignore fullscreen denial on restricted iframes/browsers
    }
  }

  async tryExitFullscreen(): Promise<void> {
    try {
      if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore
    }
  }
}

export const PlatformAdapter = new PlatformAdapterImpl();
