import { z } from "zod";
import type { Gift } from "@/lib/gifts";

/**
 * The seven quiz questions, and the rules that turn the answers into gift ideas.
 * The rules are plain points, so the same answers always give the same ideas.
 * To use AI later, replace suggestGifts and keep the rest.
 */

type Option = { label: string; art: string; because?: string };
type Question = { key: string; title: string; help: string; options: Record<string, Option> };

export const QUESTIONS = [
  {
    key: "priorities",
    title: "What matters most right after your wedding?",
    help: "Pick as many as you like.",
    options: {
      home: { label: "Setting up a new home", art: "sofa", because: "you are setting up a new home" },
      travel: { label: "Travelling", art: "trip", because: "you want to travel" },
      saving: { label: "Saving money", art: "coins", because: "you want to save money" },
      electronics: { label: "Better electronics", art: "tv", because: "you want better electronics" },
      comfort: { label: "A comfortable life", art: "bed", because: "you want a comfortable life" },
    },
  },
  {
    key: "categories",
    title: "Which gifts would you enjoy most?",
    help: "Pick as many as you like.",
    options: {
      Kitchen: { label: "Kitchen", art: "pan" },
      "Home appliances": { label: "Home appliances", art: "washer" },
      Electronics: { label: "Electronics", art: "speaker" },
      Furniture: { label: "Furniture", art: "table" },
      "Home decor": { label: "Home decor", art: "vase" },
      Travel: { label: "Travel", art: "trip" },
      Personal: { label: "Personal", art: "watch" },
      Experiences: { label: "Experiences", art: "balloon" },
      "Family and kids": { label: "Family and kids", art: "blocks" },
    },
  },
  {
    key: "budgets",
    title: "What price range suits your guests?",
    help: "Pick more than one if your guests have different budgets.",
    options: {
      "0-2000": { label: "Under ₹2,000", art: "mini" },
      "2000-5000": { label: "₹2,000 to ₹5,000", art: "mini" },
      "5000-15000": { label: "₹5,000 to ₹15,000", art: "mini" },
      "15000-50000": { label: "₹15,000 to ₹50,000", art: "mini" },
      "50000-99999999": { label: "Above ₹50,000", art: "mini" },
    },
  },
  {
    key: "plans",
    title: "What are you planning next?",
    help: "Pick as many as you like.",
    options: {
      honeymoon: { label: "Honeymoon", art: "trip", because: "you are planning a honeymoon" },
      house: { label: "Moving into a new house", art: "sofa", because: "you are moving into a new house" },
      renovation: { label: "Home renovation", art: "lamp", because: "you plan to renovate" },
      family: { label: "Starting a family", art: "blocks", because: "you want to start a family" },
      career: { label: "Growing our careers", art: "laptop", because: "you are growing your careers" },
      business: { label: "Starting a business", art: "coins", because: "you want to start a business" },
    },
  },
  {
    key: "styles",
    title: "What kind of gifts do you like?",
    help: "Pick as many as you like.",
    options: {
      practical: { label: "Practical", art: "pan", because: "you like practical gifts" },
      luxury: { label: "Luxury", art: "coffee", because: "you enjoy a little luxury" },
      personal: { label: "Personal", art: "watch", because: "you like personal gifts" },
      experiences: { label: "Experiences", art: "balloon", because: "you prefer experiences" },
      money: { label: "Money towards a goal", art: "coins", because: "you like money towards a goal" },
    },
  },
  {
    key: "owned",
    title: "What do you already have?",
    help: "We will not suggest these. Leave it empty if you have none of them.",
    options: {
      fridge: { label: "Refrigerator", art: "fridge" },
      washer: { label: "Washing machine", art: "washer" },
      tv: { label: "Television", art: "tv" },
      ac: { label: "Air conditioner", art: "ac" },
      microwave: { label: "Microwave", art: "mini" },
      mixer: { label: "Mixer grinder", art: "mixer" },
      airfryer: { label: "Air fryer", art: "airfryer" },
      cookware: { label: "Cookware", art: "pan" },
      dinnerset: { label: "Dinner set", art: "dinner" },
      purifier: { label: "Water purifier", art: "mini" },
      vacuum: { label: "Vacuum cleaner", art: "mini" },
      laptop: { label: "Laptop", art: "laptop" },
      sofa: { label: "Sofa", art: "sofa" },
      bed: { label: "Bed", art: "bed" },
      dining: { label: "Dining table", art: "table" },
      wardrobe: { label: "Wardrobe", art: "mini" },
    },
  },
  {
    key: "dreams",
    title: "What do you dream of doing together?",
    help: "Pick as many as you like.",
    options: {
      abroad: { label: "Travelling abroad", art: "trip", because: "you dream of travelling abroad" },
      weekend: { label: "Weekend getaways", art: "trip", because: "you love weekend getaways" },
      adventure: { label: "Adventures", art: "balloon", because: "you love adventures" },
      dining: { label: "Special dinners", art: "candles", because: "you love special dinners" },
      wellness: { label: "Rest and wellness", art: "candles", because: "you want time to rest" },
    },
  },
] as const satisfies readonly Question[];

export type QuestionKey = (typeof QUESTIONS)[number]["key"];
export type Answers = Record<QuestionKey, string[]>;
export const NO_ANSWERS = Object.fromEntries(QUESTIONS.map(({ key }) => [key, []])) as unknown as Answers;

const optionsOf = (key: QuestionKey): Record<string, Option> => QUESTIONS.find((question) => question.key === key)!.options;

/** Accepts only answers that are on the quiz, whatever a browser sends or the database holds. */
export const answersRule = z.object(
  Object.fromEntries(
    QUESTIONS.map(({ key }) => [
      key,
      z
        .array(z.string())
        .max(30)
        .catch([])
        .transform((values) => [...new Set(values)].filter((value) => Object.hasOwn(optionsOf(key), value))),
    ]),
  ) as unknown as Record<QuestionKey, z.ZodType<string[]>>,
);

export type CatalogItem = {
  id: string;
  title: string;
  category: string;
  price: number | null;
  kind: Gift["kind"];
  image: string | null;
  tags: string[];
  note: string;
};
export type GiftIdea = CatalogItem & { reason: string };

// Which letter in front of a tag belongs to which question, and how much a match counts.
// The first ones also make the best reasons.
const TAG_GROUPS = [
  { letter: "d", key: "dreams", points: 3 },
  { letter: "n", key: "plans", points: 2 },
  { letter: "p", key: "priorities", points: 2 },
  { letter: "s", key: "styles", points: 2 },
] as const;

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export function suggestGifts(answers: Answers, catalog: CatalogItem[], most = 24): GiftIdea[] {
  const budgets = answers.budgets.map((range) => range.split("-").map(Number));

  const scored = catalog.flatMap((item) => {
    const has = (letter: string, value: string) => item.tags.includes(`${letter}:${value}`);
    if (answers.owned.some((value) => has("o", value))) return [];

    const matches = TAG_GROUPS.flatMap(({ letter, key, points }) =>
      answers[key]
        .filter((value) => has(letter, value))
        .map((value) => ({ points, letter, because: optionsOf(key)[value].because ?? "" })),
    );
    const chosen = answers.categories.includes(item.category);
    // Outside the chosen categories, only a dream or a money goal they picked is worth showing.
    const special = matches.some(({ letter }) => letter === "d") || (item.kind === "cash" && matches.length > 0);
    if (answers.categories.length > 0 && !chosen && !special) return [];

    const price = item.price;
    const fits = price !== null && budgets.some(([min, max]) => price >= min && price <= max);
    const tooFar = price !== null && budgets.length > 0 && !fits;
    const score = matches.reduce((sum, { points }) => sum + points, 0) + (chosen ? 4 : 0) + (fits ? 3 : 0) - (tooFar ? 5 : 0);
    if (score <= 0) return [];

    const reasons = matches.map(({ because }) => because);
    if (chosen) reasons.splice(1, 0, `you chose ${item.category.toLowerCase()}`);
    const why = reasons.length > 0 ? `${capital(reasons.slice(0, 2).join(", and "))}.` : "";
    return [{ score, idea: { ...item, reason: [why, fits ? "It fits your price range." : ""].filter(Boolean).join(" ") } }];
  });

  // Each idea already picked from a category makes the next one from it a little less likely, for variety.
  const picked: GiftIdea[] = [];
  const used = new Map<string, number>();
  while (picked.length < most && scored.length > 0) {
    const value = ({ score, idea }: (typeof scored)[number]) => score - (used.get(idea.category) ?? 0);
    const best = scored.reduce((a, b) => (value(b) > value(a) ? b : a));
    scored.splice(scored.indexOf(best), 1);
    used.set(best.idea.category, (used.get(best.idea.category) ?? 0) + 1);
    picked.push(best.idea);
  }
  return picked;
}
