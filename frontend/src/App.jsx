import React, { useState, useEffect, useRef } from "react";
import { useSocket } from "./useSocket";
import Dashboard from "./Dashboard";
import ScenarioBar from "./ScenarioBar";
import { ShieldCheck, LogIn, Sparkles, Terminal } from "lucide-react";

export default function App() {
  const [sessionId, setSessionId] = useState(null);
  const [userId, setUserId] = useState("user_bob_994");
  const [inputUserId, setInputUserId] = useState("user_bob_994");
  const [stats, setStats] = useState({
    total_sessions: 0,
    blocked_sessions: 0,
    alerted_sessions: 0,
    avg_score: 100
  });

  const lastKeyTime = useRef(null);
  const lastTapTime = useRef(null);
  const navSpeedRef = useRef(null);

  // Hook into WebSockets
  const {
    score,
    action,
    reason,
    signals,
    history,
    setHistory,
    connected,
    resetLocalState
  } = useSocket(sessionId);

  // 1. Initialize session
  const startSession = async (user = userId) => {
    try {
      const response = await fetch(`http://${window.location.hostname}:8001/api/session/start`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user_id: user,
          device_hash: "macbook_pro_chrome_hash_8f9024",
          ip: "103.22.10.4"
        })
      });
      const data = await response.json();
      setSessionId(data.session_id);
      resetLocalState(100);
      fetchStats();
    } catch (err) {
      console.error("Failed to start session:", err);
    }
  };

  // 2. Fetch aggregate stats
  const fetchStats = async () => {
    try {
      const response = await fetch(`http://${window.location.hostname}:8001/api/dashboard/summary`);
      const data = await response.json();
      setStats(data);
    } catch (err) {
      console.error("Failed to fetch dashboard summary:", err);
    }
  };

  // 3. Reset Session & Database state for the user
  const handleReset = async () => {
    if (sessionId) {
      await fetch(`http://${window.location.hostname}:8001/api/session/end?session_id=${sessionId}`, {
        method: "POST"
      });
    }
    startSession(userId);
  };

  useEffect(() => {
    startSession();
    fetchStats();
  }, []);

  // 4. Capture real-time keystroke cadence
  useEffect(() => {
    const handleKeyDown = async (e) => {
      // Ignore keys inside user inputs
      if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;
      
      const now = performance.now();
      if (lastKeyTime.current !== null) {
        const interval = now - lastKeyTime.current;
        // Post event to backend
        if (sessionId) {
          try {
            await fetch(`http://${window.location.hostname}:8001/api/session/event`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                session_id: sessionId,
                user_id: userId,
                event_type: "keystroke",
                payload: { speed: interval }
              })
            });
          } catch (err) {
            console.error(err);
          }
        }
      }
      lastKeyTime.current = now;
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [sessionId, userId]);

  // 5. Capture real-time touch / mouse tap rhythms
  useEffect(() => {
    const handleTap = async (e) => {
      // Ignore interactions inside controls/buttons
      if (e.target.closest("button") || e.target.closest("input")) return;
      
      const now = performance.now();
      if (lastTapTime.current !== null) {
        const interval = now - lastTapTime.current;
        if (sessionId) {
          try {
            await fetch(`http://${window.location.hostname}:8001/api/session/event`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                session_id: sessionId,
                user_id: userId,
                event_type: "tap",
                payload: { speed: interval }
              })
            });
          } catch (err) {
            console.error(err);
          }
        }
      }
      lastTapTime.current = now;
    };

    window.addEventListener("mousedown", handleTap);
    return () => window.removeEventListener("mousedown", handleTap);
  }, [sessionId, userId]);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Top Banner Navigation */}
      <header className="border-b border-slate-900 bg-slate-950/80 backdrop-blur-md sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-indigo-600 text-white shadow-lg shadow-indigo-600/30">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-md font-bold tracking-tight text-white flex items-center gap-1.5">
                BOB Identity Trust Engine
                <span className="text-[10px] font-bold text-indigo-400 bg-indigo-500/10 px-2 py-0.5 rounded-full border border-indigo-500/20">
                  MVP v1.0
                </span>
              </h1>
              <p className="text-[10px] text-slate-500">Real-Time Continuous Authentication & Adaptive Response</p>
            </div>
          </div>
          
          <div className="flex items-center gap-4">
            {/* User Session Switcher */}
            <div className="hidden sm:flex items-center gap-2 bg-slate-900/60 border border-slate-800/80 rounded-xl px-3 py-1.5">
              <span className="text-[10px] text-slate-500 uppercase font-bold">Session Subject:</span>
              <input
                type="text"
                value={inputUserId}
                onChange={(e) => setInputUserId(e.target.value)}
                className="bg-transparent border-none text-xs font-mono font-medium text-slate-200 focus:outline-none w-28"
              />
              <button
                onClick={() => {
                  setUserId(inputUserId);
                  startSession(inputUserId);
                }}
                className="p-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[10px] font-bold px-2 flex items-center gap-1 transition-colors"
              >
                <LogIn className="w-3 h-3" /> Reconnect
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        {/* Hackathon Showcase Pitch Card */}
        <div className="glass-card rounded-2xl p-6 mb-6 border-indigo-500/20 bg-gradient-to-r from-indigo-950/10 via-slate-900/50 to-slate-900/50 relative overflow-hidden">
          <div className="absolute right-0 top-0 translate-x-12 -translate-y-12 w-64 h-64 bg-indigo-600/10 rounded-full blur-3xl pointer-events-none"></div>
          <div className="flex items-start gap-4">
            <div className="p-3 bg-indigo-500/15 rounded-2xl text-indigo-400 hidden sm:block">
              <Sparkles className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-100 mb-1 flex items-center gap-2">
                Hackathon Demo Instructions
              </h2>
              <p className="text-xs text-slate-400 leading-relaxed max-w-3xl">
                This dashboard tracks user interaction behavior (keystrokes, navigation latency, and device metrics) on a local statistical baseline.
                <strong className="text-indigo-400"> Try typing letters on this window</strong> or clicking the screen to see real-time updates.
                Use the simulation console below to execute targeted cyberattacks and watch the scoring trigger adaptive response mitigations instantly.
              </p>
            </div>
          </div>
        </div>

        {/* Simulation Bar */}
        <ScenarioBar sessionId={sessionId} userId={userId} onReset={handleReset} />

        {/* Dashboard Panels */}
        <Dashboard
          sessionId={sessionId}
          userId={userId}
          score={score}
          action={action}
          reason={reason}
          signals={signals}
          history={history}
          connected={connected}
          stats={stats}
          onRefreshStats={fetchStats}
        />
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-900 bg-slate-950 py-6 text-center text-xs text-slate-600 font-mono">
        Bank of Baroda Hackathon MVP &middot; Zero Cloud Fees Build &middot; Python FastAPI + SQLite + React Vite
      </footer>
    </div>
  );
}
