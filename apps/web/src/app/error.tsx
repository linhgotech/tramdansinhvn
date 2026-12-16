'use client';

import Link from 'next/link';

export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
      <div className="max-w-md rounded-3xl border border-slate-200 bg-white p-6 text-center shadow-lg">
        <h2 className="text-lg font-extrabold text-slate-900">
          Trạm Dân Sinh tạm thời gián đoạn kết nối
        </h2>
        <p className="mt-2 text-xs text-slate-600">
          Vui lòng thử tải lại trang hoặc gọi khẩn cấp 113 / 114 / 115 nếu đang trong tình huống
          nguy hiểm.
        </p>
        <div className="mt-5 flex justify-center gap-3">
          <button
            type="button"
            onClick={() => reset()}
            className="rounded-xl bg-station-verified px-4 py-2.5 text-xs font-bold text-white"
          >
            Thử lại
          </button>
          <Link
            href="/"
            className="rounded-xl border border-slate-300 px-4 py-2.5 text-xs font-bold text-slate-800"
          >
            Trang chủ
          </Link>
        </div>
      </div>
    </div>
  );
}
