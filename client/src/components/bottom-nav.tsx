import { useLocation } from "wouter";
import { Home, History, Settings } from "lucide-react";

export default function BottomNav() {
  const [location, navigate] = useLocation();

  const items = [
    { path: "/app", icon: Home, label: "Home" },
    { path: "/history", icon: History, label: "History" },
    { path: "/settings", icon: Settings, label: "Settings" },
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 bg-background border-t md:hidden safe-area-pb">
      <div className="flex justify-around items-center h-16">
        {items.map((item) => {
          const isActive = location === item.path || 
            (item.path !== "/app" && location.startsWith(item.path));
          
          return (
            <button
              key={item.path}
              onClick={() => navigate(item.path)}
              className={`flex flex-col items-center gap-1 px-4 py-2 transition-colors ${
                isActive 
                  ? "text-primary" 
                  : "text-muted-foreground hover:text-foreground"
              }`}
              data-testid={`nav-${item.label.toLowerCase()}`}
            >
              <item.icon className="w-5 h-5" />
              <span className="text-xs font-medium">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
