import React from 'react';

export function ProductGridSkeleton({ count = 6 }) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="bg-white rounded-2xl border border-[#E7E5E0] overflow-hidden"
        >
          <div className="aspect-[4/3] skeleton-shimmer" />
          <div className="p-3 space-y-2">
            <div className="h-4 skeleton-shimmer rounded w-3/4" />
            <div className="h-3 skeleton-shimmer rounded w-1/2" />
            <div className="flex items-center justify-between pt-2">
              <div className="h-4 skeleton-shimmer rounded w-12" />
              <div className="h-8 skeleton-shimmer rounded-lg w-16" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function ListSkeleton({ rows = 4 }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-20 bg-white rounded-2xl border border-[#E7E5E0] p-4 flex items-center justify-between gap-3">
          <div className="space-y-2 flex-1">
            <div className="h-4 w-40 rounded-md skeleton-shimmer" />
            <div className="h-3 w-24 rounded-md skeleton-shimmer" />
          </div>
          <div className="h-7 w-16 rounded-lg skeleton-shimmer shrink-0" />
        </div>
      ))}
    </div>
  );
}

export function MenuSidebarSkeleton({ count = 6 }) {
  return (
    <div className="space-y-1.5" aria-hidden="true">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="w-full rounded-xl p-1.5 sm:px-2.5 sm:py-2 flex flex-col sm:flex-row items-center gap-1.5 sm:gap-2.5"
        >
          <div className="w-12 h-12 sm:w-10 sm:h-10 rounded-full skeleton-shimmer shrink-0" />
          <div className="h-2.5 w-12 sm:w-20 rounded-md skeleton-shimmer" />
        </div>
      ))}
    </div>
  );
}

export function MenuCatalogSkeleton() {
  return (
    <div className="space-y-4" aria-hidden="true">
      {[0, 1].map((sectionIdx) => (
        <section key={sectionIdx} className="space-y-2">
          {/* Category section heading skeleton */}
          <div className="h-5 sm:h-6 w-36 rounded-lg skeleton-shimmer" />

          {/* Horizontal product cards matching MenuPage 1:1 */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
            {Array.from({ length: sectionIdx === 0 ? 4 : 2 }).map((_, idx) => (
              <div
                key={idx}
                className="bg-white rounded-2xl border border-[#EAE7E1] shadow-[0_1px_4px_rgba(0,0,0,0.03)] p-2 flex items-stretch gap-2"
              >
                <div className="w-[76px] h-[76px] sm:w-24 sm:h-24 shrink-0 rounded-xl skeleton-shimmer" />
                <div className="flex-1 min-w-0 flex flex-col justify-between py-0.5">
                  <div className="space-y-1.5">
                    <div className="h-3.5 w-3/4 rounded-md skeleton-shimmer" />
                    <div className="h-2.5 w-1/2 rounded-md skeleton-shimmer" />
                  </div>
                  <div className="flex items-end justify-between gap-1.5 mt-1.5">
                    <div className="flex items-center gap-1.5">
                      <div className="w-14 h-8 rounded-lg skeleton-shimmer-blush" />
                      <div className="w-14 h-8 rounded-lg skeleton-shimmer-blush" />
                    </div>
                    <div className="w-9 h-9 rounded-lg skeleton-shimmer-blush shrink-0" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

export function TableGridSkeleton({ count = 12 }) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-4" aria-hidden="true">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="relative rounded-[18px] border border-[#D8C6AF] bg-[#FFFDF8] px-2 py-2.5 sm:px-3 sm:py-3 flex items-center justify-between gap-1 sm:gap-2 min-h-[96px] sm:min-h-[112px]"
        >
          <div className="relative w-[68px] h-[68px] sm:w-[82px] sm:h-[82px] shrink-0">
            <div className="absolute left-1/2 top-0 -translate-x-1/2 w-5 h-2.5 sm:w-7 sm:h-3 rounded-md skeleton-shimmer-blush" />
            <div className="absolute left-1/2 bottom-0 -translate-x-1/2 w-5 h-2.5 sm:w-7 sm:h-3 rounded-md skeleton-shimmer-blush" />
            <div className="absolute left-0 top-1/2 -translate-y-1/2 w-2.5 h-6 sm:w-3 sm:h-7 rounded-md skeleton-shimmer-blush" />
            <div className="absolute right-0 top-1/2 -translate-y-1/2 w-2.5 h-6 sm:w-3 sm:h-7 rounded-md skeleton-shimmer-blush" />
            <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[48px] h-[48px] sm:w-[58px] sm:h-[58px] rounded-full skeleton-shimmer-blush border-[3px] border-white/70" />
          </div>
          <div className="min-w-0 flex-1 flex flex-col items-start justify-center">
            <div className="h-4 sm:h-5 w-16 sm:w-24 rounded-md skeleton-shimmer-blush" />
            <div className="mt-2 sm:mt-3 w-12 sm:w-16 h-5 sm:h-6 rounded-full skeleton-shimmer-blush" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ActiveOrderSkeleton() {
  return (
    <div className="max-w-3xl mx-auto space-y-4" aria-hidden="true">
      {/* Segmented Active Order / Order History switch */}
      <div className="inline-flex p-1 rounded-xl bg-white border border-[#EAE7E1] gap-1">
        <div className="h-8 w-24 rounded-lg skeleton-shimmer-blush" />
        <div className="h-8 w-24 rounded-lg skeleton-shimmer" />
      </div>

      {/* Session Header Summary Card */}
      <div className="bg-white border border-[#EAE7E1] rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <div className="h-6 w-40 rounded-lg skeleton-shimmer" />
            <div className="h-5 w-16 rounded-lg skeleton-shimmer" />
          </div>
          <div className="h-3.5 w-52 rounded-md skeleton-shimmer" />
        </div>
        <div className="h-11 w-full sm:w-36 rounded-xl skeleton-shimmer-blush shrink-0" />
      </div>

      {/* Order Round Cards */}
      {[0, 1].map((r) => (
        <div key={r} className="bg-white border border-[#E7E5E0] rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="h-5 w-16 rounded-md skeleton-shimmer" />
              <div className="h-4 w-24 rounded-md skeleton-shimmer" />
            </div>
            <div className="h-6 w-20 rounded-lg skeleton-shimmer" />
          </div>

          {/* 3-Step Timeline (Pending -> Confirmed -> Served) */}
          <div className="grid grid-cols-3 gap-1.5 pt-1">
            {[0, 1, 2].map((s) => (
              <div key={s} className="flex flex-col items-center gap-1.5">
                <div className="h-1.5 w-full rounded-full skeleton-shimmer" />
                <div className="h-2.5 w-12 rounded skeleton-shimmer" />
              </div>
            ))}
          </div>

          {/* Order Items */}
          <div className="divide-y divide-[#F3F2EE] pt-1">
            {[0, 1].map((it) => (
              <div key={it} className="py-2.5 flex items-center justify-between gap-3">
                <div className="space-y-1 flex-1">
                  <div className="h-4 w-44 rounded-md skeleton-shimmer" />
                  <div className="h-3 w-24 rounded-md skeleton-shimmer" />
                </div>
                <div className="h-4 w-12 rounded-md skeleton-shimmer shrink-0" />
              </div>
            ))}
          </div>

          <div className="flex justify-between items-center pt-2 border-t border-[#E7E5E0]">
            <div className="h-3.5 w-28 rounded-md skeleton-shimmer" />
            <div className="h-5 w-16 rounded-md skeleton-shimmer" />
          </div>
        </div>
      ))}

      {/* Cumulative Session Bill */}
      <div className="bg-white border border-[#E7E5E0] rounded-2xl p-4 sm:p-5 space-y-2.5">
        <div className="h-4 w-32 rounded-md skeleton-shimmer" />
        <div className="flex justify-between">
          <div className="h-3.5 w-24 rounded skeleton-shimmer" />
          <div className="h-3.5 w-14 rounded skeleton-shimmer" />
        </div>
        <div className="flex justify-between">
          <div className="h-3.5 w-16 rounded skeleton-shimmer" />
          <div className="h-3.5 w-12 rounded skeleton-shimmer" />
        </div>
        <div className="flex justify-between pt-2 border-t border-[#E7E5E0]">
          <div className="h-5 w-28 rounded skeleton-shimmer" />
          <div className="h-5 w-16 rounded skeleton-shimmer" />
        </div>
      </div>
    </div>
  );
}

export function OrderHistorySkeleton({ count = 3 }) {
  return (
    <div className="space-y-3" aria-hidden="true">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="bg-white border border-[#E7E5E0] rounded-2xl p-4 flex items-center justify-between gap-3">
          <div className="space-y-2 flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <div className="h-4 w-28 rounded-md skeleton-shimmer" />
              <div className="h-3.5 w-16 rounded-md skeleton-shimmer" />
              <div className="h-5 w-14 rounded-lg skeleton-shimmer" />
            </div>
            <div className="h-3 w-44 rounded-md skeleton-shimmer" />
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="h-5 w-14 rounded-md skeleton-shimmer" />
            <div className="h-4 w-4 rounded skeleton-shimmer" />
          </div>
        </div>
      ))}
    </div>
  );
}
