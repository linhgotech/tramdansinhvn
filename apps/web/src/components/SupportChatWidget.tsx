'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import {
  SERVICE_CATEGORIES,
  VIETNAM_34_PROVINCES,
  type ServiceCategoryId,
} from '@tram-dan-sinh/shared';
import { Bot, CheckCircle2, MessageSquareText, Send, Sparkles, X } from 'lucide-react';
import { matchKnowledgeDoc, type KnowledgeDoc } from '@/lib/chat-knowledge';
import { postPartnerLead } from '@/lib/api-client';

interface ChatMessage {
  id: string;
  role: 'bot' | 'user';
  text: string;
  cta?: KnowledgeDoc['actionCta'];
}

interface SupportChatWidgetProps {
  onSelectServiceCategory: (cat: ServiceCategoryId) => void;
}

export function SupportChatWidget({ onSelectServiceCategory }: SupportChatWidgetProps) {
  const [open, setOpen] = useState(false);
  const [showPartnerForm, setShowPartnerForm] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'bot',
      text: 'Chào bạn! Em là Trợ lý Trạm Dân Sinh 24/7. Bạn cần tìm cứu hộ xe ngập, thợ điện nước, tra cứu phường sáp nhập hay đăng ký đối tác Thợ / Trạm trưởng?',
    },
  ]);

  // Partner Lead Form State (Agent 3 Lead Scoring)
  const [leadType, setLeadType] = useState<'provider' | 'station_chief'>('provider');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [provinceSlug, setProvinceSlug] = useState('can-tho');
  const [serviceCategory, setServiceCategory] = useState<ServiceCategoryId>('flood_rescue');
  const [hasPhysicalShop, setHasPhysicalShop] = useState(true);
  const [yearsExperience, setYearsExperience] = useState(3);
  const [notes, setNotes] = useState('');
  const [leadResult, setLeadResult] = useState<string | null>(null);
  const [leadSubmitting, setLeadSubmitting] = useState(false);

  const sendMessage = (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    const matched = matchKnowledgeDoc(trimmed);
    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, role: 'user', text: trimmed },
      {
        id: `b-${Date.now() + 1}`,
        role: 'bot',
        text: matched.answer,
        cta: matched.actionCta,
      },
    ]);
    setInput('');
  };

  const handlePartnerSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLeadSubmitting(true);
    setLeadResult(null);
    try {
      const res = await postPartnerLead({
        leadType,
        fullName,
        phone,
        provinceSlug,
        wardSlug: '',
        serviceCategory: leadType === 'provider' ? serviceCategory : null,
        hasPhysicalShop,
        yearsExperience,
        responseSpeedMins: 15,
        notes,
      });
      setLeadResult(
        `Đã gửi thành công! Mức ưu tiên: ${res.leadTier.toUpperCase()} (${res.leadScore}/100 điểm). ${res.nextActionMessage}`,
      );
      setFullName('');
      setPhone('');
      setNotes('');
    } catch (err) {
      setLeadResult(err instanceof Error ? err.message : 'Không thể gửi đăng ký lúc này.');
    } finally {
      setLeadSubmitting(false);
    }
  };

  return (
    <>
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Mở trợ lý hỗ trợ 24/7"
          className="fixed bottom-24 right-3 z-30 flex items-center gap-1.5 rounded-full bg-surface-night px-3.5 py-2.5 text-xs font-bold text-white shadow-xl ring-2 ring-teal-400/50 transition hover:bg-slate-800"
        >
          <MessageSquareText className="h-4 w-4 text-teal-400" />
          <span className="hidden sm:inline">Trợ lý 24/7</span>
        </button>
      )}

      {open && (
        <div className="fixed bottom-24 right-3 z-50 flex max-h-[75vh] w-[calc(100vw-24px)] max-w-sm flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-2xl">
          <div className="flex items-center justify-between bg-surface-night px-4 py-3 text-white">
            <div className="flex items-center gap-2">
              <Bot className="h-5 w-5 text-teal-400" />
              <div>
                <div className="text-sm font-bold">Trợ lý Trạm Dân Sinh 24/7</div>
                <div className="text-[11px] text-teal-300">Cứu hộ khẩn cấp &amp; Đăng ký đối tác</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-full p-1 text-slate-300 hover:bg-slate-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex border-b border-slate-200 bg-slate-50 text-xs font-bold">
            <button
              type="button"
              onClick={() => setShowPartnerForm(false)}
              className={`flex-1 py-2.5 ${
                !showPartnerForm
                  ? 'border-b-2 border-radar-safe bg-white text-radar-safe'
                  : 'text-slate-600'
              }`}
            >
              Hỏi nhanh cứu hộ
            </button>
            <button
              type="button"
              onClick={() => setShowPartnerForm(true)}
              className={`flex-1 py-2.5 ${
                showPartnerForm
                  ? 'border-b-2 border-radar-safe bg-white text-radar-safe'
                  : 'text-slate-600'
              }`}
            >
              Đăng ký Thợ / Trạm trưởng
            </button>
          </div>

          {!showPartnerForm ? (
            <>
              <div className="flex-1 space-y-2.5 overflow-y-auto p-3">
                <div className="flex flex-wrap gap-1.5">
                  {['Xe ngập chết máy', 'Mất điện chập CB', 'Đăng ký thợ', 'Phường sáp nhập'].map(
                    (chip) => (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => sendMessage(chip)}
                        className="rounded-full border border-teal-200 bg-teal-50 px-2.5 py-1 text-[11px] font-semibold text-teal-900 hover:bg-teal-100"
                      >
                        {chip}
                      </button>
                    ),
                  )}
                </div>

                {messages.map((m) => (
                  <div
                    key={m.id}
                    className={`rounded-2xl px-3 py-2 text-xs leading-relaxed ${
                      m.role === 'user'
                        ? 'ml-8 bg-radar-safe text-white'
                        : 'mr-4 bg-slate-100 text-slate-900'
                    }`}
                  >
                    <p>{m.text}</p>
                    {m.cta && (
                      <div className="mt-2">
                        {m.cta.serviceCategory && (
                          <button
                            type="button"
                            onClick={() => {
                              setOpen(false);
                              onSelectServiceCategory(m.cta!.serviceCategory!);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1.5 text-[11px] font-bold text-white"
                          >
                            <Sparkles className="h-3 w-3 text-teal-400" /> {m.cta.label}
                          </button>
                        )}
                        {m.cta.href && (
                          <Link
                            href={m.cta.href}
                            className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1.5 text-[11px] font-bold text-white"
                          >
                            {m.cta.label}
                          </Link>
                        )}
                        {m.cta.openPartnerForm && (
                          <button
                            type="button"
                            onClick={() => setShowPartnerForm(true)}
                            className="inline-flex items-center gap-1 rounded-lg bg-radar-safe px-2.5 py-1.5 text-[11px] font-bold text-white"
                          >
                            {m.cta.label}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  sendMessage(input);
                }}
                className="flex items-center gap-2 border-t border-slate-200 p-2.5"
              >
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Nhập tình huống (VD: chết máy Mậu Thân)..."
                  className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-radar-safe focus:outline-none"
                />
                <button
                  type="submit"
                  aria-label="Gửi tin nhắn"
                  className="rounded-xl bg-radar-safe p-2 text-white"
                >
                  <Send className="h-4 w-4" />
                </button>
              </form>
            </>
          ) : (
            <form
              onSubmit={handlePartnerSubmit}
              className="flex-1 space-y-2.5 overflow-y-auto p-3.5 text-xs"
            >
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setLeadType('provider')}
                  className={`rounded-xl border py-2 font-bold ${
                    leadType === 'provider'
                      ? 'border-radar-safe bg-teal-50 text-radar-safe'
                      : 'border-slate-200 text-slate-600'
                  }`}
                >
                  Tổ Thợ / Cứu Hộ
                </button>
                <button
                  type="button"
                  onClick={() => setLeadType('station_chief')}
                  className={`rounded-xl border py-2 font-bold ${
                    leadType === 'station_chief'
                      ? 'border-radar-safe bg-teal-50 text-radar-safe'
                      : 'border-slate-200 text-slate-600'
                  }`}
                >
                  Trạm Trưởng Địa Bàn
                </button>
              </div>

              <input
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Họ tên hoặc Tên tiệm"
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
              <input
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Số điện thoại / Zalo (VD: 0907123456)"
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />
              <select
                value={provinceSlug}
                onChange={(e) => setProvinceSlug(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              >
                {VIETNAM_34_PROVINCES.map((p) => (
                  <option key={p.slug} value={p.slug}>
                    {p.name}
                  </option>
                ))}
              </select>

              {leadType === 'provider' && (
                <select
                  value={serviceCategory}
                  onChange={(e) => setServiceCategory(e.target.value as ServiceCategoryId)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2"
                >
                  {SERVICE_CATEGORIES.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              )}

              <div className="flex items-center justify-between gap-2">
                <label className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                  <input
                    type="checkbox"
                    checked={hasPhysicalShop}
                    onChange={(e) => setHasPhysicalShop(e.target.checked)}
                  />
                  Có tiệm/địa chỉ cố định
                </label>
                <label className="inline-flex items-center gap-1 font-medium text-slate-700">
                  KN:
                  <input
                    type="number"
                    min={0}
                    max={50}
                    value={yearsExperience}
                    onChange={(e) => setYearsExperience(Number(e.target.value))}
                    className="w-12 rounded-lg border border-slate-300 px-1.5 py-1 text-center"
                  />
                  năm
                </label>
              </div>

              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ghi chú khung giá minh bạch / khu vực phụ trách..."
                rows={2}
                className="w-full rounded-xl border border-slate-300 px-3 py-2"
              />

              {leadResult && (
                <div className="flex items-start gap-1.5 rounded-xl bg-emerald-50 p-2.5 font-semibold text-emerald-900">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{leadResult}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={leadSubmitting}
                className="w-full rounded-xl bg-radar-safe py-2.5 font-extrabold text-white"
              >
                {leadSubmitting ? 'Đang chấm điểm hồ sơ...' : 'Gửi Đăng Ký Đối Tác'}
              </button>
            </form>
          )}
        </div>
      )}
    </>
  );
}
