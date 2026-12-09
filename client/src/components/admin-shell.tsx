'use client';

import { usePathname } from 'next/navigation';
import { AppSidebar } from "@/components/app-sidebar";
import { CopilotDrawer } from "@/components/chat/CopilotDrawer";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { Menu } from "lucide-react";
import { AuthGate } from "@/components/auth/AuthGate";
import { useSession } from "@/components/providers/SessionProvider";
import { canAccessAdminRoute } from "@/lib/access";

export function AdminShell({ children }: { children: React.ReactNode }) {
    const pathname = usePathname();
    const { user } = useSession();
    const isLoginPage = pathname === '/admin/login';
    const canUseCopilot = canAccessAdminRoute(user?.role, '/admin/dashboard');

    if (isLoginPage) {
        return <>{children}</>;
    }

    return (
        <AuthGate loginPath="/admin/login" adminOnly>
        <div className="admin-scope flex min-h-screen bg-zinc-50">
            {/* Desktop Sidebar */}
            <AppSidebar />

            {/* Mobile Sidebar - Accessible via Header Toggle */}
            <main className="flex-1 lg:ml-64 min-w-0 bg-zinc-50 min-h-screen flex flex-col">
                <div className="flex h-16 shrink-0 items-center px-4 lg:px-6 bg-white/80 backdrop-blur border-b border-zinc-200">
                    {/* Hamburger for Mobile */}
                    <div className="lg:hidden">
                        <Sheet>
                            <SheetTrigger asChild>
                                <Button variant="outline" size="icon" className="rounded-lg border-zinc-200 shadow-sm hover:bg-zinc-50 transition-colors duration-150">
                                    <Menu className="h-6 w-6" />
                                </Button>
                            </SheetTrigger>
                            <SheetContent side="left" className="p-0 w-64 border-r border-zinc-200">
                                <AppSidebar className="!flex w-full !relative" />
                            </SheetContent>
                        </Sheet>
                    </div>

                    <div className="ml-auto flex items-center gap-2">
                        <span className="hidden md:inline-flex items-center gap-2 text-sm text-zinc-500">
                            <span className="relative flex h-2 w-2">
                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                            </span>
                            Secure Connection Established
                        </span>
                        {canUseCopilot && <CopilotDrawer />}
                    </div>
                </div>
                <div className="admin-enter p-4 lg:p-8 flex-1">
                    {children}
                </div>
            </main>
        </div>
        </AuthGate>
    );
}
