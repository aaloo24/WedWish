import { rupees } from "@/lib/gifts";
import { requireWedding } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { ThanksForm } from "./thanks-form";

type State = "reserved" | "purchased" | "received" | "pledged" | "claimed" | "paid" | "confirmed";
type GuestRow = {
  id: string;
  name: string;
  gifts: { title: string; state: State; amount: number | null }[];
  to_thank: boolean;
  note: string | null;
  thanked_at: string | null;
};

const STATES: Record<State, string> = {
  reserved: "reserved",
  purchased: "bought",
  received: "received",
  pledged: "pledged",
  claimed: "says paid",
  paid: "received",
  confirmed: "received",
};

export default async function GuestsPage() {
  const wedding = await requireWedding("/dashboard/guests");
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("guest_list", { p_wedding: wedding.id });
  if (error) throw new Error(`Could not load the guests: ${error.message}`);
  const guests = data as GuestRow[];
  const due = guests.filter(({ to_thank }) => to_thank).length;

  return (
    <div className="mx-auto grid max-w-[900px] gap-7">
      <div className="grid gap-2">
        <h1 className="text-[clamp(30px,4vw,44px)]">Guests</h1>
        <p className="text-soft">
          {due > 0
            ? `${due} ${due === 1 ? "guest is" : "guests are"} waiting for your thank-you.`
            : "Everyone who confirmed their email on your page. When a gift arrives, you can thank them here."}
        </p>
      </div>
      {guests.length === 0 ? (
        <p className="rounded-3xl bg-card p-8 shadow-soft">No guests yet. They appear here when they choose their first gift.</p>
      ) : (
        <ul className="overflow-hidden rounded-3xl bg-card px-5 shadow-soft sm:px-7">
          {guests.map(({ id, name, gifts, to_thank, note, thanked_at }) => (
            <li key={id} className="grid gap-3 border-b border-line py-4 last:border-0 sm:grid-cols-[1fr_auto] sm:items-center">
              <div className="min-w-0">
                <h2 className="font-sans text-lg font-semibold [overflow-wrap:anywhere]">{name}</h2>
                {gifts.length === 0 ? (
                  <p className="text-soft">No gift at the moment</p>
                ) : (
                  <ul>
                    {gifts.map(({ title, state, amount }, index) => (
                      <li key={index} className="[overflow-wrap:anywhere]">
                        {title}
                        {amount !== null && `, ${rupees(amount)}`}: <span className="text-soft">{STATES[state]}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <ThanksForm
                key={`${to_thank}${thanked_at}`}
                id={id}
                name={name}
                due={to_thank}
                thanked={Boolean(thanked_at)}
                note={note ?? ""}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
