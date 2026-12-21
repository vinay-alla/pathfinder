import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { BarChart3, BookOpen, Languages, Mic, Trophy, Users } from "lucide-react";
import { api } from "../../lib/api.js";
import { PageHeader } from "../../components/ui.jsx";
import SpeechPractice from "./communication/SpeechPractice.jsx";
import GdSimulator from "./communication/GdSimulator.jsx";
import Vocabulary from "./communication/Vocabulary.jsx";
import Progress from "./communication/Progress.jsx";
import LanguageStudio from "./communication/LanguageStudio.jsx";

const TABS = [
  ["speech", "2-Min Speech Practice", Mic],
  ["gd", "GD Simulator", Users],
  ["vocab", "Daily Vocabulary", BookOpen],
  ["languages", "Language Studio", Languages],
  ["progress", "Progress Analytics", BarChart3],
];

export default function Communication() {
  const [params] = useSearchParams();
  const [tab, setTab] = useState(() => (TABS.some(([id]) => id === params.get("tab")) ? params.get("tab") : "speech"));
  const [progress, setProgress] = useState(null);

  const refresh = useCallback(() => api("/communication/progress").then(setProgress).catch(() => {}), []);
  useEffect(() => {
    refresh();
  }, [refresh]);

  return (
    <div className="space-y-6">
      <PageHeader
        tag="Communication Lab"
        title="Group Discussion & Speech Lab"
        subtitle="Practise 2-minute speeches, take part in multi-AI group discussions, and track your fluency trends."
        right={
          <div className="rounded-2xl bg-gradient-to-br from-ink-900 to-ink-700 px-5 py-3 text-white shadow">
            <div className="text-[10px] font-semibold text-ink-200 uppercase">Overall communication score</div>
            <div className="flex items-center gap-2 text-2xl font-extrabold">
              <Trophy className="size-5 text-amber-300" /> {progress?.overall ?? 0}
              <span className="text-sm font-medium text-ink-200">/ 100</span>
            </div>
          </div>
        }
      />

      <div className="glass flex flex-wrap gap-1 rounded-3xl p-1 sm:rounded-full">
        {TABS.map(([id, label, Icon]) => (
          <button key={id} className={`pill-tab ${tab === id ? "pill-tab-active" : ""}`} onClick={() => setTab(id)}>
            <Icon className="size-4" /> {label}
          </button>
        ))}
      </div>

      {/* Keep speech and GD mounted so switching tabs doesn't lose an in-progress session */}
      <div hidden={tab !== "speech"}>
        <SpeechPractice onSaved={refresh} />
      </div>
      <div hidden={tab !== "gd"}>
        <GdSimulator onSaved={refresh} />
      </div>
      {tab === "vocab" && <Vocabulary onSaved={refresh} />}
      {tab === "languages" && <LanguageStudio />}
      {tab === "progress" && progress && <Progress data={progress} />}
    </div>
  );
}
