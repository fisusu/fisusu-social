/**
 * Narrowing down the bank from a Nigerian account number.
 *
 * A NUBAN's last digit is a check digit worked out from the bank's CBN code and the first nine digits, so for any
 * number only a few of the commercial banks are possible. This is a shortlist, not a lookup: it cannot say which of
 * them it is, it knows nothing about the account's name, and wallets that use a phone number as the account number
 * (OPay, PalmPay and others) do not follow it. So the person always gets "Another bank" as a choice.
 */
const BANKS: [name: string, code: string][] = [
  ['Access Bank', '044'], ['Citibank', '023'], ['Ecobank', '050'], ['Fidelity Bank', '070'], ['First Bank', '011'],
  ['FCMB', '214'], ['Globus Bank', '103'], ['GTBank', '058'], ['Jaiz Bank', '301'], ['Keystone Bank', '082'],
  ['Polaris Bank', '076'], ['Providus Bank', '101'], ['Stanbic IBTC', '221'], ['Standard Chartered', '068'],
  ['Sterling Bank', '232'], ['SunTrust Bank', '100'], ['Titan Trust Bank', '102'], ['Union Bank', '032'],
  ['UBA', '033'], ['Unity Bank', '215'], ['Wema Bank', '035'], ['Zenith Bank', '057'],
];
const WEIGHTS = [3, 7, 3, 3, 7, 3, 3, 7, 3, 3, 7, 3];

export function checkDigit(bankCode: string, serial: string): number {
  const sum = [...bankCode, ...serial].reduce((t, d, i) => t + Number(d) * WEIGHTS[i]!, 0);
  return (10 - (sum % 10)) % 10;
}

/** The commercial banks this 10-digit account number could belong to, by name. Empty when none fit. */
export function banksFor(account: string): string[] {
  if (!/^\d{10}$/.test(account)) return [];
  const serial = account.slice(0, 9);
  const last = Number(account[9]);
  return BANKS.filter(([, code]) => checkDigit(code, serial) === last).map(([name]) => name);
}
