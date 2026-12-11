import { Logo } from "@/components/Logo";
import { GoogleButton } from "./GoogleButton";

export const metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <main className="min-h-dvh grid place-items-center px-5 py-10 bg-bg">
      <div className="w-full max-w-sm">
        <div className="mb-8"><Logo size={34} /></div>
        <h1 className="display text-[34px] leading-[1.05] font-semibold">Plan the week.<br />Approve it once.</h1>
        <p className="mt-3 text-muted text-[15px] leading-relaxed">
          The team&apos;s home for every Speaker Island post, from the first teaser to the results report.
        </p>
        <div className="mt-8"><GoogleButton /></div>
        {error && (
          <p role="alert" className="mt-4 rounded-xl bg-hot-soft text-hot px-4 py-3 text-sm">
            Sign-in didn&apos;t finish. Try again, or ask Jared to check your email is on the team list.
          </p>
        )}
        <p className="mt-10 text-xs text-muted">Internal tool. Only emails on the team list can get in.</p>
      </div>
    </main>
  );
}
