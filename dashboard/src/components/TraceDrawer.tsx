import React, { useState, useEffect } from "react";
import { X, ThumbsUp, ThumbsDown, Send, Check } from "lucide-react";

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

interface TraceDrawerProps {
  call: Call | null;
  onClose: () => void;
  onSubmitFeedback: (callId: string, score: number, note: string) => Promise<void>;
}

export const TraceDrawer: React.FC<TraceDrawerProps> = ({
  call,
  onClose,
  onSubmitFeedback,
}) => {
  const [feedbackScore, setFeedbackScore] = useState<number | null>(null);
  const [feedbackNote, setFeedbackNote] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState(false);

  useEffect(() => {
    if (call) {
      setFeedbackScore(call.feedback?.human_score ?? null);
      setFeedbackNote(call.feedback?.note ?? "");
      setSubmitSuccess(false);
    }
  }, [call]);

  if (!call) return null;

  const handleSendFeedback = async () => {
    if (feedbackScore === null) return;
    setIsSubmitting(true);
    try {
      await onSubmitFeedback(call.id, feedbackScore, feedbackNote);
      setSubmitSuccess(true);
      setTimeout(() => setSubmitSuccess(false), 2000);
    } catch (e) {
      console.error(e);
    } finally {
      setIsSubmitting(false);
    }
  };

  const getDimensionColor = (score: number) => {
    if (score >= 4) return "bg-emerald-500";
    if (score >= 3) return "bg-amber-500";
    return "bg-rose-500";
  };

  const getDimensionTextColor = (score: number) => {
    if (score >= 4) return "text-emerald-400";
    if (score >= 3) return "text-amber-400";
    return "text-rose-400";
  };

  return (
    <div className="fixed inset-y-0 right-0 z-50 w-full max-w-2xl border-l border-white/10 bg-slate-950/95 shadow-2xl backdrop-blur-2xl transition-transform duration-300 flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-white/10 p-5">
        <div>
          <h2 className="text-lg font-bold text-white">Call Trace & Evaluation</h2>
          <span className="text-xs text-slate-500 font-mono">ID: {call.id}</span>
        </div>
        <button
          onClick={onClose}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto p-6 space-y-6">
        {/* Judge Eval Scores */}
        <div className="rounded-xl border border-white/5 bg-slate-900/40 p-5 space-y-4">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-400">AI Judge Scores</h3>
          {call.scores ? (
            <div className="space-y-4">
              {/* Radar replacement: sleek linear gauges */}
              {[
                { name: "Relevance", score: call.scores.relevance },
                { name: "Faithfulness / Groundedness", score: call.scores.faithfulness },
                { name: "Completeness", score: call.scores.completeness },
              ].map((dim, idx) => (
                <div key={idx} className="space-y-1.5">
                  <div className="flex justify-between text-sm">
                    <span className="font-medium text-slate-300">{dim.name}</span>
                    <span className={`font-bold ${getDimensionTextColor(dim.score)}`}>{dim.score} / 5</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${getDimensionColor(dim.score)}`}
                      style={{ width: `${(dim.score / 5) * 100}%` }}
                    />
                  </div>
                </div>
              ))}

              <div className="pt-2 border-t border-white/5 space-y-1.5">
                <span className="text-xs font-semibold text-slate-400">Judge Reasoning:</span>
                <p className="text-sm text-slate-300 italic leading-relaxed">
                  {call.scores.reasoning}
                </p>
              </div>
            </div>
          ) : (
            <div className="py-4 text-center text-slate-500 text-sm animate-pulse">
              Judge evaluation in progress...
            </div>
          )}
        </div>

        {/* Prompt Section */}
        <div className="space-y-2">
          <div className="flex justify-between items-center">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Full Prompt</h3>
            <span className="text-xs text-slate-500 font-mono">{call.input_tokens} In Tokens</span>
          </div>
          <div className="max-h-60 overflow-y-auto rounded-lg border border-white/5 bg-slate-950 p-4 font-mono text-xs text-slate-300 whitespace-pre-wrap">
            {call.prompt}
          </div>
        </div>

        {/* Response Section */}
        <div className="space-y-2">
          <div className="flex justify-between items-center">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Model Response</h3>
            <span className="text-xs text-slate-500 font-mono">{call.output_tokens} Out Tokens</span>
          </div>
          <div className="max-h-60 overflow-y-auto rounded-lg border border-white/5 bg-slate-950 p-4 font-mono text-xs text-emerald-400 whitespace-pre-wrap">
            {call.response}
          </div>
        </div>

        {/* Transaction Metadata */}
        <div className="rounded-xl border border-white/5 bg-slate-900/40 p-5 space-y-3">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-400">Transaction Details</h3>
          <div className="grid grid-cols-2 gap-4 text-sm font-mono">
            <div>
              <span className="block text-xs text-slate-500">App Name</span>
              <span className="text-slate-200">{call.app_name}</span>
            </div>
            <div>
              <span className="block text-xs text-slate-500">Model Name</span>
              <span className="text-slate-200">{call.model}</span>
            </div>
            <div>
              <span className="block text-xs text-slate-500">Latency</span>
              <span className="text-slate-200">{call.latency_ms}ms</span>
            </div>
            <div>
              <span className="block text-xs text-slate-500">Cost</span>
              <span className="text-slate-200">${call.cost_usd.toFixed(6)}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Human Feedback Loop Panel */}
      <div className="border-t border-white/10 bg-slate-900/60 p-5 space-y-4">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Human Evaluation Feedback</h3>
        <div className="flex gap-4">
          <button
            onClick={() => setFeedbackScore(1)}
            className={`flex-1 flex items-center justify-center gap-2 rounded-lg border py-2.5 text-sm font-medium transition-all ${
              feedbackScore === 1
                ? "border-emerald-500/50 bg-emerald-500/10 text-emerald-400"
                : "border-white/10 bg-slate-950/40 text-slate-400 hover:border-white/20 hover:text-white"
            }`}
          >
            <ThumbsUp className="w-4 h-4" /> Thumbs Up
          </button>
          <button
            onClick={() => setFeedbackScore(-1)}
            className={`flex-1 flex items-center justify-center gap-2 rounded-lg border py-2.5 text-sm font-medium transition-all ${
              feedbackScore === -1
                ? "border-rose-500/50 bg-rose-500/10 text-rose-400"
                : "border-white/10 bg-slate-950/40 text-slate-400 hover:border-white/20 hover:text-white"
            }`}
          >
            <ThumbsDown className="w-4 h-4" /> Thumbs Down
          </button>
        </div>

        <div className="flex gap-2">
          <input
            type="text"
            placeholder="Add optional feedback notes..."
            value={feedbackNote}
            onChange={(e) => setFeedbackNote(e.target.value)}
            disabled={feedbackScore === null || isSubmitting}
            className="flex-1 rounded-lg border border-white/10 bg-slate-950 px-4 py-2 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none disabled:opacity-50"
          />
          <button
            onClick={handleSendFeedback}
            disabled={feedbackScore === null || isSubmitting}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-indigo-700 disabled:opacity-50 flex items-center justify-center min-w-[100px]"
          >
            {isSubmitting ? (
              <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            ) : submitSuccess ? (
              <Check className="w-4 h-4" />
            ) : (
              <>
                <Send className="w-4 h-4 mr-1.5" /> Submit
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
