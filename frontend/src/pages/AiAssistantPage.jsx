import { useEffect, useState } from 'react';
import { Sparkles, Send, Bot, User as UserIcon, Info, Loader2 } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

const SUGGESTED_QUESTIONS = [
  'Which product sells the most?',
  'Which products need restocking?',
  'What were my total sales this month?',
  'What is my estimated profit?',
  'Which products are not selling well?',
  "How can I improve my shop's performance?",
];

export default function AiAssistantPage() {
  const [status, setStatus] = useState({ geminiConfigured: false, model: '' });
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState('');
  const [asking, setAsking] = useState(false);

  const { language, t, shop } = useAuth();
  const { showToast } = useToast();

  useEffect(() => {
    api
      .get('/ai/status')
      .then((res) => setStatus(res.data))
      .catch(() => {});
  }, []);

  const askQuestion = async (questionText) => {
    const q = questionText.trim();
    if (!q || asking) return;

    setMessages((prev) => [...prev, { role: 'user', text: q }]);
    setInput('');
    setAsking(true);

    try {
      const { data } = await api.post('/ai/ask', { question: q, language });
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: data.answer,
          isDemo: data.isDemo,
          demoNotice: data.demoNotice,
        },
      ]);
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setAsking(false);
    }
  };

  return (
    <div className="space-y-5 max-w-4xl mx-auto">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 flex items-center gap-2">
            <Sparkles className="w-6 h-6 text-emerald-600" />
            <span>{t.nav.ai}</span>
          </h1>
          <p className="text-sm text-slate-500">
            Ask questions about {shop?.name || 'your shop'} using your real MongoDB sales, stock & expense records
          </p>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold ${
            status.geminiConfigured
              ? 'bg-emerald-100 text-emerald-800'
              : 'bg-amber-100 text-amber-900'
          }`}
        >
          <Info className="w-3.5 h-3.5" />
          {status.geminiConfigured
            ? `Gemini AI Connected (${status.model})`
            : 'Demo Assistant Mode (No Gemini Key)'}
        </span>
      </div>

      {!status.geminiConfigured && (
        <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs flex items-start gap-2.5">
          <Info className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
          <div>
            <strong>Demo Assistant Active:</strong> <code className="font-mono">GEMINI_API_KEY</code> is not set in{' '}
            <code className="font-mono">backend/.env</code>. Answers are clearly labeled as Demo Mode and computed
            deterministically from your real shop database records. Add a Gemini key on the backend to enable full
            generative AI insights.
          </div>
        </div>
      )}

      {/* Quick Prompt Buttons */}
      <div className="flex flex-wrap gap-2">
        {SUGGESTED_QUESTIONS.map((q) => (
          <button
            key={q}
            type="button"
            disabled={asking}
            onClick={() => askQuestion(q)}
            className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:border-emerald-500 hover:bg-emerald-50/50 text-xs font-semibold text-slate-700 transition-colors"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Chat Container */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs flex flex-col h-[460px]">
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center text-slate-400">
              <Bot className="w-10 h-10 text-emerald-500 mb-2" />
              <p className="text-sm font-semibold text-slate-700">Ask SmartDukaan AI about your business</p>
              <p className="text-xs text-slate-500 max-w-sm mt-1">
                Click any suggested question above or type your own question below.
              </p>
            </div>
          ) : (
            messages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                {msg.role === 'assistant' && (
                  <div className="w-8 h-8 rounded-xl bg-slate-900 text-emerald-400 flex items-center justify-center shrink-0">
                    <Bot className="w-4 h-4" />
                  </div>
                )}
                <div
                  className={`max-w-[82%] rounded-2xl px-4 py-3 text-sm whitespace-pre-wrap ${
                    msg.role === 'user'
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-50 border border-slate-200 text-slate-800'
                  }`}
                >
                  {msg.isDemo && (
                    <div className="mb-2 inline-block px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 text-[11px] font-bold">
                      DEMO ASSISTANT OUTPUT
                    </div>
                  )}
                  <div>{msg.text}</div>
                </div>
                {msg.role === 'user' && (
                  <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                    <UserIcon className="w-4 h-4" />
                  </div>
                )}
              </div>
            ))
          )}
          {asking && (
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
              <span>Analyzing your shop records...</span>
            </div>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            askQuestion(input);
          }}
          className="p-3 border-t border-slate-200 flex gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about sales, profit, low stock, slow-moving items..."
            className="flex-1 px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
          <button
            type="submit"
            disabled={asking || !input.trim()}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-sm font-semibold"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">Ask</span>
          </button>
        </form>
      </div>
    </div>
  );
}
