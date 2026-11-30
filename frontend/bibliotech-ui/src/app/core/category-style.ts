/** Culori de rezerva pentru categoriile fara banner: acelasi id da mereu aceeasi culoare. */
const PALETTE: [string, string][] = [
  ['#6366f1', '#8b5cf6'], ['#0ea5e9', '#6366f1'], ['#10b981', '#0ea5e9'], ['#f59e0b', '#ef4444'],
  ['#ec4899', '#8b5cf6'], ['#14b8a6', '#22c55e'], ['#f97316', '#ec4899'], ['#3b82f6', '#06b6d4'],
];

export function categoryGradient(id: number): string {
  const [a, b] = PALETTE[Math.abs(id) % PALETTE.length];
  return `linear-gradient(135deg, ${a}, ${b})`;
}
