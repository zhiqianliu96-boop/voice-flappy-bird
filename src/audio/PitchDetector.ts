import {
  FFT_SIZE,
  MIN_VOICE_FREQ,
  MAX_VOICE_FREQ,
  MEDIAN_FILTER_SIZE,
  NOISE_GATE_RMS,
} from '@/game/constants';

export class PitchDetector {
  private analyser: AnalyserNode;
  private sampleRate: number;
  private recentFrequencies: number[] = [];
  private silenceCount: number = 0;
  private smoothedRms: number = 0;

  // Expose RMS so the UI can show if audio is actually flowing
  rmsLevel: number = 0;
  // Expose last stable frequency even during brief dropouts
  lastStableFrequency: number | null = null;
  // True when last detect() returned a fresh (non-stale) result
  isFreshDetection: boolean = false;
  // Expose the confidence of the last detection
  lastConfidence: number = 0;

  constructor(audioContext: AudioContext, source: MediaStreamAudioSourceNode) {
    this.analyser = audioContext.createAnalyser();
    this.analyser.fftSize = FFT_SIZE;
    this.analyser.smoothingTimeConstant = 0.85;
    source.connect(this.analyser);
    this.sampleRate = audioContext.sampleRate;
  }

  detect(): { frequency: number; confidence: number } | null {
    const timeBuf = new Float32Array(this.analyser.fftSize);
    this.analyser.getFloatTimeDomainData(timeBuf);

    // Smoothed RMS level
    let rms = 0;
    for (let i = 0; i < timeBuf.length; i++) {
      rms += timeBuf[i] * timeBuf[i];
    }
    rms = Math.sqrt(rms / timeBuf.length);
    this.smoothedRms = this.smoothedRms * 0.3 + rms * 0.7;
    this.rmsLevel = this.smoothedRms;

    // Noise gate — require minimum RMS to even try detection
    if (this.smoothedRms < NOISE_GATE_RMS) {
      this.silenceCount++;
      this.lastConfidence = 0;
      // Only clear history after sustained silence (10+ frames ~170ms)
      if (this.silenceCount > 10) {
        this.recentFrequencies = [];
        this.lastStableFrequency = null;
      }
      return null;
    }

    this.silenceCount = 0;

    // Try NSDF first (best for tonal/voiced sounds, rejects noise)
    const nsdfResult = this.detectNSDF(timeBuf);

    // Only fall back to FFT if NSDF completely fails
    // FFT is more noise-susceptible, so we use it sparingly
    const result = nsdfResult ?? this.detectFFTPeak();

    if (!result) {
      // Brief detection gap — return last stable frequency if we have one
      if (this.lastStableFrequency !== null && this.recentFrequencies.length >= 3) {
        this.isFreshDetection = false;
        this.lastConfidence = 0.1;
        return { frequency: this.lastStableFrequency, confidence: 0.1 };
      }
      this.isFreshDetection = false;
      this.lastConfidence = 0;
      return null;
    }

    this.isFreshDetection = true;
    this.lastConfidence = result.confidence;

    let frequency = result.frequency;

    // Median filter to reject outliers
    this.recentFrequencies.push(frequency);
    if (this.recentFrequencies.length > MEDIAN_FILTER_SIZE) {
      this.recentFrequencies.shift();
    }

    if (this.recentFrequencies.length >= 3) {
      const sorted = [...this.recentFrequencies].sort((a, b) => a - b);
      frequency = sorted[Math.floor(sorted.length / 2)]; // Always use median
    }

    this.lastStableFrequency = frequency;
    return { frequency, confidence: result.confidence };
  }

  private detectNSDF(timeBuf: Float32Array): { frequency: number; confidence: number } | null {
    const size = timeBuf.length;
    const minLag = Math.floor(this.sampleRate / MAX_VOICE_FREQ);
    const maxLag = Math.min(Math.ceil(this.sampleRate / MIN_VOICE_FREQ), Math.floor(size / 2));

    const nsdf = new Float32Array(maxLag + 1);

    for (let tau = minLag; tau <= maxLag; tau++) {
      let acf = 0;
      let div = 0;
      for (let j = 0; j < size - tau; j++) {
        acf += timeBuf[j] * timeBuf[j + tau];
        div += timeBuf[j] * timeBuf[j] + timeBuf[j + tau] * timeBuf[j + tau];
      }
      nsdf[tau] = div > 0 ? (2 * acf) / div : 0;
    }

    const peaks: { lag: number; val: number }[] = [];
    let inPositive = false;
    let peakLag = -1;
    let peakVal = -Infinity;

    for (let tau = minLag; tau <= maxLag; tau++) {
      if (nsdf[tau] > 0) {
        if (!inPositive) {
          inPositive = true;
          peakLag = tau;
          peakVal = nsdf[tau];
        } else if (nsdf[tau] > peakVal) {
          peakLag = tau;
          peakVal = nsdf[tau];
        }
      } else if (inPositive) {
        peaks.push({ lag: peakLag, val: peakVal });
        inPositive = false;
        peakLag = -1;
        peakVal = -Infinity;
      }
    }
    if (inPositive && peakLag > 0) {
      peaks.push({ lag: peakLag, val: peakVal });
    }

    if (peaks.length === 0) return null;

    let globalMax = 0;
    for (const p of peaks) {
      if (p.val > globalMax) globalMax = p.val;
    }

    // Voice-like sounds (humming, "aah") typically have NSDF peaks > 0.2
    // Background noise rarely exceeds 0.1
    if (globalMax < 0.12) return null;

    const keyThreshold = globalMax * 0.6;
    let bestPeak = peaks[peaks.length - 1];
    for (const p of peaks) {
      if (p.val >= keyThreshold) {
        bestPeak = p;
        break;
      }
    }

    const lag = bestPeak.lag;
    const prev = lag > minLag ? nsdf[lag - 1] : nsdf[lag];
    const curr = nsdf[lag];
    const next = lag < maxLag ? nsdf[lag + 1] : nsdf[lag];
    const denom = 2 * curr - prev - next;
    const delta = denom > 1e-10 ? (next - prev) / (2 * denom) : 0;
    const refinedLag = lag + (isFinite(delta) && Math.abs(delta) < 1 ? delta : 0);

    if (refinedLag <= 0) return null;

    const frequency = this.sampleRate / refinedLag;
    if (frequency < MIN_VOICE_FREQ || frequency > MAX_VOICE_FREQ) return null;

    return { frequency, confidence: bestPeak.val };
  }

  private detectFFTPeak(): { frequency: number; confidence: number } | null {
    const freqBuf = new Float32Array(this.analyser.frequencyBinCount);
    this.analyser.getFloatFrequencyData(freqBuf);

    const binSize = this.sampleRate / this.analyser.fftSize;
    const minBin = Math.ceil(MIN_VOICE_FREQ / binSize);
    const maxBin = Math.min(Math.floor(MAX_VOICE_FREQ / binSize), freqBuf.length - 1);

    let bestBin = minBin;
    let bestVal = freqBuf[minBin];

    for (let i = minBin + 1; i <= maxBin; i++) {
      if (freqBuf[i] > bestVal) {
        bestVal = freqBuf[i];
        bestBin = i;
      }
    }

    // Stricter threshold for FFT fallback (-45dB instead of -60dB)
    if (bestVal < -45) return null;

    const prev = bestBin > minBin ? freqBuf[bestBin - 1] : freqBuf[bestBin];
    const curr = freqBuf[bestBin];
    const next = bestBin < maxBin ? freqBuf[bestBin + 1] : freqBuf[bestBin];
    const denom = 2 * curr - prev - next;
    const delta = denom !== 0 ? (next - prev) / (2 * denom) : 0;
    const refinedBin = bestBin + (isFinite(delta) && Math.abs(delta) < 1 ? delta : 0);

    const frequency = refinedBin * binSize;
    if (frequency < MIN_VOICE_FREQ || frequency > MAX_VOICE_FREQ) return null;

    const confidence = Math.max(0, Math.min(1, (bestVal + 45) / 35));
    return { frequency, confidence };
  }

  disconnect() {
    this.analyser.disconnect();
  }
}
