import { useState, useEffect, useRef } from "react";

export function useSocket(sessionId) {
  const [score, setScore] = useState(100);
  const [action, setAction] = useState("ALLOW");
  const [reason, setReason] = useState("Initial clean session.");
  const [signals, setSignals] = useState({});
  const [history, setHistory] = useState([]);
  const [connected, setConnected] = useState(false);
  const wsRef = useRef(null);

  useEffect(() => {
    if (!sessionId) return;

    const wsUrl = `ws://${window.location.hostname}:8001/ws/session/${sessionId}`;
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      setConnected(true);
      console.log("WebSocket connected to session", sessionId);
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.score !== undefined) {
          setScore(data.score);
        }
        if (data.action !== undefined) {
          setAction(data.action);
        }
        if (data.reason !== undefined) {
          setReason(data.reason);
        }
        if (data.signals !== undefined) {
          setSignals(data.signals);
        }
        
        // Add to history
        setHistory((prev) => [
          {
            event_type: data.event_type || "signal_update",
            score: data.score,
            action: data.action,
            reason: data.reason,
            timestamp: data.timestamp || new Date().toISOString(),
          },
          ...prev,
        ].slice(0, 50)); // Limit history to last 50 events
      } catch (err) {
        console.error("Error parsing websocket message", err);
      }
    };

    ws.onerror = (err) => {
      console.error("WebSocket error:", err);
    };

    ws.onclose = () => {
      setConnected(false);
      console.log("WebSocket disconnected");
    };

    return () => {
      if (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING) {
        ws.close();
      }
    };
  }, [sessionId]);

  const resetLocalState = (initialScore = 100) => {
    setScore(initialScore);
    setAction("ALLOW");
    setReason("Session baseline reset to clean.");
    setSignals({});
    setHistory([]);
  };

  return {
    score,
    action,
    reason,
    signals,
    history,
    setHistory,
    connected,
    resetLocalState,
  };
}
