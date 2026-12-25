import { GiftPicture } from "@/components/gift-picture";
import { ProgressBar } from "@/components/progress-bar";
import { rupees, type Gift } from "@/lib/gifts";
import { dayInIndia, isCollecting, type GroupProgress, type PledgeStatus } from "@/lib/groups";
import { sayPledgePaid, withdrawPledge } from "../actions";
import { AskFirst } from "../ask-first";
import { PledgeForm } from "../gift/[id]/group-form";
import { PayPanel } from "../pay-panel";

export type MyPledge = {
  id: string;
  amount: number;
  show_name_to_group: boolean;
  status: PledgeStatus;
  gift: Pick<Gift, "id" | "title" | "image_path">;
  group: GroupProgress;
  members: string[];
};
type MyGroupProps = { pledge: MyPledge; slug: string; couple: string; upi: { id: string; name: string | null } | null };

export function MyGroup({ pledge, slug, couple, upi }: MyGroupProps) {
  const { gift, group, amount, status, members } = pledge;
  const leave = (
    <AskFirst
      action={withdrawPledge.bind(null, slug, gift.id)}
      label="Leave the group"
      question={`Take back your pledge of ${rupees(amount)}?`}
      yes="Yes, leave the group"
      look="button-quiet"
    />
  );
  return (
    <li className="overflow-hidden rounded-3xl bg-card shadow-soft">
      <div className="grid sm:grid-cols-[220px_1fr]">
        <GiftPicture path={gift.image_path} title={gift.title} />
        <div className="grid content-center gap-3 p-5 sm:p-6">
          <h2 className="text-[22px] [overflow-wrap:anywhere]">{gift.title}</h2>
          <p className="font-semibold">Your share: {rupees(amount)}</p>
          <ProgressBar value={group.pledged} target={group.target} label="pledged" />
          {members.length > 0 && <p className="text-[15px] [overflow-wrap:anywhere] text-soft">With you: {members.join(", ")}</p>}
          {status === "paid" && <p>The couple has received your share. Thank you!</p>}
          {status === "claimed" && <p>You said you have paid. The couple will confirm when they see the money.</p>}
          {status === "pledged" && group.status === "closed" && (
            <p>The group closed before reaching its target. The couple is deciding what to do, so please do not pay yet.</p>
          )}
          {status === "pledged" && group.status === "open" && (
            <p>
              You pay nothing yet. Come back here when the group reaches {rupees(group.target)}.
              {group.closes_at && ` Guests can join until ${dayInIndia(group.closes_at)}.`}
            </p>
          )}
        </div>
      </div>
      {status === "pledged" && (
        <div className="grid gap-4 px-5 pb-5 sm:px-6 sm:pb-6">
          {isCollecting(group.status) ? (
            upi ? (
              <>
                <p className="font-medium">
                  {group.status === "accepted"
                    ? "The couple has accepted the amount pledged so far. You can pay your share now."
                    : "The group reached its target. You can pay your share now."}
                </p>
                <PayPanel upi={upi} couple={couple} amount={amount} />
                <AskFirst
                  action={sayPledgePaid.bind(null, slug, gift.id)}
                  label="I have paid"
                  question={`Did your UPI app show that ${rupees(amount)} was paid?`}
                  yes="Yes, I have paid"
                />
              </>
            ) : (
              <p className="font-medium">It is time to pay, but the couple has not added a UPI ID yet. Please check again soon.</p>
            )
          ) : (
            group.status === "open" && (
              <details className="rounded-2xl bg-[#ffeee4] p-4">
                <summary className="min-h-8 cursor-pointer font-semibold">Change my share</summary>
                <div className="mt-3">
                  <PledgeForm
                    slug={slug}
                    giftId={gift.id}
                    room={group.target - group.pledged + amount}
                    name=""
                    mine={{ amount, showName: pledge.show_name_to_group }}
                  />
                </div>
              </details>
            )
          )}
          {leave}
        </div>
      )}
    </li>
  );
}
