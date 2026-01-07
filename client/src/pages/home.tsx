import { useState, useEffect } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest } from "@/lib/queryClient";
import { Loader2, Sparkles, AudioLines, Settings, LogIn, Crown } from "lucide-react";

interface UsageData {
  usageCount: number;
  limit: number;
  remaining: number;
  isSubscribed: boolean;
  canProcess: boolean;
}

export default function HomePage() {
  const [content, setContent] = useState("");
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const { user, isLoading: authLoading, isAuthenticated } = useAuth();

  const { data: usage, isLoading: usageLoading } = useQuery<UsageData>({
    queryKey: ["/api/usage"],
    enabled: isAuthenticated,
  });

  const processMutation = useMutation({
    mutationFn: async (transcript: string) => {
      const res = await apiRequest("POST", "/api/transcripts/process", { content: transcript });
      return res.json();
    },
    onSuccess: (data) => {
      navigate(`/result/${data.transcript.id}`);
    },
    onError: async (error: any) => {
      if (error?.message?.includes("LIMIT_REACHED") || error?.code === "LIMIT_REACHED") {
        toast({
          title: "Free limit reached",
          description: "Upgrade to Pro for unlimited transcripts",
          variant: "destructive",
        });
        navigate("/settings");
        return;
      }
      toast({
        title: "Error",
        description: "Failed to process transcript. Please try again.",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = () => {
    if (!isAuthenticated) {
      window.location.href = "/api/login";
      return;
    }
    
    if (content.trim().length < 10) {
      toast({
        title: "Too short",
        description: "Please paste a longer transcript",
        variant: "destructive",
      });
      return;
    }

    if (usage && !usage.canProcess) {
      toast({
        title: "Free limit reached",
        description: "Upgrade to Pro for unlimited transcripts",
        variant: "destructive",
      });
      navigate("/settings");
      return;
    }

    processMutation.mutate(content);
  };

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <header className="py-6 px-4 md:py-8">
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5" data-testid="text-logo">
            <div className="w-9 h-9 rounded-xl bg-primary flex items-center justify-center shadow-sm">
              <AudioLines className="w-5 h-5 text-primary-foreground" />
            </div>
            <div className="flex items-baseline">
              <span className="text-xl font-semibold tracking-tight text-foreground">echo</span>
              <span className="text-xl font-light tracking-tight text-muted-foreground">task</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {isAuthenticated ? (
              <>
                {usage && !usage.isSubscribed && (
                  <span className="text-xs text-muted-foreground hidden sm:inline" data-testid="text-usage">
                    {usage.remaining} of {usage.limit} free left
                  </span>
                )}
                {usage?.isSubscribed && (
                  <span className="flex items-center gap-1 text-xs text-primary" data-testid="text-pro-badge">
                    <Crown className="w-3 h-3" /> Pro
                  </span>
                )}
                <Button 
                  variant="ghost" 
                  size="icon" 
                  onClick={() => navigate("/settings")}
                  data-testid="button-settings"
                >
                  <Settings className="w-5 h-5 text-muted-foreground" />
                </Button>
              </>
            ) : (
              <Button 
                variant="outline"
                onClick={() => window.location.href = "/api/login"}
                data-testid="button-login"
              >
                <LogIn className="w-4 h-4 mr-2" />
                Sign in
              </Button>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center px-4 md:px-8 pb-32 md:pb-16">
        <div className="w-full max-w-3xl space-y-8">
          {!isAuthenticated && (
            <div className="p-4 rounded-xl border bg-card text-center space-y-3">
              <p className="text-sm text-muted-foreground">
                Sign in to start extracting tasks from your meeting transcripts.
              </p>
              <Button 
                onClick={() => window.location.href = "/api/login"}
                data-testid="button-signin-prompt"
              >
                <LogIn className="w-4 h-4 mr-2" />
                Sign in to get started
              </Button>
            </div>
          )}

          {isAuthenticated && usage && !usage.isSubscribed && usage.remaining <= 3 && usage.remaining > 0 && (
            <div className="p-4 rounded-xl border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 text-center">
              <p className="text-sm text-amber-800 dark:text-amber-200">
                You have {usage.remaining} free transcript{usage.remaining !== 1 ? 's' : ''} remaining.{' '}
                <button 
                  onClick={() => navigate("/settings")} 
                  className="font-medium underline"
                  data-testid="link-upgrade"
                >
                  Upgrade to Pro
                </button>
              </p>
            </div>
          )}

          {isAuthenticated && usage && !usage.canProcess && (
            <div className="p-6 rounded-xl border bg-card text-center space-y-4">
              <Crown className="w-10 h-10 mx-auto text-primary" />
              <div>
                <h2 className="text-lg font-semibold text-foreground">Free limit reached</h2>
                <p className="text-sm text-muted-foreground mt-1">
                  You've used all {usage.limit} free transcripts. Upgrade to Pro for unlimited access.
                </p>
              </div>
              <Button 
                onClick={() => navigate("/settings")}
                className="w-full"
                data-testid="button-upgrade"
              >
                Upgrade to Pro - $19/mo
              </Button>
            </div>
          )}

          <Textarea
            placeholder={isAuthenticated ? "Paste your meeting transcript here..." : "Sign in to paste your transcript..."}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            className="min-h-[400px] md:min-h-[450px] text-lg leading-relaxed resize-none rounded-xl border shadow-sm focus:shadow-md transition-shadow"
            disabled={processMutation.isPending || !isAuthenticated || (usage && !usage.canProcess)}
            autoFocus={isAuthenticated}
            data-testid="input-transcript"
          />

          <p className="text-center text-muted-foreground text-sm" data-testid="text-subheading">
            Works in seconds · Extracts only your promises · Drafts client email
          </p>

          <Button
            onClick={handleSubmit}
            disabled={processMutation.isPending || content.trim().length < 10 || (usage && !usage.canProcess)}
            className="w-full py-7 text-lg font-medium rounded-xl"
            size="lg"
            data-testid="button-extract"
          >
            {processMutation.isPending ? (
              <>
                <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                Extracting...
              </>
            ) : !isAuthenticated ? (
              <>
                <LogIn className="w-5 h-5 mr-2" />
                Sign in to Generate
              </>
            ) : (
              <>
                <Sparkles className="w-5 h-5 mr-2" />
                Generate Tasks & Email
              </>
            )}
          </Button>
        </div>
      </main>

      <footer className="fixed bottom-0 left-0 right-0 py-4 bg-background/80 backdrop-blur-sm border-t md:relative md:border-0 md:bg-transparent">
        <p className="text-center text-xs text-muted-foreground">
          Built for coaches & consultants · <a href="/settings" className="font-medium hover:underline" data-testid="link-pricing">$19/mo</a> · <a href="/settings" className="hover:underline" data-testid="link-pricing-text">Pricing</a>
        </p>
      </footer>
    </div>
  );
}
