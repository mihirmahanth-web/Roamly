import Link from "next/link";
import { Compass } from "lucide-react";

export function Footer() {
  return (
    <footer className="border-t border-line bg-canvas py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-2 text-ink font-semibold text-sm">
          <span className="w-6 h-6 rounded-full bg-accent text-white flex items-center justify-center">
            <Compass size={13} />
          </span>
          <span>Roamly</span>
        </Link>

        <div className="flex flex-wrap items-center justify-center gap-6 text-xs text-ink-secondary">
          <Link href="/trips/new" className="hover:text-ink transition-colors">
            Plan a trip
          </Link>
          <Link href="/dashboard" className="hover:text-ink transition-colors">
            My trips
          </Link>
          <Link href="/login" className="hover:text-ink transition-colors">
            Sign in
          </Link>
          <Link href="/signup" className="hover:text-ink transition-colors">
            Create account
          </Link>
        </div>

        <p className="text-xs text-ink-muted">
          © {new Date().getFullYear()} Roamly
        </p>
      </div>
    </footer>
  );
}
