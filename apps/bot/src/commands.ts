/** Turns what people type into a small set of commands. Table-driven so it is easy to extend and test. */
export type Command =
  | { kind: 'connect'; code: string }
  | { kind: 'yes' | 'no' | 'stop' | 'paid' | 'received' | 'balance' | 'turn' | 'status' | 'help' | 'unknown' };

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
  ['yes', /^(yes|yeah|yep|yup|y|ok|okay|join|i agree|agree|i join|count me in|yes i agree)$/],
  ['no', /^(no|nope|not interested|decline)$/],
  ['paid', /^(i )?(have )?(paid|done|sent|payment done|don pay|i don pay|i paid it|transfer done)( it)?$/],
  ['received', /^(i )?(have )?(received|receive|don receive|got it|i got it)( it| the money| payment)?$/],
  ['balance', /^(balance|my balance|bal|how much|how much do i owe|what do i owe)$/],
  ['turn', /^(turn|my turn|whose turn|who is next|who next|when is my turn|who dey collect)$/],
  ['status', /^(status|who has paid|who paid|who never pay|who has not paid|who is yet to pay)$/],
  ['help', /^(help|menu|hi|hello|hey|start|commands)$/],
];

export function parseCommand(text: string): Command {
  if (/^\s*[?？]+\s*$/.test(text)) return { kind: 'help' }; // punctuation is stripped below, so catch a bare "?" first
  const t = normalise(text);
  const connect = /^\/?connect\s+([a-z0-9]{4,16})$/.exec(t);
  if (connect) return { kind: 'connect', code: connect[1]!.toUpperCase() };
  for (const [kind, re] of TABLE) if (re.test(t)) return { kind } as Command;
  return { kind: 'unknown' };
}
