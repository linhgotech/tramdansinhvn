'use client';

import Link from 'next/link';

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
      <div className="max-w-md rounded-3xl border border-slate-200 bg-white p-6 text-center shadow-lg">
        <h2 className="text-lg font-extrabold text-slate-900">
          Không thể tải dữ liệu Trạm Dân Sinh lúc này
        </h2>
        <p className="mt-2 text-xs text-slate-600">
          Kết nối tạm thời gián đoạn. Bạn có thể thử tải lại hoặc gọi nhanh các số cứu hộ khẩn cấp
          113, 114, 115, Điện lực EVNSPC 19001006.
        </p>
        <div className="mt-5 flex justify-center gap-3">
          <button
            type="button"
            onClick={() => reset()}
            className="rounded-xl bg-radar-safe px-4 py-2.5 text-xs font-bold text-white"
          >
            Thử lại ngay
          </button>
          <Link
            href="/"
            className="rounded-xl border border-slate-300 px-4 py-2.5 text-xs font-bold text-slate-800"
          >
            Về Bản đồ Radar
          </Link>
        </div>
      </div>
    </div>
  );
}
