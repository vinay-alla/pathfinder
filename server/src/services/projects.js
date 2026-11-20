// Project recommendation prompt + built-in templates used when no AI key is set.
import { CATALOG } from "./projectCatalog.js";

export const STACKS = [
  "React & TypeScript",
  "Node.js & Express",
  "MERN Stack",
  "Java & Spring Boot",
  "Python & AI/ML",
  "Full Stack Web",
  "C++ System Programming",
  "SQL & Database Engineering",
  "DevOps & Docker",
  "Cybersecurity",
  "Go & Microservices",
  "Flutter & Mobile",
];
export const DOMAINS = ["Web Development", "E-commerce", "Finance & Fintech", "Healthcare", "Education", "Social & Community", "Productivity", "AI Applications", "Developer Tools", "Logistics"];

export const recommendPrompt = ({ stack, language, domain, difficulty, keywords, role }) => ({
  prompt: `Recommend 4 genuinely distinct portfolio projects for an engineering student targeting "${role}".
Constraints: technology stack "${stack}", language "${language}", domain "${domain}", difficulty "${difficulty}"${keywords ? `, should involve: ${keywords}` : ""}.
Each project must be realistic to build in 20-60 hours, impressive to recruiters, and different from the others in problem and architecture (not 4 CRUD apps).
Return JSON:
{ "projects": [ {
  "title": "",
  "summary": "2 sentences: the problem and what makes it stand out",
  "difficulty": "Beginner|Intermediate|Advanced",
  "domain": "",
  "techTags": ["5-7 specific technologies"],
  "skills": ["4-6 skills this proves, using common resume keywords"],
  "features": ["4-5 key features"],
  "estimatedHours": number,
  "architecture": "a short folder tree using lines like 'src/' and '  routes/' (max 12 lines)",
  "milestones": [ { "title": "M1 - short name", "detail": "concrete, verifiable acceptance criterion" } ]
} ] }
Use 7-9 milestones per project, in build order, each testable (e.g. "Endpoint X returns Y", "Deployed to Z").`,
  fallback: () => ({ projects: pickTemplates({ stack, language, domain, difficulty, keywords }) }),
});

const TEMPLATES = [
  {
    title: "Smart Task & Todo Manager",
    summary: "A collaborative task manager with priorities, due-date reminders and a productivity dashboard. Stands out with real-time updates and analytics on completed work.",
    domain: "Productivity",
    features: ["Boards, lists and drag-and-drop tasks", "Due-date reminders", "Team sharing with roles", "Productivity analytics dashboard", "Search and filters"],
    skills: ["REST API", "Authentication", "Database Design", "State Management", "Testing"],
    milestones: [
      ["M1 - Data model", "Users, boards and tasks schemas created with relations and indexes"],
      ["M2 - Auth", "Sign up / login with hashed passwords and JWT; protected routes reject anonymous users"],
      ["M3 - Task CRUD API", "Create, read, update and delete tasks with validation and error responses"],
      ["M4 - Board UI", "Boards render lists and tasks; drag-and-drop reorders and persists"],
      ["M5 - Reminders", "Tasks due within 24h trigger an in-app or email reminder"],
      ["M6 - Sharing & roles", "Board owners invite members; viewers cannot edit"],
      ["M7 - Analytics", "Dashboard shows tasks completed per week as a chart"],
      ["M8 - Tests", "At least 10 automated tests passing for API and key UI flows"],
      ["M9 - Deploy", "App deployed publicly with a README and screenshots"],
    ],
  },
  {
    title: "E-commerce Order Management API",
    summary: "A backend for a store with carts, tiered pricing, order workflows and PDF invoices. Stands out with background jobs and role-based approvals.",
    domain: "E-commerce",
    features: ["Product catalog with tiered pricing", "Cart and checkout", "Order approval workflow", "PDF invoice generation", "Background job queue"],
    skills: ["REST API", "SQL", "Authentication", "Background Jobs", "System Design"],
    milestones: [
      ["M1 - Schema & migrations", "Products, customers, orders and price tiers migrated to the database"],
      ["M2 - Auth & RBAC", "JWT login; admin, manager and customer roles restrict routes"],
      ["M3 - Tiered pricing engine", "Unit tests pass for volume-based price lookups"],
      ["M4 - Cart & draft orders", "Cart totals calculated server-side and saved as draft orders"],
      ["M5 - Credit limit checks", "Orders over a customer's limit are flagged for approval"],
      ["M6 - Approval workflow", "Managers approve or reject drafts; status history is stored"],
      ["M7 - Background worker", "Approved orders are processed by a queue worker"],
      ["M8 - PDF invoices", "Each approved order produces a downloadable invoice"],
      ["M9 - Integration tests", "End-to-end tests cover auth, pricing, ordering and approval"],
    ],
  },
  {
    title: "Real-time Campus Chat",
    summary: "A chat app with channels, direct messages, typing indicators and file sharing. Stands out with WebSockets and message search.",
    domain: "Social & Community",
    features: ["Channels and direct messages", "Typing indicators and read receipts", "File and image sharing", "Message search", "Moderation tools"],
    skills: ["WebSockets", "Real-time Systems", "Authentication", "Database Design", "Caching"],
    milestones: [
      ["M1 - Auth & profiles", "Users can register, log in and set a display name and avatar"],
      ["M2 - Socket server", "Clients connect over WebSockets and receive a welcome event"],
      ["M3 - Channels", "Users create and join channels; messages broadcast to members only"],
      ["M4 - Persistence", "Messages are stored and the last 50 load on join"],
      ["M5 - Direct messages", "Private 1:1 conversations work and are not visible to others"],
      ["M6 - Typing & read receipts", "Typing indicators and read receipts update in real time"],
      ["M7 - File sharing", "Images up to 5MB upload and preview inline"],
      ["M8 - Search", "Full-text search returns matching messages within 300ms"],
      ["M9 - Deploy", "App deployed with a demo account and README"],
    ],
  },
  {
    title: "Personal Finance Tracker with Insights",
    summary: "Track income and expenses, set budgets and get spending insights. Stands out with charts, CSV import and anomaly alerts.",
    domain: "Finance & Fintech",
    features: ["Transactions with categories", "Monthly budgets", "CSV bank statement import", "Spending charts", "Unusual-spend alerts"],
    skills: ["Data Visualization", "REST API", "Database Design", "Data Processing", "Testing"],
    milestones: [
      ["M1 - Data model", "Accounts, categories, transactions and budgets modeled"],
      ["M2 - Auth", "Secure login; each user only sees their own data"],
      ["M3 - Transactions CRUD", "Add, edit, delete and filter transactions by date and category"],
      ["M4 - CSV import", "Upload a bank CSV and map columns into transactions"],
      ["M5 - Budgets", "Set monthly budgets and see remaining amount per category"],
      ["M6 - Charts", "Monthly spend by category and trend charts render correctly"],
      ["M7 - Alerts", "Spending 50% above a category's average triggers an alert"],
      ["M8 - Tests & deploy", "Core logic tested and the app is deployed with a README"],
    ],
  },
  {
    title: "AI Resume-Job Matcher",
    summary: "Upload a resume and job descriptions to get a match score, missing keywords and suggestions. Stands out with NLP and an explainable score.",
    domain: "AI Applications",
    features: ["Resume and JD upload", "Keyword extraction", "Match score with explanation", "Missing skills report", "History of analyses"],
    skills: ["NLP", "Python", "REST API", "Machine Learning", "Data Processing"],
    milestones: [
      ["M1 - Text extraction", "PDF and DOCX resumes are converted to clean text"],
      ["M2 - Keyword extraction", "Skills and tools are extracted from resume and JD text"],
      ["M3 - Matching score", "A 0-100 match score is computed and unit tested"],
      ["M4 - Explanations", "Each score lists matched and missing keywords"],
      ["M5 - API", "An endpoint accepts files and returns the analysis as JSON"],
      ["M6 - UI", "Users upload files and see results with charts"],
      ["M7 - History", "Past analyses are saved and can be revisited"],
      ["M8 - Deploy", "App deployed with sample files and a README"],
    ],
  },
  {
    title: "Event Booking Platform",
    summary: "Organisers publish events and attendees book seats with QR tickets. Stands out with seat-locking to prevent double booking.",
    domain: "Web Development",
    features: ["Event listings with search", "Seat selection", "Seat locking during checkout", "QR code tickets", "Organiser dashboard"],
    skills: ["REST API", "Concurrency", "Database Design", "Authentication", "System Design"],
    milestones: [
      ["M1 - Data model", "Events, venues, seats and bookings modeled"],
      ["M2 - Auth & roles", "Organiser and attendee roles with protected routes"],
      ["M3 - Event management", "Organisers create, edit and publish events"],
      ["M4 - Search & listing", "Attendees search events by city, date and category"],
      ["M5 - Seat locking", "A seat held in checkout can't be booked by anyone else for 5 minutes"],
      ["M6 - Booking & tickets", "Confirmed bookings generate a QR ticket"],
      ["M7 - Organiser dashboard", "Sales and attendance stats per event"],
      ["M8 - Tests & deploy", "Concurrency tested and the app deployed"],
    ],
  },
];

const ARCH = `src/
  config/
  models/
  routes/
  services/
  middleware/
  tests/
client/
  src/components/
  src/pages/
README.md`;

const HOURS = { Beginner: 25, Intermediate: 40, Advanced: 60 };

function pickTemplates({ stack, language, domain, difficulty, keywords }) {
  // Prefer templates from the requested domain, then fill with others
  // Catalog projects that match the stack and domain first, then the generic templates
  const score = (t) => (t.domain === domain) * 2 + (t.stack === stack) * 3 + (t.difficulty === difficulty);
  const pool = [...CATALOG.map((c) => ({ ...c, milestones: c.milestones.map((m) => [m.title, m.detail]) })), ...TEMPLATES];
  const sorted = pool.map((t, i) => [score(t), i, t]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).map((x) => x[2]);
  const tech = [...new Set([...stack.split(/[&,/]/).map((s) => s.trim()), language, ...(keywords ? keywords.split(",").map((k) => k.trim()) : [])].filter(Boolean))];
  return sorted.slice(0, 4).map((t) => ({
    title: t.title,
    summary: t.summary,
    difficulty,
    domain: t.domain,
    techTags: t.techTags || [...tech, "Git", "REST API"].slice(0, 6),
    skills: [...new Set([...t.skills, ...tech.slice(0, 2)])].slice(0, 6),
    features: t.features,
    estimatedHours: t.estimatedHours || HOURS[difficulty] || 40,
    architecture: ARCH,
    milestones: t.milestones.map(([title, detail]) => ({ title, detail })),
  }));
}
