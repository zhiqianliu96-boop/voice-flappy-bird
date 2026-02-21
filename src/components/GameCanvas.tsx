'use client';

import { useRef, useEffect, useCallback, useState } from 'react';
import { useGameEngine } from '@/hooks/useGameEngine';
import { usePitchDetection } from '@/hooks/usePitchDetection';
import { CANVAS_WIDTH, CANVAS_HEIGHT, GameSettings, DEFAULT_GAME_SETTINGS } from '@/game/constants';
import CalibrationScreen from './CalibrationScreen';
import GameOverScreen from './GameOverScreen';
import PitchIndicator from './PitchIndicator';
import GameController from './GameController';

export default function GameCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [micPromptShown, setMicPromptShown] = useState(false);
  const settingsRef = useRef<GameSettings>(DEFAULT_GAME_SETTINGS);

  const {
    gameState,
    score,
    finalScore,
    initEngine,
    setPitch,
    startCalibration,
    startGame,
    returnToMenu,
    applySettings,
  } = useGameEngine(canvasRef);

  const pitch = usePitchDetection();

  // Initialize engine on mount
  useEffect(() => {
    initEngine();
  }, [initEngine]);

  // Auto-start mic on mount if permission was already granted
  useEffect(() => {
    if (pitch.isListening) return;
    navigator.permissions?.query({ name: 'microphone' as PermissionName })
      .then((result) => {
        if (result.state === 'granted') {
          pitch.startMic();
        }
      })
      .catch(() => { /* permissions API not supported, user will click */ });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Resume AudioContext on first user interaction (needed if auto-started without gesture)
  useEffect(() => {
    const handleInteraction = () => {
      pitch.resumeAudioContext();
      window.removeEventListener('click', handleInteraction);
      window.removeEventListener('touchstart', handleInteraction);
      window.removeEventListener('keydown', handleInteraction);
    };
    window.addEventListener('click', handleInteraction);
    window.addEventListener('touchstart', handleInteraction);
    window.addEventListener('keydown', handleInteraction);
    return () => {
      window.removeEventListener('click', handleInteraction);
      window.removeEventListener('touchstart', handleInteraction);
      window.removeEventListener('keydown', handleInteraction);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Cleanup mic on unmount
  useEffect(() => {
    return () => {
      pitch.stopMic();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Wire pitch to engine
  useEffect(() => {
    setPitch(pitch.normalizedPitch);
  }, [pitch.normalizedPitch, setPitch]);

  // Responsive scaling
  useEffect(() => {
    const updateScale = () => {
      if (!containerRef.current) return;
      const parent = containerRef.current.parentElement;
      if (!parent) return;
      const maxW = Math.min(parent.clientWidth - 32, 600);
      const maxH = window.innerHeight - 120;
      const s = Math.min(maxW / CANVAS_WIDTH, maxH / CANVAS_HEIGHT, 1.5);
      setScale(s);
    };

    updateScale();
    window.addEventListener('resize', updateScale);
    return () => window.removeEventListener('resize', updateScale);
  }, []);

  // Handle settings changes from controller
  const handleSettingsChange = useCallback((settings: GameSettings) => {
    settingsRef.current = settings;
    applySettings(settings);
    pitch.setSensitivity(settings.pitchSensitivity);
  }, [applySettings, pitch]);

  // Handle recalibrate (full)
  const handleRecalibrate = useCallback(() => {
    pitch.clearCalibration();
    startCalibration();
    pitch.startCalibration((result) => {
      if (result) startGame();
    });
  }, [pitch, startCalibration, startGame]);

  // Handle calibrate low only
  const handleCalibrateLow = useCallback(() => {
    startCalibration();
    pitch.calibrateLow((result) => {
      if (result) startGame();
    });
  }, [pitch, startCalibration, startGame]);

  // Handle calibrate high only
  const handleCalibrateHigh = useCallback(() => {
    startCalibration();
    pitch.calibrateHigh((result) => {
      if (result) startGame();
    });
  }, [pitch, startCalibration, startGame]);

  // Handle canvas click (start flow)
  const handleCanvasClick = useCallback(async () => {
    if (gameState === 'MENU') {
      // Start mic
      if (!pitch.isListening) {
        const success = await pitch.startMic();
        if (!success) {
          setMicPromptShown(true);
          return;
        }
      }

      // Check for existing calibration
      const existing = pitch.loadCalibration();
      if (existing) {
        startGame();
      } else {
        startCalibration();
        pitch.startCalibration((result) => {
          if (result) {
            startGame();
          } else {
            // Calibration failed — retry
            startCalibration();
            pitch.startCalibration((retryResult) => {
              if (retryResult) {
                startGame();
              }
            });
          }
        });
      }
    }
  }, [gameState, pitch, startCalibration, startGame]);

  const handlePlayAgain = useCallback(() => {
    const existing = pitch.loadCalibration();
    if (existing) {
      startGame();
    } else {
      startCalibration();
      pitch.startCalibration((result) => {
        if (result) {
          startGame();
        }
      });
    }
  }, [pitch, startCalibration, startGame]);

  const handleMenu = useCallback(() => {
    returnToMenu();
  }, [returnToMenu]);

  return (
    <div ref={containerRef} className="flex flex-col lg:flex-row items-start gap-4">
      {/* Game canvas */}
      <div className="relative">
        <div
          style={{
            width: CANVAS_WIDTH * scale,
            height: CANVAS_HEIGHT * scale,
          }}
          className="relative overflow-hidden rounded-xl shadow-2xl border-2 border-gray-800"
        >
          <canvas
            ref={canvasRef}
            width={CANVAS_WIDTH}
            height={CANVAS_HEIGHT}
            onClick={handleCanvasClick}
            className="cursor-pointer block"
            style={{
              width: CANVAS_WIDTH * scale,
              height: CANVAS_HEIGHT * scale,
            }}
          />

          {/* Calibration overlay */}
          {gameState === 'CALIBRATING' && (
            <CalibrationScreen
              phase={pitch.calibrationPhase}
              progress={pitch.calibrationProgress}
              rawFrequency={pitch.rawFrequency}
              rmsLevel={pitch.rmsLevel}
            />
          )}

          {/* Game over overlay */}
          {gameState === 'GAME_OVER' && (
            <GameOverScreen
              score={finalScore}
              onPlayAgain={handlePlayAgain}
              onMenu={handleMenu}
            />
          )}

          {/* Pitch indicator during gameplay */}
          <PitchIndicator
            normalizedPitch={pitch.normalizedPitch}
            visible={gameState === 'PLAYING'}
          />

          {/* Mic error message */}
          {micPromptShown && pitch.micError && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/70">
              <div className="mx-4 max-w-sm rounded-2xl bg-gray-900 p-6 text-center text-white">
                <h3 className="mb-2 text-xl font-bold text-red-400">Microphone Required</h3>
                <p className="mb-4 text-sm text-gray-300">
                  This game uses your voice to control the bird. Please allow microphone access and try again.
                </p>
                <p className="mb-4 text-xs text-gray-500">
                  Error: {pitch.micError}
                </p>
                <button
                  onClick={() => {
                    setMicPromptShown(false);
                    handleCanvasClick();
                  }}
                  className="rounded-lg bg-blue-600 px-6 py-2 text-sm font-bold hover:bg-blue-500 transition-colors"
                >
                  Try Again
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Score display below canvas on mobile */}
        {gameState === 'PLAYING' && (
          <div className="mt-2 text-center text-gray-400 text-sm lg:hidden">
            Score: {score}
          </div>
        )}
      </div>

      {/* Game controller panel */}
      <GameController
        onSettingsChange={handleSettingsChange}
        onRecalibrate={handleRecalibrate}
        onCalibrateLow={handleCalibrateLow}
        onCalibrateHigh={handleCalibrateHigh}
        rawFrequency={pitch.rawFrequency}
        normalizedPitch={pitch.normalizedPitch}
        rmsLevel={pitch.rmsLevel}
        isCalibrated={pitch.calibrationPhase === 'done'}
        isCalibrating={pitch.calibrationPhase === 'low' || pitch.calibrationPhase === 'high'}
        calibrationPhase={pitch.calibrationPhase}
        calibrationProgress={pitch.calibrationProgress}
        calibratedMin={pitch.calibrationResult?.minFreq ?? null}
        calibratedMax={pitch.calibrationResult?.maxFreq ?? null}
      />
    </div>
  );
}
