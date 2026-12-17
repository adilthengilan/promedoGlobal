import React, { useState, useMemo, useEffect } from 'react';
import {
  Bookmark,
  Eye,
  EyeOff,
  CheckCircle2,
  Sparkles,
  Maximize2,
  X,
  Layers,
  ArrowRight,
  ArrowLeft,
  RotateCcw,
  Image as ImageIcon
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { usePortalSections } from '../lib/portalSections';
import { ImageBankItem, subscribeToImageBank } from '../lib/imageBankService';

export type { ImageBankItem };

const ITEMS_PER_PAGE = 6;

interface ImageBankSectionProps {
  isStudent?: boolean;
  isAdmin?: boolean;
}

export default function ImageBankSection({}: ImageBankSectionProps) {
  const [imageQuestions, setImageQuestions] = useState<ImageBankItem[]>([]);

  useEffect(() => {
    const unsub = subscribeToImageBank((list) => {
      setImageQuestions(list);
    });
    return () => unsub();
  }, []);

  // Selected Subject Filter
  const [selectedSubject, setSelectedSubject] = useState<string>('All');

  // Bookmarks state persisted in localStorage
  const [bookmarkedIds, setBookmarkedIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('promedo_image_bank_bookmarks');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Filter bookmarked only toggle
  const [showOnlyBookmarked, setShowOnlyBookmarked] = useState<boolean>(false);

  // Pagination page (1-indexed)
  const [currentPage, setCurrentPage] = useState<number>(1);

  // Currently active selected item
  const [activeItemId, setActiveItemId] = useState<string>('');

  // Candidate selected option for interactive answering
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);

  // Reveal answer / explanation toggle
  const [showAnswer, setShowAnswer] = useState<boolean>(false);

  // Zoom modal
  const [isZoomed, setIsZoomed] = useState<boolean>(false);

  const { sections: allImageBankSections, activeSections: activeImageBankSections } =
    usePortalSections('imagebank');

  // Published questions (admin can hide individual questions via isActive === false
  // or hide an entire category in StudentsPortalManager)
  const publishedQuestions = useMemo(() => {
    const explicitlyDisabledSubjects = new Set(
      allImageBankSections.filter((s) => !s.isActive).map((s) => s.name)
    );
    return imageQuestions.filter(
      (item) =>
        item.isActive !== false && !explicitlyDisabledSubjects.has(item.subject)
    );
  }, [imageQuestions, allImageBankSections]);

  // Extract all available subjects
  const availableSubjects = useMemo(() => {
    const fromQuestions = publishedQuestions.map((i) => i.subject);
    const fromPortal = activeImageBankSections.map((s) => s.name);
    const combined = Array.from(new Set([...fromQuestions, ...fromPortal]));
    return ['All', ...combined.sort()];
  }, [publishedQuestions, activeImageBankSections]);

  // Filter items by subject and bookmarks
  const filteredItems = useMemo(() => {
    return publishedQuestions.filter((item) => {
      const matchesSubject =
        selectedSubject === 'All' || item.subject === selectedSubject;
      const matchesBookmark =
        !showOnlyBookmarked || bookmarkedIds.includes(item.id);
      return matchesSubject && matchesBookmark;
    });
  }, [publishedQuestions, selectedSubject, showOnlyBookmarked, bookmarkedIds]);

  // Keep activeItemId pointing at a valid item
  useEffect(() => {
    if (filteredItems.length > 0 && !filteredItems.some((i) => i.id === activeItemId)) {
      setActiveItemId(filteredItems[0].id);
      setSelectedAnswer(null);
      setShowAnswer(false);
    }
  }, [filteredItems, activeItemId]);

  // Total pages
  const totalPages = Math.max(1, Math.ceil(filteredItems.length / ITEMS_PER_PAGE));

  // Current page items
  const paginatedItems = useMemo(() => {
    const startIdx = (currentPage - 1) * ITEMS_PER_PAGE;
    return filteredItems.slice(startIdx, startIdx + ITEMS_PER_PAGE);
  }, [filteredItems, currentPage]);

  // Active item object
  const activeItem = useMemo(() => {
    return filteredItems.find((i) => i.id === activeItemId) || filteredItems[0];
  }, [filteredItems, activeItemId]);

  // Toggle bookmark function
  const toggleBookmark = (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setBookmarkedIds((prev) => {
      const next = prev.includes(id)
        ? prev.filter((item) => item !== id)
        : [...prev, id];
      try {
        localStorage.setItem('promedo_image_bank_bookmarks', JSON.stringify(next));
      } catch (_) {}
      return next;
    });
  };

  // Navigate Previous
  const handlePrevious = () => {
    if (!activeItem) return;
    const currentIndex = filteredItems.findIndex((i) => i.id === activeItem.id);
    if (currentIndex > 0) {
      const prevItem = filteredItems[currentIndex - 1];
      setActiveItemId(prevItem.id);
      setSelectedAnswer(null);
      setShowAnswer(false);
      const targetPage = Math.floor((currentIndex - 1) / ITEMS_PER_PAGE) + 1;
      if (targetPage !== currentPage) {
        setCurrentPage(targetPage);
      }
    }
  };

  // Navigate Next
  const handleNext = () => {
    if (!activeItem) return;
    const currentIndex = filteredItems.findIndex((i) => i.id === activeItem.id);
    if (currentIndex < filteredItems.length - 1) {
      const nextItem = filteredItems[currentIndex + 1];
      setActiveItemId(nextItem.id);
      setSelectedAnswer(null);
      setShowAnswer(false);
      const targetPage = Math.floor((currentIndex + 1) / ITEMS_PER_PAGE) + 1;
      if (targetPage !== currentPage) {
        setCurrentPage(targetPage);
      }
    }
  };

  // Handle Option selection in Practice mode
  const handleSelectOption = (option: string) => {
    setSelectedAnswer(option);
    setShowAnswer(true);
  };

  const isCurrentBookmarked = bookmarkedIds.includes(activeItem?.id || '');

  return (
    <div className="bg-white rounded-3xl border border-[#E5EEFF] shadow-xs p-6 sm:p-8 space-y-6">
      {/* TOP HEADER (Read-Only Learning View) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#E5EEFF]">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#EFF4FF] border border-[#E5EEFF] rounded-full text-[11px] font-black text-[#006591] uppercase tracking-wider">
              <Sparkles size={12} className="text-[#3853A4]" />
              <span>Prometric Image Spotters</span>
            </span>
            <span className="text-[10px] font-black px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              {publishedQuestions.length} Cases Available
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black font-display text-[#0B1C30] tracking-tight">
            Clinical Image Spotters
          </h1>
          <p className="text-xs text-[#45464D] font-medium mt-0.5">
            Study and practice visual diagnostic image questions with 4 options, detailed rationales, and high-yield exam pearls.
          </p>
        </div>
      </div>

      {/* BROWSE & PRACTICE IMAGE QUESTIONS */}
      {publishedQuestions.length === 0 ? (
        <div className="py-16 text-center border-2 border-dashed border-[#E5EEFF] rounded-3xl p-8 bg-[#EFF4FF]/30">
          <div className="w-16 h-16 rounded-2xl bg-white border border-[#E5EEFF] flex items-center justify-center mx-auto mb-4 text-[#3853A4] shadow-sm">
            <ImageIcon size={28} />
          </div>
          <h3 className="text-lg font-bold font-display text-[#0B1C30] mb-1">
            No Clinical Image Spotters Published Yet
          </h3>
          <p className="text-sm text-[#45464D] max-w-md mx-auto">
            Visual diagnostic image cases published by your instructors will appear here for interactive study and practice.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* LEFT COLUMN: Main Image Display & Interactive Question (8 of 12 cols) */}
            <div className="lg:col-span-8 flex flex-col justify-between space-y-4">
              {activeItem ? (
                <>
                  <div>
                    {/* Authority */}
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="text-xs text-[#45464D] font-bold">
                        {activeItem.authority}
                      </span>
                    </div>

                    {/* Question Title & Bookmark Button */}
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <h2 className="text-xl sm:text-2xl font-black font-display text-[#0B1C30] tracking-tight">
                          <span className="text-[#3853A4] mr-2">
                            {activeItem.code}.
                          </span>
                          {activeItem.title}
                        </h2>
                        <div className="mt-2">
                          <span className="px-3 py-1 rounded-xl text-xs font-black bg-[#EFF4FF] text-[#3853A4] border border-[#E5EEFF] inline-flex items-center gap-1.5">
                            <Layers size={13} />
                            <span>{activeItem.subject}</span>
                          </span>
                        </div>
                      </div>

                      <button
                        onClick={(e) => toggleBookmark(activeItem.id, e)}
                        title={
                          isCurrentBookmarked
                            ? 'Remove Bookmark'
                            : 'Bookmark this case'
                        }
                        className={`p-2.5 rounded-2xl border transition-all cursor-pointer shrink-0 ${
                          isCurrentBookmarked
                            ? 'bg-amber-50 border-amber-300 text-amber-500 shadow-sm'
                            : 'bg-[#EFF4FF] border-[#E5EEFF] text-[#45464D] hover:text-[#0B1C30]'
                        }`}
                      >
                        <Bookmark
                          size={20}
                          className={
                            isCurrentBookmarked
                              ? 'fill-amber-400 text-amber-500'
                              : 'fill-none text-current'
                          }
                        />
                      </button>
                    </div>
                  </div>

                  {/* Clinical Image Container */}
                  <div className="relative bg-[#0B1C30] rounded-2xl overflow-hidden border border-[#E5EEFF] flex items-center justify-center min-h-[380px] max-h-[520px] shadow-sm group">
                    {activeItem.imageUrl ? (
                      <img
                        src={activeItem.imageUrl}
                        alt={activeItem.title}
                        className="w-full h-full object-contain max-h-[500px] cursor-pointer transition-transform duration-300 group-hover:scale-[1.01]"
                        onClick={() => setIsZoomed(true)}
                      />
                    ) : (
                      <div className="flex flex-col items-center justify-center text-slate-400 py-16">
                        <ImageIcon size={36} className="mb-2 opacity-60" />
                        <span className="text-xs font-medium">
                          Clinical Image Unavailable
                        </span>
                      </div>
                    )}

                    {/* Authority Tag Overlay */}
                    <div className="absolute bottom-3 left-3 bg-[#131B2E]/90 backdrop-blur-md px-3 py-1 rounded-xl text-[10px] font-black text-white/90 border border-white/10 pointer-events-none">
                      {activeItem.authority}
                    </div>

                    {/* Hover Zoom Button */}
                    {activeItem.imageUrl && (
                      <button
                        onClick={() => setIsZoomed(true)}
                        className="absolute top-3 right-3 bg-[#131B2E]/90 hover:bg-[#3853A4] text-white p-2.5 rounded-xl border border-white/15 opacity-0 group-hover:opacity-100 transition-all cursor-pointer shadow-md flex items-center gap-1.5 text-xs font-bold"
                      >
                        <Maximize2 size={14} />
                        <span>Inspect Image</span>
                      </button>
                    )}
                  </div>

                  {/* 4 MULTIPLE CHOICE OPTIONS (A, B, C, D) */}
                  {activeItem.options && activeItem.options.length > 0 && (
                    <div className="pt-2 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-black uppercase tracking-wider text-[#0B1C30]">
                          Select the Single Best Diagnosis:
                        </span>
                        {selectedAnswer && (
                          <button
                            onClick={() => {
                              setSelectedAnswer(null);
                              setShowAnswer(false);
                            }}
                            className="text-[11px] text-[#3853A4] hover:underline flex items-center gap-1 cursor-pointer font-bold"
                          >
                            <RotateCcw size={12} />
                            <span>Try Again</span>
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {activeItem.options.map((optionText, idx) => {
                          const letter = String.fromCharCode(65 + idx);
                          const isChosen = selectedAnswer === optionText;
                          const isCorrect = optionText === activeItem.correctAnswer;

                          let cardStyle =
                            'bg-white border-[#E5EEFF] hover:border-[#3853A4] hover:bg-[#EFF4FF]/50 text-[#0B1C30]';
                          if (selectedAnswer) {
                            if (isCorrect) {
                              cardStyle =
                                'bg-emerald-50 border-emerald-500 text-emerald-950 font-black shadow-xs';
                            } else if (isChosen && !isCorrect) {
                              cardStyle =
                                'bg-rose-50 border-rose-300 text-rose-900';
                            } else {
                              cardStyle =
                                'bg-gray-50 border-gray-200 text-gray-400 opacity-60';
                            }
                          }

                          return (
                            <button
                              key={idx}
                              onClick={() => handleSelectOption(optionText)}
                              className={`p-3.5 rounded-xl border text-left text-xs transition-all flex items-start gap-3 cursor-pointer ${cardStyle}`}
                            >
                              <span
                                className={`w-6 h-6 rounded-lg font-black text-xs flex items-center justify-center shrink-0 ${
                                  selectedAnswer && isCorrect
                                    ? 'bg-emerald-600 text-white'
                                    : isChosen && !isCorrect
                                      ? 'bg-rose-600 text-white'
                                      : 'bg-[#EFF4FF] text-[#3853A4]'
                                }`}
                              >
                                {letter}
                              </span>
                              <span className="font-medium pt-0.5 leading-snug">
                                {optionText}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* Reveal Diagnostic Findings & Pearl Drawer */}
                  <div className="pt-2">
                    <button
                      onClick={() => setShowAnswer(!showAnswer)}
                      className="w-full sm:w-auto px-5 py-2.5 bg-[#EFF4FF] hover:bg-[#E5EEFF] text-[#3853A4] font-black text-xs rounded-xl flex items-center justify-center gap-2 transition-all cursor-pointer border border-[#E5EEFF]"
                    >
                      {showAnswer ? <EyeOff size={15} /> : <Eye size={15} />}
                      <span>
                        {showAnswer
                          ? 'Hide Diagnostic Findings & Pearl'
                          : 'Reveal Diagnostic Findings & Exam Pearl'}
                      </span>
                    </button>

                    <AnimatePresence>
                      {showAnswer && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          className="mt-3 p-5 bg-[#EFF4FF]/60 border border-[#E5EEFF] rounded-2xl space-y-4 text-xs overflow-hidden"
                        >
                          <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl space-y-1">
                            <span className="text-[10px] font-black uppercase tracking-wider text-emerald-800 block">
                              Confirmed Diagnosis (Single Best Answer)
                            </span>
                            <p className="font-black text-sm text-emerald-950 flex items-center gap-2">
                              <CheckCircle2
                                size={16}
                                className="text-emerald-600 shrink-0"
                              />
                              <span>{activeItem.correctAnswer}</span>
                            </p>
                          </div>

                          <div className="space-y-1.5">
                            <span className="text-[10px] font-black uppercase tracking-wider text-[#45464D] block">
                              Diagnostic Rationale & Imaging Analysis:
                            </span>
                            <p className="text-xs text-[#0B1C30] leading-relaxed font-medium">
                              {activeItem.explanation}
                            </p>
                          </div>

                          {activeItem.clinicalPearl && (
                            <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl space-y-1 text-amber-950">
                              <span className="text-[10px] font-black uppercase tracking-wider text-amber-800 flex items-center gap-1">
                                <Sparkles size={12} className="text-amber-600" />
                                <span>Prometric Licensing Exam Pearl</span>
                              </span>
                              <p className="text-xs leading-relaxed font-medium">
                                {activeItem.clinicalPearl}
                              </p>
                            </div>
                          )}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </>
              ) : (
                <div className="p-10 text-center bg-[#F8FAFF] rounded-2xl border border-[#E5EEFF] text-xs text-[#45464D] font-medium">
                  No image spotter questions match the current filter. Try selecting another subject or clearing Saved filter.
                </div>
              )}
            </div>

            {/* RIGHT COLUMN: Subject Filter, Bookmark Counter & Item List (4 of 12 cols) */}
            <div className="lg:col-span-4 space-y-4">
              {/* Top Controls: Subject Dropdown & Bookmark Filter */}
              <div className="flex items-end justify-between gap-3">
                <div className="flex-1">
                  <label className="block text-xs font-black text-[#0B1C30] uppercase tracking-wider mb-1.5">
                    Subject Filter
                  </label>
                  <select
                    value={selectedSubject}
                    onChange={(e) => {
                      setSelectedSubject(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="w-full bg-white border border-[#E5EEFF] rounded-xl px-3.5 py-2.5 text-xs font-bold text-[#0B1C30] focus:outline-none focus:ring-2 focus:ring-[#3853A4] focus:border-[#3853A4] cursor-pointer shadow-2xs transition-all"
                  >
                    {availableSubjects.map((subj) => (
                      <option key={subj} value={subj}>
                        {subj}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  onClick={() => {
                    setShowOnlyBookmarked(!showOnlyBookmarked);
                    setCurrentPage(1);
                  }}
                  title="Filter bookmarked questions"
                  className={`flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-black transition-all cursor-pointer border ${
                    showOnlyBookmarked
                      ? 'bg-amber-500 border-amber-500 text-white shadow-xs'
                      : 'bg-[#EFF4FF] border-[#E5EEFF] text-[#45464D] hover:bg-[#E5EEFF] hover:text-[#0B1C30]'
                  }`}
                >
                  <Bookmark
                    size={14}
                    className={
                      showOnlyBookmarked
                        ? 'fill-white text-white'
                        : 'fill-none text-current'
                    }
                  />
                  <span>Saved ({bookmarkedIds.length})</span>
                </button>
              </div>

              {/* Item List Container */}
              <div className="bg-white border border-[#E5EEFF] rounded-2xl shadow-xs overflow-hidden">
                <div className="px-4 py-3 bg-[#EFF4FF]/60 border-b border-[#E5EEFF] flex items-center justify-between">
                  <span className="text-[11px] font-black uppercase tracking-wider text-[#006591]">
                    Spotter List
                  </span>
                  <span className="text-[11px] font-bold text-[#45464D]">
                    ({filteredItems.length})
                  </span>
                </div>

                <div className="divide-y divide-[#E5EEFF] max-h-[480px] overflow-y-auto no-scrollbar">
                  {paginatedItems.length === 0 ? (
                    <div className="p-8 text-center text-xs text-[#45464D] font-medium">
                      No cases found in this filter.
                    </div>
                  ) : (
                    paginatedItems.map((item) => {
                      const isSelected = item.id === activeItem?.id;
                      const isItemBookmarked = bookmarkedIds.includes(item.id);

                      return (
                        <div
                          key={item.id}
                          onClick={() => {
                            setActiveItemId(item.id);
                            setSelectedAnswer(null);
                            setShowAnswer(false);
                          }}
                          className={`px-4 py-3.5 flex items-center justify-between gap-3 cursor-pointer transition-all ${
                            isSelected
                              ? 'bg-[#3853A4] text-white shadow-xs'
                              : 'hover:bg-[#EFF4FF]/60 text-[#0B1C30]'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <span
                              className={`block text-xs truncate ${
                                isSelected
                                  ? 'font-black text-white'
                                  : 'font-bold text-[#0B1C30]'
                              }`}
                            >
                              <span
                                className={
                                  isSelected
                                    ? 'text-white/80 mr-1.5'
                                    : 'text-[#3853A4] mr-1.5'
                                }
                              >
                                {item.code}.
                              </span>
                              {item.title}
                            </span>
                            <span
                              className={`text-[10px] block truncate mt-0.5 ${
                                isSelected ? 'text-white/70' : 'text-[#45464D]'
                              }`}
                            >
                              {item.subject}
                            </span>
                          </div>

                          <button
                            onClick={(e) => toggleBookmark(item.id, e)}
                            className={`p-1 rounded-lg transition-colors shrink-0 ${
                              isSelected
                                ? 'text-white/80 hover:text-white'
                                : 'text-gray-300 hover:text-amber-500'
                            }`}
                          >
                            <Bookmark
                              size={16}
                              className={
                                isItemBookmarked
                                  ? 'fill-amber-400 text-amber-400'
                                  : 'fill-none text-current'
                              }
                            />
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Pagination Bar */}
                {totalPages > 1 && (
                  <div className="py-3 px-4 border-t border-[#E5EEFF] bg-[#EFF4FF]/40 flex items-center justify-center gap-2 text-xs select-none">
                    <button
                      disabled={currentPage === 1}
                      onClick={() =>
                        setCurrentPage((prev) => Math.max(1, prev - 1))
                      }
                      className="w-7 h-7 rounded-lg border border-[#E5EEFF] bg-white hover:bg-[#EFF4FF] text-[#3853A4] font-black flex items-center justify-center disabled:opacity-30 disabled:hover:bg-white cursor-pointer transition-all"
                    >
                      ‹
                    </button>

                    {Array.from({ length: totalPages }, (_, i) => i + 1).map(
                      (page) => {
                        const isActivePage = page === currentPage;
                        return (
                          <button
                            key={page}
                            onClick={() => setCurrentPage(page)}
                            className={`w-7 h-7 rounded-lg text-xs font-black transition-all cursor-pointer flex items-center justify-center ${
                              isActivePage
                                ? 'bg-[#3853A4] text-white shadow-xs'
                                : 'bg-white hover:bg-[#EFF4FF] text-[#45464D] border border-[#E5EEFF]'
                            }`}
                          >
                            {page}
                          </button>
                        );
                      }
                    )}

                    <button
                      disabled={currentPage === totalPages}
                      onClick={() =>
                        setCurrentPage((prev) => Math.min(totalPages, prev + 1))
                      }
                      className="w-7 h-7 rounded-lg border border-[#E5EEFF] bg-white hover:bg-[#EFF4FF] text-[#3853A4] font-black flex items-center justify-center disabled:opacity-30 disabled:hover:bg-white cursor-pointer transition-all"
                    >
                      ›
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* BOTTOM ACTION BAR: Centered Previous & Next Navigation */}
          <div className="pt-6 border-t border-[#E5EEFF] flex items-center justify-center gap-4">
            <button
              onClick={handlePrevious}
              disabled={
                filteredItems.findIndex((i) => i.id === activeItem?.id) <= 0
              }
              className="px-6 py-2.5 rounded-xl font-black text-xs bg-[#EFF4FF] hover:bg-[#E5EEFF] text-[#3853A4] border border-[#E5EEFF] disabled:opacity-40 disabled:hover:bg-[#EFF4FF] transition-all flex items-center gap-2 cursor-pointer shadow-xs"
            >
              <ArrowLeft size={14} />
              <span>Previous Case</span>
            </button>

            <button
              onClick={handleNext}
              disabled={
                filteredItems.findIndex((i) => i.id === activeItem?.id) >=
                filteredItems.length - 1
              }
              className="px-7 py-2.5 rounded-xl font-black text-xs bg-[#3853A4] hover:bg-[#2F4487] text-white shadow-md shadow-[#3853A4]/20 disabled:opacity-40 transition-all flex items-center gap-2 cursor-pointer"
            >
              <span>Next Case</span>
              <ArrowRight size={14} />
            </button>
          </div>
        </div>
      )}

      {/* FULLSCREEN LIGHTBOX MODAL */}
      <AnimatePresence>
        {isZoomed && activeItem?.imageUrl && (
          <div
            onClick={() => setIsZoomed(false)}
            className="fixed inset-0 z-50 bg-[#0B1C30]/85 backdrop-blur-md flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              onClick={(e) => e.stopPropagation()}
              className="relative max-w-5xl max-h-[90vh] bg-[#0B1C30] border border-white/20 rounded-3xl overflow-hidden flex flex-col items-center justify-center shadow-2xl"
            >
              <button
                onClick={() => setIsZoomed(false)}
                className="absolute top-4 right-4 bg-white/10 hover:bg-white/25 text-white p-2.5 rounded-xl cursor-pointer z-10 transition-colors"
              >
                <X size={18} />
              </button>

              <img
                src={activeItem.imageUrl}
                alt={activeItem.title}
                className="w-auto h-auto max-w-full max-h-[75vh] object-contain p-4"
              />

              <div className="w-full bg-[#131B2E] border-t border-white/10 p-4 text-white text-xs flex items-center justify-between gap-4">
                <div>
                  <span className="font-black text-sky-300 block">
                    {activeItem.code}. {activeItem.title}
                  </span>
                  <span className="text-slate-300 text-[11px]">
                    {activeItem.subject} • {activeItem.authority}
                  </span>
                </div>
                <button
                  onClick={() => setIsZoomed(false)}
                  className="px-4 py-2 bg-[#3853A4] hover:bg-[#2F4487] text-white rounded-xl font-bold text-xs cursor-pointer shrink-0"
                >
                  Close
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
