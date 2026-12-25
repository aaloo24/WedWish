"use client";

import { useMemo, useState } from "react";
import { GiftPicture } from "@/components/gift-picture";
import { PRIORITIES, rupees, type Gift } from "@/lib/gifts";

const BUDGETS: Record<string, { label: string; min: number; max: number }> = {
  any: { label: "Any budget", min: 0, max: Infinity },
  a: { label: "Under ₹1,000", min: 0, max: 999 },
  b: { label: "₹1,000 to ₹3,000", min: 1000, max: 3000 },
  c: { label: "₹3,000 to ₹5,000", min: 3000, max: 5000 },
  d: { label: "₹5,000 to ₹10,000", min: 5000, max: 10000 },
  e: { label: "Above ₹10,000", min: 10001, max: Infinity },
};
const SORTS = { wanted: "Most wanted first", low: "Lowest price first", high: "Highest price first" };
const RANK = { essential: 0, dream: 1, preferred: 2 };

export function GiftList({ gifts }: { gifts: Gift[] }) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("All");
  const [budget, setBudget] = useState("any");
  const [sort, setSort] = useState<keyof typeof SORTS>("wanted");

  const categories = useMemo(() => ["All", ...new Set(gifts.map((gift) => gift.category))], [gifts]);
  const shown = useMemo(() => {
    const words = search.trim().toLowerCase();
    const { min, max } = BUDGETS[budget];
    return gifts
      .filter((gift) => {
        const price = gift.price ?? 0;
        // Guests share a group gift, so a budget should not hide it.
        const fits = gift.kind === "group" || (price >= min && price <= max);
        return (
          fits &&
          (category === "All" || gift.category === category) &&
          `${gift.title} ${gift.description}`.toLowerCase().includes(words)
        );
      })
      .sort((a, b) =>
        sort === "wanted" ? RANK[a.priority] - RANK[b.priority] : ((a.price ?? 0) - (b.price ?? 0)) * (sort === "low" ? 1 : -1),
      );
  }, [gifts, search, category, budget, sort]);

  if (gifts.length === 0) return <p className="rounded-3xl bg-card p-8 text-center">The wishlist is on its way. Please check again soon.</p>;

  return (
    <div className="grid gap-5">
      <div className="grid gap-3 md:grid-cols-[1fr_auto_auto]">
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search gifts"
          aria-label="Search gifts"
          className="field"
        />
        <select value={budget} onChange={(event) => setBudget(event.target.value)} aria-label="Budget" className="field">
          {Object.entries(BUDGETS).map(([key, { label }]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
        <select
          value={sort}
          onChange={(event) => setSort(event.target.value as keyof typeof SORTS)}
          aria-label="Order"
          className="field"
        >
          {Object.entries(SORTS).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </div>
      {categories.length > 2 && (
        <div className="flex flex-wrap gap-2" role="group" aria-label="Category">
          {categories.map((name) => (
            <button
              key={name}
              type="button"
              aria-pressed={category === name}
              onClick={() => setCategory(name)}
              className="min-h-11 cursor-pointer rounded-full border-[1.5px] border-[#efc9bd] bg-card px-4 text-[15px] font-medium aria-pressed:border-wine aria-pressed:bg-wine aria-pressed:text-white"
            >
              {name}
            </button>
          ))}
        </div>
      )}
      <p aria-live="polite" className="text-[15px] text-soft">
        {shown.length === 1 ? "1 gift" : `${shown.length} gifts`}
      </p>
      {shown.length === 0 ? (
        <div className="grid justify-items-center gap-4 rounded-3xl bg-card p-8 text-center">
          <p>No gifts match these choices.</p>
          <button
            type="button"
            className="button button-quiet"
            onClick={() => {
              setSearch("");
              setCategory("All");
              setBudget("any");
            }}
          >
            Show all gifts
          </button>
        </div>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
          {shown.map((gift) => (
            <li key={gift.id} className="flex flex-col overflow-hidden rounded-[20px] bg-card shadow-soft">
              <GiftPicture path={gift.image_path} title={gift.title} />
              <div className="flex flex-1 flex-col gap-2 p-3.5 sm:p-4">
                <h3 className="font-sans text-[17px] leading-snug font-semibold [overflow-wrap:anywhere]">{gift.title}</h3>
                <p className="flex flex-wrap items-center justify-between gap-2 text-[17px] font-semibold">
                  {gift.price !== null && rupees(gift.price)}
                  <span className="rounded-full bg-honey px-2.5 py-1 text-[13px] text-[#6b3d08]">
                    {gift.kind === "group" ? "Group gift" : PRIORITIES[gift.priority]}
                  </span>
                </p>
                {gift.description && (
                  <p className="text-[15px] [overflow-wrap:anywhere] whitespace-pre-line text-soft">{gift.description}</p>
                )}
                {gift.product_url && (
                  <a
                    href={gift.product_url}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="mt-auto flex min-h-11 items-center text-[15px] font-semibold text-wine underline"
                  >
                    See it in the shop
                  </a>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
