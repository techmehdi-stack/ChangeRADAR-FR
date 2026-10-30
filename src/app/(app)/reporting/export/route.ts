import { createClient } from "@/lib/supabase/server";
import { allow } from "@/lib/security/rate-limit";
import { audit } from "@/lib/security/audit";
import { isPeriodKind, makePeriod } from "@/lib/reporting/period";
import { buildReport } from "@/lib/reporting/build";
import { reportToXlsx } from "@/lib/reporting/export-xlsx";
import { reportToPdf } from "@/lib/reporting/export-pdf";

export const dynamic = "force-dynamic";

/** Export du rapport périodique (PDF ou Excel), calculé sous la session de l'utilisateur (RLS). */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return new Response("Non autorisé", { status: 401 });
  const { data: profile } = await supabase.from("profiles").select("organization_id, email").eq("id", user.id).maybeSingle();
  if (!profile) return new Response("Non autorisé", { status: 401 });
  if (!(await allow("write", user.id))) return new Response("Trop de demandes", { status: 429 });

  const format = url.searchParams.get("format") === "pdf" ? "pdf" : "xlsx";
  const kindParam = url.searchParams.get("periode");
  const kind = isPeriodKind(kindParam) ? kindParam : "semaine";
  const today = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Paris" });
  const period = makePeriod(kind, url.searchParams.get("date"), today);
  const report = await buildReport(supabase, profile.organization_id, period, today);
  await audit({ organizationId: profile.organization_id, userId: user.id, email: profile.email, action: "report.export", targetType: "report", details: { format, period: period.short } });

  const filename = `changeradar-synthese-${period.short}`;
  if (format === "pdf") {
    const pdf = await reportToPdf(report);
    return new Response(new Uint8Array(pdf), {
      headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${filename}.pdf"`, "Cache-Control": "no-store" },
    });
  }
  const xlsx = await reportToXlsx(report);
  return new Response(xlsx, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${filename}.xlsx"`,
      "Cache-Control": "no-store",
    },
  });
}
