import {
  CANVAS_WIDTH,
  CANVAS_HEIGHT,
  PIPE_WIDTH,
  GROUND_HEIGHT,
  INITIAL_GAP,
  INITIAL_SPACING,
} from './constants';

export interface Pipe {
  x: number;
  gapY: number; // center of gap
  gapSize: number;
  scored: boolean;
}

export class PipeManager {
  pipes: Pipe[] = [];
  private nextSpawnX: number = CANVAS_WIDTH + 200;

  spawn(gapSize: number, spacing: number) {
    const playableHeight = CANVAS_HEIGHT - GROUND_HEIGHT;
    const minGapCenter = gapSize / 2 + 40;
    const maxGapCenter = playableHeight - gapSize / 2 - 40;
    const gapY = minGapCenter + Math.random() * (maxGapCenter - minGapCenter);

    this.pipes.push({
      x: this.nextSpawnX,
      gapY,
      gapSize,
      scored: false,
    });

    this.nextSpawnX += spacing;
  }

  update(speed: number, deltaTime: number, gapSize: number, spacing: number): number {
    let scoreIncrement = 0;

    // Move pipes left
    const dx = speed * deltaTime;
    for (const pipe of this.pipes) {
      pipe.x -= dx;
    }
    this.nextSpawnX -= dx;

    // Remove off-screen pipes (recycling)
    this.pipes = this.pipes.filter((p) => p.x + PIPE_WIDTH > -50);

    // Spawn new pipes when needed
    while (this.nextSpawnX < CANVAS_WIDTH + spacing) {
      this.spawn(gapSize, spacing);
    }

    return scoreIncrement;
  }

  checkScore(birdX: number): number {
    let score = 0;
    for (const pipe of this.pipes) {
      if (!pipe.scored && pipe.x + PIPE_WIDTH < birdX) {
        pipe.scored = true;
        score++;
      }
    }
    return score;
  }

  reset() {
    this.pipes = [];
    this.nextSpawnX = CANVAS_WIDTH + 200;
  }

  getPipeRects(pipe: Pipe) {
    const playableHeight = CANVAS_HEIGHT - GROUND_HEIGHT;
    const topBottom = pipe.gapY - pipe.gapSize / 2;
    const bottomTop = pipe.gapY + pipe.gapSize / 2;

    return {
      top: { x: pipe.x, y: 0, width: PIPE_WIDTH, height: topBottom },
      bottom: {
        x: pipe.x,
        y: bottomTop,
        width: PIPE_WIDTH,
        height: playableHeight - bottomTop,
      },
    };
  }
}
