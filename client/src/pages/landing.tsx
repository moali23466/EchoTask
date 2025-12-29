import { Button } from "@/components/ui/button";
import { FileText } from "lucide-react";

export default function LandingPage() {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <main className="flex-1 flex flex-col items-center justify-center px-6 py-20">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-12 h-12 rounded-xl bg-primary flex items-center justify-center">
            <FileText className="w-6 h-6 text-primary-foreground" />
          </div>
          <h1 className="text-3xl font-semibold tracking-tight" data-testid="text-logo">
            EchoTask
          </h1>
        </div>

        <p className="text-muted-foreground text-lg text-center max-w-md mb-12" data-testid="text-tagline">
          Turn meeting transcripts into action
        </p>

        <Button
          size="lg"
          className="px-8 py-6 text-lg font-medium"
          onClick={() => window.location.href = "/api/login"}
          data-testid="button-get-started"
        >
          Get Started
        </Button>
      </main>

      <footer className="py-8 text-center">
        <p className="text-sm text-muted-foreground">
          $19/month after free trial
        </p>
      </footer>
    </div>
  );
}
