// Canvas dimensions
export const CANVAS_WIDTH = 400;
export const CANVAS_HEIGHT = 600;

// Bird
export const BIRD_RADIUS = 15;
export const BIRD_X = 80;
export const BIRD_COLOR = '#FFD700';
export const BIRD_OUTLINE_COLOR = '#B8860B';
export const BIRD_EYE_COLOR = '#000';
export const BIRD_BEAK_COLOR = '#FF6B35';

// Bird physics (velocity-based control)
export const BIRD_ACCEL = 1200; // px/s² acceleration per unit of pitch offset
export const BIRD_MAX_VELOCITY = 500; // px/s cap
export const BIRD_DRAG = 0.94; // velocity multiplier per frame when no voice
export const BIRD_VOICE_DAMPING = 0.96; // velocity damping while voice is active

// Pipes
export const PIPE_WIDTH = 52;
export const PIPE_CAP_HEIGHT = 20;
export const PIPE_CAP_OVERHANG = 4;
export const PIPE_COLOR = '#2ECC40';
export const PIPE_CAP_COLOR = '#27AE60';
export const PIPE_OUTLINE_COLOR = '#1a7a30';

// Difficulty initial values
export const INITIAL_SPEED = 120; // px/s
export const MAX_SPEED = 300;
export const SPEED_RAMP_DURATION = 60; // seconds to reach max

export const INITIAL_GAP = 180; // px
export const MIN_GAP = 90;
export const GAP_RAMP_DURATION = 60;

export const INITIAL_SPACING = 300; // px between pipe centers
export const MIN_SPACING = 180;
export const SPACING_RAMP_DURATION = 120;

// Collision
export const COLLISION_PADDING = 4; // forgiveness pixels

// Ground
export const GROUND_HEIGHT = 60;
export const GROUND_COLOR = '#DEB887';
export const GROUND_DARK_COLOR = '#8B7355';

// Sky
export const SKY_TOP_COLOR = '#87CEEB';
export const SKY_BOTTOM_COLOR = '#E0F7FA';

// Score
export const SCORE_FONT = 'bold 48px Arial';
export const SCORE_COLOR = '#FFF';
export const SCORE_OUTLINE_COLOR = '#000';

// Pitch detection
export const FFT_SIZE = 2048; // Smaller = faster detection (~46ms window at 44.1kHz)
export const MIN_VOICE_FREQ = 80;
export const MAX_VOICE_FREQ = 800;
export const EMA_ALPHA = 0.25; // Balance: responsive but not jittery
export const SILENCE_DECAY_RATE = 0.015;
export const MEDIAN_FILTER_SIZE = 3; // Small median for fast response

// Noise gate — RMS threshold filters background noise at detector level
export const NOISE_GATE_RMS = 0.01; // Industry standard (cwilso/PitchDetect)
export const NOISE_GATE_CONFIDENCE = 0.10; // NSDF confidence gate for gameplay

// Sustained pitch filtering — very short, just to reject single-frame glitches
export const SUSTAINED_PITCH_FRAMES = 3; // ~50ms at 60fps (research: 2-5 frames)
export const SUSTAINED_PITCH_TOLERANCE = 0.25; // 25% frequency tolerance

// Calibration
export const CALIBRATION_DURATION = 3000; // ms per phase
export const MIN_CALIBRATION_RANGE = 30; // Hz minimum range

// Delta time
export const MAX_DELTA_TIME = 33; // ms cap

// Game states
export type GameState = 'MENU' | 'CALIBRATING' | 'PLAYING' | 'GAME_OVER';

// Runtime-tunable game settings
export interface GameSettings {
  birdSpeed: number;       // 1-20, acceleration multiplier
  scrollSpeed: number;     // 0.2-3.0, multiplier on pipe scroll speed
  difficultyRate: number;  // 0.2-3.0, multiplier on how fast difficulty ramps
  pitchSensitivity: number; // 0.5-2.0, multiplier expanding/contracting pitch range
}

export const DEFAULT_GAME_SETTINGS: GameSettings = {
  birdSpeed: 8,
  scrollSpeed: 1.0,
  difficultyRate: 1.0,
  pitchSensitivity: 1.0,
};
