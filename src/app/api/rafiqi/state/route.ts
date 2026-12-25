import { connection } from "next/server";
import { z } from "zod";
import { opSchema, stateSchema } from "@/features/student/rules";
import { readJson } from "@/server/http";
import { Denied, enter, failure, reply } from "@/server/rafiqi/gateway";
import { applyOps, importState, readState } from "@/server/student/service";

const body = z.discriminatedUnion("op", [
  z.strictObject({ op: z.literal("import"), state: stateSchema }),
  z.strictObject({ op: z.literal("apply"), ops: z.array(opSchema).min(1).max(100) }),
]);

/** The signed-in student's steps, reminders, favourites and basic profile. */
export async function GET(request: Request) {
  await connection();
  try {
    return reply({ state: await readState(await enter(request, "state")) });
  } catch (e) { return failure(e); }
}

/** `import`: the first time a device is linked. `apply`: what the student did since. */
export async function POST(request: Request) {
  try {
    const student = await enter(request, "state");
    const parsed = body.safeParse(await readJson(request, 400_000));
    if (!parsed.success) throw new Denied("validation", 400);
    return reply({ state: parsed.data.op === "import" ? await importState(student, parsed.data.state) : await applyOps(student, parsed.data.ops) });
  } catch (e) { return failure(e); }
}
