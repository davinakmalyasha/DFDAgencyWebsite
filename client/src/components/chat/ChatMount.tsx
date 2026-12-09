'use client';

// Loaded lazily (see LazyChat): the full chat surface (provider + panel)
// stays out of the initial bundle until the visitor shows intent.
import { ChatProvider } from './ChatProvider';
import { ChatPanel, ChatWidget } from './ChatPanel';

export function ChatMount({ defaultOpen = false }: { defaultOpen?: boolean }) {
  return (
    <ChatProvider defaultOpen={defaultOpen}>
      <ChatPanel />
      <ChatWidget />
    </ChatProvider>
  );
}
