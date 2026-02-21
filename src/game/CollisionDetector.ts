import { COLLISION_PADDING, CANVAS_HEIGHT, GROUND_HEIGHT } from './constants';
import { Bird } from './Bird';
import { Pipe, PipeManager } from './PipeManager';

interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

function rectsOverlap(a: Rect, b: Rect): boolean {
  return (
    a.x < b.x + b.width &&
    a.x + a.width > b.x &&
    a.y < b.y + b.height &&
    a.y + a.height > b.y
  );
}

export class CollisionDetector {
  check(bird: Bird, pipeManager: PipeManager): boolean {
    const birdBounds = bird.getBounds();

    // Apply forgiveness padding (shrink bird hitbox)
    const birdRect: Rect = {
      x: birdBounds.x + COLLISION_PADDING,
      y: birdBounds.y + COLLISION_PADDING,
      width: birdBounds.width - COLLISION_PADDING * 2,
      height: birdBounds.height - COLLISION_PADDING * 2,
    };

    // Check ground collision
    const groundY = CANVAS_HEIGHT - GROUND_HEIGHT;
    if (birdRect.y + birdRect.height > groundY) {
      return true;
    }

    // Check ceiling collision
    if (birdRect.y < 0) {
      return true;
    }

    // Check pipe collisions
    for (const pipe of pipeManager.pipes) {
      const rects = pipeManager.getPipeRects(pipe);

      if (rectsOverlap(birdRect, rects.top) || rectsOverlap(birdRect, rects.bottom)) {
        return true;
      }
    }

    return false;
  }
}
