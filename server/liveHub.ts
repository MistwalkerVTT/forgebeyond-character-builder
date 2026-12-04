import type { Response } from 'express';

interface SseClient {
  id: string;
  res: Response;
  channel: string;
}

const clients = new Map<string, SseClient>();
const recentRollsByRoom = new Map<string, any[]>();
let nextId = 1;

export function registerSseClient(channel: string, res: Response): string {
  const id = `sse-${nextId++}`;
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  res.flushHeaders?.();

  clients.set(id, { id, res, channel });
  res.write(`data: ${JSON.stringify({ type: 'connected', channel, clientId: id })}\n\n`);

  // Send recent rolls backlog when joining a campaign room
  if (channel.startsWith('campaign:')) {
    const roomId = channel.slice('campaign:'.length);
    const backlog = recentRollsByRoom.get(roomId) || [];
    if (backlog.length > 0) {
      res.write(`data: ${JSON.stringify({ type: 'roll-backlog', rolls: backlog })}\n\n`);
    }
  }

  const keepAlive = setInterval(() => {
    try {
      res.write(': ping\n\n');
    } catch {
      clearInterval(keepAlive);
      clients.delete(id);
    }
  }, 25000);

  res.on('close', () => {
    clearInterval(keepAlive);
    clients.delete(id);
  });

  return id;
}

export function broadcastToChannel(channel: string, payload: unknown, excludeClientId?: string) {
  const line = `data: ${JSON.stringify(payload)}\n\n`;
  for (const c of clients.values()) {
    if (c.channel !== channel) continue;
    if (excludeClientId && c.id === excludeClientId) continue;
    try {
      c.res.write(line);
    } catch {
      clients.delete(c.id);
    }
  }
}

export function recordAndBroadcastCampaignRoll(roomId: string, roll: any, senderClientId?: string) {
  const cleanRoom = roomId.trim().toLowerCase();
  const list = recentRollsByRoom.get(cleanRoom) || [];
  const next = [roll, ...list].slice(0, 50);
  recentRollsByRoom.set(cleanRoom, next);
  broadcastToChannel(`campaign:${cleanRoom}`, { type: 'campaign-roll', roll }, senderClientId);
}
