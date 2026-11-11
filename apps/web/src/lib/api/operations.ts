/**
 * The only GraphQL operations the browser may run, by name. The server holds the documents, so the
 * browser cannot send arbitrary queries with the signed-in person's token.
 */
const GROUP_FIELDS = `id name status currency contribution_amount contribution_frequency custom_interval_days receive_mode
  payment_method current_cycle total_cycles start_date grace_period_days min_members max_members invite_code whatsapp_connected telegram_connected`;

export const OPERATIONS = {
  Me: `query { Me { id email phone_number profile { first_name last_name phone } } }`,

  MyGroups: `query { MyGroups(first: 50) { ${GROUP_FIELDS} } }`,

  Dashboard: `query Dashboard($id: ID!, $cycle: Int!) {
    Group(id: $id) {
      ${GROUP_FIELDS}
      members { id user_id role status payout_position user_profile { first_name last_name phone city location has_bank_account } }
      invitations { id invitee_email invitee_phone status }
    }
    Contributions(group_id: $id, cycle: $cycle) {
      id cycle status amount due_date payment_method admin_override confirmed_by rejection_reason created_at is_adjustment adjusts_id has_proof member { id }
    }
    PayoutSchedule(group_id: $id) { id cycle position status amount due_date beneficiary { id user_id } }
    GroupMessages(group_id: $id, limit: 15) { id type body created_at }
  }`,

  ContributionProof: `query($id: ID!) { ContributionProof(contribution_id: $id) { mimetype data } }`,

  CreateGroup: `mutation($input: CreateGroupInput!) { CreateGroup(input: $input) { ${GROUP_FIELDS} } }`,
  SetReceiveMode: `mutation($id: ID!, $mode: String!) { UpdateGroup(id: $id, input: { receive_mode: $mode }) { id receive_mode } }`,
  UpdateCircle: `mutation($id: ID!, $input: UpdateGroupInput!) { UpdateGroup(id: $id, input: $input) { ${GROUP_FIELDS} } }`,
  RemoveMember: `mutation($id: ID!, $reason: String!) { RemoveMember(member_id: $id, reason: $reason) { id status } }`,
  MemberHistory: `query($id: ID!) {
    Contributions(group_id: $id) {
      id cycle status amount due_date payment_method admin_override rejection_reason created_at is_adjustment adjusts_id member { id }
    }
  }`,
  MyBank: `query { MyProfile { bank_name account_number account_name } }`,
  SaveMyBank: `mutation($bank: String!, $number: String!, $name: String!) { SaveMyBank(bank_name: $bank, account_number: $number, account_name: $name) { bank_name account_number account_name } }`,
  ChangePassword: `mutation($input: ChangePasswordInput!) { ChangePassword(input: $input) }`,
  RequestPhoneChange: `mutation($phone: String!) { RequestPhoneChange(phone: $phone) { phone code expires_at bot_phone } }`,
  DisconnectWhatsapp: `mutation($group: ID!, $channel: String) { DisconnectWhatsapp(group_id: $group, channel: $channel) { id whatsapp_connected telegram_connected } }`,
  WhatsappBotNumber: `query { WhatsappBotNumber }`,
  PlatformAccess: `query { PlatformAccess }`,
  PlatformBotStatus: `query { PlatformBotStatus { reachable whatsapp number_hint bot paused restricted_until queued failed skipped sent_last_hour sent_last_day groups people alerts { at text } } }`,
  PlatformCircles: `query($search: String) { PlatformCircles(search: $search, first: 100) { total active whatsapp accounts circles { id name status currency contribution_amount frequency members waiting max_members current_cycle total_cycles whatsapp_connected telegram_connected admin_name created_at } } }`,
  PlatformHealth: `query { PlatformHealth { overall checked_at checks { name status detail ms } } }`,
  PlatformAccounts: `query($search: String) { PlatformAccounts(search: $search, first: 100) { total active admins via_whatsapp accounts { id name email_hint phone_hint circles is_circle_admin has_bank_account is_active created_at } } }`,
  PlatformAudit: `query($category: String) { PlatformAudit(category: $category, first: 100) { total entries { id at actor action summary ip } } }`,
  PlatformSwitches: `query { PlatformSwitches { key label description enabled reason changed_at changed_by } }`,
  SetPlatformSwitch: `mutation($key: String!, $enabled: Boolean!, $reason: String) { SetPlatformSwitch(key: $key, enabled: $enabled, reason: $reason) { key enabled reason changed_at changed_by } }`,
  PlatformChannels: `query { PlatformChannels { whatsapp_number_hint telegram_configured telegram_username telegram_set_at telegram_enabled bank_lookup_configured bank_lookup_set_at } }`,
  SetTelegramToken: `mutation($token: String!) { SetTelegramToken(token: $token) { telegram_configured telegram_username telegram_set_at telegram_enabled } }`,
  SetBankLookupKey: `mutation($key: String!) { SetBankLookupKey(key: $key) { bank_lookup_configured bank_lookup_set_at } }`,
  RemoveBankLookupKey: `mutation { RemoveBankLookupKey { bank_lookup_configured bank_lookup_set_at } }`,
  RemoveTelegramToken: `mutation { RemoveTelegramToken { telegram_configured telegram_username telegram_set_at telegram_enabled } }`,
  TelegramBotUsername: `query { TelegramBotUsername }`,
  PlatformBotQr: `query { PlatformBotQr { status image } }`,
  PlatformBotPairingCode: `mutation($phone: String!) { PlatformBotPairingCode(phone: $phone) { ok code reason } }`,
  PlatformBotAction: `mutation($action: String!) { PlatformBotAction(action: $action) { ok reason } }`,
  MessageMember: `mutation($group: ID!, $member: ID!, $text: String!) { MessageMember(group_id: $group, member_id: $member, text: $text) { ok reason } }`,
  InviteMembers: `mutation($input: InviteMembersInput!) { InviteMembers(input: $input) { id invitee_phone invitee_email status invite_code } }`,
  ApproveMember: `mutation($id: ID!) { ApproveMember(member_id: $id) { id status } }`,
  ActivateGroup: `mutation($id: ID!) { ActivateGroup(id: $id) { id status current_cycle total_cycles } }`,
  ConfirmContribution: `mutation($id: ID!, $notes: String) { ConfirmContribution(contribution_id: $id, notes: $notes) { id status admin_override } }`,
  RejectContribution: `mutation($id: ID!, $reason: String!) { RejectContribution(contribution_id: $id, reason: $reason) { id status } }`,
  RemindMember: `mutation($group: ID!, $member: ID!) { SendContributionReminder(group_id: $group, member_id: $member) { id } }`,
} as const;

export type OpName = keyof typeof OPERATIONS;
export const isOp = (n: unknown): n is OpName => typeof n === 'string' && Object.hasOwn(OPERATIONS, n);
