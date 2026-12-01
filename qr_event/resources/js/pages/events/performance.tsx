import { AppShell } from '@/components/app-shell';
import { AppContent } from '@/components/app-content';
import EventPerformance from '@/pages/dashboard/partials/EventPerformance';

interface PerformanceProps {
  reportEvents: any;
}

export default function PerformancePage({ reportEvents }: PerformanceProps) {
  return (
    <AppShell>
      <AppContent className="p-4">
        <div className="mx-auto w-full max-w-7xl">
          <EventPerformance reportEvents={reportEvents as any} />
        </div>
      </AppContent>
    </AppShell>
  );
}
