import {
  INITIAL_SPEED,
  MAX_SPEED,
  SPEED_RAMP_DURATION,
  INITIAL_GAP,
  MIN_GAP,
  GAP_RAMP_DURATION,
  INITIAL_SPACING,
  MIN_SPACING,
  SPACING_RAMP_DURATION,
} from './constants';

export class DifficultyManager {
  private elapsedTime: number = 0;
  speedMultiplier: number = 1.0;
  rateMultiplier: number = 1.0;

  update(deltaTime: number) {
    this.elapsedTime += deltaTime;
  }

  getSpeed(): number {
    const effectiveDuration = SPEED_RAMP_DURATION / this.rateMultiplier;
    const t = Math.min(this.elapsedTime / effectiveDuration, 1);
    return (INITIAL_SPEED + (MAX_SPEED - INITIAL_SPEED) * t) * this.speedMultiplier;
  }

  getGapSize(): number {
    const effectiveDuration = GAP_RAMP_DURATION / this.rateMultiplier;
    const t = Math.min(this.elapsedTime / effectiveDuration, 1);
    return INITIAL_GAP + (MIN_GAP - INITIAL_GAP) * t;
  }

  getSpacing(): number {
    const effectiveDuration = SPACING_RAMP_DURATION / this.rateMultiplier;
    const t = Math.min(this.elapsedTime / effectiveDuration, 1);
    return INITIAL_SPACING + (MIN_SPACING - INITIAL_SPACING) * t;
  }

  reset() {
    this.elapsedTime = 0;
  }
}
