import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { registerAction } from "@/actions/auth";
import { getCurrentUserSafely } from "@/lib/auth";
import { LanguageSelector } from "@/components/ui/language-selector";

const errorMessages: Record<string, string> = {
  workspace: "Enter a workspace or club name containing 2 to 120 characters.",
  username: "The username must contain 3 to 40 letters, numbers or . _ -",
  password: "Use at least 10 characters and make sure both passwords match.",
  taken: "That username is already registered.",
  database: "The database is temporarily unavailable. Please try again."
};

export const dynamic = "force-dynamic";

export default async function RegisterPage({ searchParams }: { searchParams: { error?: string } }) {
  if (await getCurrentUserSafely()) redirect("/");
  return (
    <main className="relative grid min-h-screen place-items-center px-4 py-10">
      <div className="absolute right-4 top-4"><LanguageSelector /></div>
      <form action={registerAction} className="glass w-full max-w-md space-y-5 rounded-2xl p-7">
        <div className="flex items-center gap-3">
          <Image src="/icon-192.png" alt="" width={48} height={48} className="rounded-xl" priority />
          <div><p className="text-xs uppercase tracking-[0.22em] text-emerald-300">AP Football</p><h1 className="text-xl font-semibold">Create account</h1></div>
        </div>
        <div>
          <h2 className="text-2xl font-semibold">Your private workspace</h2>
          <p className="mt-1 text-sm text-muted-foreground">Registration creates an empty workspace that only this account can access.</p>
        </div>
        {searchParams.error && <p className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-200">{errorMessages[searchParams.error] ?? "The account could not be created."}</p>}
        <label className="block space-y-1.5 text-sm"><span>Workspace or club name</span><input name="workspaceName" minLength={2} maxLength={120} required autoFocus className="h-11 w-full rounded-lg border border-input bg-background/80 px-3" /></label>
        <label className="block space-y-1.5 text-sm"><span>Username</span><input name="username" autoComplete="username" minLength={3} maxLength={40} required className="h-11 w-full rounded-lg border border-input bg-background/80 px-3" /></label>
        <label className="block space-y-1.5 text-sm"><span>Password</span><input name="password" type="password" autoComplete="new-password" minLength={10} maxLength={256} required className="h-11 w-full rounded-lg border border-input bg-background/80 px-3" /></label>
        <label className="block space-y-1.5 text-sm"><span>Confirm password</span><input name="confirmPassword" type="password" autoComplete="new-password" minLength={10} maxLength={256} required className="h-11 w-full rounded-lg border border-input bg-background/80 px-3" /></label>
        <button className="h-11 w-full rounded-lg bg-primary px-4 font-semibold text-primary-foreground hover:bg-primary/90">Create private workspace</button>
        <p className="text-center text-sm text-muted-foreground">Already registered? <Link href="/login" className="font-semibold text-emerald-300 hover:text-emerald-200">Sign in</Link></p>
      </form>
    </main>
  );
}
