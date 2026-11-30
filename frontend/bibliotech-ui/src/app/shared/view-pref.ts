export type BookView = 'grid' | 'gallery' | 'rack';

const KEY = 'bt-catalog-view';

/** Modul de afisare ales (comun catalogului, categoriilor si recomandatelor). */
export function savedView(): BookView {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'gallery' || v === 'rack' ? v : 'grid';
  } catch { return 'grid'; }
}

export function saveView(v: BookView): void {
  try { localStorage.setItem(KEY, v); } catch { /* mod privat: ramane doar pe sesiune */ }
}
