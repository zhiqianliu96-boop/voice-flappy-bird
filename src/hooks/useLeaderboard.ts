'use client';

import { useState, useCallback } from 'react';

export interface LeaderboardEntry {
  name: string;
  score: number;
  rank: number;
}

export function useLeaderboard() {
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchLeaderboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/leaderboard');
      if (!res.ok) throw new Error('Failed to fetch leaderboard');
      const data = await res.json();
      setEntries(data.entries);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load leaderboard');
    } finally {
      setLoading(false);
    }
  }, []);

  const submitScore = useCallback(
    async (name: string, score: number): Promise<boolean> => {
      setError(null);
      try {
        const res = await fetch('/api/leaderboard', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name, score }),
        });
        if (!res.ok) {
          const data = await res.json();
          throw new Error(data.error || 'Failed to submit score');
        }
        await fetchLeaderboard();
        return true;
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to submit score');
        return false;
      }
    },
    [fetchLeaderboard]
  );

  return {
    entries,
    loading,
    error,
    fetchLeaderboard,
    submitScore,
  };
}
