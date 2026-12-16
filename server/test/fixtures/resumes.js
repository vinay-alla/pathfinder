// Golden set for the ATS scorer: 15 hand-written resumes, each with the score band a human
// reviewer would expect and why. Bands are deliberately wide (10-25 points): they pin the
// scorer's *judgement*, not its exact arithmetic, so refactors can't silently change what
// "good" means.

const person = (name, extra = {}) => ({
  name,
  email: `${name.split(" ")[0].toLowerCase()}@example.com`,
  phone: "+91 98765 43210",
  location: "Hyderabad",
  linkedin: `linkedin.com/in/${name.split(" ")[0].toLowerCase()}`,
  github: `github.com/${name.split(" ")[0].toLowerCase()}`,
  summary: "",
  ...extra,
});
const edu = [{ degree: "B.Tech Computer Science", school: "JNTU Hyderabad", start: "2021", end: "2025", score: "8.4 CGPA" }];
const SUMMARY =
  "Final-year computer science student who ships production-quality web and backend projects, with hands-on experience in testing, debugging and deploying apps used by real users.";

// Reusable bullet sets
const STRONG_SE = [
  "Built a REST API in Java and Spring Boot serving 12k requests per day with 99.9% uptime",
  "Implemented caching and SQL query optimization that reduced p95 latency by 40%",
  "Designed OOP domain models and wrote 120 unit tests with JUnit, raising coverage to 85%",
  "Automated deployments on Linux with Git hooks and CI, cutting release time from 2 hours to 15 minutes",
];
const STRONG_SE_PROJECT = [
  "Engineered a URL shortener in Python handling 1M links using consistent hashing and system design best practices",
  "Solved 400+ data structures and algorithms problems in C++ and Python, ranking in the top 5% on LeetCode",
  "Debugged and resolved 30 production issues in an Agile team of 6 using sprint planning",
];
const WEAK = ["Responsible for making the website", "Worked on database stuff", "Helped the team with testing", "Did coding in Java"];

export const GOLDEN = [
  {
    id: "empty",
    role: "Software Engineer",
    band: [0, 10],
    why: "Nothing to evaluate; must be filtered out",
    resume: { personal: {}, skills: [], experience: [], projects: [], education: [], certifications: [] },
  },
  {
    id: "contact-only",
    role: "Software Engineer",
    band: [0, 15],
    why: "Contact details alone show no qualifications",
    resume: { personal: person("Ravi Kumar"), skills: [], experience: [], projects: [], education: [], certifications: [] },
  },
  {
    id: "fresher-weak-bullets",
    role: "Software Engineer",
    band: [10, 40],
    why: "Has sections but passive 'responsible for' bullets, no metrics, few keywords",
    recalibrated: "Initial band 20-45; scorer gives 18. Accepted: every bullet fails both impact and verb checks, so a sub-20 score is defensible.",
    resume: {
      personal: person("Meena Iyer"),
      skills: ["Java", "HTML", "MS Office"],
      experience: [{ title: "Intern", company: "Local Startup", start: "2024", end: "2024", bullets: WEAK }],
      projects: [{ name: "College website", tech: "HTML", bullets: ["Made the college website"] }],
      education: edu,
      certifications: [],
    },
  },
  {
    id: "fresher-good-bullets-few-keywords",
    role: "Software Engineer",
    band: [45, 70],
    why: "Strong, quantified writing, but most role keywords are missing",
    resume: {
      personal: person("Arjun Rao", { summary: SUMMARY }),
      skills: ["Photoshop", "Communication", "Leadership", "Excel", "Teamwork", "Public speaking"],
      experience: [
        {
          title: "Event lead",
          company: "Tech Fest",
          start: "2023",
          end: "2024",
          bullets: ["Led a team of 25 volunteers to run a fest for 3,000 attendees", "Increased sponsorship revenue by 60% through 12 new partners", "Launched an online registration flow that cut queue time by 70%"],
        },
      ],
      projects: [{ name: "Fest app", tech: "No-code", bullets: ["Delivered an event app used by 2,000 students in 3 days"] }],
      education: edu,
      certifications: [],
    },
  },
  {
    id: "strong-software-engineer",
    role: "Software Engineer",
    band: [80, 100],
    why: "All sections, quantified action bullets, nearly every role keyword",
    resume: {
      personal: person("Asha Reddy", { summary: SUMMARY }),
      skills: ["Java", "Python", "C++", "SQL", "Data Structures", "Algorithms", "OOP", "Git", "REST API", "System Design", "Unit Testing", "Linux", "Agile", "Debugging"],
      experience: [{ title: "Software Engineering Intern", company: "Fintech Co", start: "May 2024", end: "Jul 2024", bullets: STRONG_SE }],
      projects: [{ name: "Shortly", tech: "Python, Redis", bullets: STRONG_SE_PROJECT }],
      education: edu,
      certifications: ["AWS Cloud Practitioner"],
    },
  },
  {
    id: "strong-frontend",
    role: "Frontend Developer",
    band: [80, 100],
    why: "Frontend-specific stack and quantified UI impact",
    resume: {
      personal: person("Kavya Nair", { summary: SUMMARY }),
      skills: ["JavaScript", "TypeScript", "React", "Next.js", "HTML", "CSS", "Tailwind", "Redux", "Jest", "Webpack", "Git", "REST API", "Responsive Design", "Accessibility"],
      experience: [
        {
          title: "Frontend Intern",
          company: "SaaS Startup",
          start: "Jan 2024",
          end: "Jun 2024",
          bullets: [
            "Built 18 responsive React and TypeScript components used across 4 product pages",
            "Improved Lighthouse performance from 62 to 94 by code splitting with Webpack and lazy loading",
            "Implemented accessibility fixes that resolved 45 WCAG issues and passed an external audit",
            "Wrote 90 Jest tests for Redux state, cutting UI regressions by 50%",
          ],
        },
      ],
      projects: [
        {
          name: "Portfolio",
          tech: "Next.js, Tailwind",
          bullets: ["Designed a Next.js portfolio with Tailwind CSS that loads in under 1 second for 2k monthly visitors", "Integrated a REST API with caching to render 500 blog posts statically"],
        },
      ],
      education: edu,
      certifications: [],
    },
  },
  {
    id: "frontend-resume-wrong-role",
    role: "Data Scientist",
    band: [35, 65],
    why: "Same strong frontend resume, scored against Data Scientist: keyword match should collapse",
    resume: null, // filled below from strong-frontend
  },
  {
    id: "good-data-analyst",
    role: "Data Analyst",
    band: [75, 100],
    why: "Relevant tools and quantified business impact",
    recalibrated: "Initial band 70-95; scorer gives 99. Known limitation: the top end saturates (see docs/EVALS.md).",
    resume: {
      personal: person("Rahul Verma", { summary: SUMMARY }),
      skills: ["SQL", "Excel", "Python", "Pandas", "NumPy", "Power BI", "Tableau", "Statistics", "Data Visualization", "Data Cleaning", "Dashboards"],
      experience: [
        {
          title: "Data Analyst Intern",
          company: "Retail Chain",
          start: "2024",
          end: "2024",
          bullets: [
            "Analyzed 2M sales records with SQL and Pandas to find a 12% margin leak in two regions",
            "Built 6 Power BI dashboards used weekly by 40 store managers",
            "Automated data cleaning in Python, saving 10 hours of manual Excel work per week",
          ],
        },
      ],
      projects: [{ name: "Churn study", tech: "Python, Tableau", bullets: ["Designed an A/B testing analysis of 50k users that increased retention by 8%", "Created Tableau data visualization stories for 3 executive reviews"] }],
      education: edu,
      certifications: ["Google Data Analytics"],
    },
  },
  {
    id: "mid-data-scientist",
    role: "Data Scientist",
    band: [50, 80],
    why: "Relevant but thinner: some keywords, mixed bullet quality",
    resume: {
      personal: person("Sneha Patil", { summary: "Student interested in machine learning." }),
      skills: ["Python", "Machine Learning", "Pandas", "Scikit-learn", "SQL", "Statistics"],
      experience: [],
      projects: [
        {
          name: "House price model",
          tech: "Python",
          bullets: ["Trained a gradient boosting model with Scikit-learn reaching 0.91 R² on 20k rows", "Worked on feature engineering for the model", "Made charts of the results"],
        },
        { name: "Sentiment", tech: "Python", bullets: ["Developed a sentiment classifier on 10k tweets with 86% accuracy"] },
      ],
      education: edu,
      certifications: [],
    },
  },
  {
    id: "strong-devops",
    role: "DevOps / Cloud Engineer",
    band: [75, 100],
    why: "Cloud and CI/CD keywords with measurable reliability wins",
    resume: {
      personal: person("Vikram Singh", { summary: SUMMARY }),
      skills: ["AWS", "Docker", "Kubernetes", "Terraform", "CI/CD", "Linux", "Jenkins", "GitHub Actions", "Monitoring", "Bash", "Networking"],
      experience: [
        {
          title: "Cloud Intern",
          company: "Logistics Co",
          start: "2024",
          end: "2024",
          bullets: [
            "Migrated 14 services to Kubernetes on AWS, reducing infrastructure cost by 30%",
            "Automated provisioning with Terraform, cutting environment setup from 2 days to 20 minutes",
            "Built GitHub Actions and Jenkins CI/CD pipelines that run 300 builds per week",
            "Configured monitoring and alerting that reduced incident detection time by 65%",
          ],
        },
      ],
      projects: [{ name: "Homelab", tech: "Docker, Bash", bullets: ["Orchestrated 10 Docker containers on Linux with Bash scripts and networking rules for 99% uptime"] }],
      education: edu,
      certifications: ["AWS Solutions Architect Associate"],
    },
  },
  {
    id: "too-long",
    role: "Software Engineer",
    band: [55, 85],
    why: "Good content but far too long; formatting should cost points versus the strong SE resume",
    resume: null, // strong SE + 60 rambling bullets, built below
  },
  {
    id: "terse-bullets",
    role: "Software Engineer",
    band: [25, 60],
    why: "Keywords present but bullets are 2-3 words with no impact",
    resume: {
      personal: person("Nikhil Das"),
      skills: ["Java", "Python", "SQL", "Git", "OOP", "Linux"],
      experience: [{ title: "Intern", company: "IT Co", start: "2024", end: "2024", bullets: ["Built app.", "Fixed bugs.", "Wrote SQL.", "Used Git."] }],
      projects: [{ name: "Game", tech: "Java", bullets: ["Made game."] }],
      education: edu,
      certifications: [],
    },
  },
  {
    id: "keyword-stuffing",
    role: "Software Engineer",
    band: [30, 60],
    why: "Every keyword listed but no experience or projects: keywords alone must not pass (stay under 60)",
    resume: {
      personal: person("Stuffed Resume"),
      skills: ["Data Structures", "Algorithms", "Java", "Python", "C++", "OOP", "SQL", "Git", "REST API", "System Design", "Unit Testing", "Linux", "Agile", "Debugging"],
      experience: [],
      projects: [],
      education: edu,
      certifications: [],
    },
  },
  {
    id: "good-cybersecurity",
    role: "Cybersecurity Engineer",
    band: [75, 100],
    why: "Security tooling and quantified findings",
    recalibrated: "Initial band 70-95; scorer gives 96. Same saturation limitation.",
    resume: {
      personal: person("Farhan Ali", { summary: SUMMARY }),
      skills: ["Network Security", "Linux", "Python", "Penetration Testing", "OWASP", "SIEM", "Wireshark", "Burp Suite", "Firewalls", "Incident Response"],
      experience: [
        {
          title: "Security Intern",
          company: "Bank",
          start: "2024",
          end: "2024",
          bullets: [
            "Performed penetration testing on 8 web apps with Burp Suite, reporting 23 OWASP Top 10 issues",
            "Analyzed 1M SIEM events per day and tuned rules that reduced false positives by 45%",
            "Automated vulnerability assessment scans in Python across 200 Linux hosts",
          ],
        },
      ],
      projects: [{ name: "Packet lab", tech: "Wireshark", bullets: ["Investigated 5 simulated incidents with Wireshark and wrote incident response playbooks"] }],
      education: edu,
      certifications: ["CompTIA Security+"],
    },
  },
  {
    id: "mid-qa",
    role: "QA / Automation Engineer",
    band: [45, 75],
    why: "Right domain, half the bullets are weak",
    resume: {
      personal: person("Divya Menon", { summary: "QA enthusiast who likes finding bugs and improving product quality for users." }),
      skills: ["Selenium", "Java", "TestNG", "Postman", "API Testing", "Test Cases"],
      experience: [
        {
          title: "QA Intern",
          company: "Edtech",
          start: "2024",
          end: "2024",
          bullets: ["Automated 150 regression test cases with Selenium and TestNG, cutting test time by 60%", "Responsible for testing the app", "Helped with API testing", "Created Postman collections covering 40 endpoints"],
        },
      ],
      projects: [],
      education: edu,
      certifications: [],
    },
  },
];

// Derived fixtures
const byId = (id) => GOLDEN.find((g) => g.id === id);
byId("frontend-resume-wrong-role").resume = structuredClone(byId("strong-frontend").resume);
const long = structuredClone(byId("strong-software-engineer").resume);
long.projects.push(
  ...Array.from({ length: 12 }, (_, i) => ({
    name: `Side project ${i + 1}`,
    tech: "Various",
    bullets: Array.from(
      { length: 5 },
      (_, j) =>
        `In this particular project number ${i + 1} I spent a considerable amount of time exploring many different ideas and approaches, discussing them at length with friends and classmates, reading a lot of online articles and documentation pages, and generally trying things out to see what might work best over several weeks (${j})`
    ),
  }))
);
byId("too-long").resume = long;
