"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireProfile } from "@/lib/supabase/server";

const Feedback = z.object({ url: z.string().url().max(2000), verdict: z.enum(["pertinent", "non_pertinent"]), rubrique: z.string().regex(/^[a-z]{0,20}$/) });

/** Avis sur un article de l'onglet secteur : « non pertinent » le retire de la liste pour toute l'organisation. */
export async function setPressFeedback(formData: FormData) {
  const parsed = Feedback.safeParse({ url: formData.get("url"), verdict: formData.get("verdict"), rubrique: formData.get("rubrique") ?? "" });
  const path = `/presse?vue=secteur${parsed.success && parsed.data.rubrique ? `&rubrique=${parsed.data.rubrique}` : ""}`;
  if (!parsed.success) redirect(path);
  const { supabase, profile } = await requireProfile();
  await supabase.from("press_feedback").upsert({ organization_id: profile.organization_id, url: parsed.data.url, verdict: parsed.data.verdict, user_id: profile.id });
  revalidatePath("/presse");
  redirect(path);
}
