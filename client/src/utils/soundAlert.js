/**
 * @file client/src/utils/soundAlert.js
 * @description Synthesizes an unmistakable two-tone emergency dispatch chime
 * using the browser Web Audio API so RED alerts work offline without external
 * audio assets.
 */

let audioCtx = null;

/**
 * Play a brief two-tone emergency alert chime if audio is enabled and allowed
 * by browser autoplay policies.
 *
 * @returns {boolean} True if playback started cleanly, false if blocked/unsupported.
 */
export function playRedAlertSound() {
  try {
    const AudioContextClass =
      window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return false;

    if (!audioCtx) {
      audioCtx = new AudioContextClass();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }

    const now = audioCtx.currentTime;
    const notes = [
      { freq: 880, start: 0, duration: 0.18 },
      { freq: 660, start: 0.2, duration: 0.18 },
      { freq: 880, start: 0.42, duration: 0.24 },
    ];

    for (const note of notes) {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(note.freq, now + note.start);

      gain.gain.setValueAtTime(0.001, now + note.start);
      gain.gain.exponentialRampToValueAtTime(0.18, now + note.start + 0.02);
      gain.gain.exponentialRampToValueAtTime(
        0.001,
        now + note.start + note.duration
      );

      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now + note.start);
      osc.stop(now + note.start + note.duration + 0.02);
    }

    return true;
  } catch (_err) {
    return false;
  }
}
