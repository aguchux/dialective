import Link from 'next/link';
import { Breadcrumbs } from '@/components/Breadcrumbs';
import { LandingFooter } from '@/components/landing/LandingFooter';
import { LandingHeader } from '@/components/landing/LandingHeader';
import { ParallaxTopBackground } from '@/components/ParallaxTopBackground';

// Public account-deletion page, linked from the Google Play and App Store
// listings (store requirement). What it promises must stay true of
// AuthService.deleteUser (services/api/src/auth/auth.service.ts): the user row
// and everything that cascades from it is deleted, recording audio is purged
// from storage, and recording rows survive unlinked (onDelete: SetNull).
export const metadata = {
  title: 'Delete your account',
  description:
    'How to delete your Dialect Library account and what happens to your data when you do.',
};

const LAST_UPDATED = 'December 13, 2026';
const EMAIL = 'hello@dialectlibrary.com';
const MAILTO = `mailto:${EMAIL}?subject=${encodeURIComponent('Delete my account')}`;

export default function AccountDeletionPage() {
  return (
    <main className="relative isolate min-h-screen overflow-hidden bg-white text-[#050505]">
      <ParallaxTopBackground />
      <LandingHeader />
      <div className="relative z-10 mx-auto grid max-w-3xl gap-6 px-4 py-6 md:px-8">
        <Breadcrumbs items={[{ label: 'Delete your account' }]} />
        <section className="grid gap-3 rounded-lg border border-line bg-surface p-5">
          <p className="text-sm font-extrabold uppercase text-accent">Your data</p>
          <h1 className="text-4xl font-black leading-tight">Delete your Dialect Library account</h1>
          <p className="max-w-2xl leading-relaxed text-muted">
            This page explains how to delete your account in the Dialect Library app or on the web,
            and what happens to your data. Dialect Library is a subsidiary of De-Golojan
            Technologies Ltd. Last updated {LAST_UPDATED}.
          </p>
        </section>

        <article className="grid gap-6 leading-relaxed text-[rgba(5,5,5,0.78)]">
          <section className="grid gap-2">
            <h2 className="text-xl font-black text-[#050505]">Before you start</h2>
            <p>
              Withdraw any Dial (DL) left in your wallet first. Deleting your account deletes your
              wallet, and a balance that has not been withdrawn cannot be paid out afterwards.
            </p>
          </section>

          <section className="grid gap-2">
            <h2 className="text-xl font-black text-[#050505]">How to ask for deletion</h2>
            <p>Use either of these. Each one is a request to delete your account.</p>
            <ol className="ml-5 list-decimal grid gap-1.5">
              <li>
                <span className="font-bold text-[#050505]">In the app:</span> open Profile, then
                Security, then Close account, and confirm with the code we send you. You are signed
                out on every device straight away.
              </li>
              <li>
                <span className="font-bold text-[#050505]">By email:</span> write to{' '}
                <a className="font-bold text-accent underline" href={MAILTO}>
                  {EMAIL}
                </a>{' '}
                from the email address on your account, with the subject &ldquo;Delete my
                account&rdquo;. We may ask you to confirm the request before we act on it.
              </li>
            </ol>
            <p>
              We delete the account within 30 days of your request and email you when it is done.
              Deletion is permanent and cannot be undone. You can sign up again later with the same
              email address, but nothing from the old account comes back.
            </p>
          </section>

          <section className="grid gap-2">
            <h2 className="text-xl font-black text-[#050505]">What we delete</h2>
            <ul className="ml-5 list-disc grid gap-1.5">
              <li>
                Your account, sign-in details and profile, including your photo and phone number.
              </li>
              <li>
                Your wallet, its balance and its transaction history, deposits and withdrawals.
              </li>
              <li>Your saved payout accounts.</li>
              <li>Your identity verification records.</li>
              <li>Your contributor licence (VDCL) and its certificates.</li>
              <li>The audio of every recording you made, from our storage.</li>
              <li>Your notifications, devices and sessions.</li>
            </ul>
          </section>

          <section className="grid gap-2">
            <h2 className="text-xl font-black text-[#050505]">What we keep</h2>
            <ul className="ml-5 list-disc grid gap-1.5">
              <li>
                <span className="font-bold text-[#050505]">
                  Text and scores, without your name.
                </span>{' '}
                The written text and quality scores of your recordings stay in our dataset, no
                longer linked to you or to any account. The audio itself is deleted.
              </li>
              <li>
                <span className="font-bold text-[#050505]">Recordings already licensed.</span>{' '}
                Deleting your account ends your contributor licence for all future use. As the
                licence says, it cannot recall recordings already delivered to an organisation or a
                model already trained with them. Your identity is never disclosed to those
                organisations.
              </li>
              <li>
                <span className="font-bold text-[#050505]">Records held by payment partners.</span>{' '}
                Payment and payout providers keep their own records of transactions they processed,
                under their own policies and the law.
              </li>
            </ul>
          </section>

          <section className="grid gap-2">
            <h2 className="text-xl font-black text-[#050505]">Questions</h2>
            <p>
              Email{' '}
              <a className="font-bold text-accent underline" href={`mailto:${EMAIL}`}>
                {EMAIL}
              </a>
              . See also our{' '}
              <Link className="font-bold text-accent underline" href="/privacy">
                Privacy Policy
              </Link>
              .
            </p>
          </section>
        </article>
      </div>
      <div className="relative z-10">
        <LandingFooter />
      </div>
    </main>
  );
}
