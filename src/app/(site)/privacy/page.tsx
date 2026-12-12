import { Alert } from '@/components/ui';
import { PageHero } from '@/components/site/PageHero';
export const metadata = { title: 'Privacy notice' };
export default function Privacy() {
  return (
    <><PageHero eyebrow="Your data" title="Privacy notice" />
    <div className="section !pt-6"><div className="container-page max-w-3xl space-y-4">
      <Alert tone="warning"><strong>Draft for legal review.</strong> This notice must be reviewed by the business&apos;s legal adviser against Uganda&apos;s Data Protection and Privacy Act, 2019 before launch. The consent version recorded at sign-up is {`"2026-01-draft"`}.</Alert>
      <h2 className="pt-4 display text-2xl">What we collect</h2>
      <p className="text-ink-muted">Account details (name, email, phone, date of birth, gender, location), your stated reason for seeking nutrition services, nutrition assessments (measurements, allergies, activity, goals, medical history you choose to share), uploaded documents, consultation records, payments and orders.</p>
      <h2 className="pt-4 display text-2xl">How we use it</h2>
      <p className="text-ink-muted">To provide consultations, meal plans and reports, take payments, deliver orders, send notifications and reminders, and operate and secure the service.</p>
      <h2 className="pt-4 display text-2xl">Who can see it</h2>
      <p className="text-ink-muted">Only you, your assigned nutritionist and authorised Diet Aid administrators. Access to sensitive records is restricted by role and recorded in audit logs. Your nutritionist&apos;s private consultation notes are never shown to you or other customers.</p>
      <h2 className="pt-4 display text-2xl">Your rights</h2>
      <p className="text-ink-muted">You may request access to, correction of, or deletion of your personal data. Contact us using the details on the Contact page.</p>
    </div></div></>
  );
}
