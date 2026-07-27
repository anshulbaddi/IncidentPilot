import { auth } from "@clerk/nextjs/server";
import { UserButton } from "@clerk/nextjs";
import { redirect } from "next/navigation";
import Link from "next/link";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { userId } = await auth();
  if (!userId) redirect("/sign-in");

  return (
    <div className="min-h-screen bg-gray-950 text-gray-100">
      <nav className="border-b border-gray-800 px-6 py-4 flex items-center justify-between">
        <Link href="/dashboard" className="flex items-center gap-2">
          <span className="text-red-500 font-bold text-lg">●</span>
          <span className="font-semibold tracking-tight">IncidentPilot</span>
        </Link>
        <div className="flex items-center gap-6 text-sm text-gray-400">
          <Link href="/dashboard" className="hover:text-white transition-colors">Incidents</Link>
          <Link href="/dashboard/runbooks" className="hover:text-white transition-colors">Runbooks</Link>
          <Link href="/dashboard/metrics" className="hover:text-white transition-colors">Metrics</Link>
          <UserButton afterSignOutUrl="/sign-in" appearance={{ variables: { colorPrimary: "#dc2626" } }} />
        </div>
      </nav>
      <main className="max-w-6xl mx-auto px-6 py-8">{children}</main>
    </div>
  );
}
