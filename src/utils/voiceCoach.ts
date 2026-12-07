let lastSpokenText = '';
let lastSpokenAt = 0;

export function isSpeechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window;
}

function pickRussianVoice(): SpeechSynthesisVoice | null {
  if (!isSpeechSupported()) return null;
  const voices = window.speechSynthesis.getVoices();
  if (!voices.length) return null;
  return (
    voices.find((v) => v.lang.toLowerCase().startsWith('ru') && v.localService) ||
    voices.find((v) => v.lang.toLowerCase().startsWith('ru')) ||
    null
  );
}

export function stopVoiceCoach(): void {
  if (!isSpeechSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore speech cancel errors
  }
}

export function speakCoachCue(
  text: string,
  options?: { force?: boolean; cooldownMs?: number }
): boolean {
  if (!isSpeechSupported()) return false;
  const cleaned = text.trim();
  if (!cleaned) return false;

  const now = Date.now();
  const cooldown = options?.cooldownMs ?? 5500;

  if (!options?.force) {
    if (cleaned === lastSpokenText && now - lastSpokenAt < cooldown * 2) {
      return false;
    }
    if (now - lastSpokenAt < cooldown) {
      return false;
    }
    if (window.speechSynthesis.speaking) {
      return false;
    }
  }

  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(cleaned);
    utterance.lang = 'ru-RU';
    utterance.rate = 1.04;
    utterance.pitch = 1.0;

    const ruVoice = pickRussianVoice();
    if (ruVoice) {
      utterance.voice = ruVoice;
    }

    lastSpokenText = cleaned;
    lastSpokenAt = now;
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    return false;
  }
}
