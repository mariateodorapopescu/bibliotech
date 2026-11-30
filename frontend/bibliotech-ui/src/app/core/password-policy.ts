/**
 * Reguli pentru parola puternica. Aceleasi reguli (fara "hints") sunt verificate si pe server
 * (validation/StrongPasswordValidator.java), deci nu se pot ocoli din browser.
 */
export interface PwRule { ok: boolean; label: string; }
export interface PwResult {
  rules: PwRule[];
  /** 0 (foarte slaba) ... 4 (puternica) */
  level: number;
  label: string;
  valid: boolean;
}

const COMMON = ['password', 'parola', 'qwerty', '123456', 'abcdef', 'iloveyou', 'letmein', 'welcome', 'admin',
  'test1234', 'bibliotech', 'biblioteca', 'azerty', 'asdfgh'];

const LABELS = ['Foarte slabă', 'Slabă', 'Medie', 'Bună', 'Puternică'];

/** hints = date personale (username, email, nume) pe care parola nu are voie sa le contina. */
export function checkPassword(p: string, hints: string[] = []): PwResult {
  const low = p.toLowerCase();
  const personal = hints.map(h => h.trim().toLowerCase().split('@')[0]).filter(h => h.length >= 3);
  const rules: PwRule[] = [
    { ok: p.length >= 10 && p.length <= 72, label: 'Între 10 și 72 de caractere' },
    { ok: /[a-zăâîșț]/.test(p), label: 'O literă mică' },
    { ok: /[A-ZĂÂÎȘȚ]/.test(p), label: 'O literă mare' },
    { ok: /[0-9]/.test(p), label: 'O cifră' },
    { ok: /[^A-Za-z0-9ăâîșțĂÂÎȘȚ]/.test(p), label: 'Un simbol (de exemplu ! ? # $ % _ -)' },
    { ok: p.length > 0 && !COMMON.some(c => low.includes(c)) && !personal.some(h => low.includes(h)),
      label: 'Nu e o parolă uzuală și nu conține numele sau emailul tău' },
  ];
  const valid = rules.every(r => r.ok);
  const basic = rules.slice(0, 5).filter(r => r.ok).length;
  let level = p.length === 0 ? 0 : basic <= 1 ? 0 : basic === 2 ? 1 : basic === 3 ? 2 : 3;
  if (valid) { level = 4; }
  return { rules, level, label: p.length === 0 ? '' : LABELS[level], valid };
}

export function isStrong(p: string, hints: string[] = []): boolean {
  return checkPassword(p, hints).valid;
}

/** Parola aleatoare care respecta regulile (pentru conturi create de administrator). */
export function generateStrongPassword(length = 14): string {
  const sets = ['abcdefghijkmnpqrstuvwxyz', 'ABCDEFGHJKLMNPQRSTUVWXYZ', '23456789', '!?#$%_-'];
  const all = sets.join('');
  const rnd = (n: number) => crypto.getRandomValues(new Uint32Array(1))[0] % n;
  const chars = sets.map(s => s[rnd(s.length)]);
  while (chars.length < length) { chars.push(all[rnd(all.length)]); }
  for (let i = chars.length - 1; i > 0; i--) {
    const j = rnd(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  const out = chars.join('');
  return isStrong(out) ? out : generateStrongPassword(length);
}
