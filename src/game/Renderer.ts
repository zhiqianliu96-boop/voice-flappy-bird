import {
  CANVAS_WIDTH,
  CANVAS_HEIGHT,
  BIRD_COLOR,
  BIRD_OUTLINE_COLOR,
  BIRD_EYE_COLOR,
  BIRD_BEAK_COLOR,
  PIPE_WIDTH,
  PIPE_CAP_HEIGHT,
  PIPE_CAP_OVERHANG,
  PIPE_COLOR,
  PIPE_CAP_COLOR,
  PIPE_OUTLINE_COLOR,
  GROUND_HEIGHT,
  GROUND_COLOR,
  GROUND_DARK_COLOR,
  SKY_TOP_COLOR,
  SKY_BOTTOM_COLOR,
  SCORE_FONT,
  SCORE_COLOR,
  SCORE_OUTLINE_COLOR,
} from './constants';
import { Bird } from './Bird';
import { PipeManager } from './PipeManager';

export class Renderer {
  private ctx: CanvasRenderingContext2D;
  private groundOffset: number = 0;

  constructor(ctx: CanvasRenderingContext2D) {
    this.ctx = ctx;
  }

  clear() {
    this.ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  }

  drawBackground() {
    const gradient = this.ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT - GROUND_HEIGHT);
    gradient.addColorStop(0, SKY_TOP_COLOR);
    gradient.addColorStop(1, SKY_BOTTOM_COLOR);
    this.ctx.fillStyle = gradient;
    this.ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT - GROUND_HEIGHT);

    // Clouds (simple decorative)
    this.ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
    this.drawCloud(50, 80, 40);
    this.drawCloud(200, 120, 30);
    this.drawCloud(320, 60, 35);
    this.drawCloud(150, 200, 25);
  }

  private drawCloud(x: number, y: number, size: number) {
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.arc(x, y, size, 0, Math.PI * 2);
    ctx.arc(x + size * 0.8, y - size * 0.3, size * 0.7, 0, Math.PI * 2);
    ctx.arc(x + size * 1.2, y, size * 0.6, 0, Math.PI * 2);
    ctx.arc(x - size * 0.5, y, size * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }

  drawGround(speed: number, deltaTime: number) {
    const groundY = CANVAS_HEIGHT - GROUND_HEIGHT;

    // Scroll ground
    this.groundOffset = (this.groundOffset + speed * deltaTime) % 24;

    // Ground body
    this.ctx.fillStyle = GROUND_COLOR;
    this.ctx.fillRect(0, groundY, CANVAS_WIDTH, GROUND_HEIGHT);

    // Ground top edge
    this.ctx.fillStyle = GROUND_DARK_COLOR;
    this.ctx.fillRect(0, groundY, CANVAS_WIDTH, 4);

    // Ground texture stripes
    this.ctx.fillStyle = GROUND_DARK_COLOR;
    for (let x = -this.groundOffset; x < CANVAS_WIDTH; x += 24) {
      this.ctx.fillRect(x, groundY + 10, 12, 4);
      this.ctx.fillRect(x + 12, groundY + 20, 12, 4);
    }
  }

  drawPipes(pipeManager: PipeManager) {
    const ctx = this.ctx;

    for (const pipe of pipeManager.pipes) {
      const rects = pipeManager.getPipeRects(pipe);

      // Top pipe body
      ctx.fillStyle = PIPE_COLOR;
      ctx.fillRect(rects.top.x, rects.top.y, rects.top.width, rects.top.height);

      // Top pipe outline
      ctx.strokeStyle = PIPE_OUTLINE_COLOR;
      ctx.lineWidth = 2;
      ctx.strokeRect(rects.top.x, rects.top.y, rects.top.width, rects.top.height);

      // Top pipe cap
      const topCapY = rects.top.height - PIPE_CAP_HEIGHT;
      ctx.fillStyle = PIPE_CAP_COLOR;
      ctx.fillRect(
        pipe.x - PIPE_CAP_OVERHANG,
        topCapY,
        PIPE_WIDTH + PIPE_CAP_OVERHANG * 2,
        PIPE_CAP_HEIGHT
      );
      ctx.strokeRect(
        pipe.x - PIPE_CAP_OVERHANG,
        topCapY,
        PIPE_WIDTH + PIPE_CAP_OVERHANG * 2,
        PIPE_CAP_HEIGHT
      );

      // Bottom pipe body
      ctx.fillStyle = PIPE_COLOR;
      ctx.fillRect(rects.bottom.x, rects.bottom.y, rects.bottom.width, rects.bottom.height);

      // Bottom pipe outline
      ctx.strokeRect(rects.bottom.x, rects.bottom.y, rects.bottom.width, rects.bottom.height);

      // Bottom pipe cap
      ctx.fillStyle = PIPE_CAP_COLOR;
      ctx.fillRect(
        pipe.x - PIPE_CAP_OVERHANG,
        rects.bottom.y,
        PIPE_WIDTH + PIPE_CAP_OVERHANG * 2,
        PIPE_CAP_HEIGHT
      );
      ctx.strokeRect(
        pipe.x - PIPE_CAP_OVERHANG,
        rects.bottom.y,
        PIPE_WIDTH + PIPE_CAP_OVERHANG * 2,
        PIPE_CAP_HEIGHT
      );

      // Pipe highlight (sheen)
      ctx.fillStyle = 'rgba(255, 255, 255, 0.15)';
      ctx.fillRect(rects.top.x + 6, rects.top.y, 8, rects.top.height);
      ctx.fillRect(rects.bottom.x + 6, rects.bottom.y, 8, rects.bottom.height);
    }
  }

  drawBird(bird: Bird) {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(bird.x, bird.y);
    ctx.rotate((bird.rotation * Math.PI) / 180);

    const r = bird.radius;

    // Body
    ctx.fillStyle = BIRD_COLOR;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    // Outline
    ctx.strokeStyle = BIRD_OUTLINE_COLOR;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Wing
    ctx.fillStyle = BIRD_OUTLINE_COLOR;
    ctx.beginPath();
    ctx.ellipse(-2, 2, r * 0.6, r * 0.35, -0.3, 0, Math.PI * 2);
    ctx.fill();

    // Eye (white)
    ctx.fillStyle = '#FFF';
    ctx.beginPath();
    ctx.arc(r * 0.35, -r * 0.2, r * 0.3, 0, Math.PI * 2);
    ctx.fill();

    // Eye (pupil)
    ctx.fillStyle = BIRD_EYE_COLOR;
    ctx.beginPath();
    ctx.arc(r * 0.45, -r * 0.2, r * 0.15, 0, Math.PI * 2);
    ctx.fill();

    // Beak
    ctx.fillStyle = BIRD_BEAK_COLOR;
    ctx.beginPath();
    ctx.moveTo(r * 0.6, 0);
    ctx.lineTo(r * 1.3, r * 0.15);
    ctx.lineTo(r * 0.6, r * 0.35);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  }

  drawScore(score: number) {
    const ctx = this.ctx;
    const text = score.toString();
    ctx.font = SCORE_FONT;
    ctx.textAlign = 'center';

    // Outline
    ctx.strokeStyle = SCORE_OUTLINE_COLOR;
    ctx.lineWidth = 6;
    ctx.lineJoin = 'round';
    ctx.strokeText(text, CANVAS_WIDTH / 2, 70);

    // Fill
    ctx.fillStyle = SCORE_COLOR;
    ctx.fillText(text, CANVAS_WIDTH / 2, 70);
  }

  drawMenuOverlay() {
    const ctx = this.ctx;

    // Semi-transparent overlay
    ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // Title
    ctx.font = 'bold 36px Arial';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FFF';
    ctx.strokeStyle = '#000';
    ctx.lineWidth = 4;
    ctx.strokeText('Voice Flappy', CANVAS_WIDTH / 2, 180);
    ctx.fillText('Voice Flappy', CANVAS_WIDTH / 2, 180);

    ctx.font = 'bold 28px Arial';
    ctx.strokeText('Bird', CANVAS_WIDTH / 2, 220);
    ctx.fillText('Bird', CANVAS_WIDTH / 2, 220);

    // Instructions
    ctx.font = '18px Arial';
    ctx.lineWidth = 3;
    ctx.strokeText('Control the bird with', CANVAS_WIDTH / 2, 300);
    ctx.fillText('Control the bird with', CANVAS_WIDTH / 2, 300);
    ctx.strokeText('your voice pitch!', CANVAS_WIDTH / 2, 328);
    ctx.fillText('your voice pitch!', CANVAS_WIDTH / 2, 328);

    ctx.font = 'bold 20px Arial';
    ctx.fillStyle = '#FFD700';
    ctx.strokeText('Click to Start', CANVAS_WIDTH / 2, 400);
    ctx.fillText('Click to Start', CANVAS_WIDTH / 2, 400);
  }

  render(
    bird: Bird,
    pipeManager: PipeManager,
    score: number,
    speed: number,
    deltaTime: number
  ) {
    this.clear();
    this.drawBackground();
    this.drawPipes(pipeManager);
    this.drawGround(speed, deltaTime);
    this.drawBird(bird);
    this.drawScore(score);
  }
}
