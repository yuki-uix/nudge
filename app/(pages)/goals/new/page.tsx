"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function NewGoalPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const form = new FormData(e.currentTarget);
    const body = {
      title: form.get("title") as string,
      description: form.get("description") as string || undefined,
      targetDate: form.get("targetDate") as string || undefined,
      schedule: {
        frequency: form.get("frequency") as "daily" | "weekly",
        dayOfWeek: form.get("dayOfWeek") ? Number(form.get("dayOfWeek")) : undefined,
        checkInHour: Number(form.get("checkInHour")),
        checkInMinute: Number(form.get("checkInMinute") ?? 0),
      },
    };

    const res = await fetch("/api/goals", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      const data = await res.json();
      setError(data.error?.formErrors?.[0] ?? "Something went wrong");
      setLoading(false);
      return;
    }

    router.push("/dashboard");
  }

  return (
    <main className="max-w-xl mx-auto px-4 py-10">
      <h1 className="text-2xl font-semibold mb-6">New Goal</h1>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium mb-1" htmlFor="title">
            Goal
          </label>
          <input
            id="title"
            name="title"
            required
            placeholder="Complete the first podcast episode by June 30"
            className="w-full border rounded-md px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-1" htmlFor="description">
            More context (optional)
          </label>
          <textarea
            id="description"
            name="description"
            rows={3}
            className="w-full border rounded-md px-3 py-2 text-sm"
          />
        </div>

        <div>
          <label className="block text-sm font-medium mb-1" htmlFor="targetDate">
            Target date (optional)
          </label>
          <input
            id="targetDate"
            name="targetDate"
            type="datetime-local"
            className="w-full border rounded-md px-3 py-2 text-sm"
          />
        </div>

        <fieldset className="border rounded-md p-4 space-y-3">
          <legend className="text-sm font-medium px-1">Check-in schedule</legend>

          <div>
            <label className="block text-sm mb-1" htmlFor="frequency">Frequency</label>
            <select
              id="frequency"
              name="frequency"
              className="border rounded-md px-3 py-2 text-sm"
            >
              <option value="weekly">Weekly</option>
              <option value="daily">Daily</option>
            </select>
          </div>

          <div>
            <label className="block text-sm mb-1" htmlFor="checkInHour">
              Hour (0–23)
            </label>
            <input
              id="checkInHour"
              name="checkInHour"
              type="number"
              min={0}
              max={23}
              defaultValue={21}
              required
              className="w-20 border rounded-md px-3 py-2 text-sm"
            />
          </div>
        </fieldset>

        {error && <p className="text-sm text-red-600">{error}</p>}

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-gray-900 text-white py-2 rounded-md text-sm font-medium disabled:opacity-50"
        >
          {loading ? "Creating..." : "Create Goal"}
        </button>
      </form>
    </main>
  );
}
