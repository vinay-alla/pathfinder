// Live updates over Socket.IO, on the same HTTP server as the API.
//
// Events only say "something changed"; the browser then refetches through the normal API, which
// checks permissions. So a socket can never show anyone more than the API would.
// Rooms: every connection joins user:<id> and <role>:<id> (e.g. recruiter:<id>), so all of a
// person's open tabs and devices update together. session:<id> holds one browser's tabs, for sign-out.
import { Server } from "socket.io";
import { userFromToken } from "./middleware/auth.js";
import { sessionId, sessionToken } from "./services/session.js";

let io = null;

export function attachRealtime(httpServer) {
  const server = new Server(httpServer, {
    path: "/api/socket",
    serveClient: false,
    maxHttpBufferSize: 1e4, // clients have nothing big to say
    ...(process.env.CLIENT_ORIGIN && { cors: { origin: process.env.CLIENT_ORIGIN.split(",").map((s) => s.trim()), credentials: true } }),
  });
  server.use(async (socket, next) => {
    try {
      const token = sessionToken(socket.handshake.headers.cookie);
      const { user, error } = await userFromToken(token);
      if (error) return next(new Error("unauthorized"));
      socket.data.userId = String(user._id);
      socket.data.role = user.role;
      socket.data.session = sessionId(token);
      next();
    } catch {
      next(new Error("unavailable"));
    }
  });
  server.on("connection", (socket) => {
    const { userId, role, session } = socket.data;
    socket.join([`user:${userId}`, `${role}:${userId}`, `session:${session}`]);
  });
  io = server;
  return server;
}

/** Tells every open tab of one user that something changed. Does nothing without a socket server. */
export function notifyUser(userId, event, data = {}) {
  io?.to(`user:${userId}`).emit(event, data);
}

/** Same, but only while they're signed in with that role, e.g. notifyRole("recruiter", id, "pipeline"). */
export function notifyRole(role, userId, event, data = {}) {
  io?.to(`${role}:${userId}`).emit(event, data);
}

/** Cuts a user's live connections when their sessions are revoked (password change, suspension). */
export function disconnectUser(userId) {
  io?.in(`user:${userId}`).disconnectSockets(true);
}

/** Cuts the live connections of one sign-in: signing out closes that browser's other tabs, not other devices. */
export function disconnectSession(token) {
  io?.in(`session:${sessionId(token)}`).disconnectSockets(true);
}

export const realtimeStatus = () => ({ on: Boolean(io), connections: io?.engine.clientsCount ?? 0 });

export async function closeRealtime() {
  const server = io;
  io = null;
  await server?.close();
}
