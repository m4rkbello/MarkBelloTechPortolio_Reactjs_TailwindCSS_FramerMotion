import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Bot, Send, X } from 'lucide-react';
import { askGemini } from '../lib/gemini';

const GREETING =
  "Hi! I'm BoyBoy Bot. Ask me anything about Mark Bello: his skills, projects, experience, or how to contact him.";

const SUGGESTIONS = [
  'What is Mark\u2019s tech stack?',
  'Show me his best projects',
  'What is his work experience?',
  'How can I contact him?',
];

// Simple greetings are answered instantly, without using your API quota.
const GREETING_PATTERN =
  /^(hi|hello|hey|yo|good (morning|afternoon|evening)|kumusta|kamusta|maayong (buntag|hapon|gabii))( there| po)?[\s!.?]*$/i;
const GREETING_REPLY =
  'Hello! \u{1F44B} Great to have you here. What would you like to know about Mark? Tap a question below or type your own.';

export default function ChatBot() {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState([{ role: 'assistant', content: GREETING }]);
  const endRef = useRef(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading, open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  // Keep offering questions the visitor hasn't asked yet.
  const remaining = SUGGESTIONS.filter((s) => !messages.some((m) => m.content === s));

  async function send(text) {
    const content = text.trim();
    if (!content || loading) return;

    const next = [...messages, { role: 'user', content }];
    setMessages(next);
    setInput('');
    setLoading(true);

    if (GREETING_PATTERN.test(content)) {
      setTimeout(() => {
        setMessages((m) => [...m, { role: 'assistant', content: GREETING_REPLY }]);
        setLoading(false);
      }, 500);
      return;
    }

    try {
      const reply = await askGemini(next.slice(1)); // skip UI-only greeting
      setMessages((m) => [...m, { role: 'assistant', content: reply }]);
    } catch (err) {
      setMessages((m) => [
        ...m,
        { role: 'assistant', content: err.message || 'Something went wrong. Please try again.' },
      ]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.97 }}
            transition={{ duration: 0.2 }}
            role="dialog"
            aria-label="Chat with MarkBot"
            className="fixed bottom-24 right-4 sm:right-6 z-[80] w-[calc(100vw-2rem)] sm:w-96 h-[32rem] max-h-[75vh] flex flex-col rounded-2xl border border-[#00FF00]/30 bg-black/95 backdrop-blur shadow-[0_0_30px_rgba(0,255,0,0.12)] overflow-hidden"
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-neutral-800">
              <div className="flex items-center gap-2">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inline-flex h-full w-full rounded-full bg-[#00FF00] opacity-60 animate-ping" />
                  <span className="relative inline-flex h-2 w-2 rounded-full bg-[#00FF00]" />
                </span>
                <span className="font-mono text-sm text-[#00FF00]">MarkBot</span>
                <span className="text-xs text-neutral-500">about Mark Bello</span>
              </div>
              <button onClick={() => setOpen(false)} aria-label="Close chat" className="text-neutral-400 hover:text-[#00FF00] transition-colors">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3">
              {messages.map((m, i) => (
                <div key={i} className={m.role === 'user' ? 'flex justify-end' : 'flex justify-start'}>
                  <div
                    className={
                      'max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3 py-2 text-sm leading-relaxed ' +
                      (m.role === 'user'
                        ? 'bg-[#00FF00] text-black rounded-br-sm'
                        : 'bg-neutral-900 text-neutral-200 border border-neutral-800 rounded-bl-sm')
                    }
                  >
                    {m.content}
                  </div>
                </div>
              ))}

              {loading && (
                <div className="flex justify-start">
                  <div className="bg-neutral-900 border border-neutral-800 rounded-2xl rounded-bl-sm px-3 py-2 text-sm text-[#00FF00] font-mono">
                    typing...
                  </div>
                </div>
              )}

              {!loading && remaining.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {remaining.map((s) => (
                    <button
                      key={s}
                      onClick={() => send(s)}
                      className="text-xs px-3 py-1.5 rounded-full border border-[#00FF00]/30 text-neutral-300 hover:text-[#00FF00] hover:border-[#00FF00] transition-colors"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              )}
              <div ref={endRef} />
            </div>

            <form
              onSubmit={(e) => { e.preventDefault(); send(input); }}
              className="flex items-center gap-2 p-3 border-t border-neutral-800"
            >
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                maxLength={500}
                placeholder="Ask about Mark..."
                className="flex-1 bg-neutral-950 border border-neutral-800 focus:border-[#00FF00] outline-none rounded-lg px-3 py-2 text-sm text-white placeholder:text-neutral-600"
              />
              <button
                type="submit"
                disabled={loading || !input.trim()}
                aria-label="Send"
                className="p-2 rounded-lg bg-[#00FF00] text-black disabled:opacity-40 hover:brightness-110 transition"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      <button
        onClick={() => setOpen((o) => !o)}
        aria-label={open ? 'Close chat' : 'Open chat with MarkBot'}
        className="fixed bottom-6 right-4 sm:right-6 z-[80] h-14 w-14 rounded-full bg-[#00FF00] text-black grid place-items-center shadow-[0_0_20px_rgba(0,255,0,0.45)] hover:scale-105 transition-transform"
      >
        {open ? <X className="w-6 h-6" /> : <Bot className="w-6 h-6" />}
      </button>
    </>
  );
}