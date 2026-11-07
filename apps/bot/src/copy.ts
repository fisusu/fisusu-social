/** Everything the bot says, in one place. Short, plain, no pressure. English for now; Pidgin and others later. */
export const copy = {
  groupIntro: () => 'Hello, I am Fisusu. I keep the book for savings groups. Group admin: send /connect and the code from your Fisusu dashboard.',
  connected: (name: string) =>
    `Connected to ${name}. I only message people who say yes. Members, reply YES to join. Reply STOP any time and I will leave you alone.`,
  notAdmin: () => 'Only a group admin can connect this group.',
  cannotCheckAdmin: () => 'I could not check that you are a group admin just now. Please try again in a moment.',
  unknownCode: () => 'I could not find that code. Check it in your Fisusu dashboard and send /connect again.',
  digest: (more: number, total: number) => `${more} more ${more === 1 ? 'member has' : 'members have'} joined. ${total} in total have said yes.`,
  stopped: () => 'Done. I will not message you again. Send YES any time to come back.',
  welcomeBack: () => 'Welcome. Send HELP to see what I can do.',
  help: () =>
    'I can tell you your BALANCE, whose TURN it is, and who has paid (STATUS). Send PAID when you have paid, or RECEIVED when someone has paid you. Send STOP and I will stop messaging you.',
  unknownCommand: () => 'Sorry, I did not get that. Send HELP to see what I can do.',
  unavailable: () => 'I cannot do that yet. Your group admin can see everything on the Fisusu dashboard.',
  toPrivate: (botPhone: string) => `Please send that to me in a private chat, so your details stay private: https://wa.me/${botPhone}`,
  failure: (reason: string): string => {
    switch (reason) {
      case 'unknown_person':
        return 'I could not find you in any circle yet. Ask your group admin to invite your number.';
      case 'nothing_due':
        return 'Nothing is waiting for you right now.';
      case 'not_receiver':
        return 'Only the member receiving this round can confirm payments.';
      default:
        return copy.unavailable();
    }
  },
};
