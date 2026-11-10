import type { MessagingProvider, Participant } from './types.js';
import { isTelegramId, type TelegramGateway } from './telegram.js';
import type { WahaProvider } from './waha.js';

/** Sends each message through the app its chat lives in: `tg:` ids go to Telegram, everything else to WhatsApp. */
export class RouterProvider implements MessagingProvider {
  constructor(
    private readonly whatsapp: WahaProvider,
    private readonly telegram: TelegramGateway,
  ) {}

  sendText(chatId: string, text: string, opts?: { replyTo?: string }): Promise<{ id?: string }> {
    return isTelegramId(chatId) ? this.telegram.sendText(chatId, text) : this.whatsapp.sendText(chatId, text, opts);
  }
  async sendSeen(chatId: string, messageIds: string[], participant?: string): Promise<void> {
    if (!isTelegramId(chatId)) await this.whatsapp.sendSeen(chatId, messageIds, participant);
  }
  setTyping(chatId: string, on: boolean): Promise<void> {
    return isTelegramId(chatId) ? (on ? this.telegram.setTyping(chatId) : Promise.resolve()) : this.whatsapp.setTyping(chatId, on);
  }
  groupParticipants(groupId: string): Promise<Participant[]> {
    return this.whatsapp.groupParticipants(groupId);
  }
  resolvePhone(lid: string): Promise<string | undefined> {
    return this.whatsapp.resolvePhone(lid);
  }
  status(): Promise<{ status: string }> {
    return this.whatsapp.status();
  }
}
