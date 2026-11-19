import { api } from "../../lib/api.js";

export const STATUS_META = {
  new: { label: "New", chip: "bg-slate-100 text-slate-600", bar: "bg-slate-400" },
  shortlisted: { label: "Shortlisted", chip: "bg-emerald-50 text-emerald-700", bar: "bg-emerald-500" },
  interview: { label: "Interview", chip: "bg-marigold-50 text-marigold-800", bar: "bg-marigold-500" },
  hired: { label: "Hired", chip: "bg-aubergine-50 text-aubergine-700", bar: "bg-aubergine-600" },
  rejected: { label: "Rejected", chip: "bg-red-50 text-red-600", bar: "bg-red-400" },
};

export const updateStatus = (candidateId, body) => api(`/recruiter/pipeline/${candidateId}`, { method: "PATCH", body });

export const fmtDate = (d) =>
  d ? new Date(d).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" }) : "";
