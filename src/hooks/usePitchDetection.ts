'use client';

import { useRef, useState, useCallback, useEffect } from 'react';
import { PitchDetector } from '@/audio/PitchDetector';
import { CalibrationManager, CalibrationPhase, CalibrationResult } from '@/audio/CalibrationManager';
import { EMA_ALPHA, SILENCE_DECAY_RATE, SUSTAINED_PITCH_FRAMES, SUSTAINED_PITCH_TOLERANCE, NOISE_GATE_CONFIDENCE } from '@/game/constants';

interface PitchDetectionState {
  normalizedPitch: number | null;
  rawFrequency: number | null;
  rmsLevel: number;
  isListening: boolean;
  micError: string | null;
  calibrationPhase: CalibrationPhase;
  calibrationProgress: number;
  calibrationResult: CalibrationResult | null;
}

export function usePitchDetection() {
  const [state, setState] = useState<PitchDetectionState>({
    normalizedPitch: null,
    rawFrequency: null,
    rmsLevel: 0,
    isListening: false,
    micError: null,
    calibrationPhase: 'idle',
    calibrationProgress: 0,
    calibrationResult: null,
  });

  const audioContextRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const detectorRef = useRef<PitchDetector | null>(null);
  const calibrationRef = useRef<CalibrationManager | null>(null);
  const smoothedPitchRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const silenceFramesRef = useRef(0);
  const sensitivityRef = useRef(1.0);

  const setSensitivity = useCallback((value: number) => {
    sensitivityRef.current = value;
  }, []);

  // Resume AudioContext if it was created without a user gesture (e.g. auto-start)
  const resumeAudioContext = useCallback(() => {
    const ctx = audioContextRef.current;
    if (ctx && ctx.state === 'suspended') {
      ctx.resume();
    }
  }, []);

  const startMic = useCallback(async () => {
    try {
      // IMPORTANT: Create and resume AudioContext synchronously during user gesture
      // Chrome suspends AudioContext if created outside a gesture handler
      const audioContext = new AudioContext();
      audioContext.resume(); // fire-and-forget during gesture

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: true,
        },
      });

      // Ensure AudioContext is running after getUserMedia resolves
      if (audioContext.state === 'suspended') {
        await audioContext.resume();
      }

      const source = audioContext.createMediaStreamSource(stream);
      const detector = new PitchDetector(audioContext, source);

      audioContextRef.current = audioContext;
      streamRef.current = stream;
      detectorRef.current = detector;

      setState((prev) => ({ ...prev, isListening: true, micError: null }));

      return true;
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Microphone access denied';
      setState((prev) => ({ ...prev, micError: message }));
      return false;
    }
  }, []);

  const startCalibration = useCallback(
    (onComplete: (result: CalibrationResult | null) => void) => {
      const manager = new CalibrationManager(
        (phase, progress) => {
          setState((prev) => ({
            ...prev,
            calibrationPhase: phase,
            calibrationProgress: progress,
          }));
        },
        (result) => {
          setState((prev) => ({
            ...prev,
            calibrationPhase: 'done',
            calibrationResult: result,
          }));
          onComplete(result);
        }
      );

      calibrationRef.current = manager;
      manager.start();
    },
    []
  );

  const loadCalibration = useCallback((): CalibrationResult | null => {
    const manager = new CalibrationManager();
    const result = manager.loadCalibration();
    if (result) {
      calibrationRef.current = manager;
      setState((prev) => ({
        ...prev,
        calibrationResult: result,
        calibrationPhase: 'done',
      }));
    }
    return result;
  }, []);

  const calibrateLow = useCallback(
    (onComplete: (result: CalibrationResult | null) => void) => {
      let manager = calibrationRef.current;
      if (!manager) {
        manager = new CalibrationManager(
          (phase, progress) => {
            setState((prev) => ({ ...prev, calibrationPhase: phase, calibrationProgress: progress }));
          },
          (result) => {
            setState((prev) => ({ ...prev, calibrationPhase: 'done', calibrationResult: result }));
            onComplete(result);
          }
        );
        calibrationRef.current = manager;
      } else {
        // Re-attach callbacks for this single-phase run
        manager['onPhaseChange'] = (phase: CalibrationPhase, progress: number) => {
          setState((prev) => ({ ...prev, calibrationPhase: phase, calibrationProgress: progress }));
        };
        manager['onComplete'] = (result: CalibrationResult | null) => {
          setState((prev) => ({ ...prev, calibrationPhase: 'done', calibrationResult: result }));
          onComplete(result);
        };
      }
      manager.startLowOnly();
    },
    []
  );

  const calibrateHigh = useCallback(
    (onComplete: (result: CalibrationResult | null) => void) => {
      let manager = calibrationRef.current;
      if (!manager) {
        manager = new CalibrationManager(
          (phase, progress) => {
            setState((prev) => ({ ...prev, calibrationPhase: phase, calibrationProgress: progress }));
          },
          (result) => {
            setState((prev) => ({ ...prev, calibrationPhase: 'done', calibrationResult: result }));
            onComplete(result);
          }
        );
        calibrationRef.current = manager;
      } else {
        manager['onPhaseChange'] = (phase: CalibrationPhase, progress: number) => {
          setState((prev) => ({ ...prev, calibrationPhase: phase, calibrationProgress: progress }));
        };
        manager['onComplete'] = (result: CalibrationResult | null) => {
          setState((prev) => ({ ...prev, calibrationPhase: 'done', calibrationResult: result }));
          onComplete(result);
        };
      }
      manager.startHighOnly();
    },
    []
  );

  const clearCalibration = useCallback(() => {
    try {
      localStorage.removeItem('flappy-calibration');
    } catch { /* ignore */ }
    calibrationRef.current = null;
    smoothedPitchRef.current = null;
    setState((prev) => ({
      ...prev,
      calibrationPhase: 'idle',
      calibrationResult: null,
      normalizedPitch: null,
    }));
  }, []);

  // Pitch detection loop
  useEffect(() => {
    if (!state.isListening) return;

    // Throttle state updates to ~30fps to reduce flicker
    let frameCount = 0;
    let pendingFrequency: number | null = null;
    let pendingRms = 0;
    let pendingNormalized: number | null = null;

    // Sustained pitch tracking — ignore brief sounds like breaths
    let sustainedFrames = 0;
    let lastSustainedFreq: number | null = null;
    let pitchLocked = false; // true once we've sustained long enough

    const tick = () => {
      const detector = detectorRef.current;
      const calibration = calibrationRef.current;
      frameCount++;

      if (detector) {
        const result = detector.detect();
        const currentRms = detector.rmsLevel;
        pendingRms = currentRms;

        // Check confidence — filter out noise that doesn't sound like voice
        const isVoicelike = result && detector.isFreshDetection && detector.lastConfidence >= NOISE_GATE_CONFIDENCE;

        if (result) {
          const { frequency } = result;
          silenceFramesRef.current = 0;
          pendingFrequency = frequency;

          // Only feed FRESH, confident detections to calibration
          if (
            isVoicelike &&
            calibration &&
            (calibration.getPhase() === 'low' || calibration.getPhase() === 'high')
          ) {
            calibration.addSample(frequency);
          }

          // Compute normalized pitch if calibrated — only for voice-like sounds
          if (isVoicelike && calibration && calibration.getPhase() === 'done') {
            // Check if this frequency is consistent with the previous one
            if (lastSustainedFreq !== null) {
              const ratio = frequency / lastSustainedFreq;
              if (ratio > (1 - SUSTAINED_PITCH_TOLERANCE) && ratio < (1 + SUSTAINED_PITCH_TOLERANCE)) {
                sustainedFrames++;
              } else {
                // Frequency jumped — reset sustained counter
                sustainedFrames = 0;
                pitchLocked = false;
              }
            }
            lastSustainedFreq = frequency;

            // Only move the bird once pitch is sustained
            if (sustainedFrames >= SUSTAINED_PITCH_FRAMES) {
              pitchLocked = true;
            }

            if (pitchLocked) {
              const normalized = calibration.normalize(frequency, sensitivityRef.current);

              if (smoothedPitchRef.current === null) {
                smoothedPitchRef.current = normalized;
              } else {
                smoothedPitchRef.current =
                  EMA_ALPHA * normalized + (1 - EMA_ALPHA) * smoothedPitchRef.current;
              }
              pendingNormalized = smoothedPitchRef.current;
            }
          } else if (!isVoicelike && calibration && calibration.getPhase() === 'done') {
            // Not voice-like — treat as silence for bird control
            silenceFramesRef.current++;
          }
        } else {
          silenceFramesRef.current++;

          // Don't null out frequency immediately — hold for brief grace period
          if (silenceFramesRef.current > 5) {
            pendingFrequency = null;
          }

          // After sustained silence, reset pitch lock
          if (silenceFramesRef.current > 10) {
            sustainedFrames = 0;
            lastSustainedFreq = null;
            pitchLocked = false;
          }

          // No voice → send null so bird holds altitude
          if (silenceFramesRef.current > 5) {
            smoothedPitchRef.current = null;
            pendingNormalized = null;
          }
        }

        // Only push state updates every 2 frames (~30fps) to reduce flicker
        if (frameCount % 2 === 0) {
          setState((prev) => ({
            ...prev,
            rawFrequency: pendingFrequency,
            rmsLevel: pendingRms,
            normalizedPitch: pendingNormalized,
          }));
        }
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);

    return () => {
      if (rafRef.current) {
        cancelAnimationFrame(rafRef.current);
      }
    };
  }, [state.isListening]);

  const stopMic = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    detectorRef.current?.disconnect();
    streamRef.current?.getTracks().forEach((t) => t.stop());
    audioContextRef.current?.close();
    calibrationRef.current?.destroy();

    audioContextRef.current = null;
    streamRef.current = null;
    detectorRef.current = null;
    calibrationRef.current = null;
    smoothedPitchRef.current = null;
    silenceFramesRef.current = 0;

    setState({
      normalizedPitch: null,
      rawFrequency: null,
      rmsLevel: 0,
      isListening: false,
      micError: null,
      calibrationPhase: 'idle',
      calibrationProgress: 0,
      calibrationResult: null,
    });
  }, []);

  return {
    ...state,
    startMic,
    stopMic,
    startCalibration,
    loadCalibration,
    clearCalibration,
    calibrateLow,
    calibrateHigh,
    setSensitivity,
    resumeAudioContext,
  };
}
