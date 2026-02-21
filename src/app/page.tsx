'use client';

import dynamic from 'next/dynamic';

const GameCanvas = dynamic(() => import('@/components/GameCanvas'), {
  ssr: false,
  loading: () => (
    <div className="flex h-[600px] w-[400px] items-center justify-center rounded-xl border-2 border-gray-800 bg-gray-900">
      <p className="text-gray-400 animate-pulse">Loading game...</p>
    </div>
  ),
});

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center px-4 py-8">
      {/* Title */}
      <div className="mb-6 text-center">
        <h1 className="text-4xl font-bold text-white mb-2">
          Voice Flappy Bird
        </h1>
        <p className="text-gray-400 text-sm max-w-md">
          Control the bird with your voice! Hum high to fly up, low to go down.
        </p>
      </div>

      {/* Game + Controller */}
      <GameCanvas />

      {/* Instructions */}
      <div className="mt-6 max-w-md text-center">
        <div className="grid grid-cols-3 gap-4 text-center text-xs text-gray-500">
          <div>
            <div className="mb-1 text-2xl">🎤</div>
            <p>Allow mic access</p>
          </div>
          <div>
            <div className="mb-1 text-2xl">🎵</div>
            <p>Calibrate your voice range</p>
          </div>
          <div>
            <div className="mb-1 text-2xl">🐦</div>
            <p>Hum to control the bird</p>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="mt-8 text-center text-xs text-gray-600">
        Made with Next.js + Web Audio API
      </footer>
    </main>
  );
}
