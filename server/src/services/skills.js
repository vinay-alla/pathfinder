// Finds skills and target roles in job adverts. The vocabulary is the ATS role keywords, so a
// skill means the same thing on a resume, in a job and in the demand figures.
import { ROLE_KEYWORDS } from "./ats.js";

// Too vague in an advert ("great analytics", "networking events") to count as a skill someone asks for
const VAGUE = new Set(["Metrics", "Analytics", "Networking", "Monitoring", "Debugging", "Dashboards", "Authentication", "Test Cases", "Animation", "Multiplayer", "Replication", "Indexing", "Ticketing", "Triggers", "Flows", "Customer Support", "Business Processes"]);

// Asked for in every kind of office job, so on their own they don't make a listing a technology job
const OFFICE = new Set(["Excel", "CRM", "ERP", "SAP", "Jira", "Agile", "Stakeholder Management", "Data Analysis", "Troubleshooting", "Windows", "Office 365", "Requirements Gathering"]);
export const isTechnical = (skill) => !OFFICE.has(skill);

// How a skill is written when it isn't simply its name. Short or everyday words only count in the
// exact capitals people use for the technology.
const WRITTEN = {
  Excel: /\b(?:MS |Microsoft )?Excel\b/,
  Express: /\bExpress(?:\.js|JS)\b|\bNode(?:\.?js)?\s*(?:[/,&+]|and)\s*Express\b/i,
  Swift: /\bSwift\b/,
  Spark: /\b(?:Apache |Py)?Spark\b/,
  Dart: /\bDart\b/,
  Git: /\bgit\b(?!hub|lab)/i,
  React: /\bReact(?:\.?[jJ][sS])?\b(?! Native)/,
  Flutter: /\bFlutter\b/,
  Jest: /\bJest\b/,
  Java: /\bJava\b(?!\s*Script)/i,
  RAG: /\bRAG\b|retrieval[- ]augmented/i,
  ETL: /\bETL\b|\bELT\b/,
  LLM: /\bLLMs?\b|large language models?/i,
  NLP: /\bNLP\b|natural language processing/i,
  OOP: /\bOOP\b|object[- ]oriented/i,
  SLOs: /\bSLOs?\b/,
  PRD: /\bPRDs?\b/,
  "REST API": /\bREST(?:ful)?\b(?:[ -]*(?:APIs?|services?|interfaces?))/i,
  "Node.js": /\bnode\.?js\b/i,
  "Next.js": /\bnext\.?js\b/i,
  "CI/CD": /\bCI\s*[/&-]\s*CD\b|continuous (?:integration|delivery|deployment)/i,
  "Tailwind": /\btailwind(?:css)?\b/i,
  "Machine Learning": /\bmachine learning\b|\bML\b/,
  "Computer Vision": /\bcomputer vision\b/i,
  PostgreSQL: /\bpostgres(?:ql)?\b/i,
  "Scikit-learn": /\bscikit[- ]learn\b|\bsklearn\b/i,
  "A/B Testing": /\bA\/B[- ]test/i,
  Kubernetes: /\bkubernetes\b|\bk8s\b/i,
  AWS: /\bAWS\b|amazon web services/i,
  Azure: /\bAzure\b/i,
  Agile: /\bagil(?:e|en|es)\b/i,
  "Unit Testing": /\bunit[- ]?tests?(?:ing)?\b/i,
  "User Research": /\buser research\b|\bUX research\b/i,
  "Responsive Design": /\bresponsive (?:web )?design\b/i,
  iOS: /\biOS\b/,
  Unity: /\bUnity(?:3D)?\b/,
  Blender: /\bBlender\b/,
  Rust: /\bRust\b/,
  Oracle: /\bOracle\b/,
  Apex: /\bApex\b|\bAPEX\b/,
  Windows: /\bWindows\b/,
  Splunk: /\bSplunk\b/i,
  GCP: /\bGCP\b|google cloud/i,
  IAM: /\bIAM\b|identity and access management/i,
  SPI: /\bSPI\b/,
  UAT: /\bUAT\b|user acceptance test/i,
  CRM: /\bCRM\b/,
  ERP: /\bERP\b/,
  SAP: /\bSAP\b/,
  DeFi: /\bDeFi\b/,
  "SAP S/4HANA": /\bS\/4\s*HANA\b/i,
  "SAP HANA": /\bSAP HANA\b/i,
  "SAP FICO": /\bSAP[- ]FI(?:\/?CO)?\b/i,
  "SQL Server": /\b(?:MS|Microsoft)?\s?SQL[- ]Server\b|\bMSSQL\b/i,
  "Embedded C": /\bembedded[- ]C\b/i,
  "Smart Contracts": /\bsmart contracts?\b/i,
  "Web3.js": /\bweb3\b/i,
  Microcontrollers: /\bmicro-?controllers?\b|\bmikrocontroller/i,
  "User Stories": /\buser stor(?:y|ies)\b/i,
  "Office 365": /\b(?:Office|Microsoft|M) ?365\b/i,
  "Requirements Gathering": /\brequirements? (?:gathering|elicitation|analysis|engineering)\b/i,
};

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
let patterns;
function vocabulary() {
  patterns ||= [...new Set(Object.values(ROLE_KEYWORDS).flat())]
    .filter((s) => !VAGUE.has(s))
    .map((skill) => [skill, WRITTEN[skill] || new RegExp(`(?<![\\w+#])${escape(skill)}(?![\\w+#])`, "i")]);
  return patterns;
}

/** Known skills mentioned in some text, in vocabulary order. */
export const extractSkills = (text) => vocabulary().filter(([, rx]) => rx.test(text)).map(([skill]) => skill);

// Checked in order: the specific titles come before the general ones they contain
const ROLE_TITLES = [
  ["SAP Consultant", /\bSAP\b/],
  ["Salesforce Developer", /\bsalesforce\b/i],
  ["Site Reliability Engineer (SRE)", /\bSRE\b|site reliability/i],
  ["Generative AI / LLM Engineer", /\bgen(?:erative)?[ -]?ai\b|\bLLM|prompt engineer|\bagentic\b/i],
  ["Computer Vision Engineer", /computer vision|image processing|\bperception engineer/i],
  ["AI / Machine Learning Engineer", /machine learning|\bML\b|\bMLOps\b|deep learning|\b(?:AI|KI)[ -](?:\w+ )?(?:engineer|developer|entwickler|architect)/i],
  ["Data Scientist", /data scien/i],
  ["Data Engineer", /data (?:platform |warehouse )?(?:engineer|architect)|\bETL\b|analytics engineer/i],
  ["Data Analyst", /data analy|\bBI\b.*(?:analy|develop|entwickl)|business intelligence|reporting analyst/i],
  ["Security Analyst (SOC)", /\bSOC\b|security analyst|threat (?:hunt|intel|detect)/i],
  ["Cybersecurity Engineer", /cyber ?security|(?:information|it|cloud|application|network|product)[ -]?(?:security|sicherheit)|security (?:engineer|architect|consultant|specialist)|penetration test|\bpentest/i],
  ["Cloud Solutions Architect", /(?:cloud|solutions?) architect|cloud consultant/i],
  ["DevOps / Cloud Engineer", /dev(?:sec)?ops|(?:cloud|platform|infrastructure) (?:\w+ )?engineer/i],
  ["Database Administrator", /database (?:admin|engineer)|datenbank|\bDBA\b/i],
  ["Blockchain Developer", /blockchain|web3|solidity|smart contract/i],
  ["Game Developer", /\bgam(?:e|ing|eplay)\b.*(?:develop|program|engineer)|\bunity\b.*(?:develop|engineer)|unreal/i],
  ["Embedded / IoT Engineer", /embedded|firmware|\bIoT\b|\bFPGA\b/i],
  ["Flutter / React Native Developer", /flutter|react native/i],
  ["Mobile App Developer (Android / iOS)", /\bandroid\b|\biOS\b|mobile (?:\w+ )?(?:develop|engineer|entwickl)|\bapp[- ]entwickl/i],
  ["QA / Automation Engineer", /\bQA\b|quality assurance engineer|test(?:ing)? (?:automation|engineer)|software ?test|automation tester|\bSDET\b/i],
  ["Full Stack Developer", /full[- ]?stack/i],
  ["Frontend Developer", /front[- ]?end|\breact\b|\bangular\b|\bvue|web ?(?:developer|entwickl)|wordpress/i],
  ["Backend Developer", /back[- ]?end|\b(?:java|python|php|golang|node(?:\.js)?|ruby|rails|\.net|c#)\b.*(?:develop|engineer|entwickl)/i],
  ["UI / UX Designer", /\bUX\b|\bUI\b|product design|interaction design/i],
  ["Business Analyst", /business (?:systems? )?analy|requirements engineer/i],
  ["Product Manager", /product (?:manager|owner|lead)|produktmanag/i],
  ["Technical Support Engineer", /(?:technical|it|application|product)[ -]support|service ?desk|help ?desk|support engineer/i],
  ["Software Engineer", /software ?(?:\w+ )?(?:engineer|develop|entwickl|architect)|anwendungsentwickl|\bprogrammer|\bprogrammier|\bSDE\b/i],
];
export const ROLE_NAMES = ROLE_TITLES.map(([role]) => role);

/** The Pathfinder target role a job title belongs to, or "". */
export const roleOf = (title) => ROLE_TITLES.find(([, rx]) => rx.test(title))?.[0] || "";
