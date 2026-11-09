import type { Metadata } from 'next';
import { LegalPage, Section, Ul } from '@/components/legal-page';

export const metadata: Metadata = {
  title: 'Terms and Conditions · Fisusu',
  description: 'The rules for using Fisusu: what we do, what we do not do, and what we ask of you.',
};

export default function Terms() {
  return (
    <LegalPage
      title="Terms and Conditions"
      updated="9 November 2026"
      intro="Fisusu helps savings groups keep an honest record. These are the plain-language terms for using it. They are the terms for our pilot, and we will update them before a wider launch."
    >
      <Section n={1} title="Who we are">
        <p>Fisusu (“we”, “us”) runs the Fisusu website at fisusu.social, the group dashboard, and the Fisusu WhatsApp number. You can reach us at <a className="text-teal underline underline-offset-2" href="mailto:hello@fisusu.com">hello@fisusu.com</a>. By using Fisusu you agree to these terms. If you do not agree, please do not use it.</p>
      </Section>

      <Section n={2} title="What Fisusu is, and is not">
        <p>Fisusu is a record-keeping and reminder tool for savings circles (Esusu, Ajo, Adashe and similar groups). It records who is due to pay, who says they have paid, and who has confirmed receiving money. It sends reminders and answers questions.</p>
        <Ul>
          <li><strong>We are not a bank, a payment service or a lender.</strong> We do not hold, move, lend or guarantee anyone’s money.</li>
          <li>Members pay each other directly, by bank transfer or another way the group agrees. Fisusu only records it.</li>
          <li>Our records are a convenience for your group. They are not legal proof of a debt, and we do not decide disputes between members.</li>
        </Ul>
      </Section>

      <Section n={3} title="Using Fisusu">
        <Ul>
          <li>You must be at least 18 years old.</li>
          <li>Give us true information, and keep your phone and any password safe. What happens on your account or WhatsApp number is your responsibility.</li>
          <li>You choose to join. Nobody is added to a circle or messaged about money until they agree. You can send <strong>STOP</strong> to the Fisusu WhatsApp number at any time and we will stop messaging you.</li>
        </Ul>
      </Section>

      <Section n={4} title="Group admins">
        <p>If you run a circle, you are responsible for its rules and for treating members fairly. You agree to:</p>
        <Ul>
          <li>only add people who have agreed to join, and who know their details are used as described in our Privacy Policy;</li>
          <li>approve members, set the amount and schedule, and confirm payments honestly;</li>
          <li>use the admin override to confirm a payment only when it is true. Overrides are flagged, and the person receiving that round is told.</li>
        </Ul>
        <p>Once a circle has started, its amount and schedule cannot be changed without every member’s agreement.</p>
      </Section>

      <Section n={5} title="Paying each other">
        <Ul>
          <li>When you pay another member, check the account name before you send money. Fisusu does not verify bank account details.</li>
          <li>Only the person receiving a round can confirm they were paid (or a group admin acting as the named collector, or stepping in with a flagged override).</li>
          <li>Payments between members are between those members. We are not a party to them and are not responsible if money is sent to a wrong account, late, or not at all.</li>
        </Ul>
      </Section>

      <Section n={6} title="Using WhatsApp">
        <p>We talk to you through WhatsApp. WhatsApp is run by Meta, and its own terms apply to you. WhatsApp may limit or interrupt messaging, and we are not responsible when that happens. We use the Fisusu number to reply to people who write to it. Please do not use it to spam, harass, or send anything unlawful, and do not post bank details in a group chat.</p>
      </Section>

      <Section n={7} title="What you must not do">
        <Ul>
          <li>Use Fisusu for fraud, money laundering, or anything unlawful.</li>
          <li>Pretend to be someone else, or add people without their agreement.</li>
          <li>Try to break, overload or get around the security of Fisusu, or read other people’s information.</li>
        </Ul>
        <p>We may suspend or remove access if these terms are broken.</p>
      </Section>

      <Section n={8} title="Cost">
        <p>Fisusu is free during the pilot. After the pilot we expect to charge one simple subscription per group, and we will tell you before that starts. We will never take a cut of your contributions.</p>
      </Section>

      <Section n={9} title="Availability and changes">
        <p>Fisusu is a pilot. We work to keep it running and accurate, but it is provided “as is”, and it may change, pause or contain mistakes. We will tell you about significant changes. Please keep your own note of anything important to your group.</p>
      </Section>

      <Section n={10} title="Our responsibility">
        <p>To the extent the law allows, we are not responsible for losses that come from money moving between members, wrong or fraudulent account details, WhatsApp or internet outages, or decisions your group makes using our records. Nothing in these terms limits any responsibility that the law does not allow us to limit.</p>
      </Section>

      <Section n={11} title="Leaving">
        <p>You can stop using Fisusu at any time. Send STOP on WhatsApp, or email us to close your account and ask for your details to be deleted, as described in the Privacy Policy. We may keep payment records that other members of your circle rely on, without your contact details where we can.</p>
      </Section>

      <Section n={12} title="Changes to these terms">
        <p>We may update these terms. If a change matters, we will say so on this page and, where we can, message you. Using Fisusu after a change means you accept it.</p>
      </Section>

      <Section n={13} title="The law">
        <p>These terms are governed by the laws of the Federal Republic of Nigeria. If we cannot settle a disagreement by talking, it is for the Nigerian courts.</p>
      </Section>

      <Section n={14} title="Contact">
        <p>Questions about these terms: <a className="text-teal underline underline-offset-2" href="mailto:hello@fisusu.com">hello@fisusu.com</a>.</p>
      </Section>
    </LegalPage>
  );
}
