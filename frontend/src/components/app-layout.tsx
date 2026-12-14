import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { BarChart3, CalendarDays, Home, LogIn, LogOut, MessageCircle, Plus, Shield, Trophy, UserRound, Users } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Sidebar, SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupContent, SidebarGroupLabel,
  SidebarHeader, SidebarInset, SidebarMenu, SidebarMenuButton, SidebarMenuItem, SidebarProvider,
  SidebarRail, SidebarTrigger, useSidebar,
} from '@/components/ui/sidebar'
import { useAuth } from '@/lib/auth-context'

const NAV = [
  { to: '/', label: 'Home', icon: Home, end: true },
  { to: '/tournaments', label: 'Tournaments', icon: Trophy },
  { to: '/matches', label: 'Matches', icon: CalendarDays },
  { to: '/teams', label: 'Teams & players', icon: Shield },
  { to: '/players', label: 'Players', icon: Users },
  { to: '/stats', label: 'Stats', icon: BarChart3 },
  { to: '/coach', label: 'Cricket Coach', icon: MessageCircle },
]

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <span className="pavilion-logo flex size-10 shrink-0 items-center justify-center rounded-xl text-white shadow-sm">
        <svg viewBox="0 0 48 48" className="size-8" aria-hidden="true">
          <path d="M7 16c4.2-2 7.8-2.2 11.6-.8M5.5 24h11M7 32c4.2 2 7.8 2.2 11.6.8" fill="none" stroke="#FDE68A" strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="29" cy="24" r="9.5" fill="#DC2626" stroke="#FFF7ED" strokeWidth="1.5" />
          <path d="M25 15.5c5.2 3.3 7.5 6.1 8 8.5.5 2.5-.8 5.3-4 8.5" fill="none" stroke="#FFF7ED" strokeWidth="1.5" strokeLinecap="round" strokeDasharray="1.1 1.8" />
        </svg>
      </span>
      {!compact && (
        <span className="leading-tight">
          <span className="block text-[15px] font-extrabold tracking-tight">PAVILION HUB</span>
          <span className="block text-[11px] font-medium text-muted-foreground">Cricket scoring</span>
        </span>
      )}
    </span>
  )
}

function NavItems() {
  const { pathname } = useLocation()
  const { setOpenMobile } = useSidebar()
  return (
    <SidebarMenu>
      {NAV.map((item) => {
        const active = item.end ? pathname === item.to : pathname.startsWith(item.to)
        return (
          <SidebarMenuItem key={item.to}>
            <SidebarMenuButton asChild isActive={active} tooltip={item.label} size="lg"
              className="font-semibold data-[active=true]:bg-sidebar-accent data-[active=true]:text-sidebar-accent-foreground">
              <NavLink to={item.to} end={item.end} onClick={() => setOpenMobile(false)}>
                <item.icon />
                <span>{item.label}</span>
              </NavLink>
            </SidebarMenuButton>
          </SidebarMenuItem>
        )
      })}
    </SidebarMenu>
  )
}

function AccountButtons({ setOpenMobile }: { setOpenMobile: (open: boolean) => void }) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  if (!user) {
    return (
      <Button asChild variant="outline" className="w-full group-data-[collapsible=icon]:size-8 group-data-[collapsible=icon]:p-0">
        <Link to="/login" onClick={() => setOpenMobile(false)}>
          <LogIn />
          <span className="group-data-[collapsible=icon]:hidden">Sign in</span>
        </Link>
      </Button>
    )
  }

  return (
    <Button
      variant="outline"
      className="w-full justify-start group-data-[collapsible=icon]:size-8 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0"
      onClick={async () => {
        setOpenMobile(false)
        await logout()
        toast('Signed out')
        navigate('/')
      }}
    >
      <UserRound className="shrink-0" />
      <span className="min-w-0 truncate group-data-[collapsible=icon]:hidden">{user.name} · Sign out</span>
      <LogOut className="shrink-0 group-data-[collapsible=icon]:hidden" />
    </Button>
  )
}

function AppSidebar() {
  const { setOpenMobile } = useSidebar()
  return (
    <Sidebar collapsible="icon" variant="sidebar">
      <SidebarHeader className="px-3 pt-4">
        <Link to="/" className="flex items-center group-data-[collapsible=icon]:justify-center" onClick={() => setOpenMobile(false)}>
          <span className="group-data-[collapsible=icon]:hidden"><Logo /></span>
          <span className="hidden group-data-[collapsible=icon]:block"><Logo compact /></span>
        </Link>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Menu</SidebarGroupLabel>
          <SidebarGroupContent><NavItems /></SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="grid gap-2 p-3">
        <AccountButtons setOpenMobile={setOpenMobile} />
        <Button asChild className="w-full shadow-sm group-data-[collapsible=icon]:size-8 group-data-[collapsible=icon]:p-0">
          <Link to="/matches/new" onClick={() => setOpenMobile(false)}>
            <Plus />
            <span className="group-data-[collapsible=icon]:hidden">Start a match</span>
          </Link>
        </Button>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  )
}

export function AppLayout() {
  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset className="min-w-0">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-2 border-b bg-background/85 px-4 backdrop-blur">
          <SidebarTrigger className="-ml-1" />
          <Link to="/" className="md:hidden"><Logo /></Link>
        </header>
        <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:py-8">
          <Outlet />
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}
