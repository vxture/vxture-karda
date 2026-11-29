import {getAttachmentStore} from "../../kb/attachments/store";
import { NextResponse } from "next/server";
import { KbService } from "../../kb/lib/service";
import { getKbStore, isSourceMode } from "../../kb/lib/store";
import { requireAuth, errorJson, readJson } from "../../kb/api/http";

// GET  /api/kb        list the active workspace's libraries
// POST /api/kb        create a U-tier library owned by the caller
//
// Scope is always the session's active workspace - a caller cannot list or
// create in a workspace they are not in, because the workspace comes from the
// verified token, never from the request body.
export const dynamic = "force-dynamic";

function service() {
  return new KbService(getKbStore());
}

export async function GET(): Promise<Response> {
  const auth = await requireAuth("data.read");
  if (!auth.ok) return auth.response;
  const rows = await service()
    .list(auth.user.activeWorkspace)
    .catch(() => null);
  if (rows === null) return NextResponse.json({ error: "internal" }, { status: 500 });
  return NextResponse.json({ knowledgeBases: rows });
}

/** New libraries must enter the unified core; legacy records remain readable. */
export async function POST(_req:Request):Promise<Response>{const auth=await requireAuth('data.write');if(!auth.ok)return auth.response;return NextResponse.json({error:'core_entry_moved',next:'/knowledge-core',reason:'new_libraries_use_unified_resource_core'},{status:409,headers:{'Cache-Control':'no-store'}});}
