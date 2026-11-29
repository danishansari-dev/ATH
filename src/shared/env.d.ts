/**
 * Ambient browser API declarations for modern Chromium capabilities not yet present
 * in all TypeScript DOM library releases (CSS Custom Highlight API + Navigation API).
 */

interface HighlightRangeHit {
  highlight: Highlight;
  ranges: AbstractRange[];
}

interface HighlightRegistry {
  highlightsFromPoint?(
    x: number,
    y: number,
    options?: { shadowRoots?: ShadowRoot[] }
  ): HighlightRangeHit[];
}

interface NavigationNavigateEvent extends Event {
  readonly destination?: { url: string };
}

interface NavigationLike extends EventTarget {
  addEventListener(
    type: 'navigatesuccess' | 'navigate',
    listener: (event: NavigationNavigateEvent) => void,
    options?: boolean | AddEventListenerOptions
  ): void;
  removeEventListener(
    type: 'navigatesuccess' | 'navigate',
    listener: (event: NavigationNavigateEvent) => void,
    options?: boolean | EventListenerOptions
  ): void;
}

interface PerformanceMemoryLike {
  usedJSHeapSize: number;
  totalJSHeapSize: number;
  jsHeapSizeLimit: number;
}

interface Window {
  navigation?: NavigationLike;
}

interface Performance {
  memory?: PerformanceMemoryLike;
}
