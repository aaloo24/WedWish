import Link from "next/link";
import { GiftPicture } from "@/components/gift-picture";
import { answersRule, NO_ANSWERS, suggestGifts, type CatalogItem } from "@/lib/gift-ideas";
import { rupees } from "@/lib/gifts";
import { requireWedding } from "@/lib/session";
import { createClient } from "@/lib/supabase/server";
import { AddIdea } from "./add-idea";
import { Quiz } from "./quiz";

const sameTitle = (title: string) => title.trim().toLowerCase();

export default async function IdeasPage({ searchParams }: PageProps<"/dashboard/ideas">) {
  await requireWedding("/dashboard/ideas");
  const { change } = await searchParams;
  const supabase = await createClient();
  const quiz = await supabase.from("quiz_answers").select("answers").maybeSingle<{ answers: unknown }>();
  if (quiz.error) throw new Error(`Could not load your answers: ${quiz.error.message}`);
  const answers = answersRule.safeParse(quiz.data?.answers).data ?? NO_ANSWERS;

  if (!quiz.data || change) {
    return (
      <div className="mx-auto grid max-w-[900px] gap-6">
        <div className="grid gap-2">
          <h1 className="text-[clamp(30px,4vw,44px)]">Find your perfect gifts</h1>
          <p className="text-lg text-soft">Seven quick questions, then ideas you can add with one press.</p>
        </div>
        <Quiz saved={answers} />
      </div>
    );
  }

  const [catalog, gifts] = await Promise.all([
    supabase
      .from("catalog_items")
      .select("id,title,category,price,kind,image,tags,note")
      .order("title", { ascending: true })
      .returns<CatalogItem[]>(),
    supabase
      .from("gifts")
      .select("id,title,catalog_item_id")
      .is("archived_at", null)
      .returns<{ id: string; title: string; catalog_item_id: string | null }[]>(),
  ]);
  const error = catalog.error ?? gifts.error;
  if (error) throw new Error(`Could not load the gift ideas: ${error.message}`);
  const ideas = suggestGifts(answers, catalog.data ?? []);
  const added = new Map((gifts.data ?? []).flatMap(({ id, title, catalog_item_id }) => [[sameTitle(title), id], [catalog_item_id, id]]));

  return (
    <div className="grid gap-7">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="grid gap-2">
          <h1 className="text-[clamp(30px,4vw,44px)]">Gift ideas for you</h1>
          <p className="max-w-[44em] text-soft">
            Prices are rough estimates, not shop prices. After adding a gift, set the real price and add a photo and shop link.
          </p>
        </div>
        <Link href="/dashboard/ideas?change=1" className="button button-quiet">
          Change our answers
        </Link>
      </div>
      {ideas.length === 0 ? (
        <p className="rounded-3xl bg-card p-8 shadow-soft">
          Nothing matches these answers. Try choosing more kinds of gifts or a wider price range.
        </p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
          {ideas.map((idea) => (
            <li
              key={idea.id}
              className="flex flex-col overflow-hidden rounded-[20px] bg-card shadow-soft transition-transform hover:-translate-y-1"
            >
              <GiftPicture gift={{ title: idea.title, image_path: null, art: idea.image }} />
              <div className="flex flex-1 flex-col gap-2 p-3.5 sm:p-4">
                <h2 className="font-sans text-[17px] leading-snug font-semibold">{idea.title}</h2>
                <p className="font-semibold">{idea.price === null ? "Any amount" : `About ${rupees(idea.price)}`}</p>
                <p className="flex flex-wrap gap-1.5 text-[13px] font-semibold text-[#6b3d08]">
                  <span className="rounded-full bg-honey px-2.5 py-1">{idea.category}</span>
                  {idea.kind !== "single" && (
                    <span className="rounded-full bg-honey px-2.5 py-1">{idea.kind === "group" ? "Group gift" : "Cash gift"}</span>
                  )}
                </p>
                <p className="text-[15px] text-soft">{idea.reason}</p>
                <AddIdea id={idea.id} title={idea.title} giftId={added.get(idea.id) ?? added.get(sameTitle(idea.title)) ?? null} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
