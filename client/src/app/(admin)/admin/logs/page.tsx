import { redirect } from 'next/navigation';

// /admin/logs is replaced by /admin/telemetry (audit lives there as a tab).
export default function AdminLogsRedirect() {
    redirect('/admin/telemetry');
}
