'use client';

import { useState } from 'react';
import {
  FLOOD_SEVERITY_META,
  getConfidenceBadge,
  INCIDENT_CATEGORY_META,
  type IncidentPublicRecord,
} from '@tram-dan-sinh/shared';
import {
  CheckCircle2,
  Droplets,
  MapPin,
  Radio,
  ShieldAlert,
  ThumbsDown,
  ThumbsUp,
  Wrench,
  X,
} from 'lucide-react';
import { formatDistanceVi, formatRelativeTimeVi, getOrCreateDeviceHash } from '@/lib/device';
import { postConfirmIncident } from '@/lib/api-client';

interface IncidentDetailSheetProps {
  incident: IncidentPublicRecord | null;
  userCoords: { lat: number; lng: number };
  onClose: () => void;
  onUpdated: (incidentId: string, newScore: number, newStatus: string, confirmations: number) => void;
  onOpenFloodRescue: () => void;
}

export function IncidentDetailSheet({
  incident,
  userCoords,
  onClose,
  onUpdated,
  onOpenFloodRescue,
}: IncidentDetailSheetProps) {
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  if (!incident) return null;

  const severityMeta = FLOOD_SEVERITY_META[incident.severity];
  const categoryMeta = INCIDENT_CATEGORY_META[incident.category];
  const trustBadge = getConfidenceBadge(incident.live_confidence_score);

  const handleVote = async (voteType: 'confirm' | 'resolved' | 'deny') => {
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await postConfirmIncident(incident.id, {
        voteType,
        deviceHash: getOrCreateDeviceHash(),
        voterLat: userCoords.lat,
        voterLng: userCoords.lng,
      });
      onUpdated(
        incident.id,
        res.new_confidence_score,
        res.new_status,
        res.confirmations_count,
      );
      setFeedback({
        type: 'ok',
        text:
          voteType === 'confirm'
            ? `Đã xác nhận! Điểm tin cậy cập nhật lên ${Math.round(res.new_confidence_score)}%.`
            : res.new_status === 'resolved'
              ? 'Cảm ơn bạn! Điểm ngập đã được chuyển sang trạng thái Đã rút nước.'
              : `Đã ghi nhận phản hồi. Điểm tin cậy hiện còn ${Math.round(res.new_confidence_score)}%.`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Không thể gửi xác nhận lúc này.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-end justify-center bg-slate-950/50 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        data-testid="incident-detail-sheet"
        className="w-full max-w-xl rounded-t-3xl bg-white p-5 pb-7 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-slate-300" />

        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 text-xs font-bold ${severityMeta.bgClass}`}
            >
              <Droplets className="h-3.5 w-3.5" />
              {incident.category === 'flood' ? severityMeta.label : categoryMeta.label}
            </span>
            {incident.source_type === 'iot_sensor' && (
              <span className="inline-flex items-center gap-1 rounded-full bg-sky-100 px-2.5 py-1 text-xs font-bold text-sky-900">
                <Radio className="h-3.5 w-3.5" /> Cảm biến IoT {incident.water_depth_cm}cm
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng chi tiết sự cố"
            className="rounded-full p-2 text-slate-500 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <h2 className="mt-3 text-lg font-bold leading-snug text-slate-900">{incident.title}</h2>

        <div className="mt-2 flex flex-wrap items-center gap-3 text-xs font-medium text-slate-600">
          <span className="inline-flex items-center gap-1">
            <MapPin className="h-3.5 w-3.5 text-slate-500" />
            {incident.address_text || 'TP. Cần Thơ'} ({formatDistanceVi(incident.distance_meters)})
          </span>
          <span>• Cập nhật {formatRelativeTimeVi(incident.last_confirmed_at)}</span>
        </div>

        {incident.image_url && (
          <div className="mt-3 overflow-hidden rounded-2xl border border-slate-200">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={incident.image_url}
              alt={incident.title}
              className="max-h-48 w-full object-cover"
            />
          </div>
        )}

        {incident.description && (
          <p className="mt-3 text-sm leading-relaxed text-slate-700">{incident.description}</p>
        )}

        {/* Spatial-Temporal Decay Confidence Meter */}
        <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50 p-3">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span className="text-slate-700">
              Độ tin cậy Radar ({trustBadge.label} • {incident.confirmations_count} lượt xác nhận)
            </span>
            <span className="tabular-nums text-radar-safe">
              {Math.round(incident.live_confidence_score)}/100
            </span>
          </div>
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200">
            <div
              className="h-full rounded-full bg-radar-safe transition-all"
              style={{ width: `${Math.min(100, Math.max(5, incident.live_confidence_score))}%` }}
            />
          </div>
          {incident.category === 'flood' && (
            <p className="mt-2 text-xs text-slate-600">
              <strong className="text-slate-800">Khuyến cáo:</strong> {severityMeta.advice}
            </p>
          )}
        </div>

        {feedback && (
          <div
            className={`mt-3 rounded-xl px-3 py-2 text-xs font-semibold ${
              feedback.type === 'ok'
                ? 'bg-emerald-50 text-emerald-900 border border-emerald-200'
                : 'bg-red-50 text-red-900 border border-red-200'
            }`}
          >
            {feedback.text}
          </div>
        )}

        {/* One-Hand Consensus Actions */}
        <div className="mt-4 grid grid-cols-3 gap-2">
          <button
            type="button"
            disabled={submitting}
            data-testid="btn-confirm-incident"
            onClick={() => void handleVote('confirm')}
            className="flex min-h-[48px] flex-col items-center justify-center rounded-xl bg-orange-600 px-2 py-2 text-xs font-bold text-white shadow hover:bg-orange-700 disabled:opacity-60"
          >
            <ThumbsUp className="mb-0.5 h-4 w-4" />
            Vẫn đang ngập
          </button>

          <button
            type="button"
            disabled={submitting}
            data-testid="btn-resolved-incident"
            onClick={() => void handleVote('resolved')}
            className="flex min-h-[48px] flex-col items-center justify-center rounded-xl bg-radar-safe px-2 py-2 text-xs font-bold text-white shadow hover:bg-teal-800 disabled:opacity-60"
          >
            <CheckCircle2 className="mb-0.5 h-4 w-4" />
            Đã rút nước
          </button>

          <button
            type="button"
            disabled={submitting}
            onClick={() => void handleVote('deny')}
            className="flex min-h-[48px] flex-col items-center justify-center rounded-xl border border-slate-300 bg-white px-2 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
          >
            <ThumbsDown className="mb-0.5 h-4 w-4" />
            Báo sai
          </button>
        </div>

        {/* Emergency Rescue Shortcut for Level 2/3 Flood */}
        {incident.category === 'flood' && incident.severity >= 2 && (
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenFloodRescue();
            }}
            className="mt-3 flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-surface-night px-4 py-3 text-sm font-bold text-white shadow hover:bg-slate-800"
          >
            <Wrench className="h-4 w-4 text-teal-400" />
            Xe chết máy gần đây? Gọi Cứu Hộ 3km ngay
            <ShieldAlert className="h-4 w-4 text-orange-400" />
          </button>
        )}
      </div>
    </div>
  );
}
