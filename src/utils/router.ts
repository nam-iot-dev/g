export type AppRoute =
  | 'home'
  | 'extension'
  | 'guides'
  | 'camera'
  | 'video'
  | 'pdf'
  | 'wordbooks'
  | 'review'
  | 'learn'
  | 'settings'
  | 'pitch';

export const ROUTE_PATHS: Record<AppRoute, string> = {
  home: '/',
  extension: '/extension',
  guides: '/guides',
  camera: '/camera',
  video: '/video',
  pdf: '/pdf',
  wordbooks: '/wordbooks',
  review: '/review',
  learn: '/learn',
  settings: '/settings',
  pitch: '/pitch',
};

export const ROUTE_TITLES: Record<AppRoute, string> = {
  home: 'Hualolend — Hệ sinh thái học tiếng Anh từ đời thực',
  extension: 'Tiện ích Chrome — Hualolend',
  guides: 'Hướng dẫn & Phương pháp học — Hualolend',
  camera: 'Camera — Hualolend',
  video: 'Hualo Video song ngữ — Hualolend',
  pdf: 'PDF & Document Reader — Hualolend',
  wordbooks: 'Bộ sưu tập & Sổ từ — Hualolend',
  review: 'Ôn tập FSRS — Hualolend',
  learn: 'Lộ trình học tập — Hualolend',
  settings: 'Cài đặt & Đồng bộ — Hualolend',
  pitch: 'Bài thuyết trình (Pitch Deck) — Hualolend',
};

export const PUBLIC_ROUTES: ReadonlySet<AppRoute> = new Set<AppRoute>([
  'home',
  'extension',
  'guides',
  'pitch',
]);

export function isPublicRoute(route: AppRoute): boolean {
  return PUBLIC_ROUTES.has(route);
}

/**
 * Resolves a browser pathname + search string into a canonical AppRoute.
 * Supports clean URLs (/extension, /pdf, /video, ...) and legacy query links (?tab=, ?tool=, ?yt=).
 */
export function resolveRouteFromLocation(pathname: string, search: string): AppRoute {
  const cleanPath = (pathname || '/').replace(/\/+$/, '').toLowerCase() || '/';
  const params = new URLSearchParams(search || '');

  // Legacy query deep links keep working seamlessly
  if (params.get('yt') || params.get('readUrl')) return 'video';
  if (params.get('tool') === 'pdf') return 'pdf';

  const tabParam = params.get('tab');
  if (cleanPath === '/') {
    if (tabParam === 'video') return 'video';
    if (tabParam === 'capture') return 'camera';
    if (tabParam === 'learn' || tabParam === 'knowledge') return 'learn';
    if (tabParam === 'settings') return 'settings';
    if (tabParam === 'review' || params.get('mode') === 'review') return 'review';
    if (tabParam === 'deck') return 'wordbooks';
    return 'home';
  }

  switch (cleanPath) {
    case '/extension':
    case '/extension/feature':
    case '/features':
      return 'extension';
    case '/guides':
    case '/guide':
    case '/blog':
      return 'guides';
    case '/camera':
    case '/capture':
    case '/camera-dex':
      return 'camera';
    case '/video':
    case '/videos':
    case '/watch':
      return 'video';
    case '/pdf':
    case '/pdf-reader':
    case '/reader':
      return 'pdf';
    case '/wordbooks':
    case '/deck':
    case '/collection':
      return 'wordbooks';
    case '/review':
    case '/flashcards':
      return 'review';
    case '/learn':
    case '/path':
    case '/knowledge':
      return 'learn';
    case '/settings':
    case '/account':
      return 'settings';
    case '/pitch':
    case '/pitch-deck':
    case '/slides':
      return 'pitch';
    default:
      return 'home';
  }
}

export function buildPathForRoute(route: AppRoute): string {
  return ROUTE_PATHS[route] || '/';
}
