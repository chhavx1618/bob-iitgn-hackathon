import React from "react";
import { 
  Keyboard, 
  Smartphone, 
  Compass, 
  Laptop, 
  MapPin, 
  DollarSign, 
  FileText, 
  Clock, 
  CheckCircle, 
  XCircle 
} from "lucide-react";

const SIGNAL_METRICS = {
  keystroke_cadence: { title: "Keystroke Cadence", icon: Keyboard, desc: "Keystroke latency & interval deviations" },
  tap_rhythm: { title: "Tap/Swipe Rhythm", icon: Smartphone, desc: "Touch rhythm uniformity & pressure" },
  nav_speed: { title: "Navigation Velocity", icon: Compass, desc: "Web route navigation rate" },
  device_fingerprint: { title: "Device Fingerprint", icon: Laptop, desc: "Browser hardware hash profile" },
  geo_delta: { title: "IP Geolocation", icon: MapPin, desc: "IP network geolocation consistency" },
  tx_velocity: { title: "Transaction Velocity", icon: DollarSign, desc: "Spikes in transaction volumes/velocity" },
  form_fill_speed: { title: "Form-Fill Velocity", icon: FileText, desc: "Automated macro form-fill speed" },
  privileged_access: { title: "Access Window", icon: Clock, desc: "Off-hours operations timeline" }
};

export default function SignalPanel({ signals }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
      {Object.entries(SIGNAL_METRICS).map(([key, config]) => {
        const signalData = signals[key] || { severity: 0, value: "Waiting...", baseline: "Learning" };
        const isAnomaly = signalData.severity > 0.4;
        const Icon = config.icon;

        return (
          <div 
            key={key} 
            className={`glass-card rounded-2xl p-5 border transition-all duration-300 relative overflow-hidden ${
              isAnomaly 
                ? "border-risk-orange/30 shadow-lg shadow-risk-orange/5 bg-red-950/10" 
                : "border-slate-800 hover:border-slate-700/60"
            }`}
          >
            {/* Top Row */}
            <div className="flex items-start justify-between mb-3">
              <div className={`p-2.5 rounded-xl ${
                isAnomaly ? "bg-risk-orange/15 text-risk-orange" : "bg-slate-800/80 text-indigo-400"
              }`}>
                <Icon className="w-5 h-5" />
              </div>
              <div className="flex items-center gap-1.5">
                {isAnomaly ? (
                  <span className="flex items-center gap-1 text-[10px] font-bold text-risk-orange uppercase bg-risk-orange/10 px-2 py-0.5 rounded-full border border-risk-orange/20 animate-pulse">
                    <XCircle className="w-3 h-3" /> Anomaly
                  </span>
                ) : (
                  <span className="flex items-center gap-1 text-[10px] font-bold text-risk-green uppercase bg-risk-green/10 px-2 py-0.5 rounded-full border border-risk-green/20">
                    <CheckCircle className="w-3 h-3" /> Normal
                  </span>
                )}
              </div>
            </div>

            {/* Content */}
            <h4 className="text-sm font-semibold text-slate-200">{config.title}</h4>
            <p className="text-[10px] text-slate-400 mb-4">{config.desc}</p>
            
            {/* Stats */}
            <div className="grid grid-cols-2 gap-2 border-t border-slate-800/60 pt-3">
              <div>
                <span className="text-[10px] text-slate-500 uppercase font-bold block">Current</span>
                <span className={`text-xs font-semibold ${isAnomaly ? "text-risk-orange" : "text-slate-200"}`}>
                  {signalData.value}
                </span>
              </div>
              <div>
                <span className="text-[10px] text-slate-500 uppercase font-bold block">Baseline</span>
                <span className="text-xs text-slate-400 font-medium">{signalData.baseline}</span>
              </div>
            </div>

            {/* Severity overlay strip */}
            {isAnomaly && (
              <div className="absolute bottom-0 left-0 right-0 h-[3px] bg-gradient-to-r from-risk-orange to-red-600"></div>
            )}
          </div>
        );
      })}
    </div>
  );
}
