export const ROLES = [
  "Software Engineer",
  "Frontend Developer",
  "Backend Developer",
  "Full Stack Developer",
  "Mobile App Developer (Android / iOS)",
  "Flutter / React Native Developer",
  "Data Analyst",
  "Data Scientist",
  "Data Engineer",
  "AI / Machine Learning Engineer",
  "Generative AI / LLM Engineer",
  "Computer Vision Engineer",
  "DevOps / Cloud Engineer",
  "Site Reliability Engineer (SRE)",
  "Cloud Solutions Architect",
  "QA / Automation Engineer",
  "Cybersecurity Engineer",
  "Security Analyst (SOC)",
  "Blockchain Developer",
  "Game Developer",
  "Embedded / IoT Engineer",
  "Database Administrator",
  "Business Analyst",
  "Product Manager",
  "UI / UX Designer",
  "Technical Support Engineer",
  "Salesforce Developer",
  "SAP Consultant",
];

// Grouped so the picker stays scannable
export const COMPANY_GROUPS = [
  { group: "Global product", companies: ["Google", "Microsoft", "Amazon", "Apple", "Meta", "Adobe", "Salesforce", "Oracle", "Atlassian", "Uber", "Intuit", "Cisco", "Intel", "NVIDIA", "Qualcomm"] },
  { group: "Indian product & startups", companies: ["Flipkart", "Zoho", "Swiggy", "Zomato", "Paytm", "PhonePe", "Razorpay", "CRED", "Meesho", "Freshworks", "Ola", "Myntra", "Groww", "Zerodha"] },
  { group: "IT services & consulting", companies: ["TCS", "Infosys", "Wipro", "HCLTech", "Tech Mahindra", "Accenture", "Cognizant", "Capgemini", "LTIMindtree", "IBM", "Deloitte", "EY", "KPMG", "PwC"] },
  { group: "Banking & fintech", companies: ["Goldman Sachs", "JPMorgan Chase", "Morgan Stanley", "Visa", "Mastercard", "American Express", "Barclays", "Deutsche Bank"] },
];
export const COMPANIES = COMPANY_GROUPS.flatMap((g) => g.companies);

// Interest domains with a one-line description, grouped by area
export const INTEREST_GROUPS = [
  {
    group: "Software development",
    items: [
      ["Web Development", "Websites and web apps with React, Node.js and friends"],
      ["Mobile Apps", "Android, iOS and cross-platform apps (Flutter, React Native)"],
      ["Backend & APIs", "Servers, databases and scalable APIs"],
      ["Game Development", "Games with Unity, Unreal or web engines"],
      ["Open Source", "Contributing to real projects used by thousands"],
    ],
  },
  {
    group: "Data & AI",
    items: [
      ["AI / ML", "Models that learn from data: classic ML to deep learning"],
      ["Generative AI", "LLMs, prompt engineering, RAG and AI agents"],
      ["Data Science", "Statistics, experiments and predictive insights"],
      ["Data Analytics", "SQL, Excel, Power BI and dashboards for decisions"],
      ["Computer Vision", "Teaching machines to see: images and video"],
    ],
  },
  {
    group: "Infrastructure & security",
    items: [
      ["Cloud Computing", "AWS, Azure and GCP services and architecture"],
      ["DevOps", "CI/CD, Docker, Kubernetes and automation"],
      ["Cybersecurity", "Protecting systems: ethical hacking and defence"],
      ["Networking", "How the internet works: protocols, routing, security"],
    ],
  },
  {
    group: "Emerging tech",
    items: [
      ["Blockchain & Web3", "Smart contracts, DeFi and decentralised apps"],
      ["IoT & Embedded", "Microcontrollers, sensors and connected devices"],
      ["AR / VR", "Immersive apps for headsets and phones"],
      ["Robotics", "Hardware + software that moves and senses"],
      ["Quantum Computing", "Qubits, algorithms and the next frontier"],
    ],
  },
  {
    group: "Core CS & product",
    items: [
      ["Competitive Programming", "DSA, contests and problem-solving speed"],
      ["System Design", "Designing large, reliable, scalable systems"],
      ["UI / UX Design", "Research, wireframes and delightful interfaces"],
      ["Product Management", "Turning user problems into shipped products"],
      ["Testing & QA", "Automation, quality and reliable releases"],
    ],
  },
];
export const INTERESTS = INTEREST_GROUPS.flatMap((g) => g.items.map(([name]) => name));

// Expected CTC presets in LPA (lakhs per annum)
export const PACKAGE_PRESETS = [
  [3, 5],
  [5, 8],
  [8, 12],
  [12, 20],
  [20, 35],
  [35, 60],
];

export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export const LEVELS = [
  { id: "beginner", title: "Beginner", tag: "Level 1", desc: "Starting from scratch or learning basic syntax & fundamentals" },
  { id: "intermediate", title: "Intermediate", tag: "Level 2", desc: "Familiar with core concepts, built small projects & scripts" },
  { id: "advanced", title: "Advanced", tag: "Level 3", desc: "Proficient developer targeting Tier-1 placement & system design" },
];

export const LANGUAGES = ["JavaScript", "Python", "Java", "C++", "TypeScript", "Go"];
export const TOPICS = ["Arrays", "Strings", "Hashing", "Linked Lists", "Stacks & Queues", "Trees", "Graphs", "Dynamic Programming", "Recursion", "Sorting & Searching"];
export const DIFFICULTIES = ["Beginner", "Intermediate", "Advanced"];

// Difficulty badge colours
export const DIFF_CHIP = {
  Beginner: "bg-emerald-50 text-emerald-700",
  Intermediate: "bg-amber-50 text-amber-700",
  Advanced: "bg-red-50 text-red-600",
};

/** Minutes between two "HH:MM" times; windows that cross midnight wrap around */
export function windowMinutes(start, end) {
  const toMin = (t) => {
    const [h, m] = String(t || "0:0").split(":").map(Number);
    return (h || 0) * 60 + (m || 0);
  };
  const diff = toMin(end) - toMin(start);
  return diff > 0 ? diff : diff + 24 * 60;
}

export const fmtTime = (t) => {
  const [h, m] = String(t).split(":").map(Number);
  const d = new Date(2000, 0, 1, h, m);
  return d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
};
