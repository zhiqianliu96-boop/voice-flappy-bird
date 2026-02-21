import { CALIBRATION_DURATION, MIN_CALIBRATION_RANGE } from '@/game/constants';

export type CalibrationPhase = 'idle' | 'low' | 'high' | 'done';

export interface CalibrationResult {
  minFreq: number;
  maxFreq: number;
}

const STORAGE_KEY = 'flappy-calibration';

export class CalibrationManager {
  private phase: CalibrationPhase = 'idle';
  private samples: number[] = [];
  private startTime = 0;
  private minFreq = 0;
  private maxFreq = 0;
  private onPhaseChange?: (phase: CalibrationPhase, progress: number) => void;
  private onComplete?: (result: CalibrationResult | null) => void;
  private timerHandle: ReturnType<typeof setTimeout> | null = null;
  private retryCount = 0;
  private static readonly MAX_RETRIES = 2;
  private static readonly MIN_SAMPLES_FIRST_TRY = 3;
  private static readonly MIN_SAMPLES_RETRY = 1;

  constructor(
    onPhaseChange?: (phase: CalibrationPhase, progress: number) => void,
    onComplete?: (result: CalibrationResult | null) => void
  ) {
    this.onPhaseChange = onPhaseChange;
    this.onComplete = onComplete;
  }

  start() {
    this.phase = 'low';
    this.samples = [];
    this.retryCount = 0;
    this.startTime = Date.now();
    this.onPhaseChange?.('low', 0);

    this.timerHandle = setTimeout(() => {
      this.finishLowPhase();
    }, CALIBRATION_DURATION);
  }

  addSample(frequency: number) {
    if (this.phase === 'low' || this.phase === 'high') {
      this.samples.push(frequency);
      const elapsed = Date.now() - this.startTime;
      const progress = Math.min(elapsed / CALIBRATION_DURATION, 1);
      this.onPhaseChange?.(this.phase, progress);
    }
  }

  private finishLowPhase() {
    const minRequired = this.retryCount === 0
      ? CalibrationManager.MIN_SAMPLES_FIRST_TRY
      : CalibrationManager.MIN_SAMPLES_RETRY;

    if (this.samples.length < minRequired) {
      if (this.retryCount < CalibrationManager.MAX_RETRIES) {
        // Not enough samples — retry
        this.retryCount++;
        this.phase = 'low';
        this.samples = [];
        this.startTime = Date.now();
        this.onPhaseChange?.('low', 0);
        this.timerHandle = setTimeout(() => this.finishLowPhase(), CALIBRATION_DURATION);
        return;
      }
      // Max retries exhausted with no samples at all — fail
      if (this.samples.length === 0) {
        this.phase = 'idle';
        this.onComplete?.(null);
        return;
      }
    }

    const sorted = [...this.samples].sort((a, b) => a - b);
    const idx = Math.floor(sorted.length * 0.1);
    this.minFreq = sorted[idx];

    this.phase = 'high';
    this.samples = [];
    this.retryCount = 0;
    this.startTime = Date.now();
    this.onPhaseChange?.('high', 0);

    this.timerHandle = setTimeout(() => {
      this.finishHighPhase();
    }, CALIBRATION_DURATION);
  }

  private finishHighPhase() {
    const minRequired = this.retryCount === 0
      ? CalibrationManager.MIN_SAMPLES_FIRST_TRY
      : CalibrationManager.MIN_SAMPLES_RETRY;

    if (this.samples.length < minRequired) {
      if (this.retryCount < CalibrationManager.MAX_RETRIES) {
        // Not enough samples — retry
        this.retryCount++;
        this.phase = 'high';
        this.samples = [];
        this.startTime = Date.now();
        this.onPhaseChange?.('high', 0);
        this.timerHandle = setTimeout(() => this.finishHighPhase(), CALIBRATION_DURATION);
        return;
      }
      // Max retries exhausted with no samples at all — fail
      if (this.samples.length === 0) {
        this.phase = 'idle';
        this.onComplete?.(null);
        return;
      }
    }

    const sorted = [...this.samples].sort((a, b) => a - b);
    const idx = Math.floor(sorted.length * 0.9);
    this.maxFreq = sorted[Math.min(idx, sorted.length - 1)];

    const range = this.maxFreq - this.minFreq;
    if (range < MIN_CALIBRATION_RANGE) {
      // Range too small, fail
      this.phase = 'idle';
      this.onComplete?.(null);
      return;
    }

    const result = { minFreq: this.minFreq, maxFreq: this.maxFreq };
    this.saveCalibration(result);
    this.phase = 'done';
    this.onComplete?.(result);
  }

  normalize(hz: number, sensitivity: number = 1.0): number {
    if (this.maxFreq <= this.minFreq) return 0.5;
    const range = this.maxFreq - this.minFreq;
    const center = (this.minFreq + this.maxFreq) / 2;
    // Sensitivity contracts/expands the effective range around center
    const effectiveRange = range / sensitivity;
    const effectiveMin = center - effectiveRange / 2;
    return Math.max(0, Math.min(1, (hz - effectiveMin) / effectiveRange));
  }

  getPhase(): CalibrationPhase {
    return this.phase;
  }

  loadCalibration(): CalibrationResult | null {
    if (typeof window === 'undefined') return null;
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as CalibrationResult;
        if (parsed.minFreq && parsed.maxFreq && parsed.maxFreq - parsed.minFreq >= MIN_CALIBRATION_RANGE) {
          this.minFreq = parsed.minFreq;
          this.maxFreq = parsed.maxFreq;
          this.phase = 'done';
          return parsed;
        }
      }
    } catch {
      // ignore
    }
    return null;
  }

  startLowOnly() {
    this.phase = 'low';
    this.samples = [];
    this.retryCount = 0;
    this.startTime = Date.now();
    this.onPhaseChange?.('low', 0);

    this.timerHandle = setTimeout(() => {
      this.finishSinglePhase('low');
    }, CALIBRATION_DURATION);
  }

  startHighOnly() {
    this.phase = 'high';
    this.samples = [];
    this.retryCount = 0;
    this.startTime = Date.now();
    this.onPhaseChange?.('high', 0);

    this.timerHandle = setTimeout(() => {
      this.finishSinglePhase('high');
    }, CALIBRATION_DURATION);
  }

  private finishSinglePhase(which: 'low' | 'high') {
    const minRequired = this.retryCount === 0
      ? CalibrationManager.MIN_SAMPLES_FIRST_TRY
      : CalibrationManager.MIN_SAMPLES_RETRY;

    if (this.samples.length < minRequired) {
      if (this.retryCount < CalibrationManager.MAX_RETRIES) {
        // Not enough samples — retry
        this.retryCount++;
        this.phase = which;
        this.samples = [];
        this.startTime = Date.now();
        this.onPhaseChange?.(which, 0);
        this.timerHandle = setTimeout(() => this.finishSinglePhase(which), CALIBRATION_DURATION);
        return;
      }
      // Max retries exhausted with no samples — fail gracefully
      if (this.samples.length === 0) {
        this.phase = 'idle';
        this.onComplete?.(null);
        return;
      }
    }

    const sorted = [...this.samples].sort((a, b) => a - b);

    if (which === 'low') {
      const idx = Math.floor(sorted.length * 0.1);
      this.minFreq = sorted[idx];
    } else {
      const idx = Math.floor(sorted.length * 0.9);
      this.maxFreq = sorted[Math.min(idx, sorted.length - 1)];
    }

    if (this.minFreq > 0 && this.maxFreq > 0 && this.maxFreq - this.minFreq >= MIN_CALIBRATION_RANGE) {
      const result = { minFreq: this.minFreq, maxFreq: this.maxFreq };
      this.saveCalibration(result);
      this.phase = 'done';
      this.onComplete?.(result);
    } else {
      // Keep phase as done if we had a valid range before, just update the one value
      if (this.minFreq > 0 && this.maxFreq > 0) {
        const result = { minFreq: this.minFreq, maxFreq: this.maxFreq };
        this.saveCalibration(result);
        this.phase = 'done';
        this.onComplete?.(result);
      } else {
        this.phase = 'idle';
        this.onComplete?.(null);
      }
    }
  }

  getMinFreq(): number {
    return this.minFreq;
  }

  getMaxFreq(): number {
    return this.maxFreq;
  }

  setCalibration(result: CalibrationResult) {
    this.minFreq = result.minFreq;
    this.maxFreq = result.maxFreq;
  }

  private saveCalibration(result: CalibrationResult) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(result));
    } catch {
      // ignore
    }
  }

  destroy() {
    if (this.timerHandle) {
      clearTimeout(this.timerHandle);
      this.timerHandle = null;
    }
  }
}
