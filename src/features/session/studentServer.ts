/** Ends the server session when this device changes hands. keepalive lets it finish while the page navigates away. */
export const endStudentServerSession = () => {
  void fetch("/api/members", { method: "DELETE", keepalive: true }).catch((e) => console.error("session: server sign-out failed", e));
};
