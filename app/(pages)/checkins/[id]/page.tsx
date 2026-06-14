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
      <main className="max-w-lg mx-auto px-4 py-16 text-center">
        <p className="text-lg font-medium">Got it.</p>
        <p className="text-gray-500 mt-2">
          I&apos;ll follow up after I&apos;ve looked at your response.
        </p>
      </main>
    );
  }

  return (
    <main className="max-w-lg mx-auto px-4 py-10">
      <h1 className="text-xl font-semibold mb-2">Check-in</h1>
      <p className="text-gray-500 text-sm mb-6">
        Where are you actually at right now? What&apos;s moved, and what&apos;s stuck?
      </p>

      <form onSubmit={handleSubmit} className="space-y-4">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          required
          rows={6}
          placeholder="Be specific. Vague answers get probing follow-ups."
          className="w-full border rounded-md px-3 py-2 text-sm"
        />

        {error && <p className="text-sm text-red-600">{error}</p>}

        <button
          type="submit"
          disabled={loading || text.trim().length === 0}
          className="w-full bg-gray-900 text-white py-2 rounded-md text-sm font-medium disabled:opacity-50"
        >
          {loading ? "Sending..." : "Submit"}
        </button>
      </form>
    </main>
  );
}
