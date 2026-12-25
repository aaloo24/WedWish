import { createHash } from "node:crypto";
import type { Metadata } from "next";
import Link from "next/link";
import { getUser } from "@/lib/session";
import { createAdminClient } from "@/lib/supabase/admin";
import { AcceptForm } from "./accept-form";

export const metadata: Metadata = { title: "Join your wedding", referrer: "no-referrer", robots: { index: false } };

/** The names on an invite, only for someone who holds a link that still works. */
async function findInvite(token: string) {
  if (!/^[0-9a-f]{64}$/.test(token)) return null;
  const admin = createAdminClient();
  const { data: invite, error } = await admin
    .from("host_invites")
    .select("wedding_id")
    .eq("token_hash", createHash("sha256").update(token).digest("hex"))
    .is("accepted_at", null)
    .gt("expires_at", new Date().toISOString())
    .maybeSingle<{ wedding_id: string }>();
  if (error) throw new Error(`Could not check the invite: ${error.message}`);
  if (!invite) return null;
  const { data: wedding } = await admin
    .from("weddings")
    .select("first_name,second_name")
    .eq("id", invite.wedding_id)
    .maybeSingle<{ first_name: string; second_name: string }>();
  return wedding;
}

export default async function InvitePage({ params }: PageProps<"/invite/[token]">) {
  const { token } = await params;
  const wedding = await findInvite(token);

  if (!wedding) {
    return (
      <>
        <h1 className="text-3xl">This invite does not work</h1>
        <p>It may have expired or been used already. Ask your partner to send you a new link.</p>
        <Link href="/dashboard" className="button button-quiet">
          Go to my dashboard
        </Link>
      </>
    );
  }

  const user = await getUser();
  const next = encodeURIComponent(`/invite/${token}`);
  return (
    <>
      <h1 className="text-3xl">
        Join {wedding.first_name} and {wedding.second_name}&apos;s wedding
      </h1>
      <p className="text-soft">You will be able to add gifts, see reservations and change the wedding page.</p>
      {user ? (
        <>
          <p className="[overflow-wrap:anywhere]">You are logged in as {user.email}.</p>
          <AcceptForm token={token} />
        </>
      ) : (
        <div className="grid gap-3">
          <Link href={`/signup?next=${next}`} className="button button-main">
            Create my account
          </Link>
          <Link href={`/login?next=${next}`} className="button button-quiet">
            I already have an account
          </Link>
        </div>
      )}
    </>
  );
}
