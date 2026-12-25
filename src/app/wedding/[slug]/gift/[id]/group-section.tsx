import { ProgressBar } from "@/components/progress-bar";
import { rupees, type GuestGift } from "@/lib/gifts";
import { dayInIndia } from "@/lib/groups";
import { JoinForm, PledgeForm } from "./group-form";

type GroupSectionProps = { gift: GuestGift; slug: string; couple: string; guest: { name: string } | null };

export function GroupSection({ gift, slug, couple, guest }: GroupSectionProps) {
  if (!gift.group) return null;
  const { target, pledged, closes_at, status } = gift.group;
  const room = target - pledged;
  return (
    <section className="grid gap-4 rounded-3xl bg-card p-6 shadow-soft sm:p-8">
      <h2 className="text-2xl">
        {gift.state === "free" ? "Give this together" : status === "closed" ? "This group has closed" : "This group is full"}
      </h2>
      <ProgressBar value={pledged} target={target} label="pledged" />
      {gift.state === "free" ? (
        <>
          <p>
            Choose your share. When the group reaches {rupees(target)}, come back to My gifts and pay the couple by UPI.
            {closes_at && status === "open" && ` Guests can join until ${dayInIndia(closes_at)}.`} Only {couple} see how much
            each guest gives.
          </p>
          {guest ? (
            <PledgeForm slug={slug} giftId={gift.id} room={room} name={guest.name} />
          ) : (
            <JoinForm slug={slug} giftId={gift.id} room={room} />
          )}
        </>
      ) : (
        <p>Go back to the wishlist to choose something else.</p>
      )}
    </section>
  );
}
