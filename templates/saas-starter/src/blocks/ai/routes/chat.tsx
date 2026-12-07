import { createFileRoute } from "@tanstack/react-router";
import { ChatPanel } from "#/blocks/ai/components/chat-panel.tsx";
import { ensureSignedIn } from "#/blocks/auth/api/guard.ts";
import { Card, CardContent, CardHeader, CardTitle } from "#/blocks/ui/components/card.tsx";

export const Route = createFileRoute("/chat")({
  beforeLoad: ensureSignedIn,
  component: ChatPage,
});

function ChatPage() {
  return (
    <main className="mx-auto flex max-w-2xl flex-col gap-6 px-4 py-12">
      <Card>
        <CardHeader>
          <CardTitle>Chat</CardTitle>
        </CardHeader>
        <CardContent>
          <ChatPanel />
        </CardContent>
      </Card>
    </main>
  );
}
