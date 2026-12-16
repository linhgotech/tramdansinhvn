'use client';

import Link from 'next/link';
import { AlertTriangle, Home, RotateCcw } from 'lucide-react';

export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="flex min-h-[100dvh] items-center justify-center p-4">
      <div className="glass-panel max-w-md rounded-[28px] p-7 text-center">
        <div className="icon-orb-violet mx-auto flex h-14 w-14 items-center justify-center rounded-full">
          <AlertTriangle className="h-7 w-7 text-luminous-violet" />
        </div>
        <h2 className="mt-4 text-lg font-extrabold tracking-tight text-slate-950">
          Trạm Dân Sinh tạm thời gián đoạn kết nối
        </h2>
        <p className="mt-2 text-xs leading-relaxed text-slate-600">
          Vui lòng thử tải lại trang hoặc gọi khẩn cấp <strong>113 / 114 / 115</strong> nếu bạn đang
          trong tình huống nguy hiểm.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => reset()}
            className="btn-luminous-violet inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-xs font-extrabold"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Thử lại ngay
          </button>
          <Link
            href="/"
            className="btn-luminous-pearl inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-xs font-extrabold"
          >
            <Home className="h-3.5 w-3.5" /> Trang chủ
          </Link>
        </div>
      </div>
    </div>
  );
}
