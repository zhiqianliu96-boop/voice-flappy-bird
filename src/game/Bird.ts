import {
  BIRD_X,
  BIRD_RADIUS,
  BIRD_ACCEL,
  BIRD_MAX_VELOCITY,
  BIRD_DRAG,
  BIRD_VOICE_DAMPING,
  CANVAS_HEIGHT,
  GROUND_HEIGHT,
} from './constants';

export class Bird {
  x: number = BIRD_X;
  y: number = CANVAS_HEIGHT / 2;
  velocity: number = 0; // px/s, positive = down, negative = up
  rotation: number = 0;
  radius: number = BIRD_RADIUS;
  accelMultiplier: number = 1.0; // controlled by birdSpeed setting

  update(normalizedPitch: number | null, deltaTime: number) {
    const playableHeight = CANVAS_HEIGHT - GROUND_HEIGHT;

    if (normalizedPitch !== null) {
      // pitchOffset: how far from center
      // 0.5 = center (no force), 1.0 = full up, 0.0 = full down
      const pitchOffset = normalizedPitch - 0.5;

      // Acceleration: high pitch → negative velocity (up), low pitch → positive (down)
      const acceleration = -pitchOffset * BIRD_ACCEL * this.accelMultiplier;
      this.velocity += acceleration * deltaTime;

      // Dampen velocity while voice is active to prevent runaway
      this.velocity *= BIRD_VOICE_DAMPING;
    } else {
      // No voice — apply drag to slow down and hold altitude
      this.velocity *= BIRD_DRAG;

      // If very slow, just stop
      if (Math.abs(this.velocity) < 1) {
        this.velocity = 0;
      }
    }

    // Clamp velocity
    this.velocity = Math.max(-BIRD_MAX_VELOCITY, Math.min(BIRD_MAX_VELOCITY, this.velocity));

    // Apply velocity
    this.y += this.velocity * deltaTime;

    // Clamp to playable area and bounce off edges
    if (this.y < this.radius) {
      this.y = this.radius;
      this.velocity = Math.abs(this.velocity) * 0.3; // soft bounce down
    }
    if (this.y > playableHeight - this.radius) {
      this.y = playableHeight - this.radius;
      this.velocity = -Math.abs(this.velocity) * 0.3; // soft bounce up
    }

    // Rotation based on vertical velocity (-30 to +30 degrees)
    const targetRotation = Math.max(-30, Math.min(30, this.velocity * 0.08));
    const rotLerp = 1 - Math.exp(-6 * deltaTime);
    this.rotation += (targetRotation - this.rotation) * rotLerp;
  }

  getBounds() {
    return {
      x: this.x - this.radius,
      y: this.y - this.radius,
      width: this.radius * 2,
      height: this.radius * 2,
    };
  }

  reset() {
    this.y = CANVAS_HEIGHT / 2;
    this.velocity = 0;
    this.rotation = 0;
  }
}
