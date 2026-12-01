import { Link, usePage } from '@inertiajs/react';
import {
    BarChart3,
    CalendarPlus,
    LayoutGrid,
    QrCode,
    ScanLine,
    Ticket,
    Users,
} from 'lucide-react';
import { NavFooter } from '@/components/nav-footer';
import { NavMain } from '@/components/nav-main';
import { NavUser } from '@/components/nav-user';
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
} from '@/components/ui/sidebar';
import type { NavItem } from '@/types';
import AppLogo from './app-logo';
import { dashboard } from '@/routes';

const footerNavItems: NavItem[] = [];

export function AppSidebar() {
    const { userCapabilities, isScannerOnly } = usePage().props as {
        isScannerOnly?: boolean;
        userCapabilities?: {
            canManageAttendees: boolean;
            canManagePayments: boolean;
            canMarkAttendance: boolean;
            canManageStaffAccounts?: boolean;
            isSuperAdmin?: boolean;
            isScannerOnly?: boolean;
        };
    };

    const scannerOnly = Boolean(isScannerOnly || userCapabilities?.isScannerOnly);
    const isSuperAdmin = userCapabilities?.isSuperAdmin ?? false;
    const canManagePayments = userCapabilities?.canManagePayments ?? false;
    const canManageStaffAccounts = Boolean(
        userCapabilities?.canManageStaffAccounts || isSuperAdmin,
    );

    const mainNavItems: NavItem[] = scannerOnly
        ? [
              {
                  title: 'QR Scanner',
                  href: '/admin/scanner',
                  icon: ScanLine,
              },
          ]
        : [
              {
                  title: 'Dashboard',
                  href: dashboard(),
                  icon: LayoutGrid,
              },
              {
                  title: 'QR Scanner',
                  href: '/admin/scanner',
                  icon: ScanLine,
              },
              {
                  title: 'Events',
                  href: '/events',
                  icon: CalendarPlus,
              },
              {
                  title: 'Event Tickets',
                  href: '/admin/attendees',
                  icon: Ticket,
              },
              ...(canManagePayments
                  ? [
                        {
                            title: 'Event QR Codes',
                            href: '/admin/qr-codes',
                            icon: QrCode,
                        },
                        {
                            title: 'Reports',
                            href: '/admin/reports',
                            icon: BarChart3,
                        },
                    ]
                  : []),
              ...(canManageStaffAccounts
                  ? [
                        {
                            title: isSuperAdmin ? 'Admin Accounts' : 'My Staff',
                            href: '/admin/admin-accounts',
                            icon: Users,
                        },
                    ]
                  : []),
          ];

    return (
        <Sidebar collapsible="icon" variant="inset">
            <SidebarHeader>
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton size="lg" asChild>
                            <Link href={scannerOnly ? '/admin/scanner' : dashboard()} prefetch>
                                <AppLogo />
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarHeader>

            <SidebarContent>
                <NavMain items={mainNavItems} />
            </SidebarContent>

            <SidebarFooter>
                <NavFooter items={footerNavItems} className="mt-auto" />
                <NavUser />
            </SidebarFooter>
        </Sidebar>
    );
}
