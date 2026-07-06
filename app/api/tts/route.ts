/**
 * Text-to-Speech via OpenAI — returns audio/mpeg for the lesson player.
 * Falls back gracefully: if OPENAI_API_KEY is missing, returns 503 and
 * the frontend falls back to the browser's Web Speech API automatically.
 */
import { NextRequest, NextResponse } from 'next/server';

const OPENAI_KEY = process.env.OPENAI_API_KEY ?? '';

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const text: string = body.text ?? '';
  if (!text.trim()) return NextResponse.json({ error: 'no text' }, { status: 400 });

  if (!OPENAI_KEY) {
    return NextResponse.json({ error: 'OPENAI_API_KEY not configured' }, { status: 503 });
  }

  const res = await fetch('https://api.openai.com/v1/audio/speech', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${OPENAI_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: 'tts-1',
      input: text,
      voice: 'nova',   // warm, friendly, sounds natural in Hebrew
      speed: 0.92,
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    return NextResponse.json({ error: err }, { status: 502 });
  }

  const audio = await res.arrayBuffer();
  return new NextResponse(audio, {
    headers: {
      'Content-Type': 'audio/mpeg',
      'Cache-Control': 'public, max-age=86400', // cache 24h — same text = same audio
    },
  });
}
