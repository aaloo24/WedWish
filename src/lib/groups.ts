/** open: anyone can join. reached/accepted: members pay. closed: the couple decides. */
export type GroupStatus = "open" | "closed" | "reached" | "accepted" | "completed" | "cancelled";
export type PledgeStatus = "pledged" | "claimed" | "paid" | "withdrawn" | "cancelled";
export const ACTIVE_PLEDGES: PledgeStatus[] = ["pledged", "claimed", "paid"];

export type GroupProgress = {
  gift_id: string;
  group_id: string;
  target: number;
  status: GroupStatus;
  closes_at: string | null;
  pledged: number;
  paid: number;
  people: number;
};

export const isCollecting = (status: GroupStatus) => status === "reached" || status === "accepted";

/** A full group opens a place again when a member leaves before paying. */
export const canJoin = ({ status, target, pledged }: Pick<GroupProgress, "status" | "target" | "pledged">) =>
  (status === "open" || status === "reached") && pledged < target;

const day = new Intl.DateTimeFormat("en-IN", { dateStyle: "long", timeZone: "Asia/Kolkata" });
export const dayInIndia = (moment: string) => day.format(new Date(moment));
