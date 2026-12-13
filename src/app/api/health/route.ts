import { NextResponse } from "next/server";
import { PQ_ALGORITHMS } from "@/lib/crypto/post-quantum";
import { isSupabaseBackendEnabled } from "@/lib/supabase/client";

export async function GET() {
  return NextResponse.json({
    ok: true,
    storage: isSupabaseBackendEnabled() ? "supabase" : "local",
    pqEnabled: true,
    algorithms: PQ_ALGORITHMS,
  });
}
