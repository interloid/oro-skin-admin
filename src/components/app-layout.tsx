import {
  FileTextIcon,
  LayoutDashboardIcon,
  LogOutIcon,
  PackageIcon,
  ShoppingBagIcon,
  UserCogIcon,
  UsersIcon,
} from 'lucide-react';
import { useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router';
import { useAuth } from '@/auth/auth-context';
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

const NAV = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboardIcon, end: true },
  { to: '/orders', label: 'Orders', icon: ShoppingBagIcon, end: false },
  { to: '/customers', label: 'Customers', icon: UsersIcon, end: false },
  { to: '/users', label: 'Users', icon: UserCogIcon, end: false },
] as const;

/** Screens that wait for admin endpoints in the API. Listed so nobody looks for them; not links. */
const COMING_NEXT = [
  { label: 'Products', icon: PackageIcon },
  { label: 'Content', icon: FileTextIcon },
] as const;

function isActive(pathname: string, to: string, end: boolean): boolean {
  return end ? pathname === to : pathname === to || pathname.startsWith(`${to}/`);
}

function Navigation() {
  const { pathname } = useLocation();
  const { setOpenMobile } = useSidebar();
  return (
    <>
      <SidebarGroup>
        <SidebarGroupLabel>Shop</SidebarGroupLabel>
        <SidebarGroupContent>
          <SidebarMenu>
            {NAV.map((item) => (
              <SidebarMenuItem key={item.to}>
                <SidebarMenuButton asChild isActive={isActive(pathname, item.to, item.end)}>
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
      <SidebarGroup>
        <SidebarGroupLabel>Coming next</SidebarGroupLabel>
        <SidebarGroupContent>
          <ul className="flex flex-col gap-1 px-2 text-sm text-muted-foreground">
            {COMING_NEXT.map((item) => (
              <li key={item.label} className="flex h-8 items-center gap-2">
                <item.icon className="size-4" aria-hidden="true" />
                {item.label}
              </li>
            ))}
          </ul>
          <p className="px-2 pt-1 text-xs text-muted-foreground">
            These screens arrive when the API has admin endpoints for them.
          </p>
        </SidebarGroupContent>
      </SidebarGroup>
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
          <Outlet />
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}
