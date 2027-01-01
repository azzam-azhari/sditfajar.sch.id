import { NextResponse } from 'next/server';
import { z } from 'zod';
import { buildPlayerStatePayload } from '@/lib/data/kahoot-server';

const NO_STORE = { 'Cache-Control': 'no-store' };
const querySchema = z.object({
  sessionId: z.guid(),
  token: z.string().trim().min(16).max(128),
});

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const parsed = querySchema.safeParse({
    sessionId: searchParams.get('sessionId') ?? '',
    token: searchParams.get('token') ?? '',
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Parameter sesi tidak valid.' },
      { status: 400, headers: NO_STORE }
    );
  }

  const payload = await buildPlayerStatePayload(parsed.data.sessionId, parsed.data.token);
  if (payload.status === 'not_found') {
    return NextResponse.json(payload, { status: 404, headers: NO_STORE });
  }
  return NextResponse.json(payload, { headers: NO_STORE });
}
