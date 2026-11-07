#!/usr/bin/env node
// Creates a realistic circle in a running Fisusu backend (local development only).
//   BACKEND_GRAPHQL_URL=http://127.0.0.1:4000/graphql node scripts/seed-demo.mjs
// Safe to run twice: existing accounts are reused and an existing circle is left alone.
const URL = process.env.BACKEND_GRAPHQL_URL ?? 'http://127.0.0.1:4000/graphql';
const PASSWORD = 'password123';

async function gql(query, variables = {}, token) {
  const res = await fetch(URL, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify({ query, variables }),
  });
  const json = await res.json();
  if (json.errors?.length) throw new Error(json.errors[0].message);
  return json.data;
}

async function person(first, last, email, phone) {
  try {
    const d = await gql(
      `mutation($i: SignupInput!) { Signup(input: $i) { account { id } tokens { access_token } } }`,
      { i: { email, password: PASSWORD, first_name: first, last_name: last, phone_number: phone } },
    );
    return { id: d.Signup.account.id, token: d.Signup.tokens.access_token, first, email };
  } catch {
    const d = await gql(`mutation($i: LoginInput!) { Login(input: $i) { account { id } tokens { access_token } } }`, { i: { identifier: email, password: PASSWORD } });
    return { id: d.Login.account.id, token: d.Login.tokens.access_token, first, email };
  }
}

const NAME = 'Ajo Lagos Traders';
const ada = await person('Ada', 'Obi', 'ada@example.com', '+2348012345678');
const existing = await gql(`query { MyGroups { id name } }`, {}, ada.token);
if (existing.MyGroups.some((g) => g.name === NAME)) {
  console.log(`"${NAME}" already exists. Nothing to do.`);
  process.exit(0);
}

const others = await Promise.all(
  [['Folake', 'Salami', '+2348027705504'], ['Ibrahim', 'Musa', '+2348098806605'], ['Ngozi', 'Adeyemi', '+2347039907706'], ['Tunde', 'Bello', '+2348055503302'], ['Amaka', 'Okafor', '+2348031112201']]
    .map(([f, l, p]) => person(f, l, `${f.toLowerCase()}@example.com`, p)),
);
const [folake, ibrahim, ngozi, tunde, amaka] = others;

const today = new Date().toISOString().slice(0, 10);
const { CreateGroup: group } = await gql(
  `mutation($i: CreateGroupInput!) { CreateGroup(input: $i) { id } }`,
  { i: { name: NAME, category: 'market_traders', currency: 'NGN', contribution_amount: 20000, contribution_frequency: 'weekly', payment_method: 'manual', receive_mode: 'direct', start_date: today, min_members: 3, max_members: 30 } },
  ada.token,
);

const { InviteMembers: invites } = await gql(
  `mutation($i: InviteMembersInput!) { InviteMembers(input: $i) { invite_code } }`,
  { i: { group_id: group.id, emails: others.map((p) => p.email) } },
  ada.token,
);
for (const [i, p] of others.entries()) await gql(`mutation($c: String!) { AcceptInvitation(code: $c) { id } }`, { c: invites[i].invite_code }, p.token);

const { Group } = await gql(`query($i: ID!) { Group(id: $i) { members { id user_id } } }`, { i: group.id }, ada.token);
const memberOf = (p) => Group.members.find((m) => m.user_id === p.id).id;
for (const p of others) {
  await gql(`mutation($m: ID!) { ApproveMember(member_id: $m) { id } }`, { m: memberOf(p) }, ada.token);
  await gql(`mutation($g: ID!) { AcceptGroupRules(group_id: $g) { id } }`, { g: group.id }, p.token);
}

// Payout order: Folake first, then Ada, and so on.
const order = [folake, ada, ibrahim, ngozi, tunde, amaka].map((p, i) => ({ member_id: memberOf(p), position: i + 1 }));
await gql(`mutation($g: ID!, $o: [PayoutOrderInput!]!) { SetPayoutOrder(group_id: $g, order: $o) { id } }`, { g: group.id, o: order }, ada.token);
await gql(`mutation($i: ID!) { ActivateGroup(id: $i) { status } }`, { i: group.id }, ada.token);

const { Contributions } = await gql(`query($g: ID!) { Contributions(group_id: $g, cycle: 1) { id member { user_id } } }`, { g: group.id }, ada.token);
const idOf = (p) => Contributions.find((c) => c.member.user_id === p.id).id;
const markPaid = (p) => gql(`mutation($c: ID!) { MarkContributionPaid(contribution_id: $c) { id } }`, { c: idOf(p) }, p.token);

// Ibrahim paid and Folake (who receives round 1) confirmed. Ngozi and Tunde say they paid. Amaka has not.
await markPaid(ibrahim);
await gql(`mutation($c: ID!) { ConfirmContribution(contribution_id: $c) { id } }`, { c: idOf(ibrahim) }, folake.token);
await markPaid(ngozi);
await markPaid(tunde);

console.log(`Created "${NAME}" with 6 members.\n\nSign in at /admin with:\n  admin     ada@example.com / ${PASSWORD}\n  receiver  folake@example.com / ${PASSWORD}  (receives round 1)\n  member    amaka@example.com / ${PASSWORD}`);
