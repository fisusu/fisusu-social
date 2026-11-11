import type { Metadata } from 'next';
import { LegalPage, Section, Ul } from '@/components/legal-page';

export const metadata: Metadata = {
  title: 'Privacy Policy · Fisusu',
  description: 'What information Fisusu collects, why, who sees it, how long we keep it, and your rights.',
};

const mail = <a className="text-teal underline underline-offset-2" href="mailto:hello@fisusu.com">hello@fisusu.com</a>;

export default function Privacy() {
  return (
    <LegalPage
      title="Privacy Policy"
      updated="11 November 2026"
      intro="Fisusu holds information about people and their savings groups, so we want to be clear about what we collect, why, who can see it, and what you can do about it. We aim to follow the Nigeria Data Protection Act 2023."
    >
      <Section n={1} title="Who is responsible">
        <p>Fisusu is responsible for the information described here. Contact us at {mail} for anything about your information.</p>
      </Section>

      <Section n={2} title="What we collect">
        <p><strong>What you give us</strong></p>
        <Ul>
          <li>Your name and WhatsApp phone number, and your email if you run a group or sign in on the dashboard.</li>
          <li>Details of your circle: its name, amount, schedule, members and the order of turns.</li>
          <li>Payment records: amounts, dates, who says they paid, who confirmed, and the method.</li>
          <li>Your bank name, account number and account name, <strong>only if you choose to add them</strong>, so the person who has to pay you can see where to send money.</li>
          <li>The messages you send to the Fisusu WhatsApp number, such as PAID, BALANCE or BANK.</li>
          <li>A screenshot of a transfer, <strong>only if you send one</strong> as proof of a payment. It is deleted when your circle’s next round starts.</li>
          <li>If you run a circle, a password for the dashboard. We store it in a scrambled (hashed) form and cannot read it.</li>
        </Ul>
        <p><strong>What we collect automatically</strong></p>
        <Ul>
          <li>Your WhatsApp identifier and the display name WhatsApp shows, which we use to know who is writing.</li>
          <li>Technical logs for security: IP address, time, and the browser or device used on our website and dashboard.</li>
        </Ul>
        <p><strong>What we do not collect</strong></p>
        <Ul>
          <li>Your card details. Fisusu does not take payments.</li>
          <li>Your other WhatsApp chats. We only act in a WhatsApp group that its admin has connected to Fisusu. Messages in any other group are ignored, and we do not store who wrote them.</li>
        </Ul>
      </Section>

      <Section n={3} title="Why we use it">
        <Ul>
          <li>To run your circle: keep the record, answer questions, and send reminders you have agreed to.</li>
          <li>To keep Fisusu safe: prevent fraud and misuse, and keep an audit trail of sensitive actions.</li>
          <li>To meet legal obligations.</li>
        </Ul>
        <p>Our grounds are your consent (for example, agreeing to be messaged, or adding your bank details), our need to provide the service you asked for, our legitimate interest in keeping it secure, and legal duties. You can withdraw consent at any time, as set out below.</p>
      </Section>

      <Section n={4} title="Who can see what">
        <Ul>
          <li><strong>Your circle admin</strong> can see your name, your phone number, your payment status, and whether you have added a bank account. They cannot see your bank account number.</li>
          <li><strong>Other members</strong> in your circle see your name. The member who has to pay you in a given round is shown your bank details, and only for that round.</li>
          <li><strong>Proof of payment.</strong> A screenshot you send as proof can be opened by the person you paid and by your circle admin, until the next round starts. If you post it in your circle’s group chat, everyone in that chat sees it.</li>
          <li><strong>Your circle’s group chat.</strong> When you say PAID or RECEIVED in the group, Fisusu answers there, so everyone in the group sees who has paid. What you owe and your bank details are only ever sent privately.</li>
          <li><strong>Paystack</strong>, a payment company, is asked which bank an account number belongs to and the name on it when you add a bank account, so you can confirm it is yours. We send it the account number only.</li>
          <li><strong>Our team</strong> is limited to the platform owner, who sees masked contact details and no bank details. Everything sensitive that the owner does is recorded in an audit log.</li>
          <li>We do not sell your information, and we do not use it for advertising.</li>
        </Ul>
      </Section>

      <Section n={5} title="Who else handles it">
        <Ul>
          <li><strong>WhatsApp (Meta)</strong> carries your messages to us. Its own privacy policy applies to what it handles.</li>
          <li><strong>Google Cloud</strong> hosts our systems, in its Belgium (europe-west1) region.</li>
        </Ul>
        <p>This means your information is processed outside Nigeria. We choose providers that protect it, and we do not share it with anyone else unless the law requires it.</p>
      </Section>

      <Section n={6} title="How long we keep it">
        <Ul>
          <li>Your account and circle information: while your account is active.</li>
          <li>Your bank details: until you change them or ask us to delete them.</li>
          <li>Messages the bot sends, and the technical records it uses to avoid answering twice: about 14 days, then deleted.</li>
          <li>The audit log: kept for security. It holds no passwords, bank numbers or message text.</li>
          <li>After you leave: we delete or anonymise your personal details on request. Payment records that other members of your circle rely on (amounts and dates) may be kept without your contact details.</li>
        </Ul>
      </Section>

      <Section n={7} title="How we protect it">
        <Ul>
          <li>Our website and dashboard use encrypted connections (HTTPS).</li>
          <li>Our internal systems sit on a private network, and only the website is reachable from the internet.</li>
          <li>Passwords are stored in a hashed form, never as plain text.</li>
          <li>Bank account numbers are readable only by their owner and, for one round at a time, by the member who needs to pay them.</li>
        </Ul>
        <p>No system is perfectly secure. If something goes wrong that affects you, we will tell you and the authorities as the law requires.</p>
      </Section>

      <Section n={8} title="Your rights">
        <p>You can ask us to:</p>
        <Ul>
          <li>show you the information we hold about you;</li>
          <li>correct anything that is wrong;</li>
          <li>delete your information, or restrict how we use it;</li>
          <li>stop messaging you (send <strong>STOP</strong> on WhatsApp at any time) or withdraw any other consent;</li>
          <li>give you a copy of your information.</li>
        </Ul>
        <p>Email {mail} and we will reply within 30 days. If you are not happy with our answer, you can complain to the Nigeria Data Protection Commission.</p>
      </Section>

      <Section n={9} title="Children">
        <p>Fisusu is for people aged 18 and over. We do not knowingly collect information from children. If you think a child has given us information, tell us and we will delete it.</p>
      </Section>

      <Section n={10} title="Changes">
        <p>We may update this policy. If a change matters, we will say so on this page and, where we can, message you.</p>
      </Section>

      <Section n={11} title="Contact">
        <p>Questions, requests or complaints about your information: {mail}.</p>
      </Section>
    </LegalPage>
  );
}
