import React, { useState, useEffect } from 'react';
import {
  Plus,
  Edit2,
  Trash2,
  Eye,
  EyeOff,
  Home,
  ClipboardList,
  HelpCircle,
  BookOpen,
  Image as ImageIcon,
  CheckCircle2,
  X,
  LayoutGrid,
  ListChecks,
  Layers
} from 'lucide-react';
import { collection, getDocs } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { PortalSection, usePortalSections } from '../lib/portalSections';

interface AdminPortalHomeManagerProps {
  mocktests?: any[];
}

export default function AdminPortalHomeManager({ mocktests = [] }: AdminPortalHomeManagerProps) {
  const {
    sections: homeItems,
    toggleActive,
    addSection,
    updateSection,
    deleteSection
  } = usePortalSections('home');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<PortalSection | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<PortalSection | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Source data options fetched from Firestore for 1-click picking
  const [availableSubjects, setAvailableSubjects] = useState<any[]>([]);

  // Form states
  const [sourcePickerType, setSourcePickerType] = useState<'custom' | 'mocktest' | 'subject'>('mocktest');
  const [selectedSourceId, setSelectedSourceId] = useState<string>('');
  const [title, setTitle] = useState('');
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [badgeText, setBadgeText] = useState('Featured');
  const [itemCount, setItemCount] = useState<number>(50);
  const [placement, setPlacement] = useState<'featured_cards' | 'question_list' | 'both'>('both');
  const [targetType, setTargetType] = useState<'mocktest' | 'qbank' | 'subject' | 'imagebank' | 'course' | 'url'>('mocktest');
  const [targetId, setTargetId] = useState('');
  const [authority, setAuthority] = useState('DHA / Prometric');
  const [timeLimit, setTimeLimit] = useState<number>(60);
  const [imageUrl, setImageUrl] = useState('');
  const [formError, setFormError] = useState('');

  useEffect(() => {
    getDocs(collection(db, 'questionBank'))
      .then((snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) }));
        setAvailableSubjects(list);
      })
      .catch(() => {});
  }, []);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3200);
  };

  const resetForm = () => {
    setEditingItem(null);
    setSourcePickerType(mocktests.length > 0 ? 'mocktest' : 'custom');
    setSelectedSourceId('');
    setTitle('');
    setCode('');
    setDescription('');
    setBadgeText('Featured');
    setItemCount(50);
    setPlacement('both');
    setTargetType('mocktest');
    setTargetId('');
    setAuthority('DHA / Prometric');
    setTimeLimit(60);
    setImageUrl('');
    setFormError('');
  };

  const openAddModal = () => {
    resetForm();
    setIsModalOpen(true);
  };

  const openEditModal = (item: PortalSection) => {
    setEditingItem(item);
    setSourcePickerType('custom');
    setSelectedSourceId(item.metadata?.targetId || '');
    setTitle(item.name);
    setCode(item.code);
    setDescription(item.description);
    setBadgeText(item.badgeText || 'Featured');
    setItemCount(item.itemCount || 0);
    setPlacement(item.metadata?.placement || 'both');
    setTargetType(item.metadata?.targetType || 'qbank');
    setTargetId(item.metadata?.targetId || '');
    setAuthority(item.metadata?.authority || 'Prometric');
    setTimeLimit(item.metadata?.timeLimit || 60);
    setImageUrl(item.metadata?.imageUrl || '');
    setFormError('');
    setIsModalOpen(true);
  };

  const handleSelectMocktest = (testId: string) => {
    setSelectedSourceId(testId);
    const found = mocktests.find((m) => m.id === testId);
    if (!found) return;
    const qCount = Array.isArray(found.questions)
      ? found.questions.length
      : typeof found.questions === 'number'
        ? found.questions
        : 150;
    setTitle(found.title || 'Prometric Mock Test');
    setAuthority(found.category || found.exam || 'Prometric');
    setCode(`${(found.category || 'PROMETRIC').toUpperCase()} · ${qCount} QUESTIONS`);
    setDescription(
      found.description || `${found.timeLimit || 180} Mins Timed CBT Assessment`
    );
    setBadgeText(found.isPaid ? 'Pro Simulator' : 'Free Simulator');
    setItemCount(qCount);
    setTimeLimit(found.timeLimit || 180);
    setTargetType('mocktest');
    setTargetId(found.id);
    if (found.image) setImageUrl(found.image);
  };

  const handleSelectSubject = (subjectId: string) => {
    setSelectedSourceId(subjectId);
    const found = availableSubjects.find((s) => s.id === subjectId);
    if (!found) return;
    const qCount = found.questionCount || found.questionsCount || found.count || 25;
    setTitle(found.title || found.name || 'Subject Question Set');
    setAuthority(found.category || 'Question Bank');
    setCode(`SUBJECT Q-BANK · ${qCount} QUESTIONS`);
    setDescription(
      found.description || `High-yield clinical practice questions for ${found.title || found.name}`
    );
    setBadgeText('Question Set');
    setItemCount(qCount);
    setTimeLimit(30);
    setTargetType('subject');
    setTargetId(found.id);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setFormError('Please enter a title for the Candidate Portal Home item.');
      return;
    }

    const finalCode =
      code.trim() || `${authority.toUpperCase()} · ${itemCount || 0} QUESTIONS`;
    const finalDesc =
      description.trim() ||
      `${badgeText || 'Practice'} · ${itemCount || 0} Questions`;

    const metadata = {
      authority: authority.trim() || 'Prometric',
      timeLimit: Number(timeLimit) || 60,
      placement,
      targetType,
      targetId: targetId.trim(),
      imageUrl: imageUrl.trim()
    };

    if (editingItem) {
      updateSection(editingItem.id, {
        name: title.trim(),
        code: finalCode,
        description: finalDesc,
        badgeText: badgeText.trim() || 'Featured',
        itemCount: Number(itemCount) || 0,
        metadata
      });
      showToast(`Updated "${title.trim()}" on Candidate Portal Home.`);
    } else {
      addSection({
        category: 'home',
        name: title.trim(),
        code: finalCode,
        description: finalDesc,
        badgeText: badgeText.trim() || 'Featured',
        itemCount: Number(itemCount) || 0,
        isActive: true,
        order: homeItems.length + 1,
        metadata
      });
      showToast(`Added "${title.trim()}" to Candidate Portal Home.`);
    }

    setIsModalOpen(false);
    resetForm();
  };

  const getPlacementBadge = (p?: string) => {
    if (p === 'featured_cards') return 'Top Featured Cards';
    if (p === 'question_list') return 'Listed Question Sets';
    return 'Cards & Question List';
  };

  return (
    <div className="space-y-6">
      {toastMsg && (
        <div className="fixed bottom-6 right-6 z-50 bg-gray-900 text-white px-4 py-3 rounded-xl shadow-xl flex items-center gap-2.5 text-xs font-bold">
          <CheckCircle2 size={16} className="text-emerald-400 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Header Panel */}
      <div className="bg-white rounded-2xl border border-gray-200/80 p-5 sm:p-6 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-[#EFF4FF] text-[#3853A4] border border-[#E5EEFF] flex items-center justify-center shrink-0">
            <Home size={20} />
          </div>
          <div>
            <h2 className="text-lg sm:text-xl font-black text-gray-900">
              Candidate Portal Home Listing
            </h2>
            <p className="text-xs text-gray-500 mt-1 max-w-2xl leading-relaxed">
              Candidate Portal Home does not show any listed questions or mock tests by default. Use this option to explicitly add and manage the cards or question sets shown on the Candidate Portal Home screen.
            </p>
          </div>
        </div>

        <button
          onClick={openAddModal}
          className="px-4 py-2.5 bg-[#3853A4] hover:bg-[#2D4284] text-white text-xs font-extrabold rounded-xl shadow-sm transition-all flex items-center gap-2 cursor-pointer shrink-0 self-start sm:self-center"
        >
          <Plus size={16} />
          <span>Add to Portal Home</span>
        </button>
      </div>

      {/* Items List */}
      <div className="bg-white rounded-2xl border border-gray-200/80 p-5 sm:p-6 shadow-2xs">
        <div className="flex items-center justify-between pb-4 mb-4 border-b border-gray-100">
          <div className="flex items-center gap-2.5">
            <h3 className="text-sm font-black text-gray-900">
              Listed Items on Candidate Portal Home
            </h3>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-[#EFF4FF] text-[#3853A4]">
              {homeItems.length} Total · {homeItems.filter((i) => i.isActive).length} Active
            </span>
          </div>
        </div>

        {homeItems.length === 0 ? (
          <div className="py-14 text-center border-2 border-dashed border-gray-200 rounded-2xl bg-slate-50/60 px-4">
            <ListChecks size={34} className="mx-auto text-gray-300 mb-3" />
            <h4 className="text-sm font-extrabold text-gray-900">
              No Questions or Cards Listed on Candidate Portal Home
            </h4>
            <p className="text-xs text-gray-500 mt-1.5 max-w-md mx-auto">
              Currently Candidate Portal Home stays clean with no listed questions. Click &ldquo;Add to Portal Home&rdquo; whenever you want to feature a Mock Test, Question Bank subject, or custom module there.
            </p>
            <button
              onClick={openAddModal}
              className="mt-4 px-4 py-2 bg-[#3853A4] hover:bg-[#2D4284] text-white text-xs font-bold rounded-xl inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus size={14} />
              <span>Add First Home Item</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {homeItems.map((item) => (
              <div
                key={item.id}
                className={`p-4 rounded-2xl border transition-all flex flex-col justify-between gap-3 ${
                  item.isActive
                    ? 'bg-white border-gray-200 shadow-2xs'
                    : 'bg-gray-50/80 border-gray-200/60 opacity-70'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-extrabold bg-[#EFF4FF] text-[#3853A4]">
                        {getPlacementBadge(item.metadata?.placement)}
                      </span>
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 text-slate-600">
                        {item.itemCount || 0} Questions
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                          item.isActive
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-gray-200 text-gray-600'
                        }`}
                      >
                        {item.isActive ? 'Visible' : 'Hidden'}
                      </span>
                    </div>

                    <h4 className="text-sm font-extrabold text-gray-900 truncate">
                      {item.name}
                    </h4>
                    <p className="text-[11px] font-semibold text-gray-400 mt-0.5 truncate">
                      {item.code}
                    </p>
                    <p className="text-xs text-gray-600 mt-1.5 line-clamp-2">
                      {item.description}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-gray-100">
                  <span className="text-[11px] font-bold text-gray-400 uppercase tracking-wider">
                    Target: {item.metadata?.targetType || 'qbank'}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => toggleActive(item.id)}
                      className="p-2 rounded-lg text-gray-500 hover:text-gray-900 hover:bg-gray-100 transition-colors cursor-pointer"
                      title={item.isActive ? 'Hide from Portal Home' : 'Show on Portal Home'}
                    >
                      {item.isActive ? <Eye size={15} /> : <EyeOff size={15} />}
                    </button>
                    <button
                      onClick={() => openEditModal(item)}
                      className="p-2 rounded-lg text-blue-600 hover:bg-blue-50 transition-colors cursor-pointer"
                      title="Edit item"
                    >
                      <Edit2 size={15} />
                    </button>
                    <button
                      onClick={() => setDeleteTarget(item)}
                      className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                      title="Remove from Portal Home"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add / Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-gray-100 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-4 border-b border-gray-100 mb-5">
              <div>
                <h3 className="text-lg font-black text-gray-900">
                  {editingItem ? 'Edit Portal Home Item' : 'Add Item to Candidate Portal Home'}
                </h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  Select an existing mock test or subject question bank, or enter custom details.
                </p>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-2 rounded-xl text-gray-400 hover:text-gray-700 hover:bg-gray-100 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {formError && (
              <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold">
                {formError}
              </div>
            )}

            <form onSubmit={handleSave} className="space-y-4">
              {!editingItem && (
                <div>
                  <label className="block text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-1.5">
                    Quick Pick Source
                  </label>
                  <div className="grid grid-cols-3 gap-2 mb-3">
                    <button
                      type="button"
                      onClick={() => setSourcePickerType('mocktest')}
                      className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                        sourcePickerType === 'mocktest'
                          ? 'bg-[#3853A4] text-white border-[#3853A4]'
                          : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100'
                      }`}
                    >
                      <ClipboardList size={14} />
                      <span>Mock Test</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSourcePickerType('subject')}
                      className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                        sourcePickerType === 'subject'
                          ? 'bg-[#3853A4] text-white border-[#3853A4]'
                          : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100'
                      }`}
                    >
                      <HelpCircle size={14} />
                      <span>Q-Bank Subject</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSourcePickerType('custom');
                        setSelectedSourceId('');
                      }}
                      className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                        sourcePickerType === 'custom'
                          ? 'bg-[#3853A4] text-white border-[#3853A4]'
                          : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100'
                      }`}
                    >
                      <Layers size={14} />
                      <span>Custom</span>
                    </button>
                  </div>

                  {sourcePickerType === 'mocktest' && (
                    <select
                      value={selectedSourceId}
                      onChange={(e) => handleSelectMocktest(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-gray-200 rounded-xl text-xs font-semibold text-gray-800 outline-none focus:border-[#3853A4]"
                    >
                      <option value="">-- Choose a Mock Test to Add --</option>
                      {mocktests.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.title} ({m.category || 'Prometric'})
                        </option>
                      ))}
                    </select>
                  )}

                  {sourcePickerType === 'subject' && (
                    <select
                      value={selectedSourceId}
                      onChange={(e) => handleSelectSubject(e.target.value)}
                      className="w-full px-3.5 py-2.5 bg-slate-50 border border-gray-200 rounded-xl text-xs font-semibold text-gray-800 outline-none focus:border-[#3853A4]"
                    >
                      <option value="">-- Choose a Question Bank Subject --</option>
                      {availableSubjects.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.title || s.name || s.id}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              )}

              <div>
                <label className="block text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                  Display Title *
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., DHA GP Prometric Full Mock #1"
                  className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl text-xs font-semibold text-gray-900 outline-none focus:border-[#3853A4]"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                    Question Count
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={itemCount}
                    onChange={(e) => setItemCount(Number(e.target.value))}
                    className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl text-xs font-semibold text-gray-900 outline-none focus:border-[#3853A4]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                    Badge / Authority
                  </label>
                  <input
                    type="text"
                    value={authority}
                    onChange={(e) => setAuthority(e.target.value)}
                    placeholder="e.g., DHA / Prometric"
                    className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl text-xs font-semibold text-gray-900 outline-none focus:border-[#3853A4]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                  Where to List on Candidate Portal Home
                </label>
                <select
                  value={placement}
                  onChange={(e) => setPlacement(e.target.value as any)}
                  className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl text-xs font-semibold text-gray-900 outline-none focus:border-[#3853A4]"
                >
                  <option value="both">Both Top Cards & Question Sets List</option>
                  <option value="featured_cards">Top Featured Cards Row Only</option>
                  <option value="question_list">Featured Question Sets List Only</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                    Open Target Section
                  </label>
                  <select
                    value={targetType}
                    onChange={(e) => setTargetType(e.target.value as any)}
                    className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl text-xs font-semibold text-gray-900 outline-none focus:border-[#3853A4]"
                  >
                    <option value="mocktest">Mock Simulator</option>
                    <option value="qbank">Question Bank Tab</option>
                    <option value="subject">Specific Q-Bank Subject</option>
                    <option value="imagebank">Image Spotters Tab</option>
                    <option value="course">Courses Tab</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                    Badge Text
                  </label>
                  <input
                    type="text"
                    value={badgeText}
                    onChange={(e) => setBadgeText(e.target.value)}
                    placeholder="Featured / High Yield"
                    className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl text-xs font-semibold text-gray-900 outline-none focus:border-[#3853A4]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-gray-500 uppercase tracking-wider mb-1">
                  Short Description
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Brief summary shown under the item title..."
                  className="w-full px-3.5 py-2.5 border border-gray-200 rounded-xl text-xs font-medium text-gray-800 outline-none focus:border-[#3853A4]"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-gray-100 hover:bg-gray-200 text-gray-700 text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-[#3853A4] hover:bg-[#2D4284] text-white text-xs font-extrabold cursor-pointer shadow-sm"
                >
                  {editingItem ? 'Save Changes' : 'Add to Portal Home'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl border border-gray-100 space-y-4">
            <h4 className="text-base font-black text-gray-900">Remove from Portal Home?</h4>
            <p className="text-xs text-gray-600 leading-relaxed">
              This will remove <strong>{deleteTarget.name}</strong> from the Candidate Portal Home screen. The underlying mock test or question bank will remain untouched.
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-xs font-bold text-gray-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  deleteSection(deleteTarget.id);
                  showToast(`Removed "${deleteTarget.name}" from Candidate Portal Home.`);
                  setDeleteTarget(null);
                }}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
              >
                Remove
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
