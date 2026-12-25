import { CoupleBanner } from "@/components/couple-banner";
import { createClient } from "@/lib/supabase/server";
import { getMyWedding, requireUser } from "@/lib/session";
import { CreateWeddingForm } from "./create-wedding-form";
import { PartnerInvite } from "./partner-invite";

export default async function DashboardPage() {
  await requireUser();
  const wedding = await getMyWedding();

  if (!wedding) {
    return (
      <div className="mx-auto grid max-w-[620px] gap-6">
        <div className="grid gap-2">
          <h1 className="text-[clamp(30px,4vw,44px)]">Tell us about your wedding</h1>
          <p className="text-lg text-soft">You can change all of this later.</p>
        </div>
        <div className="rounded-3xl bg-card p-6 shadow-soft sm:p-8">
          <CreateWeddingForm />
        </div>
      </div>
    );
  }

  const supabase = await createClient();
  const { count, error } = await supabase.from("wedding_hosts").select("user_id", { count: "exact", head: true });
  if (error) throw new Error(`Could not load the hosts: ${error.message}`);

  return (
    <div className="grid gap-7">
      <h1 className="text-[clamp(30px,4vw,44px)]">
        Welcome, {wedding.first_name} and {wedding.second_name}
      </h1>
      <div className="overflow-hidden rounded-3xl shadow-soft">
        <CoupleBanner
          firstName={wedding.first_name}
          secondName={wedding.second_name}
          date={wedding.wedding_date ?? ""}
          venue={wedding.venue}
          photo={null}
        />
      </div>
      <div className="grid gap-6 md:grid-cols-2">
        <section className="grid content-start gap-3 rounded-3xl bg-card p-6 shadow-soft">
          <h2 className="text-[22px]">Manage it together</h2>
          {(count ?? 0) >= 2 ? (
            <p>You both have access to this wedding.</p>
          ) : (
            <>
              <p className="text-soft">Invite your partner to add gifts and see reservations from their own account.</p>
              <PartnerInvite />
            </>
          )}
        </section>
        <section className="grid content-start gap-3 rounded-3xl bg-honey p-6">
          <h2 className="text-[22px]">Your wedding page is saved as a draft</h2>
          <p>Only you can see it. Next you will be able to add your photo and gifts, then share it with guests.</p>
        </section>
      </div>
    </div>
  );
}
