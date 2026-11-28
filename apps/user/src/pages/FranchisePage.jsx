import React from 'react';
import { ArrowLeft, ArrowRight, Coffee, Store, User } from 'lucide-react';
import { Link } from 'react-router-dom';

export function FranchisePage() {
  return (
    <div className="customer-theme min-h-dvh flex flex-col">
      <header className="border-b border-[#E7E5E0] bg-white/80 backdrop-blur-md">
        <div className="max-w-4xl mx-auto px-4 sm:px-10 h-[76px] sm:h-[84px] flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="w-12 h-12 sm:w-[60px] sm:h-[60px] rounded-full border-2 border-amber-500 flex items-center justify-center shrink-0">
              <Coffee className="w-7 h-7 sm:w-8 sm:h-8 text-[#75451D]" strokeWidth={1.6} />
            </span>
            <span className="font-display font-bold text-[22px] sm:text-[30px] tracking-tight text-[#1C1917]">
              ApnaTea
            </span>
          </Link>
          <Link
            to="/"
            className="min-h-[44px] px-4 py-2 rounded-full border border-[#A8937E] text-sm sm:text-base font-medium text-[#4A3525] hover:bg-[#F3F2EE] flex items-center gap-2 whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to home</span>
          </Link>
        </div>
      </header>

      <main className="flex-1 w-full max-w-4xl mx-auto px-4 sm:px-10 py-8 sm:py-12">
        <section className="relative overflow-hidden rounded-[28px] border border-[#E3D1B8] bg-[#FFFAF1]/90 p-6 sm:p-10 shadow-[0_12px_36px_rgba(89,58,27,0.08)]">
          <div
            aria-hidden="true"
            className="absolute -right-16 -top-20 w-64 h-64 rounded-full bg-amber-200/30 blur-3xl"
          />
          <div className="relative max-w-2xl">
            <div className="inline-flex items-center gap-2 text-sm font-semibold text-amber-800">
              <Store className="w-4 h-4" />
              ApnaTea Franchise
            </div>
            <h1 className="mt-4 font-display text-3xl sm:text-5xl font-bold tracking-tight leading-tight text-[#352619]">
              Bring ApnaTea to your neighborhood
            </h1>
            <p className="mt-4 text-base sm:text-lg leading-relaxed text-[#796958]">
              Interested in opening an ApnaTea tea and coffee outlet? Start by learning about the
              estimated investment and connecting with the owner.
            </p>
          </div>
        </section>

        <section className="grid sm:grid-cols-2 gap-4 sm:gap-6 mt-6" aria-label="Franchise details">
          <article className="rounded-[24px] border border-[#E3D1B8] bg-[#FFFAF1]/90 p-6 sm:p-8">
            <span className="w-12 h-12 rounded-2xl bg-[#F1E4D1] text-[#75451D] flex items-center justify-center">
              <Store className="w-6 h-6" />
            </span>
            <h2 className="mt-5 text-sm font-semibold uppercase tracking-wide text-[#796958]">
              Estimated franchise budget
            </h2>
            <p className="mt-2 font-display text-3xl sm:text-4xl font-bold text-[#352619]">
              ₹1 lakh – ₹1.5 lakh
            </p>
            <p className="mt-3 text-sm leading-relaxed text-[#796958]">
              The final investment may vary depending on the location and outlet setup.
            </p>
          </article>

          <article className="rounded-[24px] border border-[#E3D1B8] bg-[#FFFAF1]/90 p-6 sm:p-8">
            <span className="w-12 h-12 rounded-2xl bg-[#F1E4D1] text-[#75451D] flex items-center justify-center">
              <User className="w-6 h-6" />
            </span>
            <h2 className="mt-5 text-sm font-semibold uppercase tracking-wide text-[#796958]">
              Franchise contact
            </h2>
            <p className="mt-2 font-display text-3xl sm:text-4xl font-bold text-[#352619]">
              Masum Reja
            </p>
            <p className="mt-3 text-sm leading-relaxed text-[#796958]">
              Contact the owner to discuss franchise availability and location-specific details.
            </p>
          </article>
        </section>

        <Link
          to="/"
          className="inline-flex items-center gap-2 mt-7 min-h-[48px] px-5 rounded-full bg-[#A85F10] hover:bg-[#93471A] text-white font-semibold transition-colors"
        >
          <Coffee className="w-5 h-5" />
          Explore ApnaTea
          <ArrowRight className="w-4 h-4" />
        </Link>
      </main>
    </div>
  );
}
