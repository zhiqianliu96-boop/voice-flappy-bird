import { CANVAS_WIDTH, CANVAS_HEIGHT, MAX_DELTA_TIME, GameState, GameSettings, DEFAULT_GAME_SETTINGS } from './constants';
import { Bird } from './Bird';
import { PipeManager } from './PipeManager';
import { CollisionDetector } from './CollisionDetector';
import { DifficultyManager } from './DifficultyManager';
import { Renderer } from './Renderer';

export interface GameCallbacks {
  onStateChange?: (state: GameState) => void;
  onScoreChange?: (score: number) => void;
  onGameOver?: (score: number) => void;
}

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private renderer: Renderer;
  bird: Bird;
  private pipeManager: PipeManager;
  private collisionDetector: CollisionDetector;
  difficultyManager: DifficultyManager;
  private animationFrame: number | null = null;
  private lastTime: number = 0;
  private _state: GameState = 'MENU';
  private _score: number = 0;
  private normalizedPitch: number | null = null;
  private callbacks: GameCallbacks;
  private paused: boolean = false;
  private screenShakeTimer: number = 0;
  private scorePopTimer: number = 0;

  constructor(canvas: HTMLCanvasElement, callbacks: GameCallbacks = {}) {
    this.canvas = canvas;
    canvas.width = CANVAS_WIDTH;
    canvas.height = CANVAS_HEIGHT;

    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Failed to get 2d context');
    this.ctx = ctx;

    this.renderer = new Renderer(this.ctx);
    this.bird = new Bird();
    this.pipeManager = new PipeManager();
    this.collisionDetector = new CollisionDetector();
    this.difficultyManager = new DifficultyManager();
    this.callbacks = callbacks;

    this.handleVisibilityChange = this.handleVisibilityChange.bind(this);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
  }

  get state(): GameState {
    return this._state;
  }

  get score(): number {
    return this._score;
  }

  applySettings(settings: GameSettings) {
    this.bird.accelMultiplier = settings.birdSpeed / 8; // normalize around default of 8
    this.difficultyManager.speedMultiplier = settings.scrollSpeed;
    this.difficultyManager.rateMultiplier = settings.difficultyRate;
  }

  setState(newState: GameState) {
    this._state = newState;
    this.callbacks.onStateChange?.(newState);
  }

  setPitch(normalizedPitch: number | null) {
    this.normalizedPitch = normalizedPitch;
  }

  startCalibration() {
    this.setState('CALIBRATING');
  }

  startGame() {
    this.bird.reset();
    this.pipeManager.reset();
    this.difficultyManager.reset();
    this._score = 0;
    this.paused = false;
    this.callbacks.onScoreChange?.(0);
    this.screenShakeTimer = 0;
    this.scorePopTimer = 0;
    this.setState('PLAYING');
  }

  returnToMenu() {
    this.setState('MENU');
  }

  start() {
    this.lastTime = performance.now();
    this.loop(this.lastTime);
  }

  private loop = (time: number) => {
    let deltaTime = (time - this.lastTime) / 1000;
    this.lastTime = time;

    // Cap delta time to prevent huge jumps
    deltaTime = Math.min(deltaTime, MAX_DELTA_TIME / 1000);

    if (!this.paused) {
      this.update(deltaTime);
    }
    this.draw(this.paused ? 0 : deltaTime);

    this.animationFrame = requestAnimationFrame(this.loop);
  };

  private update(deltaTime: number) {
    if (this._state === 'PLAYING') {
      // Update difficulty
      this.difficultyManager.update(deltaTime);
      const speed = this.difficultyManager.getSpeed();
      const gapSize = this.difficultyManager.getGapSize();
      const spacing = this.difficultyManager.getSpacing();

      // Update bird
      this.bird.update(this.normalizedPitch, deltaTime);

      // Update pipes
      this.pipeManager.update(speed, deltaTime, gapSize, spacing);

      // Check score
      const newPoints = this.pipeManager.checkScore(this.bird.x);
      if (newPoints > 0) {
        this._score += newPoints;
        this.scorePopTimer = 0.3;
        this.callbacks.onScoreChange?.(this._score);
      }

      // Check collisions
      if (this.collisionDetector.check(this.bird, this.pipeManager)) {
        this.screenShakeTimer = 0.3;
        this.paused = true;
        this.callbacks.onGameOver?.(this._score);
        this.setState('GAME_OVER');
      }

      // Update timers
      if (this.screenShakeTimer > 0) this.screenShakeTimer -= deltaTime;
      if (this.scorePopTimer > 0) this.scorePopTimer -= deltaTime;
    }
  }

  private draw(deltaTime: number) {
    const ctx = this.ctx;

    ctx.save();

    // Screen shake effect
    if (this.screenShakeTimer > 0) {
      const intensity = this.screenShakeTimer * 15;
      ctx.translate(
        (Math.random() - 0.5) * intensity,
        (Math.random() - 0.5) * intensity
      );
    }

    const speed =
      this._state === 'PLAYING' ? this.difficultyManager.getSpeed() : 0;

    if (this._state === 'MENU') {
      this.renderer.clear();
      this.renderer.drawBackground();
      this.renderer.drawGround(30, deltaTime);
      // Draw idle bird floating
      this.bird.y = CANVAS_HEIGHT / 2 + Math.sin(performance.now() / 500) * 15;
      this.renderer.drawBird(this.bird);
      this.renderer.drawMenuOverlay();
    } else if (this._state === 'PLAYING' || this._state === 'GAME_OVER') {
      this.renderer.render(this.bird, this.pipeManager, this._score, speed, deltaTime);
    } else if (this._state === 'CALIBRATING') {
      this.renderer.clear();
      this.renderer.drawBackground();
      this.renderer.drawGround(0, 0);
      this.bird.y = CANVAS_HEIGHT / 2 + Math.sin(performance.now() / 500) * 15;
      this.renderer.drawBird(this.bird);
    }

    ctx.restore();
  }

  private wasPausedByVisibility = false;

  private handleVisibilityChange() {
    if (document.hidden && this._state === 'PLAYING') {
      this.paused = true;
      this.wasPausedByVisibility = true;
    } else if (this.wasPausedByVisibility) {
      this.paused = false;
      this.wasPausedByVisibility = false;
      this.lastTime = performance.now();
    }
  }

  destroy() {
    if (this.animationFrame) {
      cancelAnimationFrame(this.animationFrame);
    }
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
  }
}
