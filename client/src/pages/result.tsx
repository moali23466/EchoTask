import { useQuery, useMutation } from "@tanstack/react-query";
import { useRoute, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { isUnauthorizedError } from "@/lib/auth-utils";
import Header from "@/components/header";
import BottomNav from "@/components/bottom-nav";
import { Check, Copy, ArrowLeft, Mail, CheckSquare } from "lucide-react";
import type { TranscriptWithDetails } from "@shared/schema";

export default function ResultPage() {
  const [, params] = useRoute("/result/:id");
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const id = params?.id;

  const { data: transcript, isLoading, error } = useQuery<TranscriptWithDetails>({
    queryKey: ["/api/transcripts", id],
    queryFn: async () => {
      const res = await fetch(`/api/transcripts/${id}`, { credentials: "include" });
      if (!res.ok) throw new Error(`${res.status}: ${res.statusText}`);
      return res.json();
    },
    enabled: !!id,
  });

  const toggleMutation = useMutation({
    mutationFn: async ({ taskId, completed }: { taskId: number; completed: boolean }) => {
      const res = await apiRequest("PATCH", `/api/tasks/${taskId}/toggle`, { completed });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/transcripts", id] });
    },
    onError: (error: Error) => {
      if (isUnauthorizedError(error)) {
        toast({ title: "Session expired", description: "Please log in again", variant: "destructive" });
        setTimeout(() => window.location.href = "/api/login", 500);
      }
    },
  });

  const copyTasks = () => {
    if (!transcript?.tasks) return;
    const text = transcript.tasks.map((t, i) => `${i + 1}. ${t.title}${t.description ? `\n   ${t.description}` : ""}`).join("\n");
    navigator.clipboard.writeText(text);
    toast({ title: "Copied!", description: "Tasks copied to clipboard" });
  };

  const copyEmail = () => {
    if (!transcript?.emails?.[0]) return;
    const email = transcript.emails[0];
    const text = `Subject: ${email.subject}\n\n${email.body}`;
    navigator.clipboard.writeText(text);
    toast({ title: "Copied!", description: "Email copied to clipboard" });
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex flex-col bg-background">
        <Header />
        <main className="flex-1 flex items-center justify-center">
          <div className="animate-pulse flex flex-col items-center gap-4">
            <div className="w-12 h-12 rounded-full bg-primary/20" />
            <div className="h-2 w-24 bg-muted rounded" />
          </div>
        </main>
      </div>
    );
  }

  if (error || !transcript) {
    return (
      <div className="min-h-screen flex flex-col bg-background">
        <Header />
        <main className="flex-1 flex flex-col items-center justify-center gap-4 px-4">
          <p className="text-muted-foreground">Transcript not found</p>
          <Button variant="outline" onClick={() => navigate("/")}>
            <ArrowLeft className="w-4 h-4 mr-2" />
            Go back
          </Button>
        </main>
      </div>
    );
  }

  const email = transcript.emails?.[0];

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />

      <main className="flex-1 px-4 py-6 pb-24 md:pb-8 max-w-2xl mx-auto w-full space-y-6">
        <div className="flex items-center justify-between gap-4">
          <Button variant="ghost" size="sm" onClick={() => navigate("/")} data-testid="button-back">
            <ArrowLeft className="w-4 h-4 mr-2" />
            New transcript
          </Button>
        </div>

        <div>
          <h1 className="text-xl font-semibold mb-1" data-testid="text-title">
            {transcript.title || "Meeting Notes"}
          </h1>
          <p className="text-sm text-muted-foreground" data-testid="text-date">
            {new Date(transcript.createdAt).toLocaleDateString()}
          </p>
        </div>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
            <CardTitle className="flex items-center gap-2 text-lg">
              <CheckSquare className="w-5 h-5" />
              Tasks
            </CardTitle>
            <Button variant="outline" size="sm" onClick={copyTasks} data-testid="button-copy-tasks">
              <Copy className="w-4 h-4 mr-2" />
              Copy All
            </Button>
          </CardHeader>
          <CardContent className="space-y-3">
            {transcript.tasks?.map((task) => (
              <div
                key={task.id}
                className="flex items-start gap-3 p-3 rounded-lg bg-muted/50"
                data-testid={`task-item-${task.id}`}
              >
                <Checkbox
                  checked={task.completed || false}
                  onCheckedChange={(checked) => 
                    toggleMutation.mutate({ taskId: task.id, completed: !!checked })
                  }
                  data-testid={`checkbox-task-${task.id}`}
                />
                <div className="flex-1 min-w-0">
                  <p className={`font-medium ${task.completed ? "line-through text-muted-foreground" : ""}`}>
                    {task.title}
                  </p>
                  {task.description && (
                    <p className="text-sm text-muted-foreground mt-1">{task.description}</p>
                  )}
                  {task.dueDate && (
                    <p className="text-xs text-muted-foreground mt-1">Due: {task.dueDate}</p>
                  )}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        {email && (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
              <CardTitle className="flex items-center gap-2 text-lg">
                <Mail className="w-5 h-5" />
                Follow-up Email
              </CardTitle>
              <Button variant="outline" size="sm" onClick={copyEmail} data-testid="button-copy-email">
                <Copy className="w-4 h-4 mr-2" />
                Copy
              </Button>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div>
                  <p className="text-sm text-muted-foreground">Subject</p>
                  <p className="font-medium" data-testid="text-email-subject">{email.subject}</p>
                </div>
                <div>
                  <p className="text-sm text-muted-foreground mb-2">Body</p>
                  <div 
                    className="whitespace-pre-wrap text-sm bg-muted/50 p-4 rounded-lg"
                    data-testid="text-email-body"
                  >
                    {email.body}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </main>

      <BottomNav />
    </div>
  );
}
