import { useAuth } from "@/hooks/use-auth";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { AudioLines, Settings, LogOut, History } from "lucide-react";
import { useLocation } from "wouter";

export default function Header() {
  const { user, logout } = useAuth();
  const [, navigate] = useLocation();

  const initials = user?.firstName?.[0] || user?.email?.[0]?.toUpperCase() || "U";

  return (
    <header className="sticky top-0 z-50 bg-background/80 backdrop-blur-sm border-b">
      <div className="max-w-2xl mx-auto px-4 h-14 flex items-center justify-between gap-4">
        <button
          onClick={() => navigate("/app")}
          className="flex items-center gap-2"
          data-testid="button-logo"
        >
          <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
            <AudioLines className="w-4 h-4 text-primary-foreground" />
          </div>
          <span className="hidden sm:inline tracking-tight">
            <span className="font-semibold">echo</span>
            <span className="font-light">task</span>
          </span>
        </button>

        <div className="hidden md:flex items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate("/history")}
            data-testid="button-header-history"
          >
            <History className="w-4 h-4 mr-2" />
            History
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate("/settings")}
            data-testid="button-header-settings"
          >
            <Settings className="w-4 h-4 mr-2" />
            Settings
          </Button>
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" className="relative h-8 w-8 rounded-full" data-testid="button-user-menu">
              <Avatar className="h-8 w-8">
                <AvatarImage src={user?.profileImageUrl || undefined} alt={user?.firstName || "User"} />
                <AvatarFallback>{initials}</AvatarFallback>
              </Avatar>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuItem onClick={() => navigate("/history")} className="md:hidden" data-testid="menu-history">
              <History className="w-4 h-4 mr-2" />
              History
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => navigate("/settings")} className="md:hidden" data-testid="menu-settings">
              <Settings className="w-4 h-4 mr-2" />
              Settings
            </DropdownMenuItem>
            {user && (
              <>
                <DropdownMenuSeparator className="md:hidden" />
                <DropdownMenuItem onClick={() => logout()} data-testid="menu-logout">
                  <LogOut className="w-4 h-4 mr-2" />
                  Log out
                </DropdownMenuItem>
              </>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
