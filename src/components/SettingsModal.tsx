"use client";

import React, { useState } from "react";
import { CheckCircle2, Database, KeyRound, X } from "lucide-react";
import type { DbStatus } from "@/types/graph";

interface SettingsModalProps {
  open: boolean;
  onClose: () => void;
  dbStatus: DbStatus | null;
  serverKeyConfigured: boolean;
  modelName: string;
  sessionApiKey: string;
  onSaveSessionApiKey: (key: string) => void;
}

export function SettingsModal({
  open,
  onClose,
  dbStatus,
  serverKeyConfigured,
  modelName,
  sessionApiKey,
  onSaveSessionApiKey,
}: SettingsModalProps) {
  const [draftKey, setDraftKey] = useState(sessionApiKey);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#0e0e14] p-5 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-white/10 pb-3">
          <h2 className="text-sm font-bold text-white">
            Environment & API Credentials
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-zinc-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 text-xs">
          <div className="rounded-xl border border-white/10 bg-zinc-950 p-3">
            <div className="mb-1 flex items-center gap-2 font-semibold text-zinc-200">
              <Database className="h-4 w-4 text-emerald-400" />
              Database Mode: {dbStatus?.mode ?? "checking..."}
            </div>
            <p className="text-zinc-400">{dbStatus?.detail}</p>
          </div>

          <div className="rounded-xl border border-white/10 bg-zinc-950 p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-semibold text-zinc-200">
                <KeyRound className="h-4 w-4 text-amber-400" />
                Google Gemini ({modelName})
              </span>
              {serverKeyConfigured ? (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] text-emerald-300">
                  <CheckCircle2 className="h-3 w-3" />
                  Server Env Active
                </span>
              ) : (
                <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] text-amber-300">
                  Session Key Mode
                </span>
              )}
            </div>
            <p className="text-[11px] text-zinc-400">
              Uses server <code className="text-zinc-200">GEMINI_API_KEY</code> when configured. Paste a Google AI Studio key below for session-only live testing:
            </p>
            <input
              type="password"
              value={draftKey}
              onChange={(e) => setDraftKey(e.target.value)}
              placeholder="AIza... (optional session override)"
              className="w-full rounded-lg border border-white/10 bg-zinc-900 px-3 py-2 font-mono text-xs text-white focus:border-amber-500/60 focus:outline-none"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-zinc-300 hover:bg-white/10"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => {
                onSaveSessionApiKey(draftKey.trim());
                onClose();
              }}
              className="rounded-xl bg-amber-500 px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-amber-400"
            >
              Save Settings
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
