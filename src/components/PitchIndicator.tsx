'use client';

interface PitchIndicatorProps {
  normalizedPitch: number | null;
  visible: boolean;
}

export default function PitchIndicator({ normalizedPitch, visible }: PitchIndicatorProps) {
  if (!visible) return null;

  return (
    <div className="absolute right-2 top-1/2 -translate-y-1/2 flex flex-col items-center gap-1 pointer-events-none">
      {/* Vertical bar container */}
      <div className="relative h-48 w-4 rounded-full bg-black/30 overflow-hidden">
        {/* Fill level */}
        <div
          className="absolute bottom-0 w-full rounded-full transition-all duration-75"
          style={{
            height: `${(normalizedPitch ?? 0.5) * 100}%`,
            background: `linear-gradient(to top, #3B82F6, #EF4444)`,
          }}
        />
        {/* Indicator dot */}
        {normalizedPitch !== null && (
          <div
            className="absolute left-1/2 -translate-x-1/2 h-3 w-3 rounded-full bg-white border-2 border-gray-800 shadow-lg transition-all duration-75"
            style={{
              bottom: `calc(${normalizedPitch * 100}% - 6px)`,
            }}
          />
        )}
      </div>
      <span className="text-[10px] text-white/70 font-medium">PITCH</span>
    </div>
  );
}
