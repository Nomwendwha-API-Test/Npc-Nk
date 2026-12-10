import { Link, useLocation } from "wouter";
import { Terminal, LayoutDashboard, Server, ShieldAlert, ShieldCheck, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { ReactNode } from "react";
import { RainSoundToggle } from "@/components/layout/RainSoundToggle";

export function AppLayout({ children }: { children: ReactNode }) {
  const [location] = useLocation();

  const links = [
    { href: "/", label: "Dashboard", icon: LayoutDashboard },
    { href: "/commands", label: "Commands", icon: Terminal },
    { href: "/guilds", label: "Guilds", icon: Server },
    { href: "/whitelist", label: "Whitelist", icon: ShieldCheck },
    { href: "/trash", label: "Lixeira", icon: Trash2 },
  ];

  return (
    <div className="nk-shell flex h-screen w-full overflow-hidden text-foreground">
      <div className="nk-rain-layer" aria-hidden="true" />
      {/* Sidebar */}
      <aside className="nk-sidebar w-64 flex flex-col border-r border-border shrink-0">
        <div className="flex items-center gap-3 px-6 h-16 border-b border-sidebar-border shrink-0">
          <div className="nk-brand-mark w-8 h-8 rounded-lg flex items-center justify-center text-white shadow-[0_0_20px_rgba(62,220,255,0.35)]">
            <ShieldAlert size={18} strokeWidth={2.5} />
          </div>
          <span className="nk-brand-name font-black tracking-tight text-lg">NK NPC</span>
        </div>

        <nav className="nk-navigation flex-1 px-4 py-6 space-y-1 overflow-y-auto">
          <div className="text-xs font-semibold text-sidebar-foreground/50 tracking-[0.22em] uppercase mb-3 px-2">Navigation</div>
          {links.map((link) => {
            const Icon = link.icon;
            const active = location === link.href;
            return (
              <Link key={link.href} href={link.href} className="block">
                <div
                  className={cn(
                    "flex items-center gap-3 px-3 py-2 rounded-md transition-all font-medium text-sm",
                    active
                      ? "bg-primary/10 text-primary"
                      : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
                  )}
                >
                  <Icon size={18} className={cn(active ? "text-primary" : "text-sidebar-foreground/50")} />
                  {link.label}
                </div>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-sidebar-border shrink-0 space-y-3">
          <RainSoundToggle />
          <div className="text-xs text-muted-foreground font-mono flex items-center gap-2 px-2">
            <div className="w-2 h-2 rounded-full bg-cyan-300 animate-pulse shadow-[0_0_10px_rgba(103,232,249,0.8)]" />
            System Online
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="nk-main flex-1 flex flex-col min-w-0 overflow-y-auto">
        <div className="flex-1 p-8 max-w-7xl mx-auto w-full">
          {children}
        </div>
      </main>
    </div>
  );
}
