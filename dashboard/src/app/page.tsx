"use client";

import React, { useState, useEffect, useMemo } from "react";
import { MetricCards } from "@/components/MetricCards";
import { LogsTable } from "@/components/LogsTable";
import { TraceDrawer } from "@/components/TraceDrawer";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from "recharts";
import { Eye, Search, SlidersHorizontal, RefreshCcw } from "lucide-react";
import { gsap } from "gsap";

interface Call {
  id: string;
  timestamp: string;
  app_name: string;
  model: string;
  prompt: string;
  response: string;
  input_tokens: number;
  output_tokens: number;
  cost_usd: number;
  latency_ms: number;
  metadata: string;
  scores?: {
    relevance: number;
    faithfulness: number;
    completeness: number;
    hallucination_flag: boolean;
    reasoning: string;
  };
  feedback?: {
    human_score: number;
    note?: string;
  };
}

interface Metrics {
  total_calls: number;
  total_cost_usd: number;
  avg_latency_ms: number;
  p95_latency_ms: number;
  avg_score: number;
  avg_relevance: number;
  avg_faithfulness: number;
  avg_completeness: number;
  total_hallucinations: number;
}

export default function Dashboard() {
  const [calls, setCalls] = useState<Call[]>([]);
  const [metrics, setMetrics] = useState<Metrics>({
    total_calls: 0,
    total_cost_usd: 0,
    avg_latency_ms: 0,
    p95_latency_ms: 0,
    avg_score: 0,
    avg_relevance: 0,
    avg_faithfulness: 0,
    avg_completeness: 0,
    total_hallucinations: 0,
  });

  const [selectedCall, setSelectedCall] = useState<Call | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [appFilter, setAppFilter] = useState("all");
  const [isLoading, setIsLoading] = useState(true);
  const [isBackendOffline, setIsBackendOffline] = useState(false);

  const BACKEND_URL = "http://localhost:8000";

  // Fetch metrics and calls initial load
  const fetchData = async () => {
    try {
      const callsRes = await fetch(`${BACKEND_URL}/api/v1/calls?limit=100`);
      const callsData = await callsRes.json();
      setCalls(callsData);

      const metricsRes = await fetch(`${BACKEND_URL}/api/v1/metrics`);
      const metricsData = await metricsRes.json();
      setMetrics(metricsData);
      setIsBackendOffline(false);
    } catch (e) {
      console.error("Error loading data from API:", e);
      setIsBackendOffline(true);
      
      // Load mock dashboard data for premium demo offline preview
      const simulatedCalls: Call[] = [
        {
          id: "mock-1",
          timestamp: new Date().toISOString(),
          app_name: "customer-support-agent",
          model: "claude-3-5-sonnet-20241022",
          prompt: "[System]: You are a helpful support agent.\n[User]: Where is my order #1042?",
          response: "I've checked order #1042 and it is currently in transit. It is expected to arrive on Tuesday, July 7th.",
          input_tokens: 45,
          output_tokens: 32,
          cost_usd: 0.000615,
          latency_ms: 680,
          metadata: "{}",
          scores: {
            relevance: 5,
            faithfulness: 5,
            completeness: 5,
            hallucination_flag: false,
            reasoning: "The response is fully grounded in customer order context and answers the user request concisely."
          }
        },
        {
          id: "mock-2",
          timestamp: new Date(Date.now() - 1000 * 60 * 5).toISOString(),
          app_name: "rag-sales-assistant",
          model: "claude-3-5-haiku-20241022",
          prompt: "[User]: Tell me about your pricing plan.",
          response: "We offer three plans: Starter ($10/mo), Pro ($25/mo), and Enterprise ($100/mo). Check out details on our website.",
          input_tokens: 110,
          output_tokens: 28,
          cost_usd: 0.000200,
          latency_ms: 350,
          metadata: '{"retrieved_context": "starter plan is 10, pro plan is 25, enterprise is 100"}',
          scores: {
            relevance: 5,
            faithfulness: 5,
            completeness: 4,
            hallucination_flag: false,
            reasoning: "Perfect faithfulness. Minor completeness gap as detailed plan description was not fully covered."
          }
        },
        {
          id: "mock-3",
          timestamp: new Date(Date.now() - 1000 * 60 * 15).toISOString(),
          app_name: "legal-document-summarizer",
          model: "claude-3-5-sonnet-20241022",
          prompt: "[User]: Summarize the contract indemnity clause.",
          response: "The contractor agrees to indemnify and hold harmless the client from any damages, liabilities, or costs arising out of intellectual property claims, excluding damages caused by client gross negligence.",
          input_tokens: 850,
          output_tokens: 120,
          cost_usd: 0.004350,
          latency_ms: 1850,
          metadata: "{}",
          scores: {
            relevance: 4,
            faithfulness: 3,
            completeness: 5,
            hallucination_flag: true,
            reasoning: "Indemnity clause contains minor hallucinated exclusion limits not supported by retrieved legal context."
          }
        }
      ];
      setCalls(simulatedCalls);
      setMetrics({
        total_calls: 3,
        total_cost_usd: 0.005165,
        avg_latency_ms: 960,
        p95_latency_ms: 1850,
        avg_score: 4.11,
        avg_relevance: 4.67,
        avg_faithfulness: 4.33,
        avg_completeness: 4.67,
        total_hallucinations: 1,
      });
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // GSAP entrance staggering animation
  useEffect(() => {
    if (!isLoading) {
      // Header, Metrics, Charts and Feed Entrance
      gsap.fromTo(
        ".gsap-entrance",
        { opacity: 0, y: 30 },
        { opacity: 1, y: 0, duration: 0.6, stagger: 0.1, ease: "power2.out" }
      );
    }
  }, [isLoading]);

  // SSE Realtime stream hook connection
  useEffect(() => {
    const sseUrl = `${BACKEND_URL}/api/v1/stream`;
    const eventSource = new EventSource(sseUrl);

    eventSource.addEventListener("call_created", (event: any) => {
      const newCall = JSON.parse(event.data);
      setCalls((prev) => [newCall, ...prev]);
      
      // Update quick metrics counters
      setMetrics((prev) => ({
        ...prev,
        total_calls: prev.total_calls + 1,
        total_cost_usd: prev.total_cost_usd + newCall.cost_usd,
        avg_latency_ms: (prev.avg_latency_ms * prev.total_calls + newCall.latency_ms) / (prev.total_calls + 1),
      }));

      // GSAP Highlight Animation on new log entry (brief green background pulse)
      setTimeout(() => {
        gsap.fromTo(
          "tbody tr:first-child",
          { backgroundColor: "rgba(16, 185, 129, 0.25)" },
          { backgroundColor: "rgba(16, 185, 129, 0)", duration: 1.5, ease: "power1.out" }
        );
      }, 50);
    });

    eventSource.addEventListener("scores_evaluated", (event: any) => {
      const evalData = JSON.parse(event.data);
      
      // Update scores on matching call
      setCalls((prev) =>
        prev.map((c) =>
          c.id === evalData.call_id
            ? {
                ...c,
                scores: {
                  relevance: evalData.relevance,
                  faithfulness: evalData.faithfulness,
                  completeness: evalData.completeness,
                  hallucination_flag: evalData.hallucination_flag,
                  reasoning: evalData.reasoning,
                },
              }
            : c
        )
      );

      // Re-trigger full metrics update to incorporate quality scores correctly
      fetch(`${BACKEND_URL}/api/v1/metrics`)
        .then((res) => res.json())
        .then((data) => setMetrics(data))
        .catch((err) => console.error("Error updating metrics", err));
    });

    eventSource.addEventListener("feedback_submitted", (event: any) => {
      const feedbackData = JSON.parse(event.data);
      setCalls((prev) =>
        prev.map((c) =>
          c.id === feedbackData.call_id
            ? {
                ...c,
                feedback: {
                  human_score: feedbackData.human_score,
                  note: feedbackData.note,
                },
              }
            : c
        )
      );
    });

    return () => {
      eventSource.close();
    };
  }, []);

  // Handle human feedback loop submissions
  const handleSubmitFeedback = async (callId: string, score: number, note: string) => {
    await fetch(`${BACKEND_URL}/api/v1/feedback`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ call_id: callId, human_score: score, note }),
    });
  };

  // Get distinct apps list for selection drop-down
  const appNames = useMemo(() => {
    const names = new Set(calls.map((c) => c.app_name));
    return Array.from(names);
  }, [calls]);

  // Filtered Calls list
  const filteredCalls = useMemo(() => {
    return calls.filter((c) => {
      const matchesSearch =
        c.prompt.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.response.toLowerCase().includes(searchQuery.toLowerCase()) ||
        c.model.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesApp = appFilter === "all" || c.app_name === appFilter;
      return matchesSearch && matchesApp;
    });
  }, [calls, searchQuery, appFilter]);

  // Prepare chart datasets
  const costTrendData = useMemo(() => {
    const dataMap: { [key: string]: number } = {};
    // Group calls by last 15 entries for visualization
    const entries = [...calls].reverse().slice(-15);
    return entries.map((c, i) => ({
      index: i + 1,
      cost: c.cost_usd,
      latency: c.latency_ms,
      score: c.scores ? (c.scores.relevance + c.scores.faithfulness + c.scores.completeness) / 3 : 0,
    }));
  }, [calls]);

  const scoreDistData = useMemo(() => {
    const buckets = [0, 0, 0, 0, 0]; // 1s, 2s, 3s, 4s, 5s
    calls.forEach((c) => {
      if (c.scores) {
        const avg = Math.round((c.scores.relevance + c.scores.faithfulness + c.scores.completeness) / 3);
        if (avg >= 1 && avg <= 5) {
          buckets[avg - 1] += 1;
        }
      }
    });
    return buckets.map((count, idx) => ({
      score: `${idx + 1}★`,
      count,
    }));
  }, [calls]);

  return (
    <main className="min-h-screen bg-[#07070F] text-slate-100 p-6 font-sans">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/5 pb-6 gsap-entrance">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight text-white flex items-center gap-2">
              LUCIDA <span className="text-xs bg-indigo-500/20 text-indigo-400 border border-indigo-500/30 px-2 py-0.5 rounded-full font-mono font-normal">Developer Console</span>
            </h1>
            <p className="text-sm text-slate-400 mt-1.5">
              Real-time LLM quality evaluation, hallucination tracking, and pricing analytics.
            </p>
          </div>
          
          <div className="flex items-center gap-3 self-start md:self-auto">
            <button
              onClick={fetchData}
              className="flex items-center justify-center p-2 rounded-lg border border-white/10 hover:bg-white/5 text-slate-400 hover:text-white transition-all"
            >
              <RefreshCcw className="w-4 h-4" />
            </button>
            <div className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-xs text-slate-400 font-mono">Live Stream Listening</span>
          </div>
        </div>

        {/* Backend Offline Warning Banner */}
        {isBackendOffline && (
          <div className="bg-rose-500/10 border border-rose-500/20 text-rose-400 p-4 rounded-xl flex items-center justify-between gsap-entrance">
            <div className="text-sm">
              <span className="font-bold">⚠️ Backend Server Offline:</span> Lucida cannot fetch telemetry from <code className="bg-rose-950 px-1.5 py-0.5 rounded font-mono text-xs text-rose-300">http://localhost:8000</code>. Starting backend server will automatically connect. Loaded simulated mock logs for preview.
            </div>
            <button 
              onClick={fetchData} 
              className="bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/30 text-rose-400 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer"
            >
              Retry Connection
            </button>
          </div>
        )}

        {/* Dashboard Metrics */}
        <div className="gsap-entrance">
          <MetricCards metrics={metrics} />
        </div>

        {/* Analytics Charts */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 gsap-entrance">
          {/* Cost and Latency Trend Line Chart */}
          <div className="lg:col-span-2 rounded-xl border border-white/5 bg-slate-900/30 p-5 backdrop-blur-xl space-y-4">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-400">Cost & Latency Trends (Recent Queries)</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={costTrendData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                  <XAxis dataKey="index" stroke="#64748b" fontSize={10} />
                  <YAxis yAxisId="left" stroke="#06b6d4" fontSize={10} tickFormatter={(v) => `$${v.toFixed(4)}`} />
                  <YAxis yAxisId="right" orientation="right" stroke="#f59e0b" fontSize={10} tickFormatter={(v) => `${v}ms`} />
                  <Tooltip
                    contentStyle={{ backgroundColor: "#0b0f19", border: "1px solid rgba(255,255,255,0.1)" }}
                    labelStyle={{ color: "#94a3b8" }}
                  />
                  <Line yAxisId="left" type="monotone" dataKey="cost" name="Cost (USD)" stroke="#06b6d4" strokeWidth={2.5} activeDot={{ r: 6 }} />
                  <Line yAxisId="right" type="monotone" dataKey="latency" name="Latency (ms)" stroke="#f59e0b" strokeWidth={2.5} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Quality Scores Bar Chart */}
          <div className="rounded-xl border border-white/5 bg-slate-900/30 p-5 backdrop-blur-xl space-y-4">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-400">Quality Score Distribution</h3>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={scoreDistData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                  <XAxis dataKey="score" stroke="#64748b" fontSize={12} />
                  <YAxis stroke="#64748b" fontSize={10} />
                  <Tooltip
                    contentStyle={{ backgroundColor: "#0b0f19", border: "1px solid rgba(255,255,255,0.1)" }}
                    labelStyle={{ color: "#94a3b8" }}
                  />
                  <Bar dataKey="count" name="Evaluations Count" fill="#6366f1" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        {/* Live Activity Feed Control */}
        <div className="space-y-4 gsap-entrance">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Eye className="w-5 h-5 text-indigo-400" /> Transactions log feed
            </h2>
            
            {/* Search & Filter controls */}
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                <input
                  type="text"
                  placeholder="Search logs..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="rounded-lg border border-white/10 bg-slate-950/80 pl-9 pr-4 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-2 rounded-lg border border-white/10 bg-slate-950/80 px-3 py-2">
                <SlidersHorizontal className="w-4 h-4 text-slate-500" />
                <select
                  value={appFilter}
                  onChange={(e) => setAppFilter(e.target.value)}
                  className="bg-transparent text-sm text-white focus:outline-none cursor-pointer"
                >
                  <option value="all">All Applications</option>
                  {appNames.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Logs Table */}
          {isLoading ? (
            <div className="h-60 rounded-xl border border-white/5 bg-slate-900/20 flex items-center justify-center text-slate-500">
              <span className="w-6 h-6 border-2 border-slate-700 border-t-indigo-500 rounded-full animate-spin mr-3" />
              Loading database transactions...
            </div>
          ) : (
            <LogsTable
              calls={filteredCalls}
              selectedCallId={selectedCall?.id ?? null}
              onSelectCall={(call) => setSelectedCall(call)}
            />
          )}
        </div>
      </div>

      {/* Trace Analysis Detail Slider Drawer */}
      {selectedCall && (
        <div className="fixed inset-0 z-50 overflow-hidden bg-black/40 backdrop-blur-sm">
          <TraceDrawer
            call={selectedCall}
            onClose={() => setSelectedCall(null)}
            onSubmitFeedback={async (callId, score, note) => {
              await handleSubmitFeedback(callId, score, note);
              // Refetch logs to update lists with feedback
              fetchData();
            }}
          />
        </div>
      )}
    </main>
  );
}
