"use client";

import { useState } from "react";
import { use } from "react";

export default function CheckInPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [text, setText] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const res = await fetch(`/api/checkins/${id}/respond`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
    });

    if (!res.ok) {
      const data = await res.json();
      setError(data.error ?? "Something went wrong");
      setLoading(false);
      return;
    }

    setSubmitted(true);
  }

  if (submitted) {
    return (
      <main className="min-h-dvh flex flex-col items-center justify-center px-6 text-center">
        <div className="max-w-sm">
          <p className="text-lg font-semibold text-gray-900">已收到。</p>
          <p className="text-gray-500 mt-2 text-sm leading-relaxed">
            AI 正在分析你的回复，分析完成后会发邮件给你。
          </p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-dvh flex flex-col px-6 pt-10 pb-6">
      <div className="max-w-lg w-full mx-auto flex flex-col flex-1">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-xl font-semibold text-gray-900">Check-in</h1>
          <p className="text-gray-500 text-sm mt-1 leading-relaxed">
            Where are you actually at right now? What&apos;s moved, and what&apos;s stuck?
          </p>
        </div>

        {/* Form — flex-1 so textarea fills remaining space above the button */}
        <form onSubmit={handleSubmit} className="flex flex-col flex-1 gap-4">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            required
            placeholder="Be specific. Vague answers get probing follow-ups."
            className="flex-1 w-full border border-gray-200 rounded-xl px-4 py-3 text-base text-gray-900 placeholder:text-gray-400 resize-none focus:outline-none focus:ring-2 focus:ring-gray-900 focus:border-transparent"
          />

          {error && <p className="text-sm text-red-600">{error}</p>}

          {/* Button stays at the bottom, visible above keyboard */}
          <button
            type="submit"
            disabled={loading || text.trim().length === 0}
            className="w-full bg-gray-900 text-white py-3.5 rounded-xl text-sm font-medium disabled:opacity-40 active:scale-[0.98] transition-transform"
          >
            {loading ? "Sending..." : "Submit"}
          </button>
        </form>
      </div>
    </main>
  );
}
