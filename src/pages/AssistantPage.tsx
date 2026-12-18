import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bot, Send, Sparkles, Utensils } from 'lucide-react';
import { api, extractErrorMessage } from '../services/api';
import type { AIAssistantResponse, AffordableFoodItem } from '../types';

const SAMPLE_QUESTIONS = [
  'Which pool saves me the most?',
  'What can I order under ₹150?',
  'How much will I save?',
  'Which restaurants have active pools?',
];

export function AssistantPage() {
  const [question, setQuestion] = useState('');
  const [budget, setBudget] = useState<number>(150);
  const [messages, setMessages] = useState<{ role: 'user' | 'assistant'; text: string; meta?: AIAssistantResponse }[]>([
    {
      role: 'assistant',
      text: 'Hi! Ask me about the best pools on your campus, budget meals under ₹150, or how Campus Pool splits delivery fees.',
    },
  ]);
  const [affordableItems, setAffordableItems] = useState<AffordableFoodItem[]>([]);
  const [asking, setAsking] = useState(false);

  const loadAffordable = async (b: number) => {
    try {
      const items = await api.getAffordableFood({ budget: b });
      setAffordableItems(items);
    } catch {
      // ignore
    }
  };

  useEffect(() => {
    loadAffordable(budget);
  }, [budget]);

  const sendQuestion = async (qText: string) => {
    if (!qText.trim()) return;
    const clean = qText.trim();
    setMessages((prev) => [...prev, { role: 'user', text: clean }]);
    setQuestion('');
    setAsking(true);
    try {
      const res = await api.askAssistant({ question: clean, budget });
      setMessages((prev) => [...prev, { role: 'assistant', text: res.answer, meta: res }]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', text: `Error: ${extractErrorMessage(err)}` },
      ]);
    } finally {
      setAsking(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendQuestion(question);
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-7 space-y-6">
      <div>
        <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#16A34A]">
          <Sparkles className="w-4 h-4" /> Campus Pool AI Service
        </div>
        <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0B4F2E]">
          Campus Pool AI Assistant & Budget Meal Finder
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Runs cleanly on Campus Pool's local rule-based engine (or optional LLM API when configured via environment variables).
        </p>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Chat Panel */}
        <div className="lg:col-span-7 bg-white rounded-3xl border border-[#DCE8DF] shadow-sm flex flex-col h-[560px]">
          <div className="p-4 border-b border-slate-100 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-[#0B4F2E] text-white">
                <Bot className="w-5 h-5" />
              </div>
              <div>
                <div className="font-display font-bold text-sm text-[#0B4F2E]">
                  Campus Pool Assistant
                </div>
                <div className="text-[11px] text-slate-500">
                  Grounded in live pools & menus
                </div>
              </div>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm whitespace-pre-line ${
                    m.role === 'user'
                      ? 'bg-[#0B4F2E] text-white'
                      : 'bg-[#F7F9F7] border border-[#E6EFE8] text-[#11241A]'
                  }`}
                >
                  {m.text}
                  {m.meta && (
                    <div className="mt-2 pt-2 border-t border-slate-200/70 text-[10px] text-slate-500 flex items-center justify-between gap-2">
                      <span>
                        Engine:{' '}
                        {m.meta.llm_connected ? 'Optional LLM Connected' : 'Local Rule-Based Engine'}
                      </span>
                      <span>No fake AI claims</span>
                    </div>
                  )}
                  {m.meta?.suggested_pools && m.meta.suggested_pools.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {m.meta.suggested_pools.map((p) => (
                        <Link
                          key={p.id}
                          to={`/pools/${p.id}`}
                          className="rounded-lg bg-[#DFF3E6] px-2.5 py-1 text-[11px] font-bold text-[#0B4F2E] hover:bg-[#CBE9D5]"
                        >
                          Open {p.code} ({p.participant_count}/{p.max_capacity}) →
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ))}
            {asking && (
              <div className="text-xs text-slate-400 italic">Analyzing live pools and menus...</div>
            )}
          </div>

          <div className="p-3 border-t border-slate-100 space-y-2.5">
            <div className="flex flex-wrap gap-1.5">
              {SAMPLE_QUESTIONS.map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => sendQuestion(q)}
                  className="rounded-full bg-[#ECF8F0] border border-[#CBE9D5] px-3 py-1 text-[11px] font-semibold text-[#0B4F2E] hover:bg-[#DFF3E6] cursor-pointer"
                >
                  {q}
                </button>
              ))}
            </div>

            <form onSubmit={handleSubmit} className="flex gap-2">
              <input
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Ask: Which pool saves me the most?"
                className="flex-1 rounded-xl border border-[#DCE8DF] px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#0B4F2E]"
              />
              <button
                type="submit"
                disabled={asking || !question.trim()}
                className="rounded-xl bg-[#0B4F2E] px-4 py-2.5 text-white font-bold hover:bg-[#073820] disabled:opacity-50 cursor-pointer"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </div>
        </div>

        {/* Affordable Food Recommendations */}
        <div className="lg:col-span-5 bg-white rounded-3xl border border-[#DCE8DF] p-5 shadow-sm flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="font-display font-bold text-lg text-[#0B4F2E] flex items-center gap-2">
                <Utensils className="w-5 h-5" /> Budget Meals Under ₹{budget}
              </h2>
              <p className="text-xs text-slate-500">
                Includes food + shared delivery + ₹5 platform fee
              </p>
            </div>
          </div>

          <div className="mb-4">
            <input
              type="range"
              min={80}
              max={250}
              step={10}
              value={budget}
              onChange={(e) => setBudget(Number(e.target.value))}
              className="w-full accent-[#0B4F2E] cursor-pointer"
            />
            <div className="flex justify-between text-[11px] font-semibold text-slate-500">
              <span>₹80</span>
              <span className="text-[#0B4F2E] font-bold">Max Total: ₹{budget}</span>
              <span>₹250</span>
            </div>
          </div>

          <div className="space-y-3 overflow-y-auto max-h-[400px] pr-1">
            {affordableItems.map((rec) => (
              <div
                key={rec.menu_item.id}
                className="rounded-xl bg-[#F7F9F7] border border-[#E6EFE8] p-3 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="font-bold text-sm text-[#11241A] truncate">
                    {rec.menu_item.name}
                  </div>
                  <div className="text-xs text-slate-500">{rec.restaurant_name}</div>
                  <div className="text-[11px] text-[#0B4F2E] font-semibold mt-1">
                    {rec.reason}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-sm font-extrabold text-[#0B4F2E]">
                    ₹{rec.estimated_pool_total.toFixed(0)}
                  </div>
                  <Link
                    to={
                      rec.active_pool_id
                        ? `/pools/${rec.active_pool_id}`
                        : `/restaurants/${rec.restaurant_id}`
                    }
                    className="mt-1 inline-block rounded-lg bg-[#0B4F2E] px-2.5 py-1 text-[11px] font-bold text-white"
                  >
                    {rec.active_pool_code ? `Join ${rec.active_pool_code}` : 'Order'}
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
