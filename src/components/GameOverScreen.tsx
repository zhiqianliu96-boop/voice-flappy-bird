'use client';

import { useState, useEffect } from 'react';
import { useLeaderboard } from '@/hooks/useLeaderboard';
import LeaderboardTable from './LeaderboardTable';

interface GameOverScreenProps {
  score: number;
  onPlayAgain: () => void;
  onMenu: () => void;
}

export default function GameOverScreen({
  score,
  onPlayAgain,
  onMenu,
}: GameOverScreenProps) {
  const [name, setName] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const { entries, loading, error, fetchLeaderboard, submitScore } = useLeaderboard();

  useEffect(() => {
    fetchLeaderboard();
  }, [fetchLeaderboard]);

  const handleSubmit = async () => {
    if (!name.trim() || submitted) return;
    const success = await submitScore(name.trim(), score);
    if (success) {
      setSubmitted(true);
    }
  };

  return (
    <div className="absolute inset-0 flex items-center justify-center bg-black/60" onClick={(e) => e.stopPropagation()}>
      <div className="mx-4 w-full max-w-sm rounded-2xl bg-gray-900/95 p-6 text-white backdrop-blur-sm">
        <h2 className="mb-1 text-center text-3xl font-bold text-red-400">Game Over</h2>

        {/* Score display */}
        <div className="my-4 text-center">
          <p className="text-gray-400 text-sm">Your Score</p>
          <p className="text-5xl font-bold text-yellow-400">{score}</p>
        </div>

        {/* Name input and submit */}
        {!submitted ? (
          <div className="mb-4">
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Enter your name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSubmit()}
                maxLength={20}
                className="flex-1 rounded-lg bg-gray-800 px-3 py-2 text-sm text-white placeholder-gray-500 outline-none focus:ring-2 focus:ring-yellow-500"
              />
              <button
                onClick={handleSubmit}
                disabled={!name.trim()}
                className="rounded-lg bg-yellow-500 px-4 py-2 text-sm font-bold text-black hover:bg-yellow-400 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                Submit
              </button>
            </div>
            {error && <p className="mt-1 text-xs text-red-400">{error}</p>}
          </div>
        ) : (
          <p className="mb-4 text-center text-sm text-green-400">Score submitted!</p>
        )}

        {/* Leaderboard */}
        <div className="mb-4 max-h-48 overflow-y-auto">
          <h3 className="mb-2 text-sm font-semibold text-gray-400 uppercase tracking-wider">
            Top Scores
          </h3>
          <LeaderboardTable
            entries={entries}
            loading={loading}
            highlightScore={submitted ? score : undefined}
          />
        </div>

        {/* Action buttons */}
        <div className="flex gap-3">
          <button
            onClick={onMenu}
            className="flex-1 rounded-lg border border-gray-600 px-4 py-2.5 text-sm font-medium text-gray-300 hover:bg-gray-800 transition-colors"
          >
            Menu
          </button>
          <button
            onClick={onPlayAgain}
            className="flex-1 rounded-lg bg-green-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-green-500 transition-colors"
          >
            Play Again
          </button>
        </div>
      </div>
    </div>
  );
}
