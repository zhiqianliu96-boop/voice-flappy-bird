'use client';

import { useRef, useCallback, useState, useEffect } from 'react';
import { GameEngine } from '@/game/GameEngine';
import { GameState, GameSettings } from '@/game/constants';

export function useGameEngine(canvasRef: React.RefObject<HTMLCanvasElement | null>) {
  const engineRef = useRef<GameEngine | null>(null);
  const [gameState, setGameState] = useState<GameState>('MENU');
  const [score, setScore] = useState(0);
  const [finalScore, setFinalScore] = useState(0);

  const initEngine = useCallback(() => {
    if (!canvasRef.current || engineRef.current) return;

    const engine = new GameEngine(canvasRef.current, {
      onStateChange: (state) => setGameState(state),
      onScoreChange: (s) => setScore(s),
      onGameOver: (s) => setFinalScore(s),
    });

    engineRef.current = engine;
    engine.start();
  }, [canvasRef]);

  const setPitch = useCallback((normalizedPitch: number | null) => {
    engineRef.current?.setPitch(normalizedPitch);
  }, []);

  const startCalibration = useCallback(() => {
    engineRef.current?.startCalibration();
  }, []);

  const startGame = useCallback(() => {
    engineRef.current?.startGame();
  }, []);

  const returnToMenu = useCallback(() => {
    engineRef.current?.returnToMenu();
  }, []);

  const applySettings = useCallback((settings: GameSettings) => {
    engineRef.current?.applySettings(settings);
  }, []);

  useEffect(() => {
    return () => {
      engineRef.current?.destroy();
      engineRef.current = null;
    };
  }, []);

  return {
    gameState,
    score,
    finalScore,
    initEngine,
    setPitch,
    startCalibration,
    startGame,
    returnToMenu,
    applySettings,
  };
}
