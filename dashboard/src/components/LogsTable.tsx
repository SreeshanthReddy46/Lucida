import React from "react";
import { AlertCircle, ChevronRight, ThumbsUp, ThumbsDown } from "lucide-react";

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

interface LogsTableProps {
  calls: Call[];
  selectedCallId: string | null;
  onSelectCall: (call: Call) => void;
}

export const LogsTable: React.FC<LogsTableProps> = ({
  calls,
  selectedCallId,
  onSelectCall,
}) => {
  const getScoreColor = (score: number) => {
    if (score >= 4.0) return "bg-emerald-500/10 text-emerald-400 border-emerald-500/20";
    if (score >= 3.0) return "bg-amber-500/10 text-amber-400 border-amber-500/20";
    return "bg-rose-500/10 text-rose-400 border-rose-500/20";
  };

  const formatTimestamp = (isoString: string) => {
    try {
      const date = new Date(isoString);
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    } catch {
      return isoString;
    }
  };

  return (
    <div className="w-full overflow-hidden rounded-xl border border-white/10 bg-slate-900/30 backdrop-blur-xl">
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm text-slate-300">
          <thead className="border-b border-white/10 bg-slate-950/40 text-xs font-semibold uppercase tracking-wider text-slate-400">
            <tr>
              <th className="py-3.5 px-4">Time</th>
              <th className="py-3.5 px-4">App</th>
              <th className="py-3.5 px-4">Model</th>
              <th className="py-3.5 px-4">Latency</th>
              <th className="py-3.5 px-4">Cost</th>
              <th className="py-3.5 px-4">Score</th>
              <th className="py-3.5 px-4">Status</th>
              <th className="py-3.5 px-4"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5 bg-slate-900/10">
            {calls.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-10 text-center text-slate-500">
                  No LLM transactions logged yet. Run a script using the SDK wrapper.
                </td>
              </tr>
            ) : (
              calls.map((call) => {
                const avgScore = call.scores
                  ? (call.scores.relevance + call.scores.faithfulness + call.scores.completeness) / 3
                  : null;
                const isSelected = selectedCallId === call.id;

                return (
                  <tr
                    key={call.id}
                    onClick={() => onSelectCall(call)}
                    className={`cursor-pointer transition-colors duration-200 hover:bg-white/5 ${
                      isSelected ? "bg-indigo-500/10 hover:bg-indigo-500/15" : ""
                    }`}
                  >
                    <td className="whitespace-nowrap py-4 px-4 font-mono text-xs text-slate-400">
                      {formatTimestamp(call.timestamp)}
                    </td>
                    <td className="whitespace-nowrap py-4 px-4 font-semibold text-white">
                      {call.app_name}
                    </td>
                    <td className="whitespace-nowrap py-4 px-4 text-xs font-mono text-slate-400">
                      {call.model.replace("claude-", "")}
                    </td>
                    <td className="whitespace-nowrap py-4 px-4 text-slate-300">
                      {call.latency_ms}ms
                    </td>
                    <td className="whitespace-nowrap py-4 px-4 font-mono text-xs text-slate-400">
                      ${call.cost_usd.toFixed(5)}
                    </td>
                    <td className="whitespace-nowrap py-4 px-4">
                      {avgScore !== null ? (
                        <span
                          className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${getScoreColor(
                            avgScore
                          )}`}
                        >
                          {avgScore.toFixed(1)}
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded-full border border-slate-500/20 bg-slate-500/10 px-2 py-0.5 text-xs font-medium text-slate-400 animate-pulse">
                          Evaluating...
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap py-4 px-4">
                      <div className="flex gap-2">
                        {call.scores?.hallucination_flag && (
                          <span className="inline-flex items-center gap-1 rounded bg-rose-500/15 border border-rose-500/30 px-1.5 py-0.5 text-xxs font-semibold uppercase tracking-wider text-rose-400">
                            <AlertCircle className="w-3 h-3" /> Hallucination
                          </span>
                        )}
                        {call.feedback && (
                          <span>
                            {call.feedback.human_score === 1 ? (
                              <ThumbsUp className="w-3.5 h-3.5 text-emerald-400 inline" />
                            ) : (
                              <ThumbsDown className="w-3.5 h-3.5 text-rose-400 inline" />
                            )}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-4 px-4 text-right">
                      <ChevronRight className="w-4 h-4 text-slate-500" />
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};
