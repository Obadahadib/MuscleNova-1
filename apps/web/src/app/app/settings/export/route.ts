import { exportUserData } from "@/server/auth/service";
import { getCurrentUser } from "@/server/auth/session";

/** Data export: the signed-in user's own data only. */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return new Response("Unauthorized", { status: 401 });
  const data = await exportUserData(user.id);
  return new Response(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": 'attachment; filename="musclenova-my-data.json"',
      "Cache-Control": "no-store",
    },
  });
}
