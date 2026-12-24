export function announceQueueNumber(
  code: string,
  counterName: string,
  soundEnabled: boolean
): void {
  if (!soundEnabled || code === '---') return;

  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (AudioCtx) {
      const ctx = new AudioCtx();
      const now = ctx.currentTime;

      const playTone = (freq: number, start: number, duration: number) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, start);
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.exponentialRampToValueAtTime(0.12, start + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + duration);
      };

      playTone(587.33, now, 0.22);
      playTone(783.99, now + 0.18, 0.35);

      window.setTimeout(() => {
        void ctx.close().catch(() => {});
      }, 900);
    }
  } catch {
    // AudioContext blocked or unavailable
  }

  try {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const spokenCode = code.replace('-', ' ');
      const utterance = new SpeechSynthesisUtterance(
        `Nomor antrian ${spokenCode}, silakan menuju ${counterName}`
      );
      utterance.lang = 'id-ID';
      utterance.rate = 0.95;
      window.speechSynthesis.speak(utterance);
    }
  } catch {
    // Speech synthesis unavailable
  }
}
