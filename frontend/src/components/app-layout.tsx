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
          {/* Pavilion triangle roof hovering over the gate */}
          <path d="M10 25.5 24 8l14 17.5" fill="none" stroke="#FDE68A" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="24" cy="8" r="1.6" fill="#FDE68A" />
          {/* Three stumps */}
          <rect x="13" y="27" width="4.5" height="16" rx="1.2" fill="#FFF7ED" />
          <rect x="21.75" y="27" width="4.5" height="16" rx="1.2" fill="#FDE68A" />
          <rect x="30.5" y="27" width="4.5" height="16" rx="1.2" fill="#FFF7ED" />
          {/* Bails sitting on the stumps */}
          <rect x="12" y="23" width="10.5" height="2.8" rx="1.4" fill="#FDE68A" />
          <rect x="25.5" y="23" width="10.5" height="2.8" rx="1.4" fill="#FDE68A" />
          {/* Red cricket ball in flight with seam */}
          <circle cx="37" cy="10.5" r="5.2" fill="#DC2626" stroke="#7F1D1D" strokeWidth="1" />
          <path d="M34.8 7.4c1.5 1.3 1.6 2.7.7 3.9-.9 1.2-.7 2.5.8 3.6" stroke="#FDE68A" strokeWidth="1" strokeLinecap="round" strokeDasharray=".8 1.4" />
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
