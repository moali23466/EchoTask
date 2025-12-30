import { useQuery, useMutation } from "@tanstack/react-query";
import { useRoute, useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { isUnauthorizedError } from "@/lib/auth-utils";
import Header from "@/components/header";
import BottomNav from "@/components/bottom-nav";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Check, 
  Copy, 
  ArrowLeft, 
  Mail, 
  Calendar,
  Bell,
  ExternalLink,
  Download,
  Clock
} from "lucide-react";
import { SiGmail } from "react-icons/si";
import type { TranscriptWithDetails, Task } from "@shared/schema";
import { useState } from "react";

// Animation variants
const fadeInUp = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -10 },
};

const stagger = {
  animate: {
    transition: {
      staggerChildren: 0.1,
    },
  },
};

const taskCard = {
  initial: { opacity: 0, scale: 0.95 },
  animate: { opacity: 1, scale: 1 },
  exit: { opacity: 0, scale: 0.95 },
  transition: { duration: 0.2 },
};

// Format date for ICS
function formatICSDate(date: Date): string {
  return date.toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
}

// Generate ICS event for a single task
function generateICSEvent(task: Task, transcriptTitle: string): string {
  const now = new Date();
  const dueDate = task.dueDate ? new Date(task.dueDate) : new Date(now.getTime() + 86400000);
  
  return `BEGIN:VEVENT
UID:${task.id}-${Date.now()}@echotask
DTSTAMP:${formatICSDate(now)}
DTSTART:${formatICSDate(dueDate)}
DTEND:${formatICSDate(new Date(dueDate.getTime() + 3600000))}
SUMMARY:${task.title}
DESCRIPTION:${task.description || ''} (From: ${transcriptTitle})
END:VEVENT`;
}

// Generate ICS file content for a single task
function generateICS(task: Task, transcriptTitle: string): string {
  return `BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//EchoTask//EN
${generateICSEvent(task, transcriptTitle)}
END:VCALENDAR`;
}

// Generate ICS file content for all tasks bundled together
function generateBundledICS(tasks: Task[], transcriptTitle: string): string {
  const events = tasks.map(task => generateICSEvent(task, transcriptTitle)).join('\n');
  return `BEGIN:VCALENDAR
VERSION:2.0
PRODID:-//EchoTask//EN
${events}
END:VCALENDAR`;
}

// Download ICS file
function downloadICS(task: Task, transcriptTitle: string) {
  const icsContent = generateICS(task, transcriptTitle);
  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `${task.title.slice(0, 30).replace(/[^a-zA-Z0-9]/g, '-')}.ics`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

// Download bundled ICS file with all tasks
function downloadAllICS(tasks: Task[], transcriptTitle: string) {
  const icsContent = generateBundledICS(tasks, transcriptTitle);
  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `${transcriptTitle.slice(0, 30).replace(/[^a-zA-Z0-9]/g, '-')}-tasks.ics`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export default function ResultPage() {
  const [, params] = useRoute("/result/:id");
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const id = params?.id;

  const [showReminders, setShowReminders] = useState(false);
  const [emailReminder, setEmailReminder] = useState(false);
  const [dailyDigest, setDailyDigest] = useState(false);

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

  const copyTask = (task: Task) => {
    const text = `${task.title}${task.dueDate ? ` (Due: ${task.dueDate})` : ""}`;
    navigator.clipboard.writeText(text);
    toast({ title: "Copied!", description: "Task copied to clipboard" });
  };

  const copyEmail = () => {
    if (!transcript?.emails?.[0]) return;
    const email = transcript.emails[0];
    const text = `Subject: ${email.subject}\n\n${email.body}`;
    navigator.clipboard.writeText(text);
    toast({ title: "Copied!", description: "Email copied to clipboard" });
  };

  const openGmail = () => {
    if (!transcript?.emails?.[0]) return;
    const email = transcript.emails[0];
    const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&su=${encodeURIComponent(email.subject)}&body=${encodeURIComponent(email.body)}`;
    window.open(gmailUrl, '_blank');
  };

  const openOutlook = () => {
    if (!transcript?.emails?.[0]) return;
    const email = transcript.emails[0];
    const outlookUrl = `https://outlook.live.com/mail/0/deeplink/compose?subject=${encodeURIComponent(email.subject)}&body=${encodeURIComponent(email.body)}`;
    window.open(outlookUrl, '_blank');
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex flex-col bg-background">
        <Header />
        <main className="flex-1 flex items-center justify-center">
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex flex-col items-center gap-4"
          >
            <div className="w-12 h-12 rounded-full bg-primary/20 animate-pulse" />
            <div className="h-2 w-32 bg-muted rounded animate-pulse" />
            <p className="text-sm text-muted-foreground">Analyzing your transcript...</p>
          </motion.div>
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
          <Button variant="outline" onClick={() => navigate("/app")}>
            <ArrowLeft className="w-4 h-4 mr-2" />
            Go back
          </Button>
        </main>
      </div>
    );
  }

  const email = transcript.emails?.[0];
  const clientName = email?.recipientName;
  const today = new Date().toLocaleDateString('en-US', { 
    weekday: 'long', 
    year: 'numeric', 
    month: 'long', 
    day: 'numeric' 
  });

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Header />

      <motion.main 
        initial="initial"
        animate="animate"
        variants={stagger}
        className="flex-1 px-4 py-6 pb-24 md:pb-8 max-w-2xl mx-auto w-full space-y-6"
      >
        <motion.div variants={fadeInUp} className="flex items-center gap-4">
          <Button variant="ghost" size="sm" onClick={() => navigate("/app")} data-testid="button-back">
            <ArrowLeft className="w-4 h-4 mr-2" />
            New transcript
          </Button>
        </motion.div>

        <motion.div variants={fadeInUp}>
          <p className="text-sm text-muted-foreground mb-1" data-testid="text-context">
            Follow-up from your call{clientName ? ` with ${clientName}` : ""} - {today}
          </p>
          <h1 className="text-xl font-semibold" data-testid="text-title">
            {transcript.title || "Meeting Notes"}
          </h1>
        </motion.div>

        <motion.div variants={fadeInUp}>
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-lg">
                <Check className="w-5 h-5 text-primary" />
                Your Promises
              </CardTitle>
              <p className="text-sm text-muted-foreground">
                {transcript.tasks?.length || 0} commitments you made during this call
              </p>
            </CardHeader>
            <CardContent className="space-y-3">
              <AnimatePresence mode="popLayout">
                {transcript.tasks?.map((task, index) => (
                  <motion.div
                    key={task.id}
                    layout
                    variants={taskCard}
                    initial="initial"
                    animate="animate"
                    exit="exit"
                    transition={{ delay: index * 0.05 }}
                    className={`group relative p-4 rounded-lg border bg-card transition-all ${
                      task.completed ? "opacity-60" : ""
                    }`}
                    data-testid={`task-card-${task.id}`}
                  >
                    <div className="flex items-start gap-3">
                      <motion.div
                        whileTap={{ scale: 0.9 }}
                        className="mt-0.5"
                      >
                        <Checkbox
                          checked={task.completed || false}
                          onCheckedChange={(checked) => 
                            toggleMutation.mutate({ taskId: task.id, completed: !!checked })
                          }
                          className="data-[state=checked]:bg-primary data-[state=checked]:border-primary"
                          data-testid={`checkbox-task-${task.id}`}
                        />
                      </motion.div>
                      <div className="flex-1 min-w-0">
                        <p className={`font-medium leading-tight ${task.completed ? "line-through text-muted-foreground" : ""}`}>
                          {task.title}
                        </p>
                        {task.description && (
                          <p className="text-sm text-muted-foreground mt-1">{task.description}</p>
                        )}
                        {task.dueDate && (
                          <div className="flex items-center gap-1.5 mt-2 text-xs text-muted-foreground">
                            <Clock className="w-3.5 h-3.5" />
                            <span>Due: {task.dueDate}</span>
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => copyTask(task)}
                          data-testid={`button-copy-task-${task.id}`}
                        >
                          <Copy className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => downloadICS(task, transcript.title || "Meeting")}
                          data-testid={`button-calendar-task-${task.id}`}
                        >
                          <Calendar className="w-4 h-4" />
                        </Button>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>
            </CardContent>
          </Card>
        </motion.div>

        <motion.div variants={fadeInUp}>
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <CardTitle className="flex items-center gap-2 text-lg">
                    <Bell className="w-5 h-5" />
                    Set reminders for these tasks?
                  </CardTitle>
                  <p className="text-sm text-muted-foreground mt-1">
                    Never forget what you promised
                  </p>
                </div>
                <Switch
                  checked={showReminders}
                  onCheckedChange={setShowReminders}
                  data-testid="switch-show-reminders"
                />
              </div>
            </CardHeader>
            <AnimatePresence>
              {showReminders && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                >
                  <CardContent className="space-y-4 border-t pt-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <Mail className="w-4 h-4 text-muted-foreground" />
                        <div>
                          <p className="text-sm font-medium">Email reminder tomorrow morning</p>
                          <p className="text-xs text-muted-foreground">Receive a summary at 8am</p>
                        </div>
                      </div>
                      <Switch
                        checked={emailReminder}
                        onCheckedChange={setEmailReminder}
                        data-testid="switch-email-reminder"
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <Calendar className="w-4 h-4 text-muted-foreground" />
                        <div>
                          <p className="text-sm font-medium">Add all to Google Calendar</p>
                          <p className="text-xs text-muted-foreground">Download .ics file with all tasks</p>
                        </div>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          if (transcript.tasks && transcript.tasks.length > 0) {
                            downloadAllICS(transcript.tasks, transcript.title || "Meeting");
                            toast({ title: "Downloaded!", description: "Calendar file ready to import" });
                          }
                        }}
                        data-testid="button-download-all-ics"
                      >
                        <Download className="w-4 h-4 mr-2" />
                        Download
                      </Button>
                    </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <Bell className="w-4 h-4 text-muted-foreground" />
                        <div>
                          <p className="text-sm font-medium">Daily digest</p>
                          <p className="text-xs text-muted-foreground">Morning email with unfinished tasks</p>
                        </div>
                      </div>
                      <Switch
                        checked={dailyDigest}
                        onCheckedChange={setDailyDigest}
                        data-testid="switch-daily-digest"
                      />
                    </div>
                  </CardContent>
                </motion.div>
              )}
            </AnimatePresence>
          </Card>
        </motion.div>

        {email && (
          <motion.div variants={fadeInUp}>
            <Card>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Mail className="w-5 h-5" />
                  Draft Follow-Up Email
                </CardTitle>
                <p className="text-sm text-muted-foreground">
                  Ready to send{clientName ? ` to ${clientName}` : ""}
                </p>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <p className="text-xs uppercase tracking-wide text-muted-foreground mb-1">Subject</p>
                  <p className="font-medium" data-testid="text-email-subject">{email.subject}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wide text-muted-foreground mb-2">Message</p>
                  <motion.div 
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 0.3 }}
                    className="whitespace-pre-wrap text-sm bg-muted/30 p-4 rounded-lg border leading-relaxed"
                    data-testid="text-email-body"
                  >
                    {email.body}
                  </motion.div>
                </div>
                <div className="flex flex-wrap gap-2 pt-2">
                  <Button variant="outline" onClick={copyEmail} data-testid="button-copy-email">
                    <Copy className="w-4 h-4 mr-2" />
                    Copy Email
                  </Button>
                  <Button variant="outline" onClick={openGmail} data-testid="button-open-gmail">
                    <SiGmail className="w-4 h-4 mr-2" />
                    Open in Gmail
                  </Button>
                  <Button variant="outline" onClick={openOutlook} data-testid="button-open-outlook">
                    <ExternalLink className="w-4 h-4 mr-2" />
                    Open in Outlook
                  </Button>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </motion.main>

      <BottomNav />
    </div>
  );
}
