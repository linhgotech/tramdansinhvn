'use client';

import Link from 'next/link';
import { AlertTriangle, Home, RotateCcw } from 'lucide-react';

export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="flex min-h-[100dvh] items-center justify-center p-4">
      <div className="bento-shell max-w-md rounded-[28px] p-7 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
          <AlertTriangle className="h-6 w-6" />
        </div>
        <h2 className="mt-4 text-lg font-extrabold tracking-tight text-slate-950">
          Trạm Dân Sinh tạm thời gián đoạn kết nối
        </h2>
        <p className="mt-2 text-xs leading-relaxed text-slate-600">
          Vui lòng thử lại hoặc gọi khẩn cấp <strong>113 / 114 / 115</strong> trong tình huống nguy
          hiểm.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2.5">
          <button
            type="button"
            onClick={() => reset()}
            className="btn-cobalt inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-xs font-bold"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Thử lại
          </button>
          <Link
            href="/"
            className="btn-ceramic inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 text-xs font-bold"
          >
            <Home className="h-3.5 w-3.5" /> Trang chủ
          </Link>
        </div>
      </div>
    </div>
  );
}
