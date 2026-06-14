import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";

export default async function DashboardPage() {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");

  const user = await prisma.user.findUnique({
    where: { clerkId: userId },
    include: {
      goals: {
        where: { status: "ACTIVE" },
        include: {
          checkIns: {
            orderBy: { scheduledAt: "desc" },
            take: 5,
            include: { response: true },
          },
          patterns: { orderBy: { frequency: "desc" } },
          _count: { select: { checkIns: true } },
        },
      },
    },
  });

  if (!user) redirect("/onboarding");

  return (
    <main className="max-w-2xl mx-auto px-4 py-10">
      <h1 className="text-2xl font-semibold mb-6">Your Goals</h1>

      {user.goals.length === 0 ? (
        <div className="text-center py-16 text-gray-500">
          <p className="mb-4">No goals yet.</p>
          <a
            href="/goals/new"
            className="inline-block bg-gray-900 text-white px-4 py-2 rounded-md text-sm font-medium"
          >
            Create your first goal
          </a>
        </div>
      ) : (
        <div className="space-y-4">
          {user.goals.map((goal) => {
            const responded = goal.checkIns.filter((c) => c.response).length;
            const rate = goal._count.checkIns > 0
              ? Math.round((responded / goal._count.checkIns) * 100)
              : 0;

            return (
              <div key={goal.id} className="border rounded-lg p-4">
                <div className="flex items-start justify-between">
                  <h2 className="font-medium">{goal.title}</h2>
                  <span className="text-sm text-gray-500">{rate}% responded</span>
                </div>
                {goal.patterns.length > 0 && (
                  <div className="mt-2 text-sm text-amber-700 bg-amber-50 px-3 py-1.5 rounded">
                    Pattern: {goal.patterns[0].description} (×{goal.patterns[0].frequency})
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </main>
  );
}
