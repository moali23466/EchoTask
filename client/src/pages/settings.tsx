import { useQuery, useMutation } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { useTheme } from "@/lib/theme-provider";
import { apiRequest } from "@/lib/queryClient";
import { Check, LogOut, Loader2, AudioLines, ArrowLeft } from "lucide-react";
import { useLocation } from "wouter";
import BottomNav from "@/components/bottom-nav";

export default function SettingsPage() {
  const { toast } = useToast();
  const { user, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const [, navigate] = useLocation();

  const { data: subscriptionData, isLoading: subLoading } = useQuery<{ isSubscribed: boolean; subscription: any }>({
    queryKey: ["/api/subscription/status"],
  });

  const checkoutMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/subscription/checkout");
      return res.json();
    },
    onSuccess: (data) => {
      if (data.url) {
        window.location.href = data.url;
      }
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to start checkout", variant: "destructive" });
    },
  });

  const portalMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/subscription/portal");
      return res.json();
    },
    onSuccess: (data) => {
      if (data.url) {
        window.location.href = data.url;
      }
    },
    onError: () => {
      toast({ title: "Error", description: "Failed to open portal", variant: "destructive" });
    },
  });

  const isSubscribed = subscriptionData?.isSubscribed;

  return (
    <div className="min-h-screen flex flex-col bg-background">
      {/* Header */}
      <header className="py-6 px-4 md:py-8">
        <div className="max-w-xl mx-auto flex items-center gap-4">
          <Button 
            variant="ghost" 
            size="icon" 
            onClick={() => navigate("/app")}
            data-testid="button-back"
          >
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-primary flex items-center justify-center shadow-sm">
              <AudioLines className="w-5 h-5 text-primary-foreground" />
            </div>
            <div className="flex items-baseline">
              <span className="text-xl font-semibold tracking-tight text-foreground">echo</span>
              <span className="text-xl font-light tracking-tight text-muted-foreground">task</span>
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 px-4 py-6 pb-24 md:pb-12 max-w-xl mx-auto w-full space-y-10">
        {/* EchoTask Pro Hero */}
        <div className="text-center space-y-2">
          <h1 className="text-2xl font-semibold text-foreground" data-testid="text-settings-heading">
            EchoTask Pro
          </h1>
          <p className="text-muted-foreground text-sm">
            Unlimited transcripts · Save history · Reminders coming soon
          </p>
        </div>

        {/* Subscription Section */}
        <div className="space-y-6">
          {subLoading ? (
            <div className="h-48 bg-muted animate-pulse rounded-xl" />
          ) : isSubscribed ? (
            <div className="p-6 rounded-xl border bg-card space-y-4">
              <div className="flex items-center gap-2 text-green-600 dark:text-green-400">
                <Check className="w-5 h-5" />
                <span className="font-medium">Active Pro subscription</span>
              </div>
              <p className="text-sm text-muted-foreground">
                You have access to all Pro features.
              </p>
              <Button
                variant="outline"
                onClick={() => portalMutation.mutate()}
                disabled={portalMutation.isPending}
                data-testid="button-manage-subscription"
              >
                {portalMutation.isPending ? (
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                ) : null}
                Manage Subscription
              </Button>
            </div>
          ) : (
            <div className="p-6 rounded-xl border bg-card space-y-6">
              {/* Pricing header */}
              <div className="text-center space-y-1">
                <p className="text-sm font-medium text-muted-foreground">Pro Plan</p>
                <div className="flex items-baseline justify-center gap-1">
                  <span className="text-4xl font-bold text-foreground">$19</span>
                  <span className="text-muted-foreground">/ month</span>
                </div>
                <p className="text-xs text-muted-foreground">
                  Billed monthly · Cancel anytime
                </p>
              </div>

              {/* Features list */}
              <ul className="space-y-3">
                <li className="flex items-start gap-3 text-sm">
                  <Check className="w-4 h-4 text-primary mt-0.5 shrink-0" />
                  <span>Unlimited transcript processing</span>
                </li>
                <li className="flex items-start gap-3 text-sm">
                  <Check className="w-4 h-4 text-primary mt-0.5 shrink-0" />
                  <span>AI-powered task extraction</span>
                </li>
                <li className="flex items-start gap-3 text-sm">
                  <Check className="w-4 h-4 text-primary mt-0.5 shrink-0" />
                  <span>Automatic follow-up email drafts</span>
                </li>
                <li className="flex items-start gap-3 text-sm">
                  <Check className="w-4 h-4 text-primary mt-0.5 shrink-0" />
                  <span>Save your history across devices</span>
                </li>
                <li className="flex items-start gap-3 text-sm">
                  <Check className="w-4 h-4 text-primary mt-0.5 shrink-0" />
                  <span>Priority updates & new features</span>
                </li>
              </ul>

              {/* Subscribe button - requires account */}
              <div className="space-y-3">
                <p className="text-xs text-center text-muted-foreground">
                  Subscriptions require an account. Coming soon!
                </p>
                <Button
                  className="w-full py-6 text-base font-medium rounded-xl"
                  size="lg"
                  disabled={true}
                  data-testid="button-subscribe"
                >
                  Coming Soon
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* Theme Section */}
        <div className="space-y-3">
          <h2 className="text-sm font-medium text-foreground">Theme</h2>
          <div className="flex gap-3">
            <button
              onClick={() => setTheme("light")}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg border text-sm transition-colors ${
                theme === "light" 
                  ? "border-primary bg-primary/5 text-foreground" 
                  : "border-border text-muted-foreground hover-elevate"
              }`}
              data-testid="button-light-mode"
            >
              <div className={`w-3 h-3 rounded-full border-2 ${
                theme === "light" ? "border-primary bg-primary" : "border-muted-foreground"
              }`} />
              Light
            </button>
            <button
              onClick={() => setTheme("dark")}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg border text-sm transition-colors ${
                theme === "dark" 
                  ? "border-primary bg-primary/5 text-foreground" 
                  : "border-border text-muted-foreground hover-elevate"
              }`}
              data-testid="button-dark-mode"
            >
              <div className={`w-3 h-3 rounded-full border-2 ${
                theme === "dark" ? "border-primary bg-primary" : "border-muted-foreground"
              }`} />
              Dark
            </button>
          </div>
        </div>

        {/* Account Section */}
        <div className="space-y-3">
          <h2 className="text-sm font-medium text-foreground">Account</h2>
          <div className="p-4 rounded-xl border bg-card space-y-4">
            {user ? (
              <>
                <p className="text-sm text-muted-foreground">
                  Signed in as <span className="text-foreground">{user?.email || user?.firstName || "User"}</span>
                </p>
                <Button
                  variant="outline"
                  onClick={() => logout()}
                  data-testid="button-logout"
                >
                  <LogOut className="w-4 h-4 mr-2" />
                  Log out
                </Button>
              </>
            ) : (
              <p className="text-sm text-muted-foreground">
                Using EchoTask anonymously. No account required for core features.
              </p>
            )}
          </div>
        </div>
      </main>

      <BottomNav />
    </div>
  );
}
