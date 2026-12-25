import { emailSettings, sendEmail } from "@/lib/email/send";
import { CONTACT_EMAIL } from "@/lib/site";
import { createAdminClient } from "@/lib/supabase/admin";

export async function reportCrash(where: string, digest: string) {
  try {
    if (!emailSettings()) return;
    const { data } = await createAdminClient().rpc("check_rate_limit", { p_key: "crash-emails", p_max: 5, p_seconds: 86_400 });
    if (data !== true) return;
    await sendEmail({
      to: CONTACT_EMAIL,
      subject: "WedWish: a page crashed",
      title: "A page crashed",
      paragraphs: [`Page: ${where}`, `Error number: ${digest}`, "Find this number in Netlify under Logs > Functions to see what happened."],
      footer: "You get at most five of these a day.",
    });
  } catch (error) {
    console.error("Crash report was not sent", error);
  }
}
