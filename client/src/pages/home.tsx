import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { isUnauthorizedError } from "@/lib/auth-utils";
import { useAuth } from "@/hooks/use-auth";
import { Loader2, Sparkles, AudioLines, Settings } from "lucide-react";

export default function HomePage() {
  const [content, setContent] = useState("");
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const { user } = useAuth();

  const processMutation = useMutation({
    mutationFn: async (transcript: string) => {
      const res = await apiRequest("POST", "/api/transcripts/process", { content: transcript });
      return res.json();
    },
    onSuccess: (data) => {
      navigate(`/result/${data.transcript.id}`);
    },
    onError: (error: Error) => {
      if (isUnauthorizedError(error)) {
        toast({
          title: "Session expired",
          description: "Please log in again",
          variant: "destructive",
        });
        setTimeout(() => window.location.href = "/api/login", 500);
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
    if (!user) {
      toast({
        title: "Sign in required",
        description: "Please sign in to extract tasks",
      });
      setTimeout(() => window.location.href = "/api/login", 500);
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
    processMutation.mutate(content);
  };

  return (
    <div className="min-h-screen flex flex-col bg-background">
      {/* Header with designed logo and user menu */}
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
          {user && (
            <Button 
              variant="ghost" 
              size="icon" 
              onClick={() => navigate("/settings")}
              data-testid="button-settings"
            >
              <Settings className="w-5 h-5 text-muted-foreground" />
            </Button>
          )}
        </div>
      </header>

      {/* Main content - huge centered input */}
      <main className="flex-1 flex flex-col items-center px-4 md:px-8 pb-32 md:pb-16">
        <div className="w-full max-w-3xl space-y-8">
          {/* Giant textarea */}
          <Textarea
            placeholder="Paste your meeting transcript here..."
            value={content}
            onChange={(e) => setContent(e.target.value)}
            className="min-h-[400px] md:min-h-[450px] text-lg leading-relaxed resize-none rounded-xl border shadow-sm focus:shadow-md transition-shadow"
            disabled={processMutation.isPending}
            autoFocus
            data-testid="input-transcript"
          />

          {/* Subtext */}
          <p className="text-center text-muted-foreground text-sm" data-testid="text-subheading">
            Works in seconds · Extracts only your promises · Drafts client email
          </p>

          {/* Primary action button */}
          <Button
            onClick={handleSubmit}
            disabled={processMutation.isPending || content.trim().length < 10}
            className="w-full py-7 text-lg font-medium rounded-xl"
            size="lg"
            data-testid="button-extract"
          >
            {processMutation.isPending ? (
              <>
                <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                Extracting...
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

      {/* Footer with pricing links */}
      <footer className="fixed bottom-0 left-0 right-0 py-4 bg-background/80 backdrop-blur-sm border-t md:relative md:border-0 md:bg-transparent">
        <p className="text-center text-xs text-muted-foreground">
          Built for coaches & consultants · <a href="/settings" className="font-medium hover:underline" data-testid="link-pricing">$19/mo</a> · <a href="/settings" className="hover:underline" data-testid="link-pricing-text">Pricing</a>
        </p>
      </footer>
    </div>
  );
}
