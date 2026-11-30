import confetti from 'canvas-confetti';

/** Mica sarbatoare pentru actiuni reusite. */
export function celebrate(): void {
  const colors = ['#6366f1', '#06b6d4', '#f59e0b', '#ec4899'];
  confetti({ particleCount: 90, spread: 75, origin: { y: 0.7 }, colors });
  setTimeout(() => confetti({ particleCount: 50, spread: 100, startVelocity: 25, origin: { y: 0.7 }, colors }), 180);
}
