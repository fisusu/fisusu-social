/** The pictures on the How it works pages. All show example data: made-up people, numbers and bank details. */
export interface Shot { file: string; w: number; h: number; title: string; body: string }

const a = (file: string, h: number, title: string, body: string): Shot => ({ file, w: 1600, h, title, body });
const m = (file: string, h: number, title: string, body: string): Shot => ({ file, w: 780, h, title, body });

export const ADMIN_SHOTS: Shot[] = [
  a('admin-01-signup-name', 1000, 'Create your account', 'Four short questions, one per screen. Start with your name.'),
  a('admin-02-signup-phone', 1000, 'Give the number you chat with', 'The number you use on WhatsApp or Telegram, with the country code. The Fisusu bot recognises you by it.'),
  a('admin-03-signup-password', 1000, 'Email, then a password', 'You sign in with your email. If you forget the password, send RESET PASSWORD to the bot.'),
  a('admin-04-circle-name', 1000, 'Name your circle', 'Use the name your group already knows it by.'),
  a('admin-05-circle-amount', 1000, 'Set the amount and how often', 'Everyone pays the same amount each round: weekly, every two weeks or monthly.'),
  a('admin-06-circle-who-receives', 1000, 'Choose who receives the money', 'Straight to the person whose turn it is (recommended), or through one named collector. Fisusu never holds it.'),
  a('admin-07-getting-started', 1278, 'Follow the checklist', 'The Getting started list always shows your next step, with a button that takes you there.'),
  a('admin-08-bank-account', 1000, 'Add your bank account', 'Under Settings. Only the people who have to pay you see it, when it is your turn.'),
  a('admin-09-bring-people-in', 1171, 'Bring your people in', 'Connect the WhatsApp or Telegram group you already have, or share the invite link. The page lists the steps.'),
  a('admin-10-people-waiting', 1318, 'Approve the people you know', 'Everyone who asks to join waits here until you approve them.'),
  a('admin-11-approved-reading-rules', 1268, 'They read the rules and agree', 'Each person does this in a private chat with the bot. You see who is still reading.'),
  a('admin-12-ready-to-start', 1220, 'Start the circle', 'The Start button unlocks when enough people have agreed. Members are told, and the first payment becomes due.'),
  a('admin-13-circle-running', 1874, 'Your circle is running', 'The overview shows this round: who receives, who has paid, and what happens next.'),
  a('admin-14-schedule', 1000, 'See the order of turns', 'Schedule shows who collects in which round.'),
  a('admin-15-payments', 1000, 'See who has paid', 'A payment counts when the receiver confirms it. You can remind everyone who has not paid.'),
  a('admin-16-members', 1331, 'Manage members', 'Who is in, who has added a bank account, and the invite links. You never see anyone’s account number.'),
  a('admin-17-overview', 1768, 'Keep the record', 'Every confirmed payment stays in the book, round after round.'),
];

export const MEMBER_SHOTS: Shot[] = [
  m('member-01-joining', 1978, 'Join, agree, add your bank', 'Tap the invite link your admin sent and press send. Once the admin approves you, send RULES, then AGREE, then BANK with the account you want to be paid into.'),
  m('member-02-paying', 1474, 'Pay, then say PAID', 'Send PAY to see whose turn it is and where to pay. Pay them directly from your bank app, then send PAID.'),
  m('member-03-after-confirmation', 1400, 'Check any time', 'When the receiver confirms, you are paid up. BALANCE and HISTORY show where you stand.'),
  m('member-04-receiving', 1400, 'When it is your turn', 'Send RECEIVED when someone’s money arrives. WHO PAID ME lists everyone for the round.'),
];

/** The few pictures shown on the short How it works page. */
export const ADMIN_BASICS = ['admin-05-circle-amount', 'admin-09-bring-people-in', 'admin-10-people-waiting', 'admin-15-payments'].map((f) => ADMIN_SHOTS.find((s) => s.file === f)!);
export const MEMBER_BASICS = MEMBER_SHOTS.slice(0, 2).concat(MEMBER_SHOTS[3]!);
