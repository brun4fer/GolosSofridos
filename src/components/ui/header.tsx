import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, LogOut } from "lucide-react";
import { logoutAction } from "@/actions/auth";
import { LanguageSelector } from "@/components/ui/language-selector";

const PORTAL_URL = "https://ap-football-portal.vercel.app";

type HeaderProps = { user: { username: string; workspaceName: string } };

export function Header({ user }: HeaderProps) {
  return (
    <header className="app-header sticky top-0 z-20 border-b border-border/60 bg-[#0a0f1a]/80 backdrop-blur-xl">
      <div className="mx-auto flex max-w-[1400px] items-center justify-between px-4 py-4">
        <div className="flex shrink-0 items-center gap-2">
          <Image
            src="/icon-192.png"
            alt="AP - Goals Conceded"
            width={36}
            height={36}
            className="h-9 w-9 rounded-xl shadow-lg shadow-emerald-500/30"
            priority
          />
          <div className="whitespace-nowrap text-sm font-semibold tracking-tight md:text-lg">AP - Goals Conceded</div>
        </div>
        <nav className="flex items-center gap-1 text-xs font-medium xl:text-sm">
          <a href={PORTAL_URL} target="_blank" rel="noreferrer" className="inline-flex h-9 items-center gap-2 rounded-lg px-2 text-xs text-emerald-300 transition hover:bg-white/5 hover:text-emerald-100" title="Abrir o All-in-One Football Ecosystem fora desta aplicação"><ArrowLeft className="h-4 w-4" /><span className="hidden 2xl:inline">All-in-One</span></a>
          <Link href="/manage/config" className="whitespace-nowrap rounded-lg px-2 py-2 text-muted-foreground hover:bg-white/5 hover:text-foreground">
            Settings
          </Link>
          <Link href="/manage/teams" className="whitespace-nowrap rounded-lg px-2 py-2 text-muted-foreground hover:bg-white/5 hover:text-foreground">
            Teams
          </Link>
          <Link href="/manage/players" className="whitespace-nowrap rounded-lg px-2 py-2 text-muted-foreground hover:bg-white/5 hover:text-foreground">
            Players
          </Link>
          <Link href="/goals" className="whitespace-nowrap rounded-lg px-2 py-2 text-muted-foreground hover:bg-white/5 hover:text-foreground">
            Registar Golo Sofrido
          </Link>
          <Link href="/teams" className="whitespace-nowrap rounded-lg px-2 py-2 text-muted-foreground hover:bg-white/5 hover:text-foreground">
            Statistics
          </Link>
          <Link href="/reports" className="whitespace-nowrap rounded-lg px-2 py-2 text-muted-foreground hover:bg-white/5 hover:text-foreground">
            Reports
          </Link>
          <Link href="/rankings" className="whitespace-nowrap rounded-lg px-2 py-2 text-muted-foreground hover:bg-white/5 hover:text-foreground">
            Rankings
          </Link>
          <LanguageSelector />
          <Link href="/account" className="ml-2 rounded-lg border border-border/70 px-3 py-1.5 text-right leading-tight hover:bg-white/5">
            <span className="block text-xs font-semibold text-foreground">{user.username}</span>
            <span className="block text-[10px] text-muted-foreground">{user.workspaceName}</span>
          </Link>
          <form action={logoutAction}>
            <button type="submit" className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border/70 text-muted-foreground hover:bg-white/5 hover:text-foreground" aria-label="Sign out" title="Sign out">
              <LogOut className="h-4 w-4" />
            </button>
          </form>
        </nav>
      </div>
    </header>
  );
}
