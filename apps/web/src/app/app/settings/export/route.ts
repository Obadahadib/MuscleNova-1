import { exportUserData } from "@/server/auth/service";
import { getCurrentUser } from "@/server/auth/session";
import { exportNutritionData } from "@/server/nutrition/log";
import { exportResearchData } from "@/server/research/service";
import { exportTrainingData } from "@/server/training/progress";

/** Data export: the signed-in user's own data only. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return new Response("Unauthorized", { status: 401 });
  const account = await exportUserData(user.id);
  const data = account ? { ...account, training: await exportTrainingData(user.id), nutrition: await exportNutritionData(user.id), research: await exportResearchData(user.id) } : null;
  return new Response(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": 'attachment; filename="musclenova-my-data.json"',
      "Cache-Control": "no-store",
    },
  });
}
