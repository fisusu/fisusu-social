/** What the bot needs from a WhatsApp gateway. WAHA is one implementation; the Cloud API could be another. */
export interface Participant {
  /** WhatsApp id: 2348012345678@c.us or 123@lid. */
  id: string;
  role: 'participant' | 'admin' | 'superadmin' | 'left';
}

export interface MessagingProvider {
  sendText(chatId: string, text: string, opts?: { replyTo?: string }): Promise<{ id?: string }>;
  /** Marks messages as read (best effort). */
  sendSeen(chatId: string, messageIds: string[], participant?: string): Promise<void>;
  /** Shows "typing…" (best effort: never throws). */
  setTyping(chatId: string, on: boolean): Promise<void>;
  groupParticipants(groupId: string): Promise<Participant[]>;
  status(): Promise<{ status: string }>;
}

export class ProviderError extends Error {
  constructor(
    message: string,
    readonly httpStatus: number,
    /** WhatsApp is limiting sending to new contacts (WAHA errors 463 and 475). Stop proactive sends for a while. */
    readonly restricted = false,
    readonly retryable = false,
  ) {
    super(message);
  }
}
