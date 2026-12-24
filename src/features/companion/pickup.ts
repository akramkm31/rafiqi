/**
 * Airport pickup ("rapide") is off: it showed newcomers' names and arrival days to anyone, and let
 * people nobody had checked offer to meet them. Turn it on only when both sides are verified.
 * Read by the screens and by the server, which refuses these requests whatever the screen does.
 */
export const PICKUP_ENABLED: boolean = false;
