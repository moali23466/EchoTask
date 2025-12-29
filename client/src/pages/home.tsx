import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import { isUnauthorizedError } from "@/lib/auth-utils";
import { useAuth } from "@/hooks/use-auth";
import Header from "@/components/header";
import BottomNav from "@/components/bottom-nav";
import { Loader2, Sparkles } from "lucide-react";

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
      <Header />

      <main className="flex-1 flex flex-col items-center justify-center px-4 py-8 pb-24 md:pb-8">
        <div className="w-full max-w-2xl space-y-6">
          <div className="text-center mb-8">
            <h2 className="text-2xl font-semibold mb-2" data-testid="text-heading">
              Paste your transcript
            </h2>
            <p className="text-muted-foreground" data-testid="text-subheading">
              We'll extract tasks and draft your follow-up email
            </p>
          </div>

          <Textarea
            placeholder="Paste your meeting transcript here..."
            value={content}
            onChange={(e) => setContent(e.target.value)}
            className="min-h-[300px] md:min-h-[400px] text-base resize-none"
            disabled={processMutation.isPending}
            data-testid="input-transcript"
          />

          <Button
            onClick={handleSubmit}
            disabled={processMutation.isPending || content.trim().length < 10}
            className="w-full py-6 text-lg font-medium"
            size="lg"
            data-testid="button-extract"
          >
            {processMutation.isPending ? (
              <>
                <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                Processing...
              </>
            ) : (
              <>
                <Sparkles className="w-5 h-5 mr-2" />
                Extract Tasks
              </>
            )}
          </Button>
        </div>
      </main>

      <BottomNav />
    </div>
  );
}
