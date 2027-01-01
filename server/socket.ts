import type { Server as HttpServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';
import jwt from 'jsonwebtoken';
import { env } from './config/env.ts';
import type { AuthPayload } from './middleware/auth.ts';

let ioInstance: SocketIOServer | null = null;
const orgPresence = new Map<string, Set<string>>();

export function initSocket(httpServer: HttpServer): SocketIOServer {
  const allowedOrigins = env.corsOrigins.length > 0 ? env.corsOrigins : true;

  ioInstance = new SocketIOServer(httpServer, {
    cors: {
      origin: allowedOrigins,
      methods: ['GET', 'POST'],
      credentials: true,
    },
    path: '/socket.io',
  });

  ioInstance.use((socket, next) => {
    const token =
      (socket.handshake.auth?.token as string | undefined) ||
      (socket.handshake.headers.authorization?.replace(/^Bearer\s+/i, '') as string | undefined);

    if (!token) {
      next(new Error('Unauthorized'));
      return;
    }

    try {
      const payload = jwt.verify(token, env.jwtSecret) as AuthPayload;
      socket.data.auth = payload;
      next();
    } catch {
      next(new Error('Invalid token'));
    }
  });

  ioInstance.on('connection', (socket) => {
    const auth = socket.data.auth as AuthPayload | undefined;
    if (!auth) {
      socket.disconnect(true);
      return;
    }

    const room = `org:${auth.organizationId}`;
    const userRoom = `user:${auth.userId}`;
    socket.join(room);
    socket.join(userRoom);

    if (!orgPresence.has(auth.organizationId)) {
      orgPresence.set(auth.organizationId, new Set());
    }
    orgPresence.get(auth.organizationId)!.add(auth.userId);
    ioInstance?.to(room).emit('presence:update', {
      onlineUserIds: Array.from(orgPresence.get(auth.organizationId)!),
    });

    socket.on('disconnect', () => {
      const members = orgPresence.get(auth.organizationId);
      if (members) {
        members.delete(auth.userId);
        ioInstance?.to(room).emit('presence:update', {
          onlineUserIds: Array.from(members),
        });
      }
    });
  });

  return ioInstance;
}

export function emitOrgEvent(organizationId: string, event: string, payload: unknown): void {
  if (!ioInstance) return;
  ioInstance.to(`org:${organizationId}`).emit(event, payload);
}

export function emitUserEvent(userId: string, event: string, payload: unknown): void {
  if (!ioInstance) return;
  ioInstance.to(`user:${userId}`).emit(event, payload);
}
