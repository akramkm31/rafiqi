import { connection } from "next/server";
import { isOpen, reply } from "@/server/rafiqi/gateway";

/** Whether Rafiqi is on at all. Says nothing about the caller. */
export async function GET() {
  await connection();
  return reply({ open: isOpen() });
}
