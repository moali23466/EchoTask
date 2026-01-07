import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { AudioLines, CheckCircle2, Mail, Clock, Sparkles, ArrowRight } from "lucide-react";
import { Link } from "wouter";

export default function LandingPage() {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <header className="flex items-center justify-between px-6 py-4 border-b">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center">
            <AudioLines className="w-4 h-4 text-primary-foreground" />
          </div>
          <span className="text-xl tracking-tight">
            <span className="font-semibold">echo</span>
            <span className="font-light">task</span>
          </span>
        </div>
        <Button onClick={() => window.location.href = "/api/login"} data-testid="button-login">
          Sign in
        </Button>
      </header>

      <main className="flex-1">
        <section className="px-6 py-20 md:py-32">
          <div className="max-w-3xl mx-auto text-center">
            <h1 className="text-4xl md:text-5xl font-semibold tracking-tight mb-6" data-testid="text-headline">
              Turn meeting transcripts into action
            </h1>
            <p className="text-lg md:text-xl text-muted-foreground mb-10 max-w-2xl mx-auto" data-testid="text-subheadline">
              Paste your coaching call transcript. Get a clear list of what you promised — plus a ready-to-send follow-up email.
            </p>
            <Button size="lg" className="gap-2" onClick={() => window.location.href = "/api/login"} data-testid="button-get-started">
              Get started free
              <ArrowRight className="w-4 h-4" />
            </Button>
            <p className="text-sm text-muted-foreground mt-4">
              10 free transcripts · No credit card required
            </p>
          </div>
        </section>

        <section className="px-6 py-16 bg-muted/30">
          <div className="max-w-4xl mx-auto">
            <h2 className="text-2xl font-semibold text-center mb-12" data-testid="text-how-it-works">
              How it works
            </h2>
            <div className="grid md:grid-cols-3 gap-8">
              <div className="text-center">
                <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                  <span className="text-lg font-semibold text-primary">1</span>
                </div>
                <h3 className="font-medium mb-2">Paste your transcript</h3>
                <p className="text-sm text-muted-foreground">
                  Copy your meeting transcript from Zoom, Otter, Fathom, or any other tool
                </p>
              </div>
              <div className="text-center">
                <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                  <span className="text-lg font-semibold text-primary">2</span>
                </div>
                <h3 className="font-medium mb-2">AI extracts your promises</h3>
                <p className="text-sm text-muted-foreground">
                  We find every "I'll..." commitment you made and turn them into tasks
                </p>
              </div>
              <div className="text-center">
                <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                  <span className="text-lg font-semibold text-primary">3</span>
                </div>
                <h3 className="font-medium mb-2">Send your follow-up</h3>
                <p className="text-sm text-muted-foreground">
                  Get a personalized email draft ready to copy into Gmail or Outlook
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="px-6 py-16">
          <div className="max-w-4xl mx-auto">
            <h2 className="text-2xl font-semibold text-center mb-12" data-testid="text-features">
              Built for busy coaches
            </h2>
            <div className="grid md:grid-cols-2 gap-6">
              <Card className="p-6">
                <div className="flex gap-4">
                  <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-medium mb-1">Smart task extraction</h3>
                    <p className="text-sm text-muted-foreground">
                      Catches every commitment — even casual ones like "I'll ping them" or "Let me check on that"
                    </p>
                  </div>
                </div>
              </Card>
              <Card className="p-6">
                <div className="flex gap-4">
                  <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                    <Mail className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-medium mb-1">Ready-to-send emails</h3>
                    <p className="text-sm text-muted-foreground">
                      Professional follow-up emails with your client's name and specific deadlines
                    </p>
                  </div>
                </div>
              </Card>
              <Card className="p-6">
                <div className="flex gap-4">
                  <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                    <Clock className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-medium mb-1">Resolved deadlines</h3>
                    <p className="text-sm text-muted-foreground">
                      "Next Monday" becomes a real date — no more mental math
                    </p>
                  </div>
                </div>
              </Card>
              <Card className="p-6">
                <div className="flex gap-4">
                  <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                    <Sparkles className="w-5 h-5 text-primary" />
                  </div>
                  <div>
                    <h3 className="font-medium mb-1">Group call support</h3>
                    <p className="text-sm text-muted-foreground">
                      Works with team calls — organizes tasks by person and addresses everyone in the email
                    </p>
                  </div>
                </div>
              </Card>
            </div>
          </div>
        </section>

        <section className="px-6 py-20 bg-muted/30">
          <div className="max-w-2xl mx-auto text-center">
            <h2 className="text-2xl font-semibold mb-4" data-testid="text-cta">
              Stop losing track of promises
            </h2>
            <p className="text-muted-foreground mb-8">
              Try EchoTask free — 10 transcripts included. Process your first transcript in seconds.
            </p>
            <Button size="lg" className="gap-2" onClick={() => window.location.href = "/api/login"} data-testid="button-try-now">
              Get started free
              <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
        </section>
      </main>

      <footer className="px-6 py-8 border-t">
        <div className="max-w-4xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded bg-primary flex items-center justify-center">
              <AudioLines className="w-3 h-3 text-primary-foreground" />
            </div>
            <span className="text-sm">
              <span className="font-semibold">echo</span>
              <span className="font-light">task</span>
            </span>
          </div>
          <div className="flex items-center gap-6 text-sm text-muted-foreground">
            <Link href="/settings">
              <span className="hover:text-foreground transition-colors cursor-pointer">Pricing</span>
            </Link>
            <span>$19/month after free trial</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
