import { useQuery, useMutation } from "@tanstack/react-query";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { isUnauthorizedError } from "@/lib/auth-utils";
import Header from "@/components/header";
import BottomNav from "@/components/bottom-nav";
import { FileText, Trash2, ChevronRight, Clock } from "lucide-react";
import type { TranscriptWithDetails } from "@shared/schema";

export default function HistoryPage() {
  const [, navigate] = useLocation();
  const { toast } = useToast();

  const { data: transcripts, isLoading } = useQuery<TranscriptWithDetails[]>({
    queryKey: ["/api/transcripts"],
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/transcripts/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/transcripts"] });
      toast({ title: "Deleted", description: "Transcript removed" });
    },
    onError: (error: Error) => {
      if (isUnauthorizedError(error)) {
        toast({ title: "Session expired", description: "Please log in again", variant: "destructive" });
        setTimeout(() => window.location.href = "/api/login", 500);
        return;
      }
      toast({ title: "Error", description: "Failed to delete", variant: "destructive" });
    },
  });

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />

      <main className="flex-1 px-4 py-6 pb-24 md:pb-8 max-w-2xl mx-auto w-full">
        <h1 className="text-2xl font-semibold mb-6" data-testid="text-history-heading">
          History
        </h1>

        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-20 bg-muted animate-pulse rounded-lg" />
            ))}
          </div>
        ) : !transcripts?.length ? (
          <div className="text-center py-12">
            <FileText className="w-12 h-12 mx-auto text-muted-foreground/50 mb-4" />
            <p className="text-muted-foreground mb-4">No transcripts yet</p>
            <Button onClick={() => navigate("/app")} data-testid="button-first-transcript">
              Process your first transcript
            </Button>
          </div>
        ) : (
          <div className="space-y-3">
            {transcripts.map((t) => (
              <Card 
                key={t.id} 
                className="hover-elevate cursor-pointer"
                onClick={() => navigate(`/result/${t.id}`)}
                data-testid={`card-transcript-${t.id}`}
              >
                <CardContent className="p-4 flex items-center gap-4">
                  <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0">
                    <FileText className="w-5 h-5 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-medium truncate" data-testid={`text-title-${t.id}`}>
                      {t.title || "Meeting Notes"}
                    </p>
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Clock className="w-3 h-3" />
                      <span>{new Date(t.createdAt).toLocaleDateString()}</span>
                      <span className="text-muted-foreground/50">|</span>
                      <span>{t.tasks?.length || 0} tasks</span>
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteMutation.mutate(t.id);
                    }}
                    data-testid={`button-delete-${t.id}`}
                  >
                    <Trash2 className="w-4 h-4 text-muted-foreground" />
                  </Button>
                  <ChevronRight className="w-5 h-5 text-muted-foreground" />
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </main>

      <BottomNav />
    </div>
  );
}
