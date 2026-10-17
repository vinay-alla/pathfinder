// Communication Lab: deterministic speech metrics, GD personas, topic + vocabulary banks,
// and the AI prompts (each with a sample fallback so everything works without a key).

// ---------------------------------------------------------------- Banks
export const TOPICS = [
  ["Technology & Ethics", "Is AI replacing creativity?", ["Give a real-world example of AI vs human creative output", "Mention advantages (speed, scaling) and risks (homogenization, ownership)", "End with your opinion on the future role of human creators"]],
  ["Workplace & Culture", "Should remote work be a permanent option for software engineers?", ["Share productivity, autonomy and work-life balance impacts", "Discuss collaboration, onboarding and team cohesion challenges", "Provide your final recommendation for modern engineering teams"]],
  ["Education", "Are college degrees still necessary for a tech career?", ["Contrast degrees with bootcamps and self-learning", "Use an example of a hiring practice you know", "Conclude with what students should prioritize"]],
  ["Society", "Should social media platforms verify every user's identity?", ["Explain the safety benefits", "Raise privacy and free-speech concerns", "Propose a balanced middle ground"]],
  ["Career", "Tell us about a failure that taught you something important.", ["Set the context briefly", "Explain what went wrong and what you did", "Share the lesson and how you apply it now"]],
  ["Technology", "Will electric vehicles fully replace petrol cars in India by 2040?", ["Discuss infrastructure and cost", "Mention policy and consumer behaviour", "Give a clear yes/no with reasoning"]],
  ["Leadership", "What makes a great team leader?", ["Name two or three qualities", "Back one with a personal example", "Contrast with a poor leadership trait"]],
  ["Startups", "Should freshers join a startup or a large company?", ["Compare learning speed and ownership", "Compare stability, mentorship and brand value", "Say what you'd choose and why"]],
];

export const GD_TOPICS = [
  "Will AI automation replace junior software engineers by 2030?",
  "Is work from home better than work from office for tech teams?",
  "Should coding be compulsory in school education?",
  "Are cryptocurrencies the future of money?",
  "Is social media doing more harm than good to students?",
  "Should India prioritize manufacturing over services for growth?",
];

export const PERSONAS = [
  { id: "vikram", name: "Vikram Patel", title: "Data-Driven Moderator", color: "blue", stance: "Neutral moderator. Focuses on empirical metrics, benchmarks, team consensus and keeping the discussion structured. Summarizes and invites quieter participants." },
  { id: "ananya", name: "Ananya Sharma", title: "Pragmatic Tech Lead", color: "violet", stance: "Focuses on delivery velocity, developer bandwidth and realistic timelines. Generally optimistic about tools that boost productivity." },
  { id: "rohan", name: "Rohan Verma", title: "Security & Risk Auditor", color: "orange", stance: "Skeptical. Focuses on edge cases, security risks, technical debt and unverified claims." },
  { id: "priya", name: "Priya Nair", title: "AI & Innovation Strategist", color: "emerald", stance: "Forward-looking. Focuses on modern AI tools, rapid prototyping and future-proofing careers and teams." },
];

// Used for the daily set when no AI key is configured
export const WORD_BANK = [
  ["articulate", "adjective", "Able to express ideas clearly and effectively", "She gave an articulate explanation of the system design.", ["eloquent", "clear", "fluent"]],
  ["pragmatic", "adjective", "Dealing with things sensibly and realistically", "We took a pragmatic approach and shipped the simpler fix first.", ["practical", "realistic", "sensible"]],
  ["leverage", "verb", "Use something to maximum advantage", "We can leverage caching to cut response times.", ["utilize", "exploit", "harness"]],
  ["meticulous", "adjective", "Showing great attention to detail", "His meticulous code reviews caught several edge cases.", ["thorough", "careful", "precise"]],
  ["concise", "adjective", "Giving a lot of information clearly in few words", "Keep your project summary concise for recruiters.", ["brief", "succinct", "compact"]],
  ["initiative", "noun", "The ability to act independently before others do", "She took the initiative to automate the weekly report.", ["drive", "enterprise", "resourcefulness"]],
  ["collaborate", "verb", "Work jointly with others on an activity", "Our team collaborated with design to improve onboarding.", ["cooperate", "partner", "team up"]],
  ["resilient", "adjective", "Able to recover quickly from difficulties", "A resilient system keeps working when one server fails.", ["robust", "tough", "adaptable"]],
  ["advocate", "verb", "Publicly support or recommend", "I advocated for adding automated tests to the pipeline.", ["champion", "support", "promote"]],
  ["scalable", "adjective", "Able to handle growth in workload", "We redesigned the API to be scalable to a million users.", ["expandable", "extensible", "elastic"]],
  ["mitigate", "verb", "Make something less severe", "Rate limiting helps mitigate abuse of the login endpoint.", ["reduce", "alleviate", "lessen"]],
  ["consensus", "noun", "General agreement among a group", "After the discussion we reached a consensus on the tech stack.", ["agreement", "accord", "harmony"]],
  ["substantiate", "verb", "Provide evidence to support a claim", "Substantiate your argument with data from the survey.", ["verify", "prove", "support"]],
  ["proactive", "adjective", "Acting in advance to deal with an expected difficulty", "Being proactive about monitoring prevented the outage.", ["anticipatory", "forward-looking", "preventive"]],
  ["comprehensive", "adjective", "Including all or nearly all elements", "We wrote comprehensive documentation for the API.", ["thorough", "complete", "extensive"]],
  ["nuance", "noun", "A subtle difference in meaning or expression", "Good communicators notice the nuance in feedback.", ["subtlety", "shade", "distinction"]],
  ["streamline", "verb", "Make a process simpler or more efficient", "We streamlined deployment with a single CI script.", ["simplify", "optimize", "rationalize"]],
  ["candid", "adjective", "Truthful and straightforward", "My mentor gave candid feedback on my presentation.", ["frank", "honest", "open"]],
  ["persuasive", "adjective", "Good at convincing someone to do or believe something", "Her persuasive pitch won the hackathon judges over.", ["convincing", "compelling", "influential"]],
  ["delegate", "verb", "Entrust a task to another person", "A good lead knows when to delegate tasks.", ["assign", "entrust", "hand over"]],
  ["empathy", "noun", "The ability to understand others' feelings", "Empathy helps you design for real users.", ["understanding", "compassion", "sensitivity"]],
  ["feasible", "adjective", "Possible to do easily or conveniently", "Is it feasible to finish the migration this sprint?", ["achievable", "viable", "practicable"]],
  ["coherent", "adjective", "Logical and consistent", "Structure your answer so it's coherent from start to end.", ["logical", "consistent", "clear"]],
  ["diligent", "adjective", "Showing care and effort in one's work", "He was diligent about writing tests for every feature.", ["hardworking", "industrious", "conscientious"]],
  ["innovative", "adjective", "Featuring new methods; original", "They proposed an innovative way to cache search results.", ["inventive", "creative", "original"]],
];

// ---------------------------------------------------------------- Speech metrics
const FILLERS = /\b(um+|uh+|erm+|hmm+|you know|basically|actually|i mean|kind of|sort of|literally)\b/gi;
const HEDGES = /\b(maybe|perhaps|i think|i guess|probably|not sure|i feel like|kind of|sort of)\b/gi;
const clamp = (n) => Math.max(0, Math.min(100, Math.round(n)));
// Rule-based scores can't hear delivery, so they stay within 10-95 rather than claiming 0 or a perfect 100
const band = (n) => Math.max(10, Math.min(95, Math.round(n)));

function mattr(words, w = 30) {
  if (words.length <= w) return new Set(words).size / (words.length || 1);
  let sum = 0;
  for (let i = 0; i + w <= words.length; i++) sum += new Set(words.slice(i, i + w)).size / w;
  return sum / (words.length - w + 1);
}

export function speechMetrics(transcript, durationSec) {
  const text = transcript.trim();
  const words = text.toLowerCase().match(/[a-z']+/g) || [];
  const n = words.length;
  const fillers = (text.match(FILLERS) || []).map((f) => f.toLowerCase());
  const hedges = (text.match(HEDGES) || []).length;
  const repeats = words.filter((w, i) => i > 0 && w === words[i - 1]).length;
  const sentences = text.split(/[.!?]+/).map((s) => s.trim()).filter(Boolean);
  const avgSentence = sentences.length ? n / sentences.length : n;

  // Vocabulary = diversity (moving-average type-token ratio, which isn't skewed by length)
  // plus sophistication (average word length)
  const diversity = mattr(words);
  const avgWordLen = n ? words.reduce((a, w) => a + w.length, 0) / n : 0;

  const wpm = durationSec >= 10 ? Math.round(n / (durationSec / 60)) : null;
  const fillerRate = (fillers.length / (n || 1)) * 100; // per 100 words
  const coverage = Math.min(1, n / 150); // a 2-minute answer should be ~200-300 words

  const pace = wpm === null ? null : wpm >= 120 && wpm <= 160 ? 95 : wpm < 120 ? band(95 - (120 - wpm) * 1.1) : band(95 - (wpm - 160) * 1.2);
  const fluency = band((100 - fillerRate * 8 - repeats * 4) * (0.6 + 0.4 * coverage));
  const unit = (v) => Math.max(0, Math.min(1, v));
  const vocabulary = band(unit((diversity - 0.5) / 0.4) * 40 + unit((avgWordLen - 3.5) / 2.5) * 55 + 5);
  const confidence = band((100 - (hedges / (n || 1)) * 100 * 6 - fillerRate * 3) * (0.5 + 0.5 * coverage));
  // Clarity fallback: 10-20 word sentences read best when spoken
  const clarityHeuristic = band((avgSentence <= 20 ? 100 - Math.max(0, 10 - avgSentence) * 4 : 100 - (avgSentence - 20) * 3) * (0.6 + 0.4 * coverage));

  return {
    words: n,
    wpm,
    fillers: [...new Set(fillers)],
    fillerCount: fillers.length,
    hedges,
    scores: { fluency, confidence, vocabulary, clarity: clarityHeuristic, pace },
  };
}

export function overallScore(scores) {
  const vals = Object.values(scores).filter((v) => typeof v === "number");
  return vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : 0;
}

// ---------------------------------------------------------------- Prompts
export const topicPrompt = (category) => ({
  prompt: `Generate one fresh 2-minute extempore speaking topic for an Indian engineering student preparing for placements${category ? ` in the category "${category}"` : ""}.
Return JSON: { "category": "short category", "topic": "the topic as a question or statement", "hints": ["3 short speaking hints that give the speech a structure: opening, body, conclusion"] }`,
  fallback: () => {
    const [c, t, h] = TOPICS[Math.floor(Math.random() * TOPICS.length)];
    return { category: c, topic: t, hints: h };
  },
});

export const speechFeedback = ({ topic, transcript, m }) => ({
  prompt: `You are a communication coach for placement interviews. Evaluate this ${m.wpm ? `${m.wpm} WPM ` : ""}spoken answer.
Topic: "${topic}"
Transcript: """${transcript.slice(0, 5000)}"""
Measured: ${m.words} words, ${m.fillerCount} filler words (${m.fillers.join(", ") || "none"}), ${m.hedges} hedging phrases.
Return JSON: { "clarity": number 0-100 (structure, logical flow, relevance to topic), "relevance": number 0-100, "strengths": ["1-3"], "weaknesses": ["1-3"], "suggestions": ["2-4 concrete tips"] }`,
  fallback: () => {
    const s = m.scores;
    const strengths = [], weaknesses = [], suggestions = [];
    if (s.fluency >= 75) strengths.push("Smooth delivery with few filler words");
    if (s.vocabulary >= 70) strengths.push("Good variety of vocabulary");
    if (s.clarity >= 75) strengths.push("Clear sentence structure and idea segmentation");
    if (m.wpm && m.wpm < 110) weaknesses.push(`Pace was slow (${m.wpm} WPM); aim for 120-160`);
    if (m.wpm && m.wpm > 170) weaknesses.push(`Pace was fast (${m.wpm} WPM); slow down for clarity`);
    if (m.fillerCount) weaknesses.push(`Used filler words ${m.fillerCount} time(s): ${m.fillers.join(", ")}`);
    if (s.vocabulary < 60) weaknesses.push("Vocabulary is basic; use more precise, varied words");
    if (m.words < 120) weaknesses.push("Answer was short; a 2-minute speech should be ~250 words");
    suggestions.push("Replace fillers like 'um' with a short natural pause");
    suggestions.push("Follow the 3 hints: topic intro, then trade-offs, then your opinion");
    if (s.vocabulary < 70) suggestions.push("Use 2-3 words from today's Daily Vocabulary in your next speech");
    return { strengths: strengths.length ? strengths : ["You completed the attempt; that's the hardest part"], weaknesses, suggestions };
  },
});

const transcriptText = (messages) => messages.map((m) => `${m.name}: ${m.text}`).join("\n");

export const gdOpening = (topic) => ({
  prompt: `Simulate the opening of a placement group discussion on "${topic}".
Participants (stay in character):
${PERSONAS.map((p) => `- ${p.id} (${p.name}, ${p.title}): ${p.stance}`).join("\n")}
Return JSON: { "messages": [ { "persona": "vikram", "text": "..." }, { "persona": "<id>", "text": "..." }, { "persona": "<id>", "text": "..." } ] }
The moderator (vikram) opens and invites views; then two different participants give opposing initial positions. 1-3 sentences each, natural spoken style, Indian English is fine.`,
  fallback: () => ({
    messages: [
      { persona: "vikram", text: `Welcome everyone. Today we're discussing: "${topic}" Let's start with initial thoughts.` },
      { persona: "ananya", text: "Practically, I see real benefits here if it's implemented well, but the execution and timelines matter more than the idea itself." },
      { persona: "rohan", text: "I'd push back a little. Before we agree, we should look hard at the risks and the unintended consequences. What's the evidence?" },
    ],
  }),
});

export const gdTurn = ({ topic, messages, userName }) => ({
  prompt: `You are running a placement group discussion on "${topic}" with these AI participants:
${PERSONAS.map((p) => `- ${p.id} (${p.name}, ${p.title}): ${p.stance}`).join("\n")}
The human candidate is ${userName}.
Transcript so far:
${transcriptText(messages.slice(-14))}

Continue with 1 or 2 short replies from different AI participants (not the one who spoke last if possible) that directly react to the candidate's latest point: agree, challenge or build on it, and occasionally ask the candidate a pointed question. If the candidate has been quiet or off-topic, the moderator should steer them.
Return JSON: { "messages": [ { "persona": "<id>", "text": "1-3 sentences" } ] }`,
  fallback: () => {
    const lastAi = [...messages].reverse().find((m) => m.persona)?.persona;
    const pool = PERSONAS.filter((p) => p.id !== lastAi && p.id !== "vikram");
    const p = pool[messages.length % pool.length];
    const lines = {
      ananya: `That's a fair point, ${userName}. Practically though, how would a team measure that within a sprint?`,
      rohan: `I'm not fully convinced, ${userName}. What evidence supports that, and what's the risk if you're wrong?`,
      priya: `Building on what ${userName} said, the teams that adapt early will be the ones that benefit the most.`,
    };
    return { messages: [{ persona: p.id, text: lines[p.id] }] };
  },
});

export const gdEvaluate = ({ topic, messages, userName }) => {
  const mine = messages.filter((m) => m.role === "user");
  const words = mine.reduce((s, m) => s + m.text.split(/\s+/).filter(Boolean).length, 0);
  const share = Math.round((mine.length / Math.max(1, messages.length)) * 100);
  return {
    prompt: `Evaluate ${userName}'s performance in this placement group discussion on "${topic}".
Transcript:
${transcriptText(messages.slice(-40))}
Only judge ${userName}'s contributions (they spoke ${mine.length} times, ${words} words).
Return JSON: { "scores": { "participation": 0-100, "relevance": 0-100, "argumentQuality": 0-100, "engagement": 0-100 (responding to others, building on points), "communication": 0-100 (clarity, tone, conciseness) }, "strengths": ["1-3"], "improvements": ["2-3"], "bestPoint": "quote or paraphrase their strongest contribution" }`,
    fallback: () => {
      const participation = clamp(Math.min(100, mine.length * 18 + share));
      const depth = clamp(Math.min(100, (words / Math.max(1, mine.length)) * 3));
      return {
        scores: { participation, relevance: 65, argumentQuality: depth, engagement: clamp(mine.length * 15), communication: clamp(60 + Math.min(30, words / 10)) },
        strengths: mine.length ? ["You contributed your own points to the discussion"] : [],
        improvements: ["Back each point with an example or a number", "Respond directly to another participant's argument by name", "Offer a summary near the end to show leadership"],
        bestPoint: mine.sort((a, b) => b.text.length - a.text.length)[0]?.text || "",
      };
    },
  };
};

export const vocabDailyPrompt = (level, role) => ({
  prompt: `Pick 5 useful English words for a ${level} engineering student targeting "${role}" to improve their professional speaking (interviews, GDs, presentations). Mix parts of speech, avoid very rare words.
Return JSON: { "words": [ { "word": "", "partOfSpeech": "", "meaning": "short definition", "example": "a workplace example sentence", "synonyms": ["3"] } ] }`,
  fallback: () => ({ words: dailyFromBank() }),
});

// Deterministic per-day selection so everyone sees a stable set without AI
export function dailyFromBank(date = new Date()) {
  const day = Math.floor(date.getTime() / 864e5);
  return Array.from({ length: 5 }, (_, i) => {
    const [word, partOfSpeech, meaning, example, synonyms] = WORD_BANK[(day * 5 + i) % WORD_BANK.length];
    return { word, partOfSpeech, meaning, example, synonyms };
  });
}

export const vocabCheck = ({ word, meaning, sentence }) => ({
  prompt: `A student is practising the word "${word}" (${meaning}). Their sentence: "${sentence}"
Return JSON: { "correct": true/false (word used with the right meaning and grammar), "feedback": "one encouraging sentence", "improved": "a better version of their sentence" }`,
  fallback: () => {
    const used = new RegExp(`\\b${word.slice(0, Math.max(4, word.length - 2))}`, "i").test(sentence);
    const long = sentence.trim().split(/\s+/).length >= 6;
    return {
      correct: used && long,
      feedback: !used ? `Your sentence doesn't include "${word}".` : !long ? "Try a fuller sentence with some context." : "Nice! The word fits naturally.",
      improved: "",
    };
  },
});
