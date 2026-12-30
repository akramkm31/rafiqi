import { describe } from "vitest";
import { contract } from "./contract";
import { memoryStore } from "./memory";

describe("Rafiqi's store, in memory", () => contract(memoryStore));
