'use client';

import { LeaderboardEntry } from '@/hooks/useLeaderboard';

interface LeaderboardTableProps {
  entries: LeaderboardEntry[];
  loading: boolean;
  highlightScore?: number;
}

export default function LeaderboardTable({
  entries,
  loading,
  highlightScore,
}: LeaderboardTableProps) {
  if (loading) {
    return (
      <div className="text-center text-gray-400 py-4 text-sm">
        Loading leaderboard...
      </div>
    );
  }

  if (entries.length === 0) {
    return (
      <div className="text-center text-gray-400 py-4 text-sm">
        No scores yet. Be the first!
      </div>
    );
  }

  return (
    <div className="w-full">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-gray-400 border-b border-gray-700">
            <th className="py-1 px-2 text-left w-8">#</th>
            <th className="py-1 px-2 text-left">Player</th>
            <th className="py-1 px-2 text-right">Score</th>
          </tr>
        </thead>
        <tbody>
          {entries.map((entry) => {
            const isHighlighted = entry.score === highlightScore;
            return (
              <tr
                key={`${entry.rank}-${entry.name}`}
                className={`border-b border-gray-800 ${
                  isHighlighted ? 'bg-yellow-900/30 text-yellow-300' : 'text-gray-200'
                }`}
              >
                <td className="py-1.5 px-2 font-mono">
                  {entry.rank <= 3
                    ? ['🥇', '🥈', '🥉'][entry.rank - 1]
                    : entry.rank}
                </td>
                <td className="py-1.5 px-2 font-medium truncate max-w-[120px]">
                  {entry.name.split(':')[0]}
                </td>
                <td className="py-1.5 px-2 text-right font-mono">{entry.score}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
