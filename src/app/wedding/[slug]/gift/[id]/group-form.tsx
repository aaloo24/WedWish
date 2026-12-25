"use client";

import { useActionState } from "react";
import { Field, FormError, SubmitButton } from "@/components/form-parts";
import { rupees } from "@/lib/gifts";
import { pledgeNow, type GuestState } from "../../actions";
import { ReserveForm } from "./reserve-form";

type Pledge = { amount: number; showName: boolean };
type GroupFieldsProps = { room: number; values: GuestState["values"]; mine?: Pledge };

function GroupFields({ room, values, mine }: GroupFieldsProps) {
  return (
    <>
      <Field
        label="Your share in rupees"
        name="amount"
        inputMode="numeric"
        required
        maxLength={12}
        defaultValue={values?.amount ?? mine?.amount}
        hint={`Between ${rupees(Math.min(100, room))} and ${rupees(room)}. You pay nothing now.`}
      />
      <label className="flex min-h-11 cursor-pointer items-center gap-3">
        <input
          type="checkbox"
          name="show_name"
          value="yes"
          defaultChecked={values?.showName ?? mine?.showName ?? true}
          className="size-5 shrink-0 accent-wine"
        />
        Show my name to the others in this group
      </label>
    </>
  );
}

export function JoinForm({ slug, giftId, room }: { slug: string; giftId: string; room: number }) {
  return (
    <ReserveForm
      slug={slug}
      giftId={giftId}
      waiting="You are not in the group until you do."
      extra={(values) => <GroupFields room={room} values={values} />}
    />
  );
}

type PledgeFormProps = { slug: string; giftId: string; room: number; name: string; mine?: Pledge };

/** For a guest we already know: join, or change their share. */
export function PledgeForm({ slug, giftId, room, name, mine }: PledgeFormProps) {
  const [state, action] = useActionState<GuestState, FormData>(pledgeNow.bind(null, slug, giftId, mine?.amount ?? 0), {});
  return (
    <form action={action} className="grid gap-4">
      {/* The key makes React keep the tick after a failed save. */}
      <GroupFields key={String(state.values?.showName)} room={room} values={state.values} mine={mine} />
      {!mine && <p className="[overflow-wrap:anywhere]">Joining as {name}.</p>}
      <FormError>{state.error}</FormError>
      <SubmitButton>{mine ? "Change my share" : "Join this gift"}</SubmitButton>
    </form>
  );
}
