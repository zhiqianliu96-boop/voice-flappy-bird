'use client';

import { useRef } from 'react';
import { CalibrationPhase } from '@/audio/CalibrationManager';
import { CALIBRATION_DURATION } from '@/game/constants';

interface CalibrationScreenProps {
  phase: CalibrationPhase;
  progress: number;
  rawFrequency: number | null;
  rmsLevel: number;
}

export default function CalibrationScreen({
  phase,
  progress,
  rawFrequency,
  rmsLevel,
}: CalibrationScreenProps) {
  const isLow = phase === 'low';
  const hasMicSignal = rmsLevel > 0.001;
  const totalSeconds = CALIBRATION_DURATION / 1000;
  const secondsLeft = progress >= 0.95 ? 0 : Math.max(0, Math.ceil((1 - progress) * totalSeconds));

  // Keep last known frequency to avoid flashing
  const lastFreqRef = useRef<number | null>(null);
  if (rawFrequency !== null) {
    lastFreqRef.current = rawFrequency;
  }
  const displayFreq = rawFrequency ?? lastFreqRef.current;

  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/60 text-white" onClick={(e) => e.stopPropagation()}>
      <div className="mx-4 rounded-2xl bg-gray-900/90 p-8 text-center backdrop-blur-sm max-w-sm w-full">
        {/* Step indicator */}
        <div className="flex justify-center gap-2 mb-4">
          <div className={`h-2 w-16 rounded-full ${isLow ? 'bg-blue-500' : 'bg-blue-500/30'}`} />
          <div className={`h-2 w-16 rounded-full ${!isLow ? 'bg-orange-500' : 'bg-orange-500/30'}`} />
        </div>

        <h2 className="mb-1 text-lg font-bold text-gray-300">
          Step {isLow ? '1' : '2'} of 2
        </h2>

        <p className={`mb-4 text-2xl font-bold ${isLow ? 'text-blue-400' : 'text-orange-400'}`}>
          {isLow ? 'Hum your LOWEST note' : 'Hum your HIGHEST note'}
        </p>

        {/* Countdown */}
        <div className="mb-4">
          <span className="text-5xl font-mono font-bold tabular-nums">{secondsLeft}</span>
          <span className="text-gray-500 text-sm ml-1">sec</span>
        </div>

        {/* Progress bar */}
        <div className="mx-auto mb-4 h-3 w-64 overflow-hidden rounded-full bg-gray-700">
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{
              width: `${progress * 100}%`,
              background: isLow
                ? 'linear-gradient(90deg, #3b82f6, #60a5fa)'
                : 'linear-gradient(90deg, #f97316, #fb923c)',
            }}
          />
        </div>

        {/* Detection status */}
        <div className="mb-3 h-8 flex items-center justify-center">
          {displayFreq ? (
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-green-400 animate-pulse" />
              <span className="text-green-400 font-medium">
                Detecting: <span className="font-mono text-white">{Math.round(displayFreq)} Hz</span>
              </span>
            </div>
          ) : hasMicSignal ? (
            <span className="text-yellow-400 animate-pulse text-sm">Hearing audio, detecting pitch...</span>
          ) : (
            <span className="text-red-400 text-sm">No mic signal — check permissions</span>
          )}
        </div>

        {/* Mic level bar */}
        <div className="mx-auto w-48">
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-gray-700">
            <div
              className="h-full rounded-full transition-all duration-150"
              style={{
                width: `${Math.min(100, rmsLevel * 500)}%`,
                background: hasMicSignal ? '#22c55e' : '#ef4444',
              }}
            />
          </div>
        </div>

        <p className="mt-4 text-xs text-gray-500">
          Hold a steady &quot;aaah&quot; until the timer finishes
        </p>
      </div>
    </div>
  );
}
