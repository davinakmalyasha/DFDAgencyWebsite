'use client';

import { useEffect, useState } from 'react';
import api from '@/lib/axios';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, PieChart, Pie, Cell, BarChart, Bar } from 'recharts';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import Link from 'next/link';
import { Briefcase, FileText, KeySquare, Users, TrendingUp, Filter, Server } from 'lucide-react';
import { toast } from 'sonner';

interface DashboardStats {
    summary: {
        totalLeads: number;
        activeProjects: number;
        totalOrders: number;
        totalArticles: number;
    };
    charts: {
        leadFunnel: { name: string; value: number; fill: string }[];
        monthlyVolume: { month: string; orders: number }[];
        hostingPipeline: { status: string; count: number }[];
    };
}

export default function DashboardPage() {
    const [data, setData] = useState<DashboardStats | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        async function fetchAnalytics() {
            try {
                const res = await api.get('/dashboard');
                if (res.data.success) {
                    setData(res.data.data);
                }
            } catch {
                toast.error('Failed to load dashboard analytics');
            } finally {
                setLoading(false);
            }
        }

        fetchAnalytics();
    }, []);

    if (loading) {
        return <div className="p-12 text-center text-sm text-zinc-500">INITIALIZING INTELLIGENCE HUB...</div>;
    }

    if (!data) return null;

    const summaryCards = [
        { label: 'Total Leads', value: data.summary.totalLeads, icon: Users, href: '/admin/leads' },
        { label: 'Active Projects', value: data.summary.activeProjects, icon: KeySquare, href: '/admin/projects' },
        { label: 'Total Orders', value: data.summary.totalOrders, icon: Briefcase, href: '/admin/orders' },
        { label: 'Published Articles', value: data.summary.totalArticles, icon: FileText, href: '/admin/articles' },
    ];

    const COLORS = ['#10b981', '#f59e0b', '#ef4444', '#6b7280']; // For Hosting Pie

    return (
        <div className="space-y-6 max-w-[1600px] mx-auto pb-10">
            {/* Header */}
            <div>
                <h1 className="text-3xl font-semibold tracking-tight text-zinc-900 flex items-center gap-2">
                    <TrendingUp className="w-8 h-8" /> COMMAND CENTER
                </h1>
                <p className="text-sm text-zinc-500">Advanced operations analytics and agency growth tracking.</p>
            </div>

            {/* Top Summary Cards */}
            <div className="admin-stagger grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                {summaryCards.map((stat, i) => {
                    const Icon = stat.icon;
                    return (
                        <Link
                            key={i}
                            href={stat.href}
                            className="bg-white border border-zinc-200 rounded-2xl shadow-[0_1px_2px_rgba(16,24,40,0.05)] p-6 hover:bg-zinc-50 transition duration-150 flex flex-col justify-between cursor-pointer motion-safe:hover:-translate-y-0.5 hover:shadow-md"
                        >
                            <div className="flex items-center justify-between mb-4">
                                <h3 className="text-sm font-medium text-zinc-500">{stat.label}</h3>
                                <Icon className="w-5 h-5 text-zinc-400" />
                            </div>
                            <div className="text-4xl font-semibold tracking-tight text-zinc-900">{stat.value}</div>
                        </Link>
                    );
                })}
            </div>

            {/* Charts Row 1 */}
            <div className="admin-stagger grid gap-6 md:grid-cols-2 lg:grid-cols-3 pt-4">

                {/* Monthly Revenue / Volume */}
                <Card className="lg:col-span-2 bg-white border border-zinc-200 rounded-2xl shadow-[0_1px_2px_rgba(16,24,40,0.05)]">
                    <CardHeader className="border-b border-zinc-200">
                        <CardTitle className="font-semibold tracking-tight text-zinc-900">Order Volume Pipeline</CardTitle>
                        <CardDescription className="text-sm text-zinc-500">Last 6 Months Trajectory</CardDescription>
                    </CardHeader>
                    <CardContent className="pt-6">
                        <div className="h-[350px] w-full">
                            <ResponsiveContainer width="100%" height="100%">
                                <AreaChart data={data.charts.monthlyVolume} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                                    <defs>
                                        <linearGradient id="colorOrders" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#000000" stopOpacity={0.8} />
                                            <stop offset="95%" stopColor="#000000" stopOpacity={0} />
                                        </linearGradient>
                                    </defs>
                                    <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fontSize: 12, fontWeight: 700 }} />
                                    <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 12, fontWeight: 700 }} />
                                    <CartesianGrid vertical={false} strokeDasharray="3 3" opacity={0.3} />
                                    <RechartsTooltip
                                        contentStyle={{ border: '1px solid #e4e4e7', borderRadius: 12, boxShadow: '0 4px 16px rgba(16,24,40,0.08)', fontWeight: 500 }}
                                        itemStyle={{ color: '#000' }}
                                    />
                                    <Area type="monotone" dataKey="orders" stroke="#000" strokeWidth={4} fillOpacity={1} fill="url(#colorOrders)" />
                                </AreaChart>
                            </ResponsiveContainer>
                        </div>
                    </CardContent>
                </Card>

                {/* Lead Funnel */}
                <Card className="bg-white border border-zinc-200 rounded-2xl shadow-[0_1px_2px_rgba(16,24,40,0.05)]">
                    <CardHeader className="border-b border-zinc-200">
                        <CardTitle className="font-semibold tracking-tight text-zinc-900 flex items-center gap-2"><Filter className="w-5 h-5" /> Lead Funnel</CardTitle>
                        <CardDescription className="text-sm text-zinc-500">Conversion Breakdown</CardDescription>
                    </CardHeader>
                    <CardContent className="pt-6">
                        <div className="h-[350px] w-full flex items-center justify-center">
                            {data.summary.totalLeads === 0 ? (
                                <p className="text-sm text-zinc-500">No Leads Yet</p>
                            ) : (
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={data.charts.leadFunnel} layout="vertical" margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                                        <CartesianGrid strokeDasharray="3 3" horizontal={false} opacity={0.3} />
                                        <XAxis type="number" hide />
                                        <YAxis dataKey="name" type="category" axisLine={false} tickLine={false} tick={{ fontSize: 11, fontWeight: 900 }} width={80} />
                                        <RechartsTooltip
                                            cursor={{ fill: 'transparent' }}
                                            contentStyle={{ border: '1px solid #e4e4e7', borderRadius: 12, boxShadow: '0 4px 16px rgba(16,24,40,0.08)', fontWeight: 500 }}
                                        />
                                        <Bar dataKey="value" fill="#000" barSize={30} radius={[0, 4, 4, 0]}>
                                            {data.charts.leadFunnel.map((entry, index) => (
                                                <Cell key={`cell-${index}`} fill={entry.fill} />
                                            ))}
                                        </Bar>
                                    </BarChart>
                                </ResponsiveContainer>
                            )}
                        </div>
                    </CardContent>
                </Card>

            </div>

            {/* Charts Row 2 */}
            <div className="admin-stagger grid gap-6 md:grid-cols-2 lg:grid-cols-3 pt-2">

                {/* Hosting Pipeline */}
                <Card className="md:col-span-2 lg:col-span-3 bg-white border border-zinc-200 rounded-2xl shadow-[0_1px_2px_rgba(16,24,40,0.05)]">
                    <CardHeader className="border-b border-zinc-200">
                        <CardTitle className="font-semibold tracking-tight text-zinc-900 flex items-center gap-2"><Server className="w-5 h-5" /> Hosting Status</CardTitle>
                        <CardDescription className="text-sm text-zinc-500">Active vs Expiring Monitors</CardDescription>
                    </CardHeader>
                    <CardContent className="pt-6 pb-2">
                        <div className="flex items-center justify-between h-[250px] w-full">
                            {/* Pie Chart (Left) */}
                            <div className="w-1/2 h-full">
                                <ResponsiveContainer width="100%" height="100%">
                                    <PieChart>
                                        <Pie
                                            data={data.charts.hostingPipeline.filter(s => s.count > 0)}
                                            cx="50%"
                                            cy="50%"
                                            innerRadius={50}
                                            outerRadius={80}
                                            paddingAngle={5}
                                            dataKey="count"
                                            nameKey="status"
                                            stroke="none"
                                        >
                                            {data.charts.hostingPipeline.map((entry, index) => (
                                                <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                            ))}
                                        </Pie>
                                        <RechartsTooltip
                                            formatter={(value, name) => [value, String(name).replace(/_/g, ' ')]}
                                            contentStyle={{ border: '1px solid #e4e4e7', borderRadius: 12, boxShadow: '0 4px 16px rgba(16,24,40,0.08)', fontWeight: 500 }}
                                        />
                                    </PieChart>
                                </ResponsiveContainer>
                            </div>

                            {/* Explicit Data List (Right) */}
                            <div className="w-1/2 flex flex-col justify-center gap-3 pl-4 border-l border-zinc-200">
                                {data.charts.hostingPipeline.map((item, idx) => (
                                    <div key={idx} className="flex justify-between items-center">
                                        <div className="flex items-center gap-2">
                                            <div className="w-3 h-3 rounded-full" style={{ backgroundColor: COLORS[idx % COLORS.length] }}></div>
                                            <span className="text-xs font-medium text-zinc-500">
                                                {item.status.replace(/_/g, ' ')}
                                            </span>
                                        </div>
                                        <span className="font-semibold text-lg text-zinc-900">{item.count}</span>
                                    </div>
                                ))}
                                {data.charts.hostingPipeline.length === 0 && (
                                    <span className="text-xs font-medium text-zinc-500 text-center">NO DATA</span>
                                )}
                            </div>
                        </div>
                    </CardContent>
                </Card>

            </div>
        </div>
    );
}
