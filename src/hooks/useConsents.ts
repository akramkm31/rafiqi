"use client";

import { useSyncExternalStore } from "react";
import { choices, subscribeConsents, type Choices } from "@/lib/consents";

const none: Choices = {};
/** The person's current answers, live. Ask `isGranted(answers, purpose)`. */
export const useConsents = () => useSyncExternalStore(subscribeConsents, choices, () => none);
