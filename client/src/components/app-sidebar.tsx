'use client';

import { useId } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { LayoutDashboard, Users, MessageSquare, Briefcase, FileText, Settings, KeySquare, LogOut, Globe, Activity, Megaphone } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import api from "@/lib/axios";
import { toast } from "sonner";
import { useSession } from "@/components/providers/SessionProvider";
import { filterAdminNavigation } from "@/lib/access";

const navigation = [
    { name: 'Dashboard', href: '/admin/dashboard', icon: LayoutDashboard },
    { name: 'Orders', href: '/admin/orders', icon: Briefcase },
    { name: 'Leads', href: '/admin/leads', icon: Users },
    { name: 'Projects', href: '/admin/projects', icon: KeySquare },
    { name: 'Hosting', href: '/admin/hosting', icon: Globe },
    { name: 'Packages', href: '/admin/packages', icon: MessageSquare },
    { name: 'Articles', href: '/admin/articles', icon: FileText },
    { name: 'Promos', href: '/admin/promos', icon: Megaphone },
    { name: 'Clients', href: '/admin/clients', icon: Users },
    { name: 'Requests', href: '/admin/requests', icon: MessageSquare },
    { name: 'Settings', href: '/admin/settings', icon: Settings },
    { name: 'Telemetry', href: '/admin/telemetry', icon: Activity },
];

export function AppSidebar({ className }: { className?: string }) {
    const pathname = usePathname();
    const { user } = useSession();
    const reduceMotion = useReducedMotion();
    // Per-instance id: desktop + mobile sheet sidebars can both be mounted.
    const activeLayoutId = `admin-nav-active-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
    const visibleNavigation = filterAdminNavigation(user?.role, navigation);

    const handleLogout = async () => {
        try {
            await api.post('/auth/logout');
            toast.info('Logged out seamlessly.');
        } catch {
            toast.error('Logout failed.');
        } finally {
            try {
                window.sessionStorage.removeItem('dfd_session_user');
            } catch {
                /* ignore */
            }
            // Full reload so no stale client-side session state survives logout.
            // eslint-disable-next-line @next/next/no-location-assign-relative-destination
            window.location.assign('/admin/login');
        }
    };

    return (
        <aside className={`w-64 border-r border-zinc-200 bg-white h-screen flex flex-col fixed inset-y-0 left-0 z-50 hidden lg:flex ${className}`}>
            {/* Header */}
            <div className="h-16 flex items-center px-4 border-b border-zinc-200 shrink-0">
                <h2 className="text-base font-semibold tracking-tight text-zinc-900">DFD Admin</h2>
            </div>

            {/* Navigation Links */}
            <div className="admin-nav-scroll flex-1 overflow-y-auto py-4">
                <div className="px-4 mb-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">Navigation</p>
                </div>
                <nav className="flex flex-col gap-1 px-2">
                    {visibleNavigation.map((item) => {
                        const isActive = pathname.startsWith(item.href);
                        return (
                            <Link
                                key={item.name}
                                href={item.href}
                                className={`relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors duration-150 ${isActive
                                    ? 'text-white'
                                    : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-900'
                                    }`}
                            >
                                {isActive && (reduceMotion ? (
                                    <span aria-hidden="true" className="absolute inset-0 rounded-lg bg-zinc-900 shadow-sm" />
                                ) : (
                                    <motion.span
                                        aria-hidden="true"
                                        layoutId={activeLayoutId}
                                        className="absolute inset-0 rounded-lg bg-zinc-900 shadow-sm"
                                        transition={{ duration: 0.2, ease: "easeOut" }}
                                    />
                                ))}
                                <item.icon className="relative z-10 w-5 h-5 shrink-0" />
                                <span className="relative z-10">{item.name}</span>
                            </Link>
                        );
                    })}
                </nav>
            </div>

            {/* Footer / Logout */}
            <div className="p-4 border-t border-zinc-200 shrink-0">
                <button
                    onClick={handleLogout}
                    className="flex items-center gap-3 px-3 py-2 w-full text-left text-sm font-medium text-rose-600 rounded-lg hover:bg-rose-50 transition-colors duration-150"
                >
                    <LogOut className="w-5 h-5 shrink-0" />
                    <span>Terminate Session</span>
                </button>
            </div>
        </aside>
    );
}
