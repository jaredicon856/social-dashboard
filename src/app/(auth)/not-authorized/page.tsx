import { Logo } from "@/components/Logo";
import Link from "next/link";

export const metadata = { title: "No access" };

export default function NotAuthorized() {
  return (
    <main className="min-h-dvh grid place-items-center px-5 bg-bg">
      <div className="w-full max-w-sm">
        <Logo height={72} />
        <h1 className="display text-3xl font-semibold mt-8">That email isn&apos;t on the team list.</h1>
        <p className="mt-3 text-muted">Ask Jared to add the Google account you signed in with, then try again.</p>
        <Link href="/login" className="mt-6 inline-flex h-12 items-center rounded-2xl bg-ink px-6 text-white font-semibold">Back to sign in</Link>
      </div>
    </main>
  );
}
