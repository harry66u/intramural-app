"use server";

import { revalidatePath } from "next/cache";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import type { RimRoi } from "@core/vision";

export type ActionState = { error: string | null; notice?: string | null };

const NOT_CONFIGURED = "Backend not configured — see /setup.";

function str(formData: FormData, key: string): string {
  return String(formData.get(key) ?? "").trim();
}

function revalidateFilm(slug: string) {
  revalidatePath(`/league/${slug}/film`, "layout");
}

/* -------------------------------------------------------------- recordings --
   The film itself is uploaded straight from the browser to Supabase Storage
   (a 40-minute game is gigabytes — far past what a server action body will
   carry). This only records the row once the blob has landed. */

export async function createRecording(
  slug: string,
  gameId: string,
  meta: {
    storagePath: string;
    sizeBytes: number;
    durationS: number | null;
    width: number | null;
    height: number | null;
    cameraNote: string;
  },
): Promise<ActionState & { recordingId?: string }> {
  if (!isSupabaseConfigured()) return { error: NOT_CONFIGURED };
  const supabase = await createClient();
  const { data: userRes } = await supabase.auth.getUser();
  if (!userRes.user) return { error: "Not signed in" };

  const { data, error } = await supabase
    .from("recordings")
    .insert({
      game_id: gameId,
      uploaded_by: userRes.user.id,
      storage_path: meta.storagePath,
      size_bytes: meta.sizeBytes,
      duration_s: meta.durationS,
      width: meta.width,
      height: meta.height,
      camera_note: meta.cameraNote.slice(0, 200),
    })
    .select("id")
    .single();
  if (error) {
    // don't leave a multi-gigabyte orphan in the bucket
    await supabase.storage.from("film").remove([meta.storagePath]);
    return { error: error.message };
  }
  revalidateFilm(slug);
  return { error: null, recordingId: data.id as string };
}

export async function setRimRoi(
  slug: string,
  recordingId: string,
  roi: RimRoi | null,
): Promise<ActionState> {
  if (!isSupabaseConfigured()) return { error: NOT_CONFIGURED };
  const supabase = await createClient();
  const { error } = await supabase
    .from("recordings")
    .update({ rim_roi: roi })
    .eq("id", recordingId);
  if (error) return { error: error.message };
  revalidateFilm(slug);
  return { error: null, notice: roi ? "Rim box saved." : "Rim box cleared." };
}

/** Hand the film to the pipeline. The consent trigger fires here — if a
    player on either roster has no consent on file this raises, and the
    message it raises names them. */
export async function queueRecording(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if (!isSupabaseConfigured()) return { error: NOT_CONFIGURED };
  const slug = str(formData, "slug");
  const recordingId = str(formData, "recording_id");
  const supabase = await createClient();

  const { data: recording } = await supabase
    .from("recordings")
    .select("rim_roi, storage_path")
    .eq("id", recordingId)
    .maybeSingle();
  if (!recording) return { error: "That recording is gone. Upload the film again." };
  if (!recording.storage_path) {
    return { error: "The film file was deleted by the retention policy. Upload it again." };
  }
  if (!recording.rim_roi) {
    return { error: "Drag a box around the rim first — the pipeline crops to it." };
  }

  const { error } = await supabase
    .from("recordings")
    .update({ status: "queued", error: null })
    .eq("id", recordingId);
  if (error) return { error: error.message };
  revalidateFilm(slug);
  return { error: null, notice: "Queued. The pipeline picks it up within a minute." };
}

export async function deleteRecording(formData: FormData) {
  if (!isSupabaseConfigured()) return;
  const slug = str(formData, "slug");
  const recordingId = str(formData, "recording_id");
  const supabase = await createClient();
  const { data: recording } = await supabase
    .from("recordings")
    .select("storage_path")
    .eq("id", recordingId)
    .maybeSingle();
  if (recording?.storage_path) {
    await supabase.storage.from("film").remove([recording.storage_path]);
  }
  await supabase.from("recordings").delete().eq("id", recordingId);
  revalidateFilm(slug);
}

/* ------------------------------------------------------------------ review --
   All three go through SECURITY DEFINER RPCs: game_events only accepts
   inserts while a game is live, and film is reviewed after the whistle. */

export async function confirmDetected(
  slug: string,
  id: string,
  edit: {
    type?: string;
    userId?: string | null;
    guestId?: string | null;
    teamId?: string | null;
    period?: number;
    relatedUserId?: string | null;
  } = {},
): Promise<ActionState> {
  if (!isSupabaseConfigured()) return { error: NOT_CONFIGURED };
  const supabase = await createClient();
  const { error } = await supabase.rpc("confirm_detected_event", {
    p_id: id,
    p_type: edit.type ?? null,
    p_user: edit.userId ?? null,
    p_guest: edit.guestId ?? null,
    p_team: edit.teamId ?? null,
    p_period: edit.period ?? null,
    p_related_user: edit.relatedUserId ?? null,
  });
  if (error) return { error: error.message };
  revalidatePath(`/league/${slug}/game`, "layout");
  return { error: null };
}

export async function rejectDetected(slug: string, id: string): Promise<ActionState> {
  if (!isSupabaseConfigured()) return { error: NOT_CONFIGURED };
  const supabase = await createClient();
  const { error } = await supabase.rpc("reject_detected_event", { p_id: id });
  if (error) return { error: error.message };
  revalidatePath(`/league/${slug}/game`, "layout");
  return { error: null };
}

export async function unreviewDetected(slug: string, id: string): Promise<ActionState> {
  if (!isSupabaseConfigured()) return { error: NOT_CONFIGURED };
  const supabase = await createClient();
  const { error } = await supabase.rpc("unreview_detected_event", { p_id: id });
  if (error) return { error: error.message };
  revalidatePath(`/league/${slug}/game`, "layout");
  return { error: null };
}

/** Fouls, violations, and-ones — everything a camera cannot see. Lands in the
    same queue at full confidence so it rides the same confirm path. */
export async function addManualDetected(
  recordingId: string,
  gameId: string,
  event: {
    type: string;
    tsMs: number;
    period: number;
    userId: string | null;
    guestId: string | null;
    teamId: string | null;
  },
): Promise<ActionState & { id?: string }> {
  if (!isSupabaseConfigured()) return { error: NOT_CONFIGURED };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("detected_events")
    .insert({
      recording_id: recordingId,
      game_id: gameId,
      type: event.type,
      ts_ms: Math.max(0, Math.round(event.tsMs)),
      period: event.period,
      user_id: event.userId,
      guest_id: event.guestId,
      team_id: event.teamId,
      confidence: 1,
      source: "manual",
      model_version: "human",
    })
    .select("id")
    .single();
  if (error) return { error: error.message };
  return { error: null, id: data.id as string };
}

/* ----------------------------------------------------------------- consent -- */

export async function grantConsent(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  if (!isSupabaseConfigured()) return { error: NOT_CONFIGURED };
  const slug = str(formData, "slug");
  const leagueId = str(formData, "league_id");
  const userId = str(formData, "user_id");
  const source = str(formData, "source") || "school_form";
  if (!userId) return { error: "Pick a player first." };

  const supabase = await createClient();
  const { data: userRes } = await supabase.auth.getUser();
  if (!userRes.user) return { error: "Not signed in" };

  const { error } = await supabase.from("consents").upsert(
    {
      league_id: leagueId,
      user_id: userId,
      granted_by: userRes.user.id,
      source,
      note: str(formData, "note").slice(0, 200),
      granted_at: new Date().toISOString(),
      revoked_at: null,
    },
    { onConflict: "league_id,user_id" },
  );
  if (error) return { error: error.message };
  revalidateFilm(slug);
  return { error: null, notice: "Consent recorded." };
}

/** Opting out is real (§7): the row stays so we can answer "was it on file
    when that film ran?", and processing stops for any game they are on. */
export async function revokeConsent(formData: FormData) {
  if (!isSupabaseConfigured()) return;
  const slug = str(formData, "slug");
  const supabase = await createClient();
  await supabase
    .from("consents")
    .update({ revoked_at: new Date().toISOString() })
    .eq("league_id", str(formData, "league_id"))
    .eq("user_id", str(formData, "user_id"));
  revalidateFilm(slug);
}
