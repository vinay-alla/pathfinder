// Made-up listings in the exact shape each job API uses (checked against the live APIs on
// 22 December 2026). Used by the server tests and the end-to-end server.
const day = 864e5;
export const remotiveReply = (now = Date.now()) => ({
  "0-legal-notice": "...",
  "job-count": 3,
  jobs: [
    {
      id: 101,
      url: "https://remotive.com/remote-jobs/software-development/junior-react-developer-101",
      title: "Junior React Developer",
      company_name: "Lumen &amp; Co",
      category: "Software Development",
      tags: ["react"],
      job_type: "full_time",
      publication_date: new Date(now - 2 * day).toISOString().slice(0, 19),
      candidate_required_location: "Worldwide",
      salary: "$35k - $45k",
      description: "<p>You will build interfaces with <strong>React</strong>, JavaScript, HTML and CSS for our team.</p><script>alert(1)</script><p>We use Git and a REST API.</p>",
    },
    {
      id: 102,
      url: "https://evil.example/remotive.com",
      title: "Backend Engineer",
      company_name: "Bad Link Ltd",
      job_type: "full_time",
      publication_date: new Date(now - day).toISOString().slice(0, 19),
      candidate_required_location: "Worldwide",
      salary: "",
      description: "<p>Node.js, Docker and SQL for the backend of our product.</p>",
    },
    {
      id: 103,
      url: "https://remotive.com/remote-jobs/customer-service/patient-care-103",
      title: "Patient Care Advocate",
      company_name: "Care Inc",
      job_type: "contract",
      publication_date: new Date(now - day).toISOString().slice(0, 19),
      candidate_required_location: "USA",
      salary: "$14 - $20/hour",
      description: "<p>Help patients on the phone and keep our records up to date.</p>",
    },
  ],
});

const arbeitnowJob = (now, slug, title, extra = {}) => ({
  slug,
  company_name: "Nordwerk GmbH",
  title,
  description: "<p>We are looking for you to build data pipelines with Python, SQL and Airflow on AWS for our customers.</p>",
  remote: false,
  url: `https://www.arbeitnow.com/jobs/companies/nordwerk/${slug}`,
  tags: [],
  job_types: ["Full Time"],
  location: "Berlin",
  created_at: Math.floor((now - 36e5) / 1000),
  ...extra,
});
export const arbeitnowReply = (now = Date.now()) => ({
  data: [
    arbeitnowJob(now, "data-engineer-1", "Data Engineer (m/w/d)"),
    arbeitnowJob(now, "data-engineer-2", "Data Engineer (w/m/d)"), // the same advert twice
    arbeitnowJob(now, "junior-react-9", "Junior React Developer", { company_name: "Lumen & Co", remote: true, location: "Munich", description: "<p>React, JavaScript, CSS and HTML with us.</p>" }), // also on Remotive
    arbeitnowJob(now, "softwareentwickler-3", "Software\u00adentwickler (m/w/d)", { description: "<p>Wir suchen dich für unser Team. Du entwickelst mit Java und Docker und SQL für die Kunden.</p>", job_types: ["Werkstudent"] }),
    arbeitnowJob(now, "old-1", "DevOps Engineer", { created_at: Math.floor((now - 40 * day) / 1000), description: "<p>Docker and Kubernetes and AWS.</p>" }),
    arbeitnowJob(now, "nurse-1", "Krankenpfleger (m/w/d)", { description: "<p>Pflege</p>" }),
  ],
  links: { next: null },
  meta: {},
});
