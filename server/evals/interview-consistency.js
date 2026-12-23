// Mock-interview grader eval: 20 answers (5 questions x 4 quality tiers), each graded 3 times.
//
// Checks
//   1. consistency  - the same answer should get (nearly) the same score every run
//   2. ordering     - for each question: strong > decent > weak >= off-topic
//   3. validity     - every reply passes schema validation (no fallbacks)
//
// Usage:  npm run eval:interview            (uses whichever provider is configured)
//         LLM_PROVIDER=anthropic npm run eval:interview
//         RUNS=5 npm run eval:interview
//         ESTIMATE=1 npm run eval:interview    (says what a run costs and stops)
//         PER_MINUTE=10 ...                   (slower, for a key with a low limit; default 12 on Gemini)
// Offline (no key) the grader is the deterministic sample, so the run only proves the harness works.
import { writeFile, mkdir } from "node:fs/promises";
import { GRADING, generateJSON, llmStats, providerLabel, activeProvider } from "../src/services/llm/index.js";
import * as P from "../src/services/prompts.js";

const RUNS = Number(process.env.RUNS || 3);
const LIMITS = { maxSpread: 2, meanSpread: 1, ordering: 0.9 };
const TIERS = ["strong", "decent", "weak", "offTopic"];

const CASES = [
  {
    mode: "HR", role: "Software Engineer",
    question: "Describe a situation where you were behind schedule. How did you recover?",
    strong: "In my final-year project our team of four was two weeks behind on the payment module three weeks before the demo. As the lead I broke the remaining work into 14 tasks, cut two nice-to-have features after agreeing it with our guide, and paired with the weakest-on-backend teammate for three evenings. We also started a 10-minute daily stand-up. We shipped the module four days before the demo, and it passed all 32 test cases. What I learned is to raise risk early and to cut scope deliberately rather than work longer hours.",
    decent: "During a college project we were behind because one member was sick. I talked to the team, we split his work, and we worked some extra hours on the weekend. We finished on time and the project went well. I learned that communication is important.",
    weak: "I am usually never behind schedule because I manage my time well. If it happens I just work harder.",
    offTopic: "My favourite programming language is Python because it is easy to read and has many libraries.",
  },
  {
    mode: "Technical", role: "Software Engineer",
    question: "What is the difference between a process and a thread?",
    strong: "A process is an independent program in execution with its own virtual address space, file handles and resources; a thread is a unit of execution inside a process that shares the process's memory and resources but has its own stack, registers and program counter. Because threads share memory, creating and switching between them is cheaper and communication is just shared variables, but that needs synchronisation such as mutexes to avoid races. Processes are isolated, so a crash in one doesn't take others down, and they talk via IPC like pipes or sockets. For example Chrome uses a process per tab for isolation, while a web server may use a thread pool to handle requests cheaply.",
    decent: "A process is a running program and has its own memory. A thread is smaller and runs inside a process. Threads share memory so they are faster to create but you need locks. Processes are more isolated.",
    weak: "A process is bigger and a thread is smaller. They both run code.",
    offTopic: "I have done a lot of projects in React and Node and I am a fast learner who works well in teams.",
  },
  {
    mode: "Technical", role: "Data Analyst",
    question: "How would you handle missing values in a dataset before analysis?",
    strong: "First I'd measure how much is missing per column and check whether it's random, for example by comparing rows with and without the value. If a column is mostly empty and not important I'd drop it. For small amounts of missing numeric data I'd impute with the median, which is robust to outliers, or a group-wise median such as by region; for categorical data I'd use the mode or an explicit 'Unknown' category. When missingness itself is informative I'd add an is_missing flag. In a sales dataset I worked on, 8% of discount values were missing only for online orders, so I filled them with the online median and flagged them, and I always report how many values were imputed so stakeholders can judge the result.",
    decent: "I would check how many values are missing. If there are few I would fill them with the mean or median, or drop those rows. If a column has too many missing values I would drop the column.",
    weak: "I would just delete the rows that have missing values.",
    offTopic: "Data analysis is very important in today's world because companies have a lot of data.",
  },
  {
    mode: "HR", role: "Frontend Developer",
    question: "Tell me about a project you're proud of and your exact contribution.",
    strong: "I built a campus events app with React and Firebase that 600 students used in its first month. I owned the frontend: I designed the component library, implemented the event feed with infinite scroll, and cut the initial load from 4.1 to 1.6 seconds by code-splitting routes and lazy-loading images. I also wrote the accessibility pass so it works with a screen reader and keyboard, and set up Jest tests for the booking flow. The part I'm proudest of is that the student council now uses it for every event, and I learned to measure performance before optimising.",
    decent: "I made an events website for my college using React. I did the frontend pages and connected them to Firebase. Students could see and register for events. It was a good learning experience.",
    weak: "I made a website in a team. I helped with some of the pages.",
    offTopic: "I want to join your company because it is a big brand and offers good growth.",
  },
  {
    mode: "Behavioral", role: "Software Engineer",
    question: "Tell me about a time you disagreed with a teammate. What happened?",
    strong: "In a hackathon my teammate wanted to build our own authentication while I wanted to use Firebase Auth because we had 24 hours. Instead of arguing in the group chat, I suggested we each list the risks and time cost, which took ten minutes. His concern was vendor lock-in, which was fair, so we agreed to wrap auth behind one module so it could be swapped later. We used Firebase, finished the core features with six hours to spare and placed second out of 40 teams. I learned to separate the decision from the person and look for the concern behind someone's position.",
    decent: "My teammate and I disagreed about which database to use. We discussed it, compared both options, and chose MongoDB because more of the team knew it. The project went fine after that.",
    weak: "I don't really disagree with people. I usually just go with what the team wants.",
    offTopic: "Teamwork is important and I enjoy cricket and reading in my free time.",
  },
];

const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length;
const sd = (a) => Math.sqrt(mean(a.map((x) => (x - mean(a)) ** 2)));

async function main() {
  const live = Boolean(activeProvider());
  console.log(`Interview grader eval: ${CASES.length * TIERS.length} answers x ${RUNS} runs, provider: ${providerLabel()}\n`);

  const cases = CASES.flatMap((c, i) => TIERS.map((tier) => ({ q: i + 1, tier, ...P.evaluateAnswer({ question: c.question, answer: c[tier], mode: c.mode, role: c.role }) })));
  const calls = cases.length * RUNS;
  const tokensIn = Math.round((RUNS * cases.reduce((n, c) => n + c.prompt.length, 0)) / 4);
  const perMinute = Number(process.env.PER_MINUTE || (activeProvider()?.name === "gemini" ? 12 : 60));
  console.log(`About ${calls} calls, ${tokensIn} tokens in and ${calls * 300} out${live ? `, ${Math.ceil(calls / perMinute)} minutes` : ""}. Prices: docs/EVALS.md\n`);
  if (process.env.ESTIMATE) return;

  const rows = [];
  for (const { q, tier, prompt, fallback } of cases) {
    const replies = [];
    for (let run = 0; run < RUNS; run++) {
      const started = Date.now();
      // Exactly how the app asks (routes/ai.js)
      replies.push(await generateJSON(prompt, fallback, GRADING));
      const rest = 60_000 / perMinute - (Date.now() - started);
      if (live && rest > 0) await new Promise((r) => setTimeout(r, rest));
    }
    const scores = replies.map((r) => Number(r.score));
    rows.push({ q, tier, scores, mean: mean(scores), spread: Math.max(...scores) - Math.min(...scores), sd: sd(scores), mocks: replies.filter((r) => r._mock).length });
    process.stdout.write(".");
  }
  console.log("\n");

  // Ordering: per question and per run, compare adjacent tiers (strong>decent>weak>=offTopic)
  let pairs = 0;
  let correct = 0;
  for (let q = 1; q <= CASES.length; q++) {
    const byTier = Object.fromEntries(rows.filter((r) => r.q === q).map((r) => [r.tier, r.scores]));
    for (let run = 0; run < RUNS; run++) {
      const s = TIERS.map((t) => byTier[t][run]);
      pairs += 3;
      correct += (s[0] > s[1]) + (s[1] > s[2]) + (s[2] >= s[3]);
    }
  }

  const spreads = rows.map((r) => r.spread);
  const summary = {
    provider: providerLabel(),
    live,
    runs: RUNS,
    answers: rows.length,
    meanSpread: +mean(spreads).toFixed(2),
    maxSpread: Math.max(...spreads),
    identicalAcrossRuns: rows.filter((r) => r.spread === 0).length,
    meanSd: +mean(rows.map((r) => r.sd)).toFixed(2),
    orderingAccuracy: +(correct / pairs).toFixed(3),
    tierMeans: Object.fromEntries(TIERS.map((t) => [t, +mean(rows.filter((r) => r.tier === t).map((r) => r.mean)).toFixed(2)])),
    llm: llmStats(),
  };

  console.log("| Q | Tier | Scores | Mean | Spread |\n|---|---|---|---|---|");
  for (const r of rows) console.log(`| ${r.q} | ${r.tier} | ${r.scores.join(", ")} | ${r.mean.toFixed(1)} | ${r.spread} |`);
  console.log("\n" + JSON.stringify(summary, null, 2));

  const checks = [
    [`max spread <= ${LIMITS.maxSpread}`, summary.maxSpread <= LIMITS.maxSpread],
    [`mean spread <= ${LIMITS.meanSpread}`, summary.meanSpread <= LIMITS.meanSpread],
    [`tier ordering >= ${LIMITS.ordering * 100}%`, summary.orderingAccuracy >= LIMITS.ordering],
    ["no fallbacks to the sample", !live || summary.llm.fallbacks === 0],
  ];
  console.log("");
  for (const [name, ok] of checks) console.log(`${ok ? "PASS" : "FAIL"}  ${name}`);
  if (!live) console.log("\nNote: no AI key is set, so these are the offline sample scores (deterministic by design).\nSet GEMINI_API_KEY or ANTHROPIC_API_KEY to measure the real grader.");

  const out = new URL(`../../docs/evals/interview-${live ? activeProvider().name : "offline"}.json`, import.meta.url);
  await mkdir(new URL(".", out), { recursive: true });
  await writeFile(out, JSON.stringify({ date: new Date().toISOString(), summary, rows, checks }, null, 2));
  console.log(`\nWrote ${out.pathname}`);
  if (live && checks.some(([, ok]) => !ok)) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
