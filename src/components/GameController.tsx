'use client';

import { useState, useCallback, useEffect } from 'react';
import { GameSettings, DEFAULT_GAME_SETTINGS } from '@/game/constants';

interface SliderConfig {
  key: keyof GameSettings;
  label: string;
  min: number;
  max: number;
  step: number;
  unit: string;
  description: string;
}

const SLIDERS: SliderConfig[] = [
  {
    key: 'birdSpeed',
    label: 'Bird Response',
    min: 2,
    max: 20,
    step: 1,
    unit: '',
    description: 'How quickly the bird follows your pitch',
  },
  {
    key: 'scrollSpeed',
    label: 'Scroll Speed',
    min: 0.2,
    max: 3.0,
    step: 0.1,
    unit: 'x',
    description: 'How fast pipes move left-to-right',
  },
  {
    key: 'difficultyRate',
    label: 'Difficulty Ramp',
    min: 0.2,
    max: 3.0,
    step: 0.1,
    unit: 'x',
    description: 'How fast the game gets harder',
  },
  {
    key: 'pitchSensitivity',
    label: 'Pitch Sensitivity',
    min: 0.5,
    max: 2.0,
    step: 0.1,
    unit: 'x',
    description: 'Amplifies your pitch range',
  },
];

interface GameControllerProps {
  onSettingsChange: (settings: GameSettings) => void;
  onRecalibrate: () => void;
  onCalibrateLow: () => void;
  onCalibrateHigh: () => void;
  rawFrequency: number | null;
  normalizedPitch: number | null;
  rmsLevel: number;
  isCalibrated: boolean;
  isCalibrating: boolean;
  calibrationPhase: string;
  calibrationProgress: number;
  calibratedMin: number | null;
  calibratedMax: number | null;
}

export default function GameController({
  onSettingsChange,
  onRecalibrate,
  onCalibrateLow,
  onCalibrateHigh,
  rawFrequency,
  normalizedPitch,
  rmsLevel,
  isCalibrated,
  isCalibrating,
  calibrationPhase,
  calibrationProgress,
  calibratedMin,
  calibratedMax,
}: GameControllerProps) {
  const [settings, setSettings] = useState<GameSettings>(DEFAULT_GAME_SETTINGS);
  const [collapsed, setCollapsed] = useState(false);

  const handleChange = useCallback(
    (key: keyof GameSettings, value: number) => {
      setSettings((prev) => {
        const next = { ...prev, [key]: value };
        onSettingsChange(next);
        return next;
      });
    },
    [onSettingsChange]
  );

  const handleReset = useCallback(() => {
    setSettings(DEFAULT_GAME_SETTINGS);
    onSettingsChange(DEFAULT_GAME_SETTINGS);
  }, [onSettingsChange]);

  // Push initial settings on mount
  useEffect(() => {
    onSettingsChange(settings);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <div className="w-72 select-none">
      {/* Header */}
      <button
        onClick={() => setCollapsed(!collapsed)}
        className="flex w-full items-center justify-between rounded-t-xl bg-gray-800 px-4 py-3 text-sm font-semibold text-gray-200 hover:bg-gray-700 transition-colors"
      >
        <span>Game Controls</span>
        <span className="text-gray-500 text-xs">{collapsed ? '+ Show' : '- Hide'}</span>
      </button>

      {!collapsed && (
        <div className="rounded-b-xl bg-gray-900 border border-t-0 border-gray-800 p-4 space-y-4">
          {/* Pitch debug info */}
          <div className="rounded-lg bg-gray-800/50 p-3 space-y-1">
            <div className="flex justify-between text-xs">
              <span className="text-gray-500">Mic Level (RMS)</span>
              <span className={`font-mono ${rmsLevel > 0.003 ? 'text-green-400' : 'text-red-400'}`}>
                {rmsLevel > 0 ? rmsLevel.toFixed(4) : 'no signal'}
              </span>
            </div>
            {/* Mic level bar */}
            <div className="h-1.5 w-full rounded-full bg-gray-700 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-75"
                style={{
                  width: `${Math.min(100, rmsLevel * 500)}%`,
                  background: rmsLevel > 0.003 ? '#22c55e' : '#ef4444',
                }}
              />
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-gray-500">Raw Frequency</span>
              <span className="font-mono text-gray-300">
                {rawFrequency ? `${Math.round(rawFrequency)} Hz` : '-- Hz'}
              </span>
            </div>
            <div className="flex justify-between text-xs">
              <span className="text-gray-500">Normalized Pitch</span>
              <span className="font-mono text-gray-300">
                {normalizedPitch !== null ? normalizedPitch.toFixed(2) : '--'}
              </span>
            </div>
            {/* Mini pitch bar */}
            <div className="mt-2 h-2 w-full rounded-full bg-gray-700 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-75"
                style={{
                  width: `${(normalizedPitch ?? 0.5) * 100}%`,
                  background: normalizedPitch !== null
                    ? `hsl(${(normalizedPitch) * 120}, 80%, 50%)`
                    : '#4B5563',
                }}
              />
            </div>
          </div>

          {/* Sliders */}
          {SLIDERS.map((slider) => (
            <div key={slider.key}>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-medium text-gray-400">
                  {slider.label}
                </label>
                <span className="text-xs font-mono text-gray-300">
                  {typeof settings[slider.key] === 'number' && settings[slider.key] % 1 === 0
                    ? settings[slider.key]
                    : settings[slider.key].toFixed(1)}
                  {slider.unit}
                </span>
              </div>
              <input
                type="range"
                min={slider.min}
                max={slider.max}
                step={slider.step}
                value={settings[slider.key]}
                onChange={(e) => handleChange(slider.key, parseFloat(e.target.value))}
                className="w-full h-2 rounded-full appearance-none cursor-pointer bg-gray-700 accent-blue-500"
              />
              <p className="text-[10px] text-gray-600 mt-0.5">{slider.description}</p>
            </div>
          ))}

          {/* Calibration section */}
          <div className="rounded-lg bg-gray-800/50 p-3 space-y-2">
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Voice Calibration</p>

            {/* Current calibrated range */}
            {isCalibrated && calibratedMin && calibratedMax && (
              <div className="flex justify-between text-xs">
                <span className="text-gray-500">Range</span>
                <span className="font-mono text-gray-300">
                  {Math.round(calibratedMin)} – {Math.round(calibratedMax)} Hz
                </span>
              </div>
            )}

            {/* Calibrating indicator */}
            {isCalibrating && (
              <div>
                <div className="flex justify-between text-xs mb-1">
                  <span className="text-yellow-400">
                    {calibrationPhase === 'low' ? 'Hum LOW...' : 'Hum HIGH...'}
                  </span>
                  <span className="font-mono text-gray-400">
                    {Math.round(calibrationProgress * 100)}%
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-gray-700 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-100 ${
                      calibrationPhase === 'low' ? 'bg-blue-500' : 'bg-red-500'
                    }`}
                    style={{ width: `${calibrationProgress * 100}%` }}
                  />
                </div>
              </div>
            )}

            {/* Low / High calibration buttons */}
            <div className="flex gap-2">
              <button
                onClick={onCalibrateLow}
                disabled={isCalibrating}
                className="flex-1 rounded-lg bg-blue-600/20 border border-blue-600/30 px-3 py-2 text-xs font-medium text-blue-400 hover:bg-blue-600/30 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                Set Low Pitch
              </button>
              <button
                onClick={onCalibrateHigh}
                disabled={isCalibrating}
                className="flex-1 rounded-lg bg-red-600/20 border border-red-600/30 px-3 py-2 text-xs font-medium text-red-400 hover:bg-red-600/30 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                Set High Pitch
              </button>
            </div>

            {/* Full recalibrate */}
            <button
              onClick={onRecalibrate}
              disabled={isCalibrating}
              className="w-full rounded-lg border border-gray-700 px-3 py-1.5 text-xs font-medium text-gray-400 hover:bg-gray-800 hover:text-gray-200 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              Full Recalibration
            </button>
          </div>

          {/* Reset button */}
          <div className="pt-1">
            <button
              onClick={handleReset}
              className="w-full rounded-lg border border-gray-700 px-3 py-1.5 text-xs font-medium text-gray-400 hover:bg-gray-800 hover:text-gray-200 transition-colors"
            >
              Reset Defaults
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
