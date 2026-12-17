import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Plus,
  Edit2,
  Trash2,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Upload,
  Search,
  Check,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Layers,
  X,
  Loader2,
  ArrowLeft
} from 'lucide-react';
import {
  ImageBankItem,
  STANDARD_IMAGE_SUBJECTS,
  subscribeToImageBank,
  addImageBankQuestion,
  updateImageBankQuestion,
  deleteImageBankQuestion
} from '../lib/imageBankService';
import { uploadQuestionImage, validateQuestionImage } from '../lib/cloudinaryService';
import { usePortalSections } from '../lib/portalSections';

interface AdminImageBankManagerProps {
  embedded?: boolean;
}

export default function AdminImageBankManager({ embedded = false }: AdminImageBankManagerProps) {
  const { sections: portalImageSections } = usePortalSections('imagebank');

  const [items, setItems] = useState<ImageBankItem[]>([]);
  const [viewMode, setViewMode] = useState<'list' | 'form'>('list');
  const [editingItem, setEditingItem] = useState<ImageBankItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ImageBankItem | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // List filters
  const [searchQuery, setSearchQuery] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('All');

  // Form states
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [formImage, setFormImage] = useState('');
  const [formSubject, setFormSubject] = useState(STANDARD_IMAGE_SUBJECTS[0]);
  const [customSubjectInput, setCustomSubjectInput] = useState('');
  const [formCode, setFormCode] = useState('');
  const [formAuthority, setFormAuthority] = useState('DHA / SMLE / Prometric Exam Grade');
  const [formTitle, setFormTitle] = useState('');
  const [formOptions, setFormOptions] = useState<[string, string, string, string]>(['', '', '', '']);
  const [formCorrectIndex, setFormCorrectIndex] = useState<number>(0);
  const [formExplanation, setFormExplanation] = useState('');
  const [formPearl, setFormPearl] = useState('');
  const [formIsActive, setFormIsActive] = useState(true);
  const [formError, setFormError] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const unsub = subscribeToImageBank((list) => {
      setItems(list);
    });
    return () => unsub();
  }, []);

  const showToast = (message: string, type: 'success' | 'error' = 'success') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 4000);
  };

  const subjectOptions = useMemo(() => {
    const fromPortal = portalImageSections.map((s) => s.name);
    const fromItems = items.map((i) => i.subject);
    return Array.from(new Set([...STANDARD_IMAGE_SUBJECTS, ...fromPortal, ...fromItems])).sort();
  }, [portalImageSections, items]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return items.filter((item) => {
      const matchesSubject = subjectFilter === 'All' || item.subject === subjectFilter;
      const matchesSearch =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.code.toLowerCase().includes(q) ||
        item.subject.toLowerCase().includes(q) ||
        item.authority.toLowerCase().includes(q);
      return matchesSubject && matchesSearch;
    });
  }, [items, subjectFilter, searchQuery]);

  const resetForm = () => {
    setEditingItem(null);
    setFormImage('');
    setFormSubject(subjectOptions[0] || STANDARD_IMAGE_SUBJECTS[0]);
    setCustomSubjectInput('');
    setFormCode(`Q-IMG-${items.length + 101}`);
    setFormAuthority('DHA / SMLE / Prometric Exam Grade');
    setFormTitle('');
    setFormOptions(['', '', '', '']);
    setFormCorrectIndex(0);
    setFormExplanation('');
    setFormPearl('');
    setFormIsActive(true);
    setFormError('');
  };

  const handleOpenCreate = () => {
    resetForm();
    setViewMode('form');
  };

  const handleOpenEdit = (item: ImageBankItem) => {
    setEditingItem(item);
    setFormImage(item.imageUrl || '');
    if (subjectOptions.includes(item.subject)) {
      setFormSubject(item.subject);
      setCustomSubjectInput('');
    } else {
      setFormSubject('Custom');
      setCustomSubjectInput(item.subject);
    }
    setFormCode(item.code || '');
    setFormAuthority(item.authority || 'DHA / SMLE / Prometric Exam Grade');
    setFormTitle(item.title || '');
    const opts: [string, string, string, string] = [
      item.options?.[0] || '',
      item.options?.[1] || '',
      item.options?.[2] || '',
      item.options?.[3] || ''
    ];
    setFormOptions(opts);
    const correctIdx = opts.findIndex((o) => o === item.correctAnswer);
    setFormCorrectIndex(correctIdx >= 0 ? correctIdx : 0);
    setFormExplanation(item.explanation || '');
    setFormPearl(item.clinicalPearl || '');
    setFormIsActive(item.isActive !== false);
    setFormError('');
    setViewMode('form');
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validation = validateQuestionImage(file);
    if (!validation.valid) {
      setFormError(validation.error || 'Please select a valid image file (PNG, JPG, WebP).');
      return;
    }

    setFormError('');
    setUploadingImage(true);
    try {
      const uploaded = await uploadQuestionImage(file);
      setFormImage(uploaded.imageUrl);
    } catch (err: any) {
      // Fallback to local FileReader data URL if upload endpoint fails
      try {
        const dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = (ev) => resolve((ev.target?.result as string) || '');
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });
        if (dataUrl) {
          setFormImage(dataUrl);
        } else {
          setFormError(err?.message || 'Failed to load image.');
        }
      } catch {
        setFormError(err?.message || 'Failed to upload image.');
      }
    } finally {
      setUploadingImage(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleOptionChange = (index: number, value: string) => {
    setFormOptions((prev) => {
      const next: [string, string, string, string] = [prev[0], prev[1], prev[2], prev[3]];
      next[index] = value;
      return next;
    });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    if (!formImage.trim()) {
      setFormError('Please upload a clinical image or paste a valid image URL.');
      return;
    }

    if (!formTitle.trim()) {
      setFormError('Please enter the question clinical prompt or vignette.');
      return;
    }

    const trimmedOptions = formOptions.map((o) => o.trim());
    if (trimmedOptions.some((o) => !o)) {
      setFormError('Please fill in all 4 options (A, B, C, and D).');
      return;
    }

    if (!formExplanation.trim()) {
      setFormError('Please enter a diagnostic explanation for the correct answer.');
      return;
    }

    const finalSubject =
      formSubject === 'Custom'
        ? customSubjectInput.trim() || 'General Medicine'
        : formSubject;
    const finalCode = formCode.trim() || `Q-IMG-${items.length + 101}`;
    const finalCorrect = trimmedOptions[formCorrectIndex];

    setSubmitting(true);
    try {
      const payload = {
        code: finalCode,
        title: formTitle.trim(),
        subject: finalSubject,
        authority: formAuthority.trim() || 'DHA / SMLE / Prometric Exam Grade',
        imageUrl: formImage.trim(),
        options: trimmedOptions,
        correctAnswer: finalCorrect,
        explanation: formExplanation.trim(),
        clinicalPearl:
          formPearl.trim() || 'High-Yield Prometric clinical spotter takeaway.',
        isActive: formIsActive,
        isCustom: true
      };

      if (editingItem) {
        await updateImageBankQuestion(editingItem.id, payload);
        showToast(`Image Spotter ${finalCode} updated and synced to Candidate Portal.`);
      } else {
        await addImageBankQuestion(payload);
        showToast(`Image Spotter ${finalCode} published to Candidate Portal Image Bank.`);
      }

      resetForm();
      setViewMode('list');
    } catch (err: any) {
      console.error('Failed to save Image Spotter:', err);
      setFormError(
        err?.message || 'Failed to save image question. Ensure you are signed in as admin.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleVisibility = async (item: ImageBankItem) => {
    const nextActive = item.isActive === false;
    try {
      await updateImageBankQuestion(item.id, { isActive: nextActive });
      showToast(
        `${item.code} is now ${nextActive ? 'visible in' : 'hidden from'} Candidate Portal.`
      );
    } catch (err: any) {
      showToast(err?.message || 'Failed to update visibility.', 'error');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteImageBankQuestion(deleteTarget.id);
      showToast(`Deleted Image Spotter ${deleteTarget.code}.`);
      setDeleteTarget(null);
    } catch (err: any) {
      showToast(err?.message || 'Failed to delete Image Spotter.', 'error');
      setDeleteTarget(null);
    }
  };

  const activeCount = items.filter((i) => i.isActive !== false).length;

  return (
    <div
      className={
        embedded
          ? 'space-y-5'
          : 'bg-white rounded-3xl border border-[#E5EEFF] shadow-xs p-6 sm:p-8 space-y-6'
      }
    >
      {/* TOAST BANNER */}
      {toast && (
        <div
          className={`p-3.5 rounded-2xl border flex items-center justify-between text-xs font-bold shadow-xs ${
            toast.type === 'error'
              ? 'bg-rose-50 border-rose-200 text-rose-900'
              : 'bg-emerald-50 border-emerald-200 text-emerald-900'
          }`}
        >
          <div className="flex items-center gap-2">
            {toast.type === 'error' ? (
              <AlertCircle size={15} className="text-rose-600 shrink-0" />
            ) : (
              <CheckCircle2 size={15} className="text-emerald-600 shrink-0" />
            )}
            <span>{toast.message}</span>
          </div>
          <button
            onClick={() => setToast(null)}
            className="p-1 opacity-70 hover:opacity-100 cursor-pointer"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#E5EEFF]">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 bg-[#EFF4FF] border border-[#E5EEFF] rounded-full text-[11px] font-black text-[#006591] uppercase tracking-wider">
              <ImageIcon size={12} className="text-[#3853A4]" />
              <span>Admin Image Bank Studio</span>
            </span>
            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              {activeCount} Published / {items.length} Total
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-black font-display text-[#0B1C30]">
            Image Bank & Clinical Spotters
          </h2>
          <p className="text-xs text-[#45464D] font-medium mt-0.5">
            Upload clinical images (X-rays, ECGs, CT scans, skin lesions, fundoscopy) and manage image-based MCQs. Candidates view these in read-only learning mode inside Image Spotters.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {viewMode === 'form' ? (
            <button
              onClick={() => {
                resetForm();
                setViewMode('list');
              }}
              className="px-4 py-2.5 rounded-xl text-xs font-bold bg-[#EFF4FF] hover:bg-[#E5EEFF] text-[#3853A4] border border-[#E5EEFF] flex items-center gap-2 cursor-pointer transition-all"
            >
              <ArrowLeft size={14} />
              <span>Back to Image Questions</span>
            </button>
          ) : (
            <button
              onClick={handleOpenCreate}
              className="px-5 py-2.5 rounded-xl text-xs font-black bg-[#3853A4] hover:bg-[#2A4080] text-white shadow-md shadow-[#3853A4]/20 flex items-center gap-2 cursor-pointer transition-all"
            >
              <Plus size={15} />
              <span>Add Image Question</span>
            </button>
          )}
        </div>
      </div>

      {/* LIST VIEW */}
      {viewMode === 'list' && (
        <div className="space-y-4">
          {/* Toolbar */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-[#F8FAFF] p-3 rounded-2xl border border-[#E5EEFF]">
            <div className="relative flex-1">
              <Search
                size={14}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by code, vignette, subject, or authority..."
                className="w-full pl-9 pr-8 py-2 bg-white border border-[#E5EEFF] rounded-xl text-xs font-medium text-[#0B1C30] outline-none focus:border-[#3853A4]"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X size={13} />
                </button>
              )}
            </div>

            <select
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              className="bg-white border border-[#E5EEFF] rounded-xl px-3.5 py-2 text-xs font-bold text-[#0B1C30] outline-none focus:border-[#3853A4] cursor-pointer"
            >
              <option value="All">All Subjects ({items.length})</option>
              {subjectOptions.map((subj) => (
                <option key={subj} value={subj}>
                  {subj}
                </option>
              ))}
            </select>
          </div>

          {/* Grid / Empty State */}
          {filteredItems.length === 0 ? (
            <div className="py-14 text-center border-2 border-dashed border-[#E5EEFF] rounded-3xl p-8 bg-[#F8FAFF]">
              <div className="w-14 h-14 rounded-2xl bg-white border border-[#E5EEFF] flex items-center justify-center mx-auto mb-3 text-[#3853A4] shadow-2xs">
                <ImageIcon size={26} />
              </div>
              <h3 className="text-base font-black text-[#0B1C30] mb-1">
                {items.length === 0
                  ? 'No Image Spotter Questions Added Yet'
                  : 'No Image Spotters Match Your Filter'}
              </h3>
              <p className="text-xs text-[#45464D] max-w-md mx-auto mb-5">
                {items.length === 0
                  ? 'Upload diagnostic images and add 4-option clinical spotter questions here. Published items appear automatically in the Candidate Portal under Image Spotters.'
                  : 'Try clearing your search query or switching the subject filter.'}
              </p>
              {items.length === 0 && (
                <button
                  onClick={handleOpenCreate}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#3853A4] hover:bg-[#2A4080] text-white text-xs font-black shadow-md cursor-pointer transition-all"
                >
                  <Plus size={15} />
                  <span>Add First Image Question</span>
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3.5">
              {filteredItems.map((item) => {
                const isPublished = item.isActive !== false;
                return (
                  <div
                    key={item.id}
                    className={`bg-white rounded-2xl border p-4 transition-all flex flex-col md:flex-row gap-4 items-start md:items-center ${
                      isPublished
                        ? 'border-[#E5EEFF] shadow-2xs'
                        : 'border-slate-200 bg-slate-50/60 opacity-80'
                    }`}
                  >
                    {/* Image Thumbnail */}
                    <div className="w-full md:w-36 h-28 rounded-xl bg-[#0B1C30] border border-[#E5EEFF] overflow-hidden shrink-0 flex items-center justify-center">
                      {item.imageUrl ? (
                        <img
                          src={item.imageUrl}
                          alt={item.title}
                          className="w-full h-full object-contain"
                        />
                      ) : (
                        <ImageIcon size={24} className="text-slate-400" />
                      )}
                    </div>

                    {/* Details */}
                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-md bg-[#EFF4FF] text-[#3853A4] border border-[#E5EEFF] text-[11px] font-black">
                          {item.code}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-md bg-sky-50 text-[#006591] border border-sky-200 text-[10px] font-bold flex items-center gap-1">
                          <Layers size={11} />
                          <span>{item.subject}</span>
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                            isPublished
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-slate-100 text-slate-600 border-slate-200'
                          }`}
                        >
                          {isPublished ? 'Published to Portal' : 'Hidden'}
                        </span>
                      </div>

                      <h4 className="text-sm font-bold text-[#0B1C30] line-clamp-2">
                        {item.title}
                      </h4>

                      <div className="text-[11px] text-[#45464D] flex flex-wrap items-center gap-3">
                        <span>
                          Answer:{' '}
                          <strong className="text-emerald-700">
                            {item.correctAnswer}
                          </strong>
                        </span>
                        <span>·</span>
                        <span>{item.authority}</span>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-2 shrink-0 self-end md:self-center">
                      <button
                        onClick={() => handleToggleVisibility(item)}
                        className={`px-3 py-2 rounded-xl text-xs font-bold border flex items-center gap-1.5 cursor-pointer transition-all ${
                          isPublished
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
                            : 'bg-slate-100 text-slate-700 border-slate-300 hover:bg-slate-200'
                        }`}
                        title={
                          isPublished
                            ? 'Hide from Candidate Portal'
                            : 'Publish to Candidate Portal'
                        }
                      >
                        {isPublished ? (
                          <Eye size={14} className="text-emerald-600" />
                        ) : (
                          <EyeOff size={14} className="text-slate-500" />
                        )}
                        <span>{isPublished ? 'Published' : 'Hidden'}</span>
                      </button>

                      <button
                        onClick={() => handleOpenEdit(item)}
                        className="p-2 rounded-xl text-slate-600 hover:text-[#3853A4] hover:bg-blue-50 border border-[#E5EEFF] cursor-pointer transition-all"
                        title="Edit Image Question"
                      >
                        <Edit2 size={15} />
                      </button>

                      <button
                        onClick={() => setDeleteTarget(item)}
                        className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 border border-[#E5EEFF] cursor-pointer transition-all"
                        title="Delete Image Question"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* AUTHORING / EDIT FORM */}
      {viewMode === 'form' && (
        <form onSubmit={handleSave} className="space-y-6">
          <div className="bg-[#F8FAFF] p-5 rounded-2xl border border-[#E5EEFF] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <span className="text-[10px] font-black uppercase tracking-wider text-[#3853A4] block">
                {editingItem ? 'Edit Spotter Case' : 'New Clinical Image Spotter'}
              </span>
              <h3 className="text-lg font-black text-[#0B1C30]">
                {editingItem
                  ? `Updating ${editingItem.code}`
                  : 'Upload Clinical Image & Question'}
              </h3>
            </div>

            <label className="inline-flex items-center gap-2 text-xs font-bold text-[#0B1C30] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={formIsActive}
                onChange={(e) => setFormIsActive(e.target.checked)}
                className="w-4 h-4 accent-[#3853A4] rounded cursor-pointer"
              />
              <span>Visible in Candidate Portal</span>
            </label>
          </div>

          {formError && (
            <div className="p-4 bg-rose-50 border border-rose-200 text-rose-800 rounded-2xl flex items-center gap-3 text-xs font-bold">
              <AlertCircle size={18} className="text-rose-600 shrink-0" />
              <span>{formError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* LEFT: Image Upload + URL */}
            <div className="lg:col-span-5 space-y-4">
              <label className="block text-xs font-black text-[#0B1C30] uppercase tracking-wider">
                1. Clinical Image <span className="text-rose-500">*</span>
              </label>

              <input
                type="file"
                ref={fileInputRef}
                accept="image/*"
                onChange={handleImageUpload}
                className="hidden"
              />

              {!formImage ? (
                <div
                  onClick={() => !uploadingImage && fileInputRef.current?.click()}
                  className="border-2 border-dashed border-[#3853A4]/30 hover:border-[#3853A4] bg-[#F8FAFF] hover:bg-[#EFF4FF]/60 rounded-2xl p-8 text-center cursor-pointer transition-all flex flex-col items-center justify-center min-h-[260px] space-y-3 group"
                >
                  <div className="w-14 h-14 rounded-2xl bg-[#EFF4FF] group-hover:bg-[#3853A4] text-[#3853A4] group-hover:text-white flex items-center justify-center transition-all shadow-xs">
                    {uploadingImage ? (
                      <Loader2 size={24} className="animate-spin" />
                    ) : (
                      <Upload size={24} />
                    )}
                  </div>
                  <div>
                    <p className="text-xs font-black text-[#0B1C30]">
                      {uploadingImage
                        ? 'Processing Clinical Image...'
                        : 'Click to Upload Clinical Image'}
                    </p>
                    <p className="text-[11px] text-[#45464D] mt-1 font-medium">
                      X-Ray, CT, ECG, Dermatology, Fundoscopy (PNG, JPG, WebP)
                    </p>
                  </div>
                  <span className="px-3.5 py-1.5 bg-white border border-[#E5EEFF] rounded-xl text-[11px] font-bold text-[#3853A4] shadow-2xs">
                    Choose File
                  </span>
                </div>
              ) : (
                <div className="relative rounded-2xl overflow-hidden border border-[#E5EEFF] bg-[#0B1C30]">
                  <img
                    src={formImage}
                    alt="Clinical spotter preview"
                    className="w-full max-h-[280px] object-contain p-2"
                  />
                  <div className="p-3 bg-white border-t border-[#E5EEFF] flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-xs text-emerald-700 font-black">
                      <CheckCircle2 size={15} />
                      <span>Image Ready</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="text-xs font-bold text-[#3853A4] hover:underline cursor-pointer"
                      >
                        Replace
                      </button>
                      <button
                        type="button"
                        onClick={() => setFormImage('')}
                        className="text-xs font-bold text-rose-600 hover:underline cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                </div>
              )}

              <div>
                <span className="text-[11px] text-[#45464D] font-bold block mb-1">
                  Or paste direct image URL:
                </span>
                <input
                  type="url"
                  placeholder="https://example.com/clinical-scan.jpg"
                  value={formImage.startsWith('data:') ? '' : formImage}
                  onChange={(e) => setFormImage(e.target.value)}
                  className="w-full bg-white border border-[#E5EEFF] rounded-xl px-3 py-2 text-xs font-medium text-[#0B1C30] focus:outline-none focus:ring-2 focus:ring-[#3853A4]"
                />
              </div>
            </div>

            {/* RIGHT: Question Details */}
            <div className="lg:col-span-7 space-y-4">
              <label className="block text-xs font-black text-[#0B1C30] uppercase tracking-wider">
                2. Question Details <span className="text-rose-500">*</span>
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-[#45464D] mb-1">
                    Subject / Discipline
                  </label>
                  <select
                    value={formSubject}
                    onChange={(e) => setFormSubject(e.target.value)}
                    className="w-full bg-white border border-[#E5EEFF] rounded-xl px-3 py-2.5 text-xs font-bold text-[#0B1C30] focus:outline-none focus:ring-2 focus:ring-[#3853A4] cursor-pointer"
                  >
                    {subjectOptions.map((subj) => (
                      <option key={subj} value={subj}>
                        {subj}
                      </option>
                    ))}
                    <option value="Custom">+ Custom Subject...</option>
                  </select>
                </div>

                {formSubject === 'Custom' ? (
                  <div>
                    <label className="block text-[11px] font-bold text-[#45464D] mb-1">
                      Custom Subject Name
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. ENT & Otolaryngology"
                      value={customSubjectInput}
                      onChange={(e) => setCustomSubjectInput(e.target.value)}
                      className="w-full bg-white border border-[#E5EEFF] rounded-xl px-3 py-2 text-xs font-bold text-[#0B1C30] focus:outline-none focus:ring-2 focus:ring-[#3853A4]"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-[11px] font-bold text-[#45464D] mb-1">
                      Question Code
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Q-IMG-101"
                      value={formCode}
                      onChange={(e) => setFormCode(e.target.value)}
                      className="w-full bg-white border border-[#E5EEFF] rounded-xl px-3 py-2 text-xs font-bold text-[#0B1C30] focus:outline-none focus:ring-2 focus:ring-[#3853A4]"
                    />
                  </div>
                )}
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#45464D] mb-1">
                  Exam Licensing Authority
                </label>
                <input
                  type="text"
                  placeholder="e.g. DHA / SMLE / MOH Prometric Core"
                  value={formAuthority}
                  onChange={(e) => setFormAuthority(e.target.value)}
                  className="w-full bg-white border border-[#E5EEFF] rounded-xl px-3.5 py-2 text-xs font-medium text-[#0B1C30] focus:outline-none focus:ring-2 focus:ring-[#3853A4]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#45464D] mb-1">
                  Question Prompt / Clinical Vignette <span className="text-rose-500">*</span>
                </label>
                <textarea
                  rows={4}
                  placeholder="e.g. A 28-year-old male presents with wrist pain following a fall on an outstretched hand. Based on the radiograph, identify the condition:"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  className="w-full bg-white border border-[#E5EEFF] rounded-xl p-3 text-xs font-medium text-[#0B1C30] focus:outline-none focus:ring-2 focus:ring-[#3853A4] leading-relaxed"
                />
              </div>
            </div>
          </div>

          {/* 4 MULTIPLE CHOICE OPTIONS */}
          <div className="pt-4 border-t border-[#E5EEFF] space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <label className="block text-xs font-black text-[#0B1C30] uppercase tracking-wider">
                  3. Answer Choices (A–D) <span className="text-rose-500">*</span>
                </label>
                <p className="text-[11px] text-[#45464D] font-medium">
                  Enter 4 choices and mark the single best diagnosis.
                </p>
              </div>
              <span className="text-[11px] font-black text-emerald-700 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200 self-start sm:self-auto">
                Correct Answer: Option {String.fromCharCode(65 + formCorrectIndex)}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {formOptions.map((optText, idx) => {
                const letter = String.fromCharCode(65 + idx);
                const isCorrect = formCorrectIndex === idx;
                return (
                  <div
                    key={idx}
                    className={`p-4 rounded-2xl border transition-all ${
                      isCorrect
                        ? 'bg-emerald-50/70 border-emerald-500 ring-1 ring-emerald-500'
                        : 'bg-white border-[#E5EEFF]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2">
                        <span
                          className={`w-6 h-6 rounded-lg font-black text-xs flex items-center justify-center ${
                            isCorrect
                              ? 'bg-emerald-600 text-white'
                              : 'bg-[#EFF4FF] text-[#3853A4]'
                          }`}
                        >
                          {letter}
                        </span>
                        <span className="text-xs font-bold text-[#0B1C30]">
                          Option {letter}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => setFormCorrectIndex(idx)}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider cursor-pointer flex items-center gap-1 ${
                          isCorrect
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-100 text-[#45464D] hover:bg-emerald-100 hover:text-emerald-800'
                        }`}
                      >
                        <Check size={11} />
                        <span>{isCorrect ? 'Correct Answer' : 'Mark Correct'}</span>
                      </button>
                    </div>

                    <input
                      type="text"
                      placeholder={`Option ${letter}...`}
                      value={optText}
                      onChange={(e) => handleOptionChange(idx, e.target.value)}
                      className="w-full bg-white border border-[#E5EEFF] rounded-xl px-3 py-2 text-xs font-medium text-[#0B1C30] focus:outline-none focus:ring-2 focus:ring-[#3853A4]"
                    />
                  </div>
                );
              })}
            </div>
          </div>

          {/* EXPLANATION & PEARL */}
          <div className="pt-4 border-t border-[#E5EEFF] space-y-4">
            <label className="block text-xs font-black text-[#0B1C30] uppercase tracking-wider">
              4. Diagnostic Explanation & Exam Pearl <span className="text-rose-500">*</span>
            </label>

            <div className="space-y-4">
              <div>
                <label className="block text-[11px] font-bold text-[#45464D] mb-1">
                  Diagnostic Rationale & Imaging Findings <span className="text-rose-500">*</span>
                </label>
                <textarea
                  rows={4}
                  placeholder="Describe key radiographic or clinical findings visible in the image and why the selected option is correct."
                  value={formExplanation}
                  onChange={(e) => setFormExplanation(e.target.value)}
                  className="w-full bg-white border border-[#E5EEFF] rounded-xl p-3 text-xs font-medium text-[#0B1C30] focus:outline-none focus:ring-2 focus:ring-[#3853A4]"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#45464D] mb-1 flex items-center gap-1.5">
                  <Sparkles size={12} className="text-amber-500" />
                  <span>High-Yield Exam Pearl (Optional)</span>
                </label>
                <textarea
                  rows={2}
                  placeholder="Key clinical pearl or gold-standard next step..."
                  value={formPearl}
                  onChange={(e) => setFormPearl(e.target.value)}
                  className="w-full bg-white border border-[#E5EEFF] rounded-xl p-3 text-xs font-medium text-[#0B1C30] focus:outline-none focus:ring-2 focus:ring-[#3853A4]"
                />
              </div>
            </div>
          </div>

          {/* ACTION BAR */}
          <div className="pt-4 border-t border-[#E5EEFF] flex flex-col sm:flex-row items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => {
                resetForm();
                setViewMode('list');
              }}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl font-bold text-xs bg-slate-100 hover:bg-slate-200 text-[#45464D] cursor-pointer"
            >
              Cancel
            </button>

            <button
              type="submit"
              disabled={submitting || uploadingImage}
              className="w-full sm:w-auto px-7 py-2.5 rounded-xl font-black text-xs bg-[#3853A4] hover:bg-[#2A4080] text-white shadow-md shadow-[#3853A4]/20 disabled:opacity-40 flex items-center justify-center gap-2 cursor-pointer"
            >
              <CheckCircle2 size={15} />
              <span>
                {submitting
                  ? 'Saving...'
                  : editingItem
                    ? 'Save Changes'
                    : 'Publish Image Question'}
              </span>
            </button>
          </div>
        </form>
      )}

      {/* DELETE CONFIRMATION MODAL */}
      {deleteTarget && (
        <div
          onClick={() => setDeleteTarget(null)}
          className="fixed inset-0 z-50 bg-[#0B1C30]/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl border border-[#E5EEFF] max-w-md w-full p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                <Trash2 size={18} />
              </div>
              <div>
                <h4 className="text-base font-black text-[#0B1C30]">
                  Delete Image Spotter?
                </h4>
                <p className="text-xs text-[#45464D]">
                  This will remove <strong>{deleteTarget.code}</strong> from the Image Bank and Candidate Portal.
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 text-[#45464D] cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-xl text-xs font-black bg-rose-600 hover:bg-rose-700 text-white cursor-pointer"
              >
                Delete Question
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
