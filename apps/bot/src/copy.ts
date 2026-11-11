/** Everything the bot says, in one place. Short, plain, no pressure. English for now; Pidgin and others later. */
export const copy = {
  groupIntro: () => 'Hello, I am Fisusu. I keep the book for savings groups. Group admin: send /connect and the code from your Fisusu dashboard.',
  connected: (name: string) =>
    `Connected to ${name}. Members: reply YES here to ask to join. Your group admin then approves you. I only message people who say yes, and you can send STOP any time.`,
  notAdmin: () => 'Only a group admin can connect this group.',
  cannotCheckAdmin: () => 'I could not check that you are a group admin just now. Please try again in a moment.',
  telegramWelcome: () => 'Hello, I am Fisusu. I keep the book for savings circles. Fisusu knows people by their phone number, and Telegram does not show me yours, so please press “Share my number” below to begin. I only use it to find your circle.',
  telegramLinked: () => 'Thank you, that is all I need. Use the buttons below, or just type. Send HELP to see everything I can do, and STOP if you want me to leave you alone.',
  telegramOwnNumber: (button: string) => `That is not your own number. Please press “${button}” so Telegram can confirm it is yours.`,
  connectInPrivate: () => 'Groups are connected from inside the group, not here. 1) Add me to your group. 2) In the group, send /connect and your circle code, for example /connect K7M2Q9. You must be an admin of the group. The code is in your Fisusu dashboard under Settings.',
  telegramConnected: (name: string) => `Connected to ${name}. To join, tap the button below and press Start. I will ask for your number once, then your group admin approves you. I do not read this group’s messages, only commands that start with a slash.`,
  telegramJoinHere: () => 'To join this circle, tap the button below and press Start.',
  telegramPrivate: () => 'Please ask me that in a private chat, so your details stay private. Tap the button below.',
  telegramNeedsNumber: () => 'I do not know who you are yet. Tap the button below, press Start and share your number. Then send that here again.',
  /** A picture arrived in a private chat with no recent PAID to attach it to. */
  proofNeedsPaid: () => 'If that is proof of a payment, send PAID first, then send the picture again. I attach it to that payment for the person you paid.',
  proofUnreadable: () => 'I could not open that picture. Please send it again as a photo or a screenshot (JPG or PNG, not a PDF or a file).',
  telegramAdminNeedsNumber: () => 'Before you connect this group, I need to know who you are. Tap the button below, press Start and share your number. Then send /connect and your circle code here again.',
  shareNumber: () => 'Before I can help with that, I need to know who you are. Please press “Share my number” below. Telegram confirms it is yours, and I only use it to find your circle.',
  resetNoAccount: () => 'There is no Fisusu dashboard account with this phone number. If you run a circle, send this from the phone number on your account, or create an account at app.fisusu.social.',
  resetTooMany: () => 'I have already sent you several links in the last hour. Please use the newest one, or try again in an hour.',
  bankStart: () =>
    'Let us add the account you want to be paid into.\n\nWhat is your 10-digit account number?\n\n(Send CANCEL to stop. Only the people who have to pay you will see the account.)',
  bankAskNumber: (again = false) => (again ? 'A Nigerian account number has 10 digits. Please send just the 10 digits.' : 'What is your 10-digit account number?'),
  /** With choices: the banks that number could belong to, to pick by number. Without: they type the name. */
  bankAskBank: (choices: string[], again = false, _first = false) =>
    choices.length
      ? `${again ? 'Please reply with one of the numbers below, or type your bank’s name.' : 'Which bank is it with?'}\n${[...choices, 'Another bank'].map((c, i) => `${i + 1}. ${c}`).join('\n')}\n\nReply with the number.`
      : again
        ? 'I need the name of your bank, for example OPay or Kuda. Which bank is the account with?'
        : 'Which bank is the account with? Type its name, for example OPay or Kuda.',
  /** The lookup found the account: show the bank and the name on it (never the number) and ask for a YES. */
  bankConfirm: (found: { bank: string; name: string }[], again = false) =>
    found.length === 1
      ? `${again ? 'Please reply YES or NO.' : 'I found this account:'}\n\n${found[0]!.bank}\n${found[0]!.name}\n\nIs it yours? Reply YES to save it, or NO if it is not.`
      : `${again ? 'Please reply with one of the numbers below.' : 'I found that number at more than one bank. Which is yours?'}\n${[...found.map((f) => `${f.bank}, ${f.name}`), 'None of these'].map((c, i) => `${i + 1}. ${c}`).join('\n')}\n\nReply with the number.`,
  bankAskName: (again = false) => (again ? 'I need the name on the account, in letters. For example: Folake Okoro' : 'Last question: what name is on the account? Type it as your bank shows it.'),
  bankCancelled: () => 'Stopped. Nothing was saved. Send BANK when you want to add your account.',
  joinRequested: (name: string) => `Thanks. I have asked the admin of ${name} to approve you. Once they do, send RULES to read the group rules and AGREE to accept them.`,
  connectHelp: () => 'To connect this group, a group admin sends /connect and the circle code from the Fisusu dashboard, on one line. For example: /connect K7M2Q9. The code is under Settings, then Invite code.',
  connectPaused: () => 'Connecting WhatsApp groups is paused right now. Please try again later.',
  alreadyConnected: (app: 'WhatsApp' | 'Telegram', circle?: string) =>
    `${circle ?? 'That circle'} already has a different ${app} group connected. To use this group instead: 1) Open your Fisusu dashboard and go to Members. 2) Press “Disconnect” next to ${app}. 3) Send /connect and the code here again.`,
  chatInUse: (circle?: string) =>
    `This group is already connected to another circle${circle ? ` (${circle})` : ''}, and a group can only belong to one. To change it: 1) Open that circle in your Fisusu dashboard and go to Members. 2) Press “Disconnect”. 3) Send /connect and the new code here again.`,
  cannotSeeAdminNumber: () => 'WhatsApp is hiding your number from me, so I cannot match you to the circle’s admin. Please connect from the Fisusu dashboard instead.',
  unknownCode: () => 'I could not find that code. Check it in your Fisusu dashboard and send /connect again.',
  digest: (more: number, total: number, botPhone?: string) =>
    `${more} more ${more === 1 ? 'member has' : 'members have'} asked to join. ${total} in total have said yes. What happens next: your group admin approves each person on the dashboard.${botPhone ? ` To hear from me when you are approved, send me HELLO in a private chat: https://wa.me/${botPhone}` : ''}`,
  stopped: () => 'Done. I will not message you again. Send YES any time to come back.',
  welcomeBack: () => 'Welcome. Send HELP to see what I can do.',
  help: () =>
    [
      'Send me one of these words:',
      '',
      '*Paying*',
      'PAY: where to pay this round',
      'PAID: after you have paid (you can say it in your group too)',
      'BALANCE: what you owe',
      'HISTORY: what you have paid so far',
      '',
      '*Receiving*',
      'TURN: when you collect',
      'BANK: add the account you want to be paid into',
      'RECEIVED: when someone has paid you (in your group too)',
      'WHO PAID ME: who has paid you this round',
      '',
      '*Your circle*',
      'NEXT: who collects next',
      'SCHEDULE: the order of turns',
      'STATUS: how many have paid',
      'CIRCLE: about your circle',
      'RULES: read the rules, then AGREE to accept them',
      '',
      'In two circles? I answer for each one, and send a numbered list when I need to know which.',
      'Forgot your dashboard password? Send RESET PASSWORD.',
      'Pictures of every step: fisusu.social/how-it-works/member',
      'Send STOP and I will stop messaging you.',
    ].join('\n'),
  unknownCommand: () => 'Sorry, I did not get that. Send HELP to see what I can do.',
  unavailable: () => 'I cannot do that yet. Your group admin can see everything on the Fisusu dashboard.',
  notInThisCircle: () => 'I do not have you in this circle yet. Reply YES here to join, and your group admin will approve you.',
  toPrivate: (botPhone: string) => `Please send that to me in a private chat, so your details stay private: https://wa.me/${botPhone}`,
  failure: (reason: string): string => {
    switch (reason) {
      case 'unknown_person':
        return 'I could not find you in any circle yet. Ask your group admin for their invite link, tap it, and send the message it opens.';
      case 'nothing_to_prove':
        return 'I have no payment waiting to attach that picture to. Send PAID first, then the screenshot.';
      case 'not_a_picture':
        return 'That does not look like a photo or a screenshot. Please send a JPG or PNG picture, not a PDF or a file.';
      case 'picture_too_big':
        return 'That picture is too big for me. Please send a screenshot instead of a full photo.';
      case 'own_turn':
        return 'It is your turn to receive this round, so you have nothing to pay. Send WHO PAID ME to see who has paid you, and RECEIVED when money arrives.';
      case 'nothing_due':
        return 'Nothing is waiting for you right now.';
      case 'not_receiver':
        return 'Only the member receiving this round can confirm payments.';
      case 'not_started':
        return 'Your circle has not started yet. I will have more to tell you once your group admin starts it.';
      case 'closed':
        return 'New sign-ups are paused right now. Please try again later.';
      case 'paused':
        return 'That is paused right now. Please try again later.';
      case 'bad_account':
        return 'That account number does not look right. A Nigerian bank account number has 10 digits. Send BANK and I will ask for it again.';
      case 'bad_bank':
        return 'I could not read the bank name or the account name. Send BANK and I will ask you one question at a time.';
      case 'unknown_code':
        return 'I could not find a circle with that code. Check the invite link and try again, or ask your group admin.';
      case 'group_started':
        return 'That circle has already started, so it is not taking new people. Ask your group admin.';
      case 'full':
        return 'That circle is full. Ask your group admin.';
      case 'phone_hidden':
        return 'WhatsApp is hiding your number from me, so I cannot tell who you are. Ask your group admin to add you on the Fisusu dashboard instead.';
      case 'not_approved':
        return 'Your group admin has not approved you yet. I will not be able to share the rules until they do.';
      case 'already_reported':
        return 'I already told them you paid. They confirm once it arrives.';
      case 'several':
        return 'You are in more than one circle with something due, so I cannot tell which one you mean. Please use the Fisusu app for now.';
      case 'nothing_to_confirm':
        return 'No payments are waiting for you to confirm.';
      case 'nobody_by_that_name':
        return 'I could not find a waiting payment from that name. Send RECEIVED to see who is waiting.';
      case 'no_request':
        return 'I have no number change waiting for this phone. Start again from Settings in the Fisusu dashboard, and send the new code from the new number within 15 minutes.';
      case 'wrong_code':
        return 'That code does not match. Check it on the dashboard and send VERIFY and the 6 digits again.';
      case 'too_many':
        return 'Too many wrong tries. Please start again from Settings in the Fisusu dashboard.';
      case 'number_taken':
        return 'Another Fisusu account now uses this number, so I cannot move yours to it.';
      case 'rejected':
        return 'That did not go through. Please try again in a moment, or ask your group admin.';
      default:
        return copy.unavailable();
    }
  },
};
