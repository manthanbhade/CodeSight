"use client";

import { Suspense, use } from "react";

import { ChatView } from "@/components/chat/chat-view";
import { RequireAuth } from "@/components/providers/require-auth";

function ChatPageContent({
  params,
}: {
  params: Promise<{ repoId: string }>;
}) {
  const { repoId } = use(params);
  return <ChatView repoId={repoId} />;
}

export default function ChatPage({
  params,
}: {
  params: Promise<{ repoId: string }>;
}) {
  return (
    <RequireAuth>
      <Suspense fallback={null}>
        <ChatPageContent params={params} />
      </Suspense>
    </RequireAuth>
  );
}