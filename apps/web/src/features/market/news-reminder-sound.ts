import { AUDIO_CONTEXT_STATE, NEWS_REMINDER_SOUND } from "./constants.ts";

let audioContext: AudioContext | undefined;

export async function prepareNewsReminderSound() {
  try {
    if (!audioContext || audioContext.state === AUDIO_CONTEXT_STATE.CLOSED) {
      audioContext = new AudioContext();
    }
    const audio = audioContext;
    if (audio.state !== AUDIO_CONTEXT_STATE.RUNNING) await audio.resume();
    return audio.state === AUDIO_CONTEXT_STATE.RUNNING;
  } catch {
    return false;
  }
}

export function playNewsReminderSound() {
  const audio = audioContext;
  if (audio?.state !== AUDIO_CONTEXT_STATE.RUNNING) return false;
  const { frequencies, startDelay, spacing, duration, attack, peakGain } =
    NEWS_REMINDER_SOUND;
  const start = audio.currentTime + startDelay;
  try {
    for (const [index, frequency] of frequencies.entries()) {
      const oscillator = audio.createOscillator();
      const gain = audio.createGain();
      const at = start + spacing * index;
      const end = at + duration;
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(peakGain, at + attack);
      gain.gain.linearRampToValueAtTime(0, end);
      oscillator.connect(gain);
      gain.connect(audio.destination);
      oscillator.onended = () => {
        oscillator.disconnect();
        gain.disconnect();
      };
      oscillator.start(at);
      oscillator.stop(end);
    }
    return true;
  } catch {
    return false;
  }
}
