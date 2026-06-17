import React from "react";
import { Shield, ShieldAlert, ShieldCheck, Activity, Terminal, ExternalLink, RefreshCw, Cpu, Database } from "lucide-react";
import SignalPanel from "./SignalPanel";

export default function Dashboard({ 
  sessionId, 
  userId, 
  score, 
  action, 
  reason, 
  signals, 
  history, 
  connected, 
  stats, 
  onRefreshStats 
}) {
  
  // Calculate color mapping based on risk score
  const getScoreColor = (score) => {
    if (score >= 80) return { stroke: "text-emerald-500", text: "text-emerald-400", bg: "bg-emerald-500/10", border: "border-emerald-500/30", glow: "glow-green" };
    if (score >= 50) return { stroke: "text-amber-500", text: "text-amber-400", bg: "bg-amber-500/10", border: "border-amber-500/30", glow: "glow-yellow" };
    if (score >= 25) return { stroke: "text-orange-500", text: "text-orange-400", bg: "bg-orange-500/10", border: "border-orange-500/30", glow: "glow-orange" };
    return { stroke: "text-red-600", text: "text-red-500", bg: "bg-red-500/10", border: "border-red-500/30", glow: "glow-red" };
  };

  const colors = getScoreColor(score);
  const strokeDashoffset = ((100 - score) / 100) * 282.6; // Circumference = 2 * PI * r = 2 * 3.1415 * 45 = 282.6

  // Helper for action badges
  const getActionBadge = (action) => {
    switch (action) {
      case "ALLOW":
        return (
          <span className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/30">
            <ShieldCheck className="w-4 h-4" /> ALLOW (Seamless)
          </span>
        );
      case "STEP_UP":
        return (
          <span className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-500/10 text-amber-400 border border-amber-500/30 animate-pulse">
            <ShieldAlert className="w-4 h-4" /> STEP-UP AUTH (OTP)
          </span>
        );
      case "SOFT_BLOCK":
        return (
          <span className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-orange-500/10 text-orange-400 border border-orange-500/30 animate-pulse">
            <Shield className="w-4 h-4" /> SOFT BLOCK (Limit TX)
          </span>
        );
      case "HARD_BLOCK":
        return (
          <span className="flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-red-500/10 text-red-400 border border-red-500/30 animate-pulse">
            <ShieldAlert className="w-4 h-4" /> HARD BLOCK (Access Terminated)
          </span>
        );
      default:
        return null;
    }
  };

  // Generate simple SVG line points from historical scores
  const renderMiniChart = () => {
    if (history.length < 2) return <p className="text-xs text-slate-500 text-center py-10">Waiting for events to map timeline...</p>;
    
    // Max 10 points
    const points = [...history].reverse().slice(-12);
    const height = 120;
    const width = 400;
    const padding = 20;
    
    const xStep = (width - padding * 2) / (points.length - 1 || 1);
    
    const svgPoints = points.map((p, idx) => {
      const x = padding + idx * xStep;
      // Flip Y because (0,0) is top-left
      const y = height - padding - ((p.score / 100) * (height - padding * 2));
      return { x, y, score: p.score };
    });

    const pathD = svgPoints.reduce((acc, p, idx) => {
      return idx === 0 ? `M ${p.x} ${p.y}` : `${acc} L ${p.x} ${p.y}`;
    }, "");

    const areaD = `${pathD} L ${svgPoints[svgPoints.length - 1].x} ${height - padding} L ${svgPoints[0].x} ${height - padding} Z`;

    return (
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-full">
        <defs>
          <linearGradient id="chart-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#6366f1" stopOpacity="0.25" />
            <stop offset="100%" stopColor="#6366f1" stopOpacity="0.0" />
          </linearGradient>
        </defs>
        
        {/* Horizontal grid lines */}
        <line x1={padding} y1={padding} x2={width - padding} y2={padding} stroke="#1F2A45" strokeWidth="1" strokeDasharray="3,3" />
        <line x1={padding} y1={height/2} x2={width - padding} y2={height/2} stroke="#1F2A45" strokeWidth="1" strokeDasharray="3,3" />
        <line x1={padding} y1={height - padding} x2={width - padding} y2={height - padding} stroke="#1F2A45" strokeWidth="1" />
        
        {/* Score threshold lines */}
        <line x1={padding} y1={height - padding - (0.8 * (height - padding*2))} x2={width - padding} y2={height - padding - (0.8 * (height - padding*2))} stroke="#10b981" strokeWidth="1" strokeOpacity="0.3" />
        <line x1={padding} y1={height - padding - (0.5 * (height - padding*2))} x2={width - padding} y2={height - padding - (0.5 * (height - padding*2))} stroke="#f59e0b" strokeWidth="1" strokeOpacity="0.3" />
        <line x1={padding} y1={height - padding - (0.25 * (height - padding*2))} x2={width - padding} y2={height - padding - (0.25 * (height - padding*2))} stroke="#ef4444" strokeWidth="1" strokeOpacity="0.3" />

        {/* Fill Area */}
        <path d={areaD} fill="url(#chart-grad)" />
        
        {/* Stroke Line */}
        <path d={pathD} fill="none" stroke="#6366f1" strokeWidth="2.5" strokeLinecap="round" />
        
        {/* Points */}
        {svgPoints.map((p, idx) => (
          <g key={idx}>
            <circle cx={p.x} cy={p.y} r="4" fill="#0B0F19" stroke="#6366f1" strokeWidth="2" />
            <title>Score: {p.score}</title>
          </g>
        ))}
      </svg>
    );
  };

  return (
    <div className="space-y-6">
      
      {/* Risk Gauge and Action Panel */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left: Interactive trust score speedometer/gauge */}
        <div className="lg:col-span-4 glass-card rounded-2xl p-6 flex flex-col items-center justify-center text-center relative overflow-hidden">
          <div className="absolute top-4 left-4 flex items-center gap-1.5">
            <span className={`w-2.5 h-2.5 rounded-full ${connected ? "bg-emerald-500 animate-ping" : "bg-red-500"}`}></span>
            <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
              {connected ? "Engine Live" : "Offline"}
            </span>
          </div>

          <div className="relative w-44 h-44 flex items-center justify-center my-4">
            {/* Background Circle */}
            <svg className="w-full h-full transform -rotate-90">
              <circle
                cx="88"
                cy="88"
                r="70"
                className="stroke-slate-800"
                strokeWidth="10"
                fill="transparent"
              />
              {/* Dynamic Value Arc */}
              <circle
                cx="88"
                cy="88"
                r="70"
                className={`transition-all duration-700 ease-out ${colors.stroke}`}
                strokeWidth="10"
                strokeDasharray="439.8"
                strokeDashoffset={((100 - score) / 100) * 439.8}
                strokeLinecap="round"
                fill="transparent"
              />
            </svg>
            <div className="absolute flex flex-col items-center">
              <span className={`text-5xl font-bold font-display ${colors.text}`}>{score}</span>
              <span className="text-[10px] text-slate-500 font-bold uppercase tracking-widest mt-1">Trust Score</span>
            </div>
          </div>

          <div className="mt-2 w-full">
            <div className="flex justify-center mb-3">
              {getActionBadge(action)}
            </div>
            <p className="text-xs text-slate-300 font-medium px-4 line-clamp-2">{reason}</p>
          </div>
        </div>

        {/* Middle: Session details and system telemetry */}
        <div className="lg:col-span-5 glass-card rounded-2xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold uppercase tracking-wider text-indigo-400 flex items-center gap-2">
                <Cpu className="w-4 h-4" /> System Telemetry
              </h3>
              <span className="text-slate-500 text-[10px] font-mono">ID: {sessionId?.slice(0, 13)}...</span>
            </div>

            <div className="grid grid-cols-2 gap-4 mb-4">
              <div className="bg-slate-900/50 rounded-xl p-3 border border-slate-800/40">
                <span className="text-[10px] text-slate-500 uppercase font-bold block mb-1">User Identifier</span>
                <span className="text-xs font-mono font-medium text-slate-200">{userId}</span>
              </div>
              <div className="bg-slate-900/50 rounded-xl p-3 border border-slate-800/40">
                <span className="text-[10px] text-slate-500 uppercase font-bold block mb-1">IP Location</span>
                <span className="text-xs font-mono font-medium text-slate-200">103.22.10.4 (Mumbai)</span>
              </div>
              <div className="bg-slate-900/50 rounded-xl p-3 border border-slate-800/40">
                <span className="text-[10px] text-slate-500 uppercase font-bold block mb-1">Client Device</span>
                <span className="text-xs font-mono font-medium text-slate-200 truncate">MacBook Air M2 (Chrome)</span>
              </div>
              <div className="bg-slate-900/50 rounded-xl p-3 border border-slate-800/40">
                <span className="text-[10px] text-slate-500 uppercase font-bold block mb-1">Engine Latency</span>
                <span className="text-xs font-mono font-medium text-emerald-400">0.08 ms</span>
              </div>
            </div>
          </div>

          <div className="border-t border-slate-800/50 pt-4 flex items-center justify-between text-xs text-slate-400">
            <span className="flex items-center gap-1"><Database className="w-3.5 h-3.5" /> Local SQLite Sync</span>
            <span className="text-[10px] bg-slate-800 px-2 py-0.5 rounded text-indigo-300">AUTO-COMMIT</span>
          </div>
        </div>

        {/* Right: Live Sparkline score timeline */}
        <div className="lg:col-span-3 glass-card rounded-2xl p-6 flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider text-indigo-400 flex items-center gap-2 mb-3">
              <Activity className="w-4 h-4" /> Live Session Score
            </h3>
            <div className="h-28 w-full flex items-center justify-center">
              {renderMiniChart()}
            </div>
          </div>
          <div className="text-[10px] text-slate-500 text-center">
            Historical Z-score fluctuation baseline mapping
          </div>
        </div>

      </div>

      {/* Signals Grid */}
      <SignalPanel signals={signals} />

      {/* Bottom section: Audit logs & stats */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left: Real-time Event Stream Console */}
        <div className="lg:col-span-8 glass-card rounded-2xl p-6">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Terminal className="text-indigo-400 w-5 h-5" />
              <h3 className="text-sm font-bold uppercase tracking-wider">Live Behavior Audit Stream</h3>
            </div>
            <span className="text-[10px] bg-indigo-600/10 text-indigo-400 border border-indigo-500/20 px-2.5 py-0.5 rounded-full font-semibold animate-pulse">
              Streaming
            </span>
          </div>
          <div className="max-h-60 overflow-y-auto space-y-2.5 pr-2">
            {history.length === 0 ? (
              <div className="text-center text-slate-500 text-xs py-10 font-mono">
                &gt;_ Ingesting network keystrokes, gestures, mouse paths, and form speeds...
              </div>
            ) : (
              history.map((event, index) => (
                <div 
                  key={index} 
                  className="bg-slate-900/40 rounded-xl p-3 border border-slate-800/40 flex items-center justify-between text-xs font-mono hover:bg-slate-800/30 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <span className="text-slate-500">[{new Date(event.timestamp).toLocaleTimeString()}]</span>
                    <span className="text-indigo-400 uppercase font-bold">{event.event_type}</span>
                    <span className="text-slate-400 line-clamp-1 max-w-sm sm:max-w-md">{event.reason}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`px-2 py-0.5 rounded font-bold ${
                      event.score >= 80 ? "bg-emerald-500/10 text-emerald-400" :
                      event.score >= 50 ? "bg-amber-500/10 text-amber-400" :
                      event.score >= 25 ? "bg-orange-500/10 text-orange-400" :
                      "bg-red-500/10 text-red-400"
                    }`}>
                      {event.score}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Right: Dashboard Summary Stats */}
        <div className="lg:col-span-4 glass-card rounded-2xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold uppercase tracking-wider text-indigo-400">Risk Core Analytics</h3>
              <button 
                onClick={onRefreshStats}
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors"
              >
                <RefreshCw className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400">Total Scored Sessions</span>
                <span className="text-sm font-mono font-bold text-slate-200">{stats.total_sessions}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400">Mitigated / Blocked Sessions</span>
                <span className="text-sm font-mono font-bold text-risk-orange">{stats.blocked_sessions}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400">Step-up Authentication Triggers</span>
                <span className="text-sm font-mono font-bold text-risk-yellow">{stats.alerted_sessions}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-400">Average Population Trust Score</span>
                <span className="text-sm font-mono font-bold text-emerald-400">{stats.avg_score}</span>
              </div>
            </div>
          </div>

          <div className="bg-slate-900/60 rounded-xl p-3.5 border border-slate-800/40 mt-4 text-[10px] text-slate-500 leading-relaxed">
            Population scoring updates dynamically via local scikit-learn training algorithms and auto-saves to db.sqlite.
          </div>
        </div>

      </div>

    </div>
  );
}
