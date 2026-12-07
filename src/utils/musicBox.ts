/**
 * Pure Web Audio API Winter Music Box ("初雪八音盒")
 * Zero external audio assets required; works across iOS/Android/WeChat upon user gesture.
 */

const MELODY_NOTES: Array<{ freq: number; dur: number; harmony?: number }> = [
  // Pentatonic / warm major winter lullaby phrase 1
  { freq: 523.25, dur: 0.55, harmony: 261.63 }, // C5 + C4
  { freq: 659.25, dur: 0.55 },                 // E5
  { freq: 783.99, dur: 0.55, harmony: 392.00 }, // G5 + G4
  { freq: 659.25, dur: 0.55 },                 // E5
  { freq: 880.00, dur: 0.80, harmony: 440.00 }, // A5 + A4
  { freq: 783.99, dur: 0.85, harmony: 392.00 }, // G5 + G4
  // Phrase 2
  { freq: 698.46, dur: 0.55, harmony: 349.23 }, // F5 + F4
  { freq: 659.25, dur: 0.55 },                 // E5
  { freq: 587.33, dur: 0.55, harmony: 293.66 }, // D5 + D4
  { freq: 659.25, dur: 0.55 },                 // E5
  { freq: 523.25, dur: 1.15, harmony: 261.63 }, // C5 + C4
  // Phrase 3 (gentle rise)
  { freq: 587.33, dur: 0.55, harmony: 293.66 }, // D5
  { freq: 659.25, dur: 0.55 },                 // E5
  { freq: 783.99, dur: 0.55, harmony: 329.63 }, // G5
  { freq: 1046.50, dur: 0.85, harmony: 523.25 },// C6
  { freq: 880.00, dur: 0.65, harmony: 440.00 }, // A5
  { freq: 783.99, dur: 0.90, harmony: 392.00 }, // G5
  // Phrase 4 (warm resolution)
  { freq: 659.25, dur: 0.55, harmony: 329.63 }, // E5
  { freq: 587.33, dur: 0.55 },                 // D5
  { freq: 523.25, dur: 0.70, harmony: 261.63 }, // C5
  { freq: 587.33, dur: 0.55, harmony: 293.66 }, // D5
  { freq: 523.25, dur: 1.40, harmony: 261.63 }, // C5
];

class WinterMusicBox {
  private ctx: AudioContext | null = null;
  private isPlaying = false;
  private timerId: number | null = null;
  private chimeTimers: number[] = [];
  private stepIndex = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        try {
          this.ctx = new AudioCtx();
        } catch {
          return null;
        }
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playBellNote(freq: number, duration: number, volume = 0.08) {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    overtone.type = 'triangle';
    overtone.frequency.setValueAtTime(freq * 2, now);

    const overtoneGain = ctx.createGain();
    overtoneGain.gain.setValueAtTime(volume * 0.25, now);
    overtoneGain.gain.exponentialRampToValueAtTime(0.0001, now + duration * 0.6);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration * 1.45);

    osc.connect(gain);
    overtone.connect(overtoneGain);
    overtoneGain.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    overtone.start(now);
    osc.stop(now + duration * 1.5);
    overtone.stop(now + duration * 1.5);
  }

  private scheduleNextNote = () => {
    if (!this.isPlaying) return;
    const note = MELODY_NOTES[this.stepIndex % MELODY_NOTES.length];
    this.playBellNote(note.freq, note.dur, 0.075);
    if (note.harmony) {
      this.playBellNote(note.harmony, note.dur * 1.3, 0.038);
    }
    this.stepIndex = (this.stepIndex + 1) % MELODY_NOTES.length;
    this.timerId = window.setTimeout(this.scheduleNextNote, note.dur * 1000);
  };

  public start(): boolean {
    const ctx = this.ensureContext();
    if (!ctx) return false;
    if (this.isPlaying) return true;
    this.isPlaying = true;
    this.scheduleNextNote();
    return true;
  }

  public stop(): void {
    this.isPlaying = false;
    if (this.timerId !== null) {
      clearTimeout(this.timerId);
      this.timerId = null;
    }
    for (const id of this.chimeTimers) {
      clearTimeout(id);
    }
    this.chimeTimers = [];
  }

  public toggle(): boolean {
    if (this.isPlaying) {
      this.stop();
      return false;
    } else {
      return this.start();
    }
  }

  public getPlayingState(): boolean {
    return this.isPlaying;
  }

  /**
   * Play a magical sparkling arpeggio when the user opens the Lidong gift/envelope.
   */
  public playSurpriseChime(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    for (const id of this.chimeTimers) {
      clearTimeout(id);
    }
    this.chimeTimers = [];
    const chimeFreqs = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
    chimeFreqs.forEach((f, idx) => {
      const id = window.setTimeout(() => {
        this.playBellNote(f, 0.9, 0.065);
      }, idx * 75);
      this.chimeTimers.push(id);
    });
  }
}

export const musicBox = new WinterMusicBox();
