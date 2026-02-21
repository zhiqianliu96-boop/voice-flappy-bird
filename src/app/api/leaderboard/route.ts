import { NextRequest, NextResponse } from 'next/server';
import { getRedis } from '@/lib/redis';

const LEADERBOARD_KEY = 'flappy:leaderboard';
const RATE_LIMIT_PREFIX = 'flappy:ratelimit:';
const MAX_REQUESTS = 10;
const RATE_LIMIT_WINDOW = 60; // seconds

function getClientIP(request: NextRequest): string {
  return (
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    request.headers.get('x-real-ip') ||
    'unknown'
  );
}

// In-memory fallback leaderboard when Redis is not configured
let memoryLeaderboard: { name: string; score: number }[] = [];

export async function GET() {
  const redis = getRedis();

  if (!redis) {
    // Fallback: return in-memory leaderboard
    const sorted = [...memoryLeaderboard]
      .sort((a, b) => b.score - a.score)
      .slice(0, 10);
    const entries = sorted.map((entry, idx) => ({
      rank: idx + 1,
      name: entry.name,
      score: entry.score,
    }));
    return NextResponse.json({ entries });
  }

  try {
    // Get top 10 from sorted set (highest scores first)
    const results = await redis.zrange(LEADERBOARD_KEY, 0, 9, { rev: true, withScores: true });

    const entries: { rank: number; name: string; score: number }[] = [];
    for (let i = 0; i < results.length; i += 2) {
      entries.push({
        rank: entries.length + 1,
        name: results[i] as string,
        score: results[i + 1] as number,
      });
    }

    return NextResponse.json({ entries });
  } catch {
    return NextResponse.json({ entries: [] });
  }
}

export async function POST(request: NextRequest) {
  let body: { name?: string; score?: number };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  const { name, score } = body;

  // Validate input
  if (!name || typeof name !== 'string' || name.trim().length === 0) {
    return NextResponse.json({ error: 'Name is required' }, { status: 400 });
  }
  if (typeof score !== 'number' || score < 0 || !Number.isInteger(score)) {
    return NextResponse.json({ error: 'Valid score is required' }, { status: 400 });
  }

  const cleanName = name.trim().slice(0, 20);

  const redis = getRedis();

  if (!redis) {
    // Fallback: store in memory
    memoryLeaderboard.push({ name: cleanName, score });
    memoryLeaderboard.sort((a, b) => b.score - a.score);
    memoryLeaderboard = memoryLeaderboard.slice(0, 100);
    return NextResponse.json({ success: true });
  }

  try {
    // Rate limiting
    const ip = getClientIP(request);
    const rateLimitKey = `${RATE_LIMIT_PREFIX}${ip}`;
    const current = await redis.incr(rateLimitKey);
    if (current === 1) {
      await redis.expire(rateLimitKey, RATE_LIMIT_WINDOW);
    }
    if (current > MAX_REQUESTS) {
      return NextResponse.json({ error: 'Too many requests' }, { status: 429 });
    }

    // Use timestamp suffix for unique member names (allows same player multiple scores)
    const member = `${cleanName}:${Date.now()}`;
    await redis.zadd(LEADERBOARD_KEY, { score, member });

    // Trim to top 100
    const count = await redis.zcard(LEADERBOARD_KEY);
    if (count > 100) {
      await redis.zremrangebyrank(LEADERBOARD_KEY, 0, count - 101);
    }

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ error: 'Server error' }, { status: 500 });
  }
}
