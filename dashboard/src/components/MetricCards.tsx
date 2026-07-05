import React from "react";
import { Activity, DollarSign, Clock, CheckCircle, AlertTriangle } from "lucide-react";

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

interface MetricCardsProps {
  metrics: Metrics;
}

export const MetricCards: React.FC<MetricCardsProps> = ({ metrics }) => {
  const cards = [
    {
      title: "Total LLM Calls",
      value: metrics.total_calls.toLocaleString(),
      icon: Activity,
      color: "text-indigo-400",
      bgGlow: "rgba(99, 102, 241, 0.12)",
    },
    {
      title: "Avg Quality Score",
      value: `${metrics.avg_score.toFixed(2)} / 5`,
      icon: CheckCircle,
      color: "text-emerald-400",
      bgGlow: "rgba(16, 185, 129, 0.12)",
    },
    {
      title: "Total Cost",
      value: `$${metrics.total_cost_usd.toFixed(4)}`,
      icon: DollarSign,
      color: "text-cyan-400",
      bgGlow: "rgba(6, 182, 212, 0.12)",
    },
    {
      title: "Avg Latency (P95)",
      value: `${Math.round(metrics.avg_latency_ms)}ms (${Math.round(metrics.p95_latency_ms)}ms)`,
      icon: Clock,
      color: "text-amber-400",
      bgGlow: "rgba(245, 158, 11, 0.12)",
    },
    {
      title: "Hallucinations Detected",
      value: metrics.total_hallucinations,
      icon: AlertTriangle,
      color: metrics.total_hallucinations > 0 ? "text-rose-400" : "text-slate-400",
      bgGlow: metrics.total_hallucinations > 0 ? "rgba(244, 63, 94, 0.12)" : "rgba(100, 116, 139, 0.05)",
    },
  ];

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    e.currentTarget.style.setProperty("--mouse-x", `${x}px`);
    e.currentTarget.style.setProperty("--mouse-y", `${y}px`);
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
      {cards.map((card, idx) => {
        const Icon = card.icon;
        return (
          <div
            key={idx}
            onMouseMove={handleMouseMove}
            className="glow-border-card relative overflow-hidden rounded-xl border border-white/5 p-5 backdrop-blur-xl transition-all duration-300"
            style={{
              boxShadow: `0 4px 30px rgba(0, 0, 0, 0.15)`,
            }}
          >
            {/* Hover Glow radial background */}
            <div
              className="absolute -right-10 -top-10 w-24 h-24 rounded-full blur-2xl pointer-events-none transition-all duration-500"
              style={{ backgroundColor: card.bgGlow }}
            />
            
            <div className="flex items-center justify-between relative z-10">
              <span className="text-sm font-medium text-slate-400">{card.title}</span>
              <Icon className={`w-5 h-5 ${card.color}`} />
            </div>
            
            <div className="mt-4 flex items-baseline gap-2 relative z-10">
              <span className="text-2xl font-bold tracking-tight text-white">
                {card.value}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
};
