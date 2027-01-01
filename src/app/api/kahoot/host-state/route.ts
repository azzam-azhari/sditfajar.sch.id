import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@/lib/supabase/server';
import { createAdminClient } from '@/lib/supabase/admin';
import { buildHostStatePayload, kahootTable } from '@/lib/data/kahoot-server';

const NO_STORE = { 'Cache-Control': 'no-store' };
const querySchema = z.object({
  sessionId: z.guid(),
});

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const parsed = querySchema.safeParse({
    sessionId: searchParams.get('sessionId') ?? '',
  });
  if (!parsed.success) {
    return NextResponse.json(
      { error: 'ID sesi tidak valid.' },
      { status: 400, headers: NO_STORE }
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: 'Harap login terlebih dahulu.' }, { status: 401, headers: NO_STORE });
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('role, is_active')
    .eq('id', user.id)
    .maybeSingle();

  if (!profile || !profile.is_active || !['super_admin', 'admin', 'guru'].includes(profile.role)) {
    return NextResponse.json({ error: 'Akses ditolak.' }, { status: 403, headers: NO_STORE });
  }

  const admin = createAdminClient();
  const { data: sessionOwner } = await kahootTable(admin, 'kahoot_sessions')
    .select('id, host_profile_id')
    .eq('id', parsed.data.sessionId)
    .maybeSingle();

  if (!sessionOwner) {
    return NextResponse.json({ error: 'Sesi tidak ditemukan.' }, { status: 404, headers: NO_STORE });
  }

  const isAdmin = profile.role === 'admin' || profile.role === 'super_admin';
  if (!isAdmin && (sessionOwner as { host_profile_id: string | null }).host_profile_id !== user.id) {
    return NextResponse.json({ error: 'Akses sesi ditolak.' }, { status: 403, headers: NO_STORE });
  }

  const payload = await buildHostStatePayload(parsed.data.sessionId);
  if (!payload) {
    return NextResponse.json({ error: 'Sesi tidak ditemukan.' }, { status: 404, headers: NO_STORE });
  }

  return NextResponse.json(payload, { headers: NO_STORE });
}
