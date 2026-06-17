import React, { useState } from "react";
import { Play, RotateCcw, AlertTriangle, ShieldAlert, Users } from "lucide-react";

export default function ScenarioBar({ sessionId, userId, onReset }) {
  const [running, setRunning] = useState(null);

  const triggerScenario = async (scenario) => {
    if (!sessionId || !userId) return;
    setRunning(scenario);
    try {
      const response = await fetch(`http://${window.location.hostname}:8001/api/simulate/${scenario}?session_id=${sessionId}&user_id=${userId}`, {
        method: "POST"
      });
      if (!response.ok) throw new Error("Simulation trigger failed");
    } catch (err) {
      console.error(err);
    } finally {
      setTimeout(() => setRunning(null), 3000);
    }
  };

  return (
    <div className="glass-card rounded-2xl p-6 mb-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h3 className="text-lg font-semibold text-slate-100 flex items-center gap-2">
            <ShieldAlert className="text-indigo-400 w-5 h-5" />
            Attack Simulation Console
          </h3>
          <p className="text-xs text-slate-400">Trigger standard banking attack vectors and monitor trust scoring & adaptive response in real time.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={() => triggerScenario("sim_swap")}
            disabled={running !== null}
            className={`px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all ${
              running === "sim_swap"
                ? "bg-risk-orange text-white animate-pulse"
                : "bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700/50 hover:border-risk-orange/40"
            }`}
          >
            <AlertTriangle className="w-4 h-4 text-risk-orange" />
            SIM Swap / New Device
          </button>
          
          <button
            onClick={() => triggerScenario("onboarding_fraud")}
            disabled={running !== null}
            className={`px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all ${
              running === "onboarding_fraud"
                ? "bg-risk-yellow text-slate-900 animate-pulse"
                : "bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700/50 hover:border-risk-yellow/40"
            }`}
          >
            <Play className="w-4 h-4 text-risk-yellow" />
            Onboarding Fraud (Bot)
          </button>

          <button
            onClick={() => triggerScenario("insider")}
            disabled={running !== null}
            className={`px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all ${
              running === "insider"
                ? "bg-pink-600 text-white animate-pulse"
                : "bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700/50 hover:border-pink-500/40"
            }`}
          >
            <Users className="w-4 h-4 text-pink-400" />
            Insider Misuse
          </button>

          <div className="h-6 w-[1px] bg-slate-700/60 mx-1 hidden sm:block"></div>

          <button
            onClick={onReset}
            className="px-4 py-2.5 rounded-xl text-xs font-semibold bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-400 border border-indigo-500/20 hover:border-indigo-500/40 flex items-center gap-2 transition-all"
          >
            <RotateCcw className="w-4 h-4" />
            Reset Session
          </button>
        </div>
      </div>
    </div>
  );
}
