import type { CharacterSheetData } from '../types/character';
import type { DiceRollResult } from '../types/dice';

const CAMPAIGN_ROOM_KEY = 'forgebeyond_campaign_room';

export function getSavedCampaignRoom(): string {
  try {
    return localStorage.getItem(CAMPAIGN_ROOM_KEY) || '';
  } catch {
    return '';
  }
}

export function setSavedCampaignRoom(roomId: string) {
  try {
    const clean = roomId.trim();
    if (clean) localStorage.setItem(CAMPAIGN_ROOM_KEY, clean);
    else localStorage.removeItem(CAMPAIGN_ROOM_KEY);
  } catch {}
}

/**
 * Subscribes to live character updates over SSE so multiple devices & ?view=dm
 * stay synchronized instantaneously without refreshing.
 */
export function subscribeCharacterLive(
  characterId: string,
  onRemoteUpdate: (char: CharacterSheetData) => void
): () => void {
  if (typeof EventSource === 'undefined') return () => {};
  const es = new EventSource(`/api/live/character/${encodeURIComponent(characterId)}`);
  es.onmessage = (ev) => {
    try {
      const msg = JSON.parse(ev.data);
      if (msg?.type === 'character-updated' && msg.character?.id === characterId) {
        onRemoteUpdate(msg.character);
      }
    } catch {}
  };
  return () => es.close();
}

/**
 * Subscribes to a shared Campaign Room Game Log over SSE so DM & party members
 * see each other's rolls live.
 */
export function subscribeCampaignRolls(
  roomId: string,
  onRollReceived: (roll: DiceRollResult) => void,
  onBacklog?: (rolls: DiceRollResult[]) => void
): () => void {
  const clean = roomId.trim().toLowerCase();
  if (!clean || typeof EventSource === 'undefined') return () => {};
  const es = new EventSource(`/api/live/campaign/${encodeURIComponent(clean)}`);
  es.onmessage = (ev) => {
    try {
      const msg = JSON.parse(ev.data);
      if (msg?.type === 'campaign-roll' && msg.roll) {
        onRollReceived(msg.roll);
      } else if (msg?.type === 'roll-backlog' && Array.isArray(msg.rolls)) {
        onBacklog?.(msg.rolls);
      }
    } catch {}
  };
  return () => es.close();
}

export async function broadcastCampaignRoll(roomId: string, roll: DiceRollResult): Promise<void> {
  const clean = roomId.trim().toLowerCase();
  if (!clean) return;
  try {
    await fetch(`/api/live/campaign/${encodeURIComponent(clean)}/roll`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ roll })
    });
  } catch {}
}
