import confetti from 'canvas-confetti';

export function launchStageCelebration(): void {
  try {
    void confetti({
      particleCount: 65,
      spread: 75,
      origin: { y: 0.65 },
      colors: ['#14b8a6', '#38bdf8', '#a855f7', '#f472b6', '#fbbf24'],
    });
  } catch {
    // Abaikan di lingkungan tanpa canvas
  }
}

export function launchMiniConfetti(): void {
  try {
    void confetti({
      particleCount: 32,
      spread: 55,
      origin: { y: 0.7 },
      colors: ['#34d399', '#fbbf24', '#f472b6', '#60a5fa'],
    });
  } catch {
    // Abaikan
  }
}
