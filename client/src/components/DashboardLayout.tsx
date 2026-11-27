import { useAuth } from "@/_core/hooks/useAuth";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "@/components/ui/sidebar";
import { useIsMobile } from "@/hooks/useMobile";
import { useWorkspace } from "@/contexts/WorkspaceContext";
import {
  Bell,
  Check,
  ChevronDown,
  History,
  LayoutDashboard,
  LogOut,
  PanelLeft,
  Plus,
  Shield,
  Sparkles,
  Users,
  WifiOff,
} from "lucide-react";
import { CSSProperties, useEffect, useRef, useState } from "react";
import { useLocation } from "wouter";
import { DashboardLayoutSkeleton } from "./DashboardLayoutSkeleton";
import { Button } from "./ui/button";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";

const menuItems = [
  { icon: LayoutDashboard, label: "Tableau de relève", path: "/" },
  { icon: History, label: "Historique & Audit", path: "/historique" },
  { icon: Users, label: "Mon équipe & Rôles", path: "/equipe" },
];

const SIDEBAR_WIDTH_KEY = "sidebar-width";
const DEFAULT_WIDTH = 280;
const MIN_WIDTH = 200;
const MAX_WIDTH = 480;

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const [sidebarWidth, setSidebarWidth] = useState(() => {
    const saved = localStorage.getItem(SIDEBAR_WIDTH_KEY);
    return saved ? parseInt(saved, 10) : DEFAULT_WIDTH;
  });
  const { loading, user, signInWithGoogle, startManusLogin } = useAuth();
  const [googleEmail, setGoogleEmail] = useState("");
  const [googleName, setGoogleName] = useState("");
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [isOffline, setIsOffline] = useState(!navigator.onLine);

  useEffect(() => {
    localStorage.setItem(SIDEBAR_WIDTH_KEY, sidebarWidth.toString());
  }, [sidebarWidth]);

  useEffect(() => {
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  if (loading) {
    return <DashboardLayoutSkeleton />;
  }

  if (!user) {
    return (
      <div className="min-h-screen flex flex-col justify-center items-center p-4 bg-[#fbf9f5] text-[#14382c]">
        <div className="w-full max-w-md bg-white border border-[#e8e2d5] rounded-2xl p-8 shadow-sm space-y-6">
          <div className="text-center space-y-2">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-[#14382c] text-white font-bold text-xl mb-2">
              R
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-[#14382c]">Relève</h1>
            <p className="text-sm text-stone-600">
              Plateforme SaaS professionnelle de passation de consignes et traçabilité inter-équipes.
            </p>
          </div>

          <div className="space-y-4">
            {/* Direct Google Sign-In (Primary) */}
            <Button
              onClick={async () => {
                setIsSigningIn(true);
                try {
                  await signInWithGoogle({
                    email: googleEmail || "responsable.equipe@gmail.com",
                    name: googleName || "Alexandre Dupont (Google)",
                  });
                  toast.success("Connecté avec Google");
                } catch (err: any) {
                  toast.error(err.message || "Erreur de connexion Google");
                } finally {
                  setIsSigningIn(false);
                }
              }}
              disabled={isSigningIn}
              size="lg"
              className="w-full flex items-center justify-center gap-3 bg-white hover:bg-stone-50 text-stone-800 border border-stone-300 shadow-sm font-medium py-3 rounded-xl transition-all"
            >
              <svg className="w-5 h-5" viewBox="0 0 24 24">
                <path
                  fill="#4285F4"
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                />
                <path
                  fill="#34A853"
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                />
                <path
                  fill="#EA4335"
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                />
              </svg>
              <span>{isSigningIn ? "Connexion Google en cours..." : "Continuer avec Google"}</span>
            </Button>

            {/* Quick Demo Google Profiles */}
            <div className="pt-2">
              <span className="text-xs font-semibold text-stone-500 uppercase tracking-wider block mb-2 text-center">
                Ou choisir un profil Google rapide :
              </span>
              <div className="grid grid-cols-2 gap-2 text-xs">
                <button
                  type="button"
                  onClick={() =>
                    signInWithGoogle({
                      email: "responsable@google.com",
                      name: "Alexandre Dupont (Responsable)",
                    })
                  }
                  className="p-2.5 rounded-lg border border-stone-200 bg-stone-50 hover:bg-stone-100 text-left transition-colors"
                >
                  <strong className="block text-stone-800">Responsable Équipe</strong>
                  <span className="text-stone-500 text-[11px]">alexandre@google.com</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    signInWithGoogle({
                      email: "equipier@google.com",
                      name: "Sarah Martin (Équipière)",
                    })
                  }
                  className="p-2.5 rounded-lg border border-stone-200 bg-stone-50 hover:bg-stone-100 text-left transition-colors"
                >
                  <strong className="block text-stone-800">Équipier Terrain</strong>
                  <span className="text-stone-500 text-[11px]">sarah@google.com</span>
                </button>
              </div>
            </div>

            {/* Custom Google account inputs (Optional) */}
            <details className="text-xs text-stone-500 pt-2 cursor-pointer">
              <summary className="hover:text-stone-800 font-medium select-none">
                Personnaliser l'adresse Google...
              </summary>
              <div className="mt-3 space-y-2 pt-1 border-t border-stone-100">
                <input
                  type="email"
                  placeholder="nom@gmail.com ou Google Workspace"
                  value={googleEmail}
                  onChange={e => setGoogleEmail(e.target.value)}
                  className="w-full text-xs p-2 rounded border border-stone-200 focus:outline-none focus:border-[#14382c]"
                />
                <input
                  type="text"
                  placeholder="Nom complet"
                  value={googleName}
                  onChange={e => setGoogleName(e.target.value)}
                  className="w-full text-xs p-2 rounded border border-stone-200 focus:outline-none focus:border-[#14382c]"
                />
              </div>
            </details>


          </div>
        </div>
      </div>
    );
  }

  return (
    <SidebarProvider
      style={
        {
          "--sidebar-width": `${sidebarWidth}px`,
        } as CSSProperties
      }
    >
      <DashboardLayoutContent
        setSidebarWidth={setSidebarWidth}
        isOffline={isOffline}
      >
        {children}
      </DashboardLayoutContent>
    </SidebarProvider>
  );
}

type DashboardLayoutContentProps = {
  children: React.ReactNode;
  setSidebarWidth: (width: number) => void;
  isOffline: boolean;
};

function DashboardLayoutContent({
  children,
  setSidebarWidth,
  isOffline,
}: DashboardLayoutContentProps) {
  const { user, logout } = useAuth();
  const { data, switchTeam, refresh } = useWorkspace();
  const [location, setLocation] = useLocation();
  const { state, toggleSidebar } = useSidebar();
  const isCollapsed = state === "collapsed";
  const [isResizing, setIsResizing] = useState(false);
  const sidebarRef = useRef<HTMLDivElement>(null);
  const activeMenuItem = menuItems.find(item => item.path === location);
  const isMobile = useIsMobile();
  const [showNotifications, setShowNotifications] = useState(false);

  const notifications = data?.notifications ?? [];
  const unreadNotifications = notifications.filter(n => !n.read);
  const markReadMutation = trpc.releve.markNotificationsAsRead.useMutation({
    onSuccess: async () => {
      await refresh();
    },
  });

  const currentTeam = data?.team;
  const userTeams = data?.userTeams ?? [];

  useEffect(() => {
    if (isCollapsed) {
      setIsResizing(false);
    }
  }, [isCollapsed]);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isResizing) return;
      const sidebarLeft = sidebarRef.current?.getBoundingClientRect().left ?? 0;
      const newWidth = e.clientX - sidebarLeft;
      if (newWidth >= MIN_WIDTH && newWidth <= MAX_WIDTH) {
        setSidebarWidth(newWidth);
      }
    };
    const handleMouseUp = () => setIsResizing(false);
    if (isResizing) {
      document.addEventListener("mousemove", handleMouseMove);
      document.addEventListener("mouseup", handleMouseUp);
      document.body.style.cursor = "col-resize";
      document.body.style.userSelect = "none";
    }
    return () => {
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };
  }, [isResizing, setSidebarWidth]);

  return (
    <>
      <div className="relative" ref={sidebarRef}>
        <Sidebar collapsible="icon" className="border-r-0" disableTransition={isResizing}>
          <SidebarHeader className="h-16 justify-center">
            <div className="flex items-center gap-3 px-2 transition-all w-full">
              <button
                onClick={toggleSidebar}
                className="h-8 w-8 flex items-center justify-center hover:bg-accent rounded-lg transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring shrink-0"
                aria-label="Toggle navigation"
              >
                <PanelLeft className="h-4 w-4 text-muted-foreground" />
              </button>
              {!isCollapsed ? (
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-semibold tracking-tight truncate text-[#14382c]">
                    Relève SaaS
                  </span>
                  <span className="text-[10px] uppercase font-bold tracking-wider px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-800">
                    Pro
                  </span>
                </div>
              ) : null}
            </div>
          </SidebarHeader>

          {/* Team Switcher in Sidebar */}
          {!isCollapsed && (
            <div className="px-3 pb-2">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className="w-full flex items-center justify-between p-2 rounded-xl bg-stone-100/80 hover:bg-stone-200/70 border border-stone-200/80 transition-colors text-left text-xs">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 text-stone-500 font-medium">
                        <Users size={12} />
                        <span className="uppercase text-[10px] tracking-wider">Équipe active</span>
                      </div>
                      <p className="font-semibold text-stone-900 truncate mt-0.5">
                        {currentTeam?.name || "Sélectionner une équipe"}
                      </p>
                    </div>
                    <ChevronDown size={14} className="text-stone-400 shrink-0 ml-1" />
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" className="w-64 p-1.5">
                  <div className="px-2 py-1.5 text-[11px] font-semibold text-stone-500 uppercase tracking-wider">
                    Mes équipes ({userTeams.length})
                  </div>
                  {userTeams.map(t => (
                    <DropdownMenuItem
                      key={t.id}
                      onClick={() => switchTeam(t.id)}
                      className="flex items-center justify-between py-2 cursor-pointer rounded-lg"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="font-medium text-xs truncate">{t.name}</p>
                        <span className="text-[10px] text-stone-500">
                          {t.role === "owner"
                            ? "Responsable"
                            : t.role === "admin"
                            ? "Gestionnaire"
                            : t.role === "viewer"
                            ? "Observateur"
                            : "Membre"}
                        </span>
                      </div>
                      {(t as any).isActive || t.id === currentTeam?.id ? (
                        <Check size={14} className="text-emerald-600 shrink-0" />
                      ) : null}
                    </DropdownMenuItem>
                  ))}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => setLocation("/equipe")}
                    className="cursor-pointer text-xs flex items-center gap-2 py-2"
                  >
                    <Plus size={14} />
                    <span>Créer ou rejoindre une équipe</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          )}

          <SidebarContent className="gap-0">
            <SidebarMenu className="px-2 py-1">
              {menuItems.map(item => {
                const isActive = location === item.path;
                return (
                  <SidebarMenuItem key={item.path}>
                    <SidebarMenuButton
                      isActive={isActive}
                      onClick={() => setLocation(item.path)}
                      tooltip={item.label}
                      className="h-10 transition-all font-normal"
                    >
                      <item.icon className={`h-4 w-4 ${isActive ? "text-primary" : ""}`} />
                      <span>{item.label}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarContent>

          <SidebarFooter className="p-3">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="flex items-center gap-3 rounded-lg px-1 py-1 hover:bg-accent/50 transition-colors w-full text-left group-data-[collapsible=icon]:justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  <Avatar className="h-9 w-9 border shrink-0">
                    <AvatarFallback className="text-xs font-medium bg-[#14382c] text-white">
                      {user?.name?.charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="flex-1 min-w-0 group-data-[collapsible=icon]:hidden">
                    <p className="text-sm font-medium truncate leading-none">{user?.name || "-"}</p>
                    <p className="text-xs text-muted-foreground truncate mt-1.5">{user?.email || "-"}</p>
                  </div>
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <div className="px-2 py-1.5 text-xs text-stone-500">
                  Connecté via <strong>{user?.loginMethod === "google" ? "Google" : "Manus"}</strong>
                </div>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  onClick={logout}
                  className="cursor-pointer text-destructive focus:text-destructive"
                >
                  <LogOut className="mr-2 h-4 w-4" />
                  <span>Se déconnecter</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </SidebarFooter>
        </Sidebar>

        <div
          className={`absolute top-0 right-0 w-1 h-full cursor-col-resize hover:bg-primary/20 transition-colors ${
            isCollapsed ? "hidden" : ""
          }`}
          onMouseDown={() => {
            if (isCollapsed) return;
            setIsResizing(true);
          }}
          style={{ zIndex: 50 }}
        />
      </div>

      <SidebarInset className="bg-[#fbf9f5] flex flex-col min-h-screen">
        {/* Top App Header with Notifications and Mobile Controls */}
        <header className="flex border-b border-[#e8e2d5] h-14 items-center justify-between bg-[#fbf9f5]/95 px-4 sticky top-0 z-40 backdrop-blur">
          <div className="flex items-center gap-3">
            {isMobile && <SidebarTrigger className="h-9 w-9 rounded-lg bg-background" />}
            <span className="font-semibold text-sm tracking-tight text-[#14382c]">
              {activeMenuItem?.label ?? "Relève"}
            </span>
            {currentTeam && (
              <span className="hidden sm:inline-flex items-center gap-1 text-xs px-2 py-0.5 rounded-full bg-stone-200/70 text-stone-700">
                <Shield size={11} /> {currentTeam.name}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {/* Offline Pill */}
            {isOffline && (
              <span className="flex items-center gap-1.5 text-xs px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 font-medium">
                <WifiOff size={13} /> Hors-ligne
              </span>
            )}

            {/* Notification Bell */}
            <DropdownMenu open={showNotifications} onOpenChange={setShowNotifications}>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="relative p-2 rounded-lg text-stone-600 hover:text-stone-900 hover:bg-stone-200/50 transition-colors"
                  aria-label="Notifications"
                >
                  <Bell size={18} />
                  {unreadNotifications.length > 0 && (
                    <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-red-600 ring-2 ring-white" />
                  )}
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-80 p-2">
                <div className="flex items-center justify-between pb-2 px-2 border-b border-stone-100">
                  <span className="text-xs font-semibold text-stone-800">Notifications</span>
                  {unreadNotifications.length > 0 && (
                    <button
                      type="button"
                      onClick={() => markReadMutation.mutate()}
                      className="text-[11px] text-emerald-700 hover:underline"
                    >
                      Tout marquer comme lu
                    </button>
                  )}
                </div>
                <div className="max-h-72 overflow-y-auto divide-y divide-stone-100">
                  {notifications.length === 0 ? (
                    <p className="text-xs text-stone-500 text-center py-6">Aucune notification</p>
                  ) : (
                    notifications.map(n => (
                      <div key={n.id} className={`p-2 text-xs ${n.read ? "opacity-70" : "bg-emerald-50/50 font-medium"}`}>
                        <div className="flex items-center justify-between">
                          <strong className="text-stone-900">{n.title}</strong>
                          <span className="text-[10px] text-stone-400">
                            {new Date(n.createdAt).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}
                          </span>
                        </div>
                        <p className="text-stone-600 mt-0.5 text-[11px] leading-relaxed">{n.message}</p>
                      </div>
                    ))
                  )}
                </div>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <main className="flex-1 p-4 md:p-6 pb-20 md:pb-6">{children}</main>
      </SidebarInset>

      {/* Mobile Bottom Navigation */}
      {isMobile && (
        <nav className="mobile-nav" aria-label="Navigation mobile">
          {menuItems.map(item => (
            <button
              key={item.path}
              type="button"
              className={`mobile-nav-link ${location === item.path ? "is-active" : ""}`}
              aria-current={location === item.path ? "page" : undefined}
              onClick={() => setLocation(item.path)}
            >
              <item.icon size={19} strokeWidth={1.8} />
              <span>{item.path === "/" ? "Relève" : item.label}</span>
            </button>
          ))}
        </nav>
      )}
    </>
  );
}
