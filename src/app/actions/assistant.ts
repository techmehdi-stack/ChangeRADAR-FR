"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireProfile } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { back } from "@/lib/flash";
import { allow, TOO_MANY } from "@/lib/security/rate-limit";
import { audit } from "@/lib/security/audit";
import { askAssistant, isAssistantConnected, type HistoryTurn } from "@/lib/assistant/engine";

const Ask = z.object({
  question: z.string().trim().min(3, "Posez une question d'au moins quelques mots.").max(2000, "Question trop longue (2 000 caractères au plus)."),
  conversation_id: z.union([z.literal(""), z.string().uuid()]).transform((v) => v || null),
});

const todayParis = () => new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" });

/**
 * Pose une question à l'assistant (CDC 6.5) : identité et organisation vérifiées, contexte limité
 * aux outils de lecture exécutés sous la session de l'utilisateur, réponse vérifiée puis enregistrée.
 */
export async function askQuestion(formData: FormData) {
  const parsed = Ask.safeParse({ question: formData.get("question") ?? "", conversation_id: formData.get("conversation_id") ?? "" });
  const rawConv = z.string().uuid().safeParse(formData.get("conversation_id"));
  const convParam = rawConv.success ? `?c=${rawConv.data}` : "";
  if (!parsed.success) back(`/assistant${convParam}`, "erreur", parsed.error.issues[0].message);
  if (!isAssistantConnected()) back(`/assistant${convParam}`, "erreur", "Assistant non connecté : aucune clé API IA n'est configurée.");
  const { supabase, user, profile } = await requireProfile();
  if (!(await allow("assistant", profile.id))) back(`/assistant${convParam}`, "erreur", TOO_MANY);
  const admin = createAdminClient();
  const { question } = parsed.data;

  let conversationId = parsed.data.conversation_id;
  let history: HistoryTurn[] = [];
  if (conversationId) {
    // Lecture sous RLS : seule la personne qui a ouvert la conversation y a accès.
    const { data: conv } = await supabase.from("assistant_conversations").select("id").eq("id", conversationId).maybeSingle();
    if (!conv) back("/assistant", "erreur", "Conversation introuvable.");
    const { data: past } = await supabase
      .from("assistant_messages").select("role, content, status").eq("conversation_id", conversationId)
      .order("created_at", { ascending: false }).limit(8);
    history = (past ?? []).reverse().filter((m) => m.status === "ok").map((m) => ({ role: m.role as "user" | "assistant", content: m.content }));
    // L'API exige un premier message utilisateur et des tours alternés.
    while (history.length && history[0].role !== "user") history.shift();
    history = history.filter((m, i, arr) => i === 0 || m.role !== arr[i - 1].role);
    if (history.length && history[history.length - 1].role === "user") history.pop();
  } else {
    const { data: conv, error } = await admin
      .from("assistant_conversations")
      .insert({ organization_id: profile.organization_id, user_id: user.id, title: question.slice(0, 120) })
      .select("id").single();
    if (error) back("/assistant", "erreur", "Impossible d'ouvrir la conversation.");
    conversationId = conv.id;
  }

  await admin.from("assistant_messages").insert({ conversation_id: conversationId, organization_id: profile.organization_id, role: "user", content: question });

  const { data: org } = await supabase.from("organizations").select("name, industry, country").single();
  const orgLabel = [org?.name, org?.industry && `secteur ${org.industry}`, org?.country && `pays ${org.country}`].filter(Boolean).join(", ");
  const result = await askAssistant(question, history, { db: supabase, orgId: profile.organization_id, today: todayParis() }, orgLabel || "organisation");

  await admin.from("assistant_messages").insert({
    conversation_id: conversationId,
    organization_id: profile.organization_id,
    role: "assistant",
    status: result.status,
    model: result.model,
    content: result.status === "ok" ? result.answer.reponse : result.message,
    payload: result.status === "ok" ? { answer: result.answer, tool_calls: result.toolCalls } : { tool_calls: result.toolCalls },
  });
  await admin.from("assistant_conversations").update({ updated_at: new Date().toISOString() }).eq("id", conversationId);
  // Journal : ni la question ni la réponse, seulement le déroulé.
  await audit({
    organizationId: profile.organization_id, userId: user.id, email: profile.email, action: "assistant.question", targetType: "assistant_conversation", targetId: conversationId ?? undefined,
    details: { status: result.status, tools: result.toolCalls.length, references: result.status === "ok" ? result.answer.references.length : 0, removed: result.status === "ok" ? result.answer.references_retirees.length : 0 },
  });
  revalidatePath("/assistant");
  redirect(`/assistant?c=${conversationId}#fin`);
}

export async function deleteConversation(id: string) {
  const { supabase } = await requireProfile();
  if (!z.string().uuid().safeParse(id).success) back("/assistant", "erreur", "Conversation invalide.");
  const { error } = await supabase.from("assistant_conversations").delete().eq("id", id);
  if (error) back(`/assistant?c=${id}`, "erreur", error.message);
  revalidatePath("/assistant");
  back("/assistant", "ok", "Conversation supprimée.");
}
