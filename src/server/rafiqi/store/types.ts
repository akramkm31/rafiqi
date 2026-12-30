import type { StudentState } from "@/features/student/rules";
import type { ACTION_STATUSES } from "@/server/db/schema";

/**
 * Where Rafiqi's data lives, seen from the rest of the server. `owner` is always the id of the signed-in student, read
 * from the session: never a value from a request body or from the model. An item of somebody else answers exactly like
 * an item that does not exist.
 */
export type Owner = string;
export type Lang = "fr" | "ar" | "en";

export interface Conversation { id: string; channel: "text" | "voice"; lang: Lang; startedAt: Date; lastAt: Date }
interface MessageInfo { toolsUsed?: string[]; tokensIn?: number; tokensOut?: number }
/** A filtered message has no text to give: the type leaves no way to store it by mistake. */
export type NewMessage = MessageInfo & { role: "user" | "assistant" } & ({ filtered?: false; content: string } | { filtered: true; content?: undefined });
export interface Message { id: string; seq: number; role: "user" | "assistant"; content: string | null; filtered: boolean; toolsUsed: string[]; tokensIn: number; tokensOut: number; createdAt: Date }

export type ActionStatus = (typeof ACTION_STATUSES)[number];
export interface NewAction { type: string; level: 1 | 2; params: unknown; sendKey: string; conversationId?: string; ttlMs: number }
export interface Action {
  id: string; conversationId: string | null; type: string; level: number; params: unknown; status: ActionStatus; result: unknown;
  createdAt: Date; expiresAt: Date; confirmedAt: Date | null; executedAt: Date | null;
}

export interface Usage { messages: number; tokensIn: number; tokensOut: number; costMicroUsd: number }

export interface RafiqiStore {
  states: {
    read(owner: Owner): Promise<StudentState>;
    /** Runs `fn` alone for this student, also between server processes. Nothing is written when it throws. */
    change(owner: Owner, fn: (s: StudentState) => StudentState): Promise<StudentState>;
    erase(owner: Owner): Promise<void>;
  };
  conversations: {
    open(owner: Owner, c: { lang: Lang; channel?: "text" | "voice" }): Promise<string>;
    /** False when this conversation is not theirs, or no longer exists. */
    append(owner: Owner, id: string, m: NewMessage): Promise<boolean>;
    list(owner: Owner): Promise<Conversation[]>;
    read(owner: Owner, id: string): Promise<Message[] | undefined>;
    erase(owner: Owner, id: string): Promise<boolean>;
  };
  actions: {
    /** The same key gives back the first action, whatever was sent the second time. Undefined: not their conversation. */
    propose(owner: Owner, a: NewAction, now?: Date): Promise<Action | undefined>;
    /** Pending to executing, once: only the caller that gets the action back may execute it. */
    claim(owner: Owner, id: string, now?: Date): Promise<Action | undefined>;
    finish(owner: Owner, id: string, outcome: "executed" | "refused", result: unknown): Promise<boolean>;
    cancel(owner: Owner, id: string): Promise<boolean>;
    list(owner: Owner): Promise<Action[]>;
  };
  usage: {
    /** Counts one message of the day, unless `max` is reached. */
    reserve(owner: Owner, day: string, max: number): Promise<boolean>;
    settle(owner: Owner, day: string, used: Omit<Usage, "messages">): Promise<void>;
    read(owner: Owner, day: string): Promise<Usage>;
    list(owner: Owner): Promise<(Usage & { day: string })[]>;
  };
  /** One use of a limit shared by all the server processes. False when none is left. */
  hit(key: string, max: number, until: Date): Promise<boolean>;
  /** Everything about this student. */
  eraseOwner(owner: Owner): Promise<void>;
  owners(): Promise<Owner[]>;
  expire(now?: Date): Promise<void>;
  /** Rewrites what is under an older encryption key. */
  reseal(): Promise<void>;
}

const DAY = 86_400_000;
/** Conversations and actions: the specification asks for 30 days. Counters hold no text and serve the monthly budget. */
export const KEEP = { conversations: 30 * DAY, actions: 30 * DAY, usage: 31 * DAY } as const;
