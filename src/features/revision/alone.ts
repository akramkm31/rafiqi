import { createContext, useContext } from "react";

/** True on /revision, where the assistant is on its own: no other page of My Rafiqi to lead to, and the tutor is open. */
export const AloneContext = createContext(false);
export const useAlone = () => useContext(AloneContext);

/** Sent when the server no longer accepts the access code: the entrance shows again. */
export const ACCESS_LOST = "rafiqi-revision-access";
