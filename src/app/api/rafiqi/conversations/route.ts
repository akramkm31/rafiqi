import { connection } from "next/server";
import { z } from "zod";
import { Denied, enter, failure, reply } from "@/server/rafiqi/gateway";
import { store } from "@/server/rafiqi/store";

const idOf = (request: Request) => {
  const id = new URL(request.url).searchParams.get("id");
  if (id !== null && !z.uuid().safeParse(id).success) throw new Denied("validation", 400);
  return id;
};

/** The student's conversations, or with `?id=` the messages of one of them. */
export async function GET(request: Request) {
  await connection();
  try {
    const student = await enter(request, "conversations"), id = idOf(request);
    if (!id) return reply({ conversations: await store().conversations.list(student.id) });
    const messages = await store().conversations.read(student.id, id);
    if (!messages) throw new Denied("unknown", 404);
    return reply({ messages: messages.map(({ seq, role, content, filtered, createdAt }) => ({ seq, role, content, filtered, createdAt })) });
  } catch (e) { return failure(e); }
}

export async function DELETE(request: Request) {
  try {
    const student = await enter(request, "conversations"), id = idOf(request);
    if (!id || !(await store().conversations.erase(student.id, id))) throw new Denied("unknown", 404);
    return reply({ ok: true });
  } catch (e) { return failure(e); }
}
