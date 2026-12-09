'use client';

// Lazy chat entry: renders only a lightweight shell button on page load.
// The real chat (provider, panel, persisted history) is code-split behind
// ChatMount and loads on first intent — hover/focus preloads it closed, a
// tap/click opens it directly. Zero chat JS or storage reads before intent.
import { useState } from 'react';
import dynamic from 'next/dynamic';
import { usePathname } from 'next/navigation';
import { MessageCircle } from 'lucide-react';
import { useDictionary } from '@/i18n/provider';
import { stripLocale } from '@/i18n/config';

const ChatMount = dynamic(() => import('./ChatMount').then((m) => m.ChatMount), { ssr: false });

export function LazyChat() {
  const dict = useDictionary();
  const pathname = usePathname();
  const [activated, setActivated] = useState(false);
  const [openOnMount, setOpenOnMount] = useState(false);

  const path = stripLocale(pathname || '/');
  if (path.startsWith('/admin') || path.startsWith('/order') || path === '/client/login') return null;

  if (activated) return <ChatMount defaultOpen={openOnMount} />;

  const preload = () => setActivated(true);
  return (
    <button
      onMouseEnter={preload}
      onFocus={preload}
      onClick={() => {
        setOpenOnMount(true);
        setActivated(true);
      }}
      aria-label={dict.chat.open}
      className="group fixed bottom-5 right-4 z-[70] flex h-14 items-center gap-0 rounded-full bg-zinc-950 pl-4 pr-4 text-white shadow-lg shadow-zinc-950/25 transition-all duration-200 hover:-translate-y-0.5 hover:bg-zinc-800 sm:right-6"
    >
      <MessageCircle className="h-5 w-5" />
      <span className="max-w-0 overflow-hidden whitespace-nowrap text-[13px] font-semibold opacity-0 transition-all duration-300 group-hover:ml-2 group-hover:max-w-[120px] group-hover:opacity-100">
        {dict.chat.title}
      </span>
    </button>
  );
}
