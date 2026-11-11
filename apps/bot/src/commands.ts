/** Turns what people type into a small set of commands. Table-driven so it is easy to extend and test. */
export type Command =
  | { kind: 'connect'; code: string }
  /** `from` is set for "received from Tunde": which payment the receiver is confirming. */
  | { kind: 'received'; from?: string }
  /** "VERIFY 123456": proves a new phone number for an account. */
  | { kind: 'verify'; code: string }
  /** "BANK GTBank 0123456789 Folake Okoro": where this person wants to be paid. */
  | { kind: 'bank'; bank: string; number: string; name: string }
  /** "/connect" with no usable code: someone tried to connect a group and needs to be told how. */
  | { kind: 'connecthelp' }
  /** "JOIN K7M2Q9": asks to join a circle from an invite link an admin shared. */
  | { kind: 'joincode'; code: string }
  /** PAID and AGREE may carry a number: someone in two circles answers the bot's numbered list with "PAID 2". */
  | { kind: 'paid' | 'agree'; pick?: number }
  | { kind: 'yes' | 'no' | 'stop' | 'balance' | 'turn' | 'status' | 'next' | 'history' | 'schedule' | 'circle' | 'paidme' | 'owing' | 'rules' | 'pay' | 'bankhelp' | 'resetpw' | 'help' | 'unknown' };

const FILLER = new Set(['o', 'oh', 'abeg', 'please', 'pls', 'plz', 'na', 'sha', 'ma', 'sir']);

/** Lowercase, drop punctuation and emoji, collapse spaces, drop polite filler words. */
export function normalise(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^\p{L}\p{N}\s/]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w && !FILLER.has(w))
    .join(' ');
}

const TABLE: [Exclude<Command['kind'], 'connect' | 'unknown'>, RegExp][] = [
  ['stop', /^(stop|unsubscribe|opt out|leave me alone|no more messages|cancel)$/],
  ['yes', /^(yes|yeah|yep|yup|y|ok|okay|join|i join|count me in)$/],
  ['agree', /^(agree|i agree|yes i agree|accept|i accept)$/],
  ['rules', /^(rules|the rules|show rules|group rules|show me the rules)$/],
  ['no', /^(no|nope|not interested|decline)$/],
  ['paid', /^(i )?(have )?(paid|done|sent|payment done|don pay|i don pay|i paid it|transfer done)( it)?$/],
  ['received', /^(i )?(have )?(received|receive|don receive|got it|i got it)( it| the money| payment)?$/],
  ['balance', /^(balance|my balance|bal|how much|how much do i owe|what do i owe)$/],
  ['turn', /^(turn|my turn|when is my turn|when do i collect|when i go collect|when will i collect)$/],
  ['next', /^(next|who is next|who next|whose turn|whose turn is it|who dey collect|who receives|who is receiving|who collects|who is collecting|who go collect)$/],
  ['paidme', /^(who paid me|who has paid me|who don pay me|who pay me|paid me)$/],
  ['owing', /^(owing|who owes|who is owing|who has not paid|who never pay|who is yet to pay|who have not paid|defaulters)$/],
  ['status', /^(status|who has paid|who paid|how many have paid|how many paid)$/],
  ['history', /^(history|my history|my payments|previous payments|past payments|payment history|my previous payments|what have i paid)$/],
  // Everyday single words (group, info, order, details) are left out on purpose: people say them in group chat.
  ['schedule', /^(schedule|order of turns|timetable|all turns|the schedule)$/],
  ['circle', /^(circle|my circle|my group|about the circle|circle info)$/],
  ['pay', /^(pay|how do i pay|where do i pay|where to pay|who do i pay|account details|payment details)$/],
  ['bankhelp', /^(bank|my bank|bank details|add bank|add my bank|add account|my account|account number)$/],
  ['resetpw', /^(reset password|reset my password|forgot password|forgot my password|i forgot my password|new password|password)$/],
  ['help', /^(help|menu|hi|hello|hey|start|commands)$/],
];

export function parseCommand(text: string): Command {
  if (/^\s*[?？]+\s*$/.test(text)) return { kind: 'help' }; // punctuation is stripped below, so catch a bare "?" first
  // Bank details are read from the raw text: names and bank names keep their capital letters. A bank account number has 10 digits.
  const bank = /^\s*bank[\s:,-]+(.+?)[\s,]+(\d{10})[\s,]+(.+?)\s*$/is.exec(text);
  if (bank) return { kind: 'bank', bank: bank[1]!.trim(), number: bank[2]!, name: bank[3]!.trim() };
  const t = normalise(text);
  const connect = /^\/?connect\s+([a-z0-9]{4,16})$/.exec(t);
  if (connect) return { kind: 'connect', code: connect[1]!.toUpperCase() };
  if (/^\s*\/connect\b/i.test(text)) return { kind: 'connecthelp' }; // looked like a connect, but had no usable code
  const join = /^join ([a-z0-9]{4,16})$/.exec(t);
  if (join) return { kind: 'joincode', code: join[1]!.toUpperCase() };
  const pick = /^(paid|i paid|i have paid|agree|i agree) (?:for )?(?:number |no )?(\d{1,2})$/.exec(t);
  if (pick && Number(pick[2]) >= 1) return { kind: pick[1]!.includes('agree') ? 'agree' : 'paid', pick: Number(pick[2]) };
  const verify = /^verify ((?:\d ?){5}\d)$/.exec(t); // "VERIFY 483 920" is fine too
  if (verify) return { kind: 'verify', code: verify[1]!.replace(/ /g, '') };
  const from = /^received from ([\p{L}][\p{L}\p{N} ]{0,40})$/u.exec(t);
  if (from) return { kind: 'received', from: from[1]!.trim() };
  for (const [kind, re] of TABLE) if (re.test(t)) return { kind } as Command;
  return { kind: 'unknown' };
}
