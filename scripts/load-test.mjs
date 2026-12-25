// Opens a wedding page as many guests at once, and measures how long they wait. Run it with:
//   npm run test:load -- https://your-site.netlify.app/wedding/your-page 100
// The last number is how many guests. Each opens the page three times, with a pause to read it.
// It only looks at the page. It uses up some of Netlify's free monthly credits, so start small.
const [address, count = "50"] = process.argv.slice(2);
const guests = Number(count);
if (!address?.startsWith("http") || !(guests >= 1 && guests <= 2000)) {
  console.log("Use it like this: npm run test:load -- https://your-site.netlify.app/wedding/your-page 100");
  process.exit(1);
}
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const times = [];
const problems = new Map();

async function open() {
  const start = performance.now();
  try {
    const response = await fetch(address, { signal: AbortSignal.timeout(30_000) });
    await response.text();
    if (!response.ok) throw new Error(`code ${response.status}`);
    times.push(performance.now() - start);
  } catch (error) {
    problems.set(error.message, (problems.get(error.message) ?? 0) + 1);
  }
}

await Promise.all(
  Array.from({ length: guests }, async () => {
    await wait(Math.random() * 10_000); // guests do not all press at the very same moment
    for (let visit = 0; visit < 3; visit++) {
      await open();
      await wait(3_000 + Math.random() * 4_000);
    }
  }),
);
times.sort((a, b) => a - b);
const at = (share) => `${(times[Math.min(times.length - 1, Math.floor(times.length * share))] / 1000).toFixed(2)} s`;
const failed = [...problems.values()].reduce((sum, n) => sum + n, 0);
console.log(`${guests} guests, ${times.length + failed} page views, ${failed} failed`);
if (times.length) console.log(`Half waited less than ${at(0.5)}, 95 of 100 less than ${at(0.95)}, the slowest ${at(1)}`);
for (const [what, n] of problems) console.log(`  ${n} x ${what}`);
process.exitCode = failed ? 1 : 0;
