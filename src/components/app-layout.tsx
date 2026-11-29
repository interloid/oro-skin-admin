import {
  FileTextIcon,
  HistoryIcon,
  LayersIcon,
  LayoutDashboardIcon,
  LogOutIcon,
  NewspaperIcon,
  PackageIcon,
  SettingsIcon,
  ShoppingBagIcon,
  UserCogIcon,
  UsersIcon,
  type LucideIcon,
} from 'lucide-react';
import { Suspense, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router';
import { useAuth } from '@/auth/auth-context';
import { ScreenLoading } from '@/components/states';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from '@/components/ui/sidebar';
import { Spinner } from '@/components/ui/spinner';

interface NavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  end: boolean;
  /** Another path that belongs to this entry: its "new" screen */
  also?: string;
}

const NAV: { label: string; items: NavItem[] }[] = [
  {
    label: 'Shop',
    items: [
      { to: '/', label: 'Dashboard', icon: LayoutDashboardIcon, end: true },
      { to: '/orders', label: 'Orders', icon: ShoppingBagIcon, end: false },
      { to: '/customers', label: 'Customers', icon: UsersIcon, end: false },
      { to: '/products', label: 'Products', icon: PackageIcon, end: false, also: '/new-product' },
      { to: '/collections', label: 'Collections', icon: LayersIcon, end: false, also: '/new-collection' },
    ],
  },
  {
    label: 'Content',
    items: [
      { to: '/content/pages', label: 'Pages', icon: FileTextIcon, end: false, also: '/content/new-page' },
      { to: '/articles', label: 'Articles', icon: NewspaperIcon, end: false, also: '/new-article' },
      { to: '/content/site', label: 'Site settings', icon: SettingsIcon, end: false },
    ],
  },
  {
    label: 'Admin',
    items: [
      { to: '/users', label: 'Users', icon: UserCogIcon, end: false },
      { to: '/audit-log', label: 'Audit log', icon: HistoryIcon, end: false },
    ],
  },
];

function isActive(pathname: string, { to, end, also }: NavItem): boolean {
  if (also && pathname === also) return true;
  return end ? pathname === to : pathname === to || pathname.startsWith(`${to}/`);
}

function Navigation() {
  const { pathname } = useLocation();
  const { setOpenMobile } = useSidebar();
  return (
    <>
      {NAV.map((group) => (
        <SidebarGroup key={group.label}>
          <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {group.items.map((item) => (
                <SidebarMenuItem key={item.to}>
                  <SidebarMenuButton asChild isActive={isActive(pathname, item)}>
                    <NavLink to={item.to} end={item.end} onClick={() => setOpenMobile(false)}>
                      <item.icon aria-hidden="true" />
                      <span>{item.label}</span>
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      ))}
    </>
  );
}

function Account() {
  const { user, signOut } = useAuth();
  const [leaving, setLeaving] = useState(false);
  return (
    <div className="flex flex-col gap-2 p-2">
      <div className="flex flex-col text-sm">
        <span className="text-xs text-muted-foreground">Signed in as</span>
        <span className="truncate font-medium" title={user?.email}>
          {user?.email}
        </span>
      </div>
      <Button
        variant="outline"
        size="sm"
        disabled={leaving}
        onClick={() => {
          setLeaving(true);
          void signOut();
        }}
      >
        {leaving ? <Spinner data-icon="inline-start" /> : <LogOutIcon data-icon="inline-start" />}
        Sign out
      </Button>
    </div>
  );
}

/** The frame of every signed-in screen: sidebar, top bar with the menu button, and the page. */
export function AppLayout() {
  // On a tablet the tables need the width, so the sidebar starts closed there. The menu button opens it.
  const [startOpen] = useState(() => window.matchMedia('(min-width: 1024px)').matches);
  return (
    <SidebarProvider defaultOpen={startOpen}>
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:bg-card focus:px-3 focus:py-2 focus:text-sm"
      >
        Skip to content
      </a>
      <Sidebar>
        <SidebarHeader>
          <div className="flex items-center gap-2 px-2 py-1.5">
            <span
              aria-hidden="true"
              className="flex size-7 items-center justify-center rounded-md bg-primary text-sm font-semibold text-primary-foreground"
            >
              O
            </span>
            <div className="flex flex-col leading-tight">
              <span className="font-heading font-semibold tracking-tight">Oroskin</span>
              <span className="text-xs text-muted-foreground">Admin</span>
            </div>
          </div>
        </SidebarHeader>
        <SidebarContent>
          <nav aria-label="Main">
            <Navigation />
          </nav>
        </SidebarContent>
        <SidebarFooter>
          <Separator />
          <Account />
        </SidebarFooter>
      </Sidebar>
      <SidebarInset className="min-w-0">
        <div className="flex h-12 items-center gap-2 border-b px-4">
          <SidebarTrigger />
          <span className="text-sm text-muted-foreground">Oroskin Admin</span>
        </div>
        <main id="main" className="mx-auto flex w-full max-w-6xl min-w-0 flex-col gap-6 p-4 md:p-6">
          <Suspense fallback={<ScreenLoading />}>
            <Outlet />
          </Suspense>
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}
