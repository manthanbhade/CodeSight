"use client";

import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useCallback, useRef, useState } from "react";

import { api, type ChatMessage } from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";
import { streamChatMessage } from "@/lib/stream-chat";
import { toast } from "@/components/ui/toast";

function uniqueMessages(messages: ChatMessage[]): ChatMessage[] {
  return Array.from(
    new Map(messages.map((message) => [message.id, message])).values()
  );
}

export function useChatSessions(repositoryId: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.chat.sessions(repositoryId),
    queryFn: () => api.listSessions(repositoryId),
    enabled: Boolean(repositoryId) && enabled,
  });
}

export function useChatMessages(sessionId: string | null) {
  return useQuery({
    queryKey: queryKeys.chat.messages(sessionId ?? ""),
    queryFn: async () => {
      const messages = await api.getMessages(sessionId!);
      return uniqueMessages(messages);
    },
    enabled: Boolean(sessionId),
  });
}

export function useCreateChatSession(repositoryId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (title?: string) =>
      api.createSession(repositoryId, title),

    onSuccess: (session) => {
      void queryClient.invalidateQueries({
        queryKey: queryKeys.chat.sessions(repositoryId),
      });

      queryClient.setQueryData(
        queryKeys.chat.messages(session.id),
        []
      );
    },

    onError: (error: Error) => {
      toast.add({
        title: "Could not create chat",
        description: error.message,
        type: "error",
      });
    },
  });
}

export function useStreamChat(sessionId: string | null) {
  const queryClient = useQueryClient();

  const [streaming, setStreaming] = useState(false);
  const [streamText, setStreamText] = useState("");

  const abortRef = useRef<AbortController | null>(null);

  const send = useCallback(
    async (content: string) => {
      if (!sessionId || !content.trim() || abortRef.current) {
        return;
      }

      const controller = new AbortController();
      abortRef.current = controller;

      const queryKey = queryKeys.chat.messages(sessionId);
      const optimisticId = `temp-${crypto.randomUUID()}`;

      const optimistic: ChatMessage = {
        id: optimisticId,
        role: "USER",
        content: content.trim(),
        citations: [],
        createdAt: new Date().toISOString(),
      };

      setStreaming(true);
      setStreamText("");

      try {
        await queryClient.cancelQueries({ queryKey });

        queryClient.setQueryData<ChatMessage[]>(
          queryKey,
          (prev) =>
            uniqueMessages([...(prev ?? []), optimistic])
        );

        await streamChatMessage(sessionId, content.trim(), {
          signal: controller.signal,

          onUserMessage: (message) => {
            queryClient.setQueryData<ChatMessage[]>(
              queryKey,
              (prev) =>
                uniqueMessages([
                  ...(prev ?? []).filter(
                    (m) => m.id !== optimisticId
                  ),
                  message,
                ])
            );
          },

          onToken: (token) => {
            setStreamText((prev) => prev + token);
          },

          onAssistantMessage: (message) => {
            queryClient.setQueryData<ChatMessage[]>(
              queryKey,
              (prev) =>
                uniqueMessages([...(prev ?? []), message])
            );

            setStreamText("");
          },
        });
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          toast.add({
            title: "Message failed",
            description:
              err instanceof Error
                ? err.message
                : "Unknown error",
            type: "error",
          });
        }
      } finally {
        queryClient.setQueryData<ChatMessage[]>(
          queryKey,
          (prev) =>
            (prev ?? []).filter(
              (m) => m.id !== optimisticId
            )
        );

        abortRef.current = null;

        setStreamText("");
        setStreaming(false);

        void queryClient.invalidateQueries({ queryKey });
      }
    },
    [sessionId, queryClient]
  );

  const stop = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  return { send, stop, streaming, streamText };
}