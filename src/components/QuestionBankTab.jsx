import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Database,
  Download,
  Edit3,
  FileSpreadsheet,
  Loader2,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { JLPT_LEVELS } from '../data/mockData';
import {
  getQuestionTypeLabel,
  getQuestionTypesBySkill,
  getSkillLabel,
  JLPT_LEVEL_LIST,
  PRIMARY_SKILL_LIST,
  SKILLS,
} from '../data/questionMeta';
import {
  downloadQuestionTemplateXlsx,
  parseQuestionImportFile,
} from '../utils/questionExcel';
import { clearDraft, readDraft, writeDraft } from '../utils/storage';
import { QuestionText } from './QuestionText';

const OPTION_LETTERS = ['A', 'B', 'C', 'D'];
const QUESTION_DRAFT_KEY = 'trang_sensei_draft_question_v1';

const EMPTY_FORM = {
  level: 'N4',
  skill: 'vocab',
  question_type: 'kanji_reading',
  lesson_tag: '',
  passage: '',
  content: '',
  options: ['', '', '', ''],
  correct_index: 0,
  explanation: '',
};

export function QuestionBankTab({
  questions,
  onCreateQuestion,
  onUpdateQuestion,
  onDeleteQuestion,
  onBulkImportQuestions,
  onSeedQuestions,
  onShowToast,
}) {
  // --- Filters ---
  const [filterLevel, setFilterLevel] = useState('ALL');
  const [filterSkill, setFilterSkill] = useState('ALL');
  const [filterType, setFilterType] = useState('ALL');
  const [filterLesson, setFilterLesson] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');

  // --- CRUD Modal State (with Auto-save Draft) ---
  const [savedDraft, setSavedDraft] = useState(() =>
    readDraft(QUESTION_DRAFT_KEY)
  );
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [savingForm, setSavingForm] = useState(false);

  const isFormNonEmpty = useMemo(() => {
    return Boolean(
      form.content.trim() ||
        form.passage.trim() ||
        form.lesson_tag.trim() ||
        form.explanation.trim() ||
        (form.options || []).some((o) => o.trim())
    );
  }, [form]);

  useEffect(() => {
    if (!editorOpen || !isFormNonEmpty) return;
    writeDraft(QUESTION_DRAFT_KEY, { editingId, form });
  }, [editorOpen, editingId, form, isFormNonEmpty]);

  // --- Delete Confirm State ---
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  // --- Seed State ---
  const [seeding, setSeeding] = useState(false);

  // --- Excel / CSV Import Preview State ---
  const fileInputRef = useRef(null);
  const [importPreview, setImportPreview] = useState(null);
  const [importing, setImporting] = useState(false);

  const availableLessons = useMemo(() => {
    const set = new Set();
    questions.forEach((q) => {
      if (q.lesson_tag && q.lesson_tag.trim()) {
        set.add(q.lesson_tag.trim());
      }
    });
    return Array.from(set).sort();
  }, [questions]);

  const filterTypeOptions = useMemo(
    () => getQuestionTypesBySkill(filterSkill),
    [filterSkill]
  );

  const filteredQuestions = useMemo(() => {
    const keyword = searchTerm.trim().toLowerCase();
    return questions.filter((q) => {
      if (filterLevel !== 'ALL' && q.level !== filterLevel) return false;
      if (filterSkill !== 'ALL' && q.skill !== filterSkill) return false;
      if (filterType !== 'ALL' && q.question_type !== filterType) return false;
      if (filterLesson !== 'ALL' && q.lesson_tag !== filterLesson) return false;
      if (keyword) {
        const hay = `${q.content} ${q.passage} ${q.lesson_tag} ${q.explanation} ${(
          q.options || []
        ).join(' ')}`.toLowerCase();
        if (!hay.includes(keyword)) return false;
      }
      return true;
    });
  }, [
    questions,
    filterLevel,
    filterSkill,
    filterType,
    filterLesson,
    searchTerm,
  ]);

  // --- Handlers: Add / Edit ---
  const openCreateModal = () => {
    const existing = readDraft(QUESTION_DRAFT_KEY);
    if (existing?.form) {
      setEditingId(existing.editingId || null);
      setForm({ ...EMPTY_FORM, ...existing.form });
    } else {
      setEditingId(null);
      setForm(EMPTY_FORM);
    }
    setEditorOpen(true);
  };

  const openEditModal = (q) => {
    const existing = readDraft(QUESTION_DRAFT_KEY);
    if (existing?.editingId === q.id && existing?.form) {
      setEditingId(q.id);
      setForm({ ...EMPTY_FORM, ...existing.form });
      setEditorOpen(true);
      return;
    }
    setEditingId(q.id);
    setForm({
      level: q.level || 'N4',
      skill: q.skill || 'vocab',
      question_type: q.question_type || 'kanji_reading',
      lesson_tag: q.lesson_tag || '',
      passage: q.passage || '',
      content: q.content || '',
      options: [
        q.options?.[0] || '',
        q.options?.[1] || '',
        q.options?.[2] || '',
        q.options?.[3] || '',
      ],
      correct_index: Number.isInteger(q.correct_index) ? q.correct_index : 0,
      explanation: q.explanation || '',
    });
    setEditorOpen(true);
  };

  const handleDiscardDraftAndClose = () => {
    clearDraft(QUESTION_DRAFT_KEY);
    setSavedDraft(null);
    setForm(EMPTY_FORM);
    setEditingId(null);
    setEditorOpen(false);
  };

  const handleSkillChange = (nextSkill) => {
    const types = getQuestionTypesBySkill(nextSkill);
    const validCurrent = types.some((t) => t.code === form.question_type);
    setForm((prev) => ({
      ...prev,
      skill: nextSkill,
      question_type: validCurrent ? prev.question_type : types[0]?.code || '',
    }));
  };

  const handleOptionChange = (idx, value) => {
    setForm((prev) => {
      const next = [...prev.options];
      next[idx] = value;
      return { ...prev, options: next };
    });
  };

  const handleSaveForm = async (e) => {
    e.preventDefault();
    if (savingForm) return;
    if (!form.content.trim() || form.options.some((o) => !o.trim())) {
      onShowToast?.('Vui lòng nhập nội dung câu hỏi và đủ 4 đáp án A–D.', 'error');
      return;
    }

    setSavingForm(true);
    try {
      const payload = {
        ...form,
        content: form.content.trim(),
        lesson_tag: form.lesson_tag.trim(),
        passage: form.passage.trim(),
        explanation: form.explanation.trim(),
        options: form.options.map((o) => o.trim()),
      };
      const ok = editingId
        ? await onUpdateQuestion(editingId, payload)
        : await onCreateQuestion(payload);
      if (ok) {
        clearDraft(QUESTION_DRAFT_KEY);
        setSavedDraft(null);
        setForm(EMPTY_FORM);
        setEditorOpen(false);
        setEditingId(null);
      }
    } finally {
      setSavingForm(false);
    }
  };

  // --- Handler: Delete ---
  const handleConfirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    setDeleting(true);
    try {
      const ok = await onDeleteQuestion(deleteTarget.id);
      if (ok) setDeleteTarget(null);
    } finally {
      setDeleting(false);
    }
  };

  // --- Handler: Seed ---
  const handleSeedClick = async () => {
    if (seeding) return;
    setSeeding(true);
    try {
      await onSeedQuestions();
    } finally {
      setSeeding(false);
    }
  };

  // --- Handler: File Upload -> Parse & Preview ---
  const handleFileSelected = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    try {
      const parsed = await parseQuestionImportFile(file);
      setImportPreview({
        fileName: file.name,
        ...parsed,
      });
    } catch (err) {
      onShowToast?.(
        err?.message || 'Không thể đọc file Excel/CSV. Vui lòng kiểm tra lại định dạng.',
        'error'
      );
    }
  };

  const handleConfirmImport = async () => {
    if (!importPreview || importPreview.validRows.length === 0 || importing) {
      return;
    }
    setImporting(true);
    try {
      const payloads = importPreview.validRows.map((r) => r.data);
      const ok = await onBulkImportQuestions(payloads);
      if (ok) {
        setImportPreview(null);
      }
    } finally {
      setImporting(false);
    }
  };

  const editorTypeOptions = getQuestionTypesBySkill(form.skill);

  return (
    <div className="space-y-5">
      {/* Top Toolbar */}
      <div className="paper-card p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="font-jp font-bold text-lg sm:text-xl text-[#2C3531]">
            Ngân hàng câu hỏi JLPT ({questions.length} câu)
          </h2>
          <p className="text-xs sm:text-sm text-[#6B726E]">
            Quản lý câu hỏi Từ vựng &amp; Ngữ pháp chuẩn JLPT trên Supabase, hỗ trợ nhập nhanh từ Excel/CSV.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#4A7C59] hover:bg-[#3B6448] text-white text-xs sm:text-sm font-semibold shadow-xs cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {savedDraft ? 'Tiếp tục bản nháp câu hỏi' : 'Thêm câu hỏi'}
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#E07A5F] hover:bg-[#C9654B] text-white text-xs sm:text-sm font-semibold shadow-xs cursor-pointer"
          >
            <Upload className="w-4 h-4" />
            Nhập Excel / CSV
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleFileSelected}
            className="hidden"
          />

          <button
            type="button"
            onClick={downloadQuestionTemplateXlsx}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] hover:bg-[#EFEAE0] text-[#2C3531] border border-[#E6E0D4] text-xs sm:text-sm font-semibold cursor-pointer"
          >
            <Download className="w-4 h-4 text-[#4A7C59]" />
            Tải file Excel mẫu (.xlsx)
          </button>
        </div>
      </div>

      {/* Empty Seed Banner */}
      {questions.length === 0 && (
        <div className="paper-card p-6 bg-[#FFFDF9] border-[#F0CBC4] flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Sparkles className="w-6 h-6 text-[#E07A5F] shrink-0 mt-0.5" />
            <div>
              <h3 className="font-jp font-bold text-base text-[#2C3531] mb-1">
                Kho câu hỏi trên Supabase đang trống
              </h3>
              <p className="text-sm text-[#6B726E]">
                Cô Trang có thể nạp sẵn bộ câu hỏi mẫu Từ vựng &amp; Ngữ pháp N5–N1 (bao gồm gạch chân Kanji và bài Hái sao ★) để trải nghiệm ngay.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={seeding}
            onClick={handleSeedClick}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#E07A5F] hover:bg-[#C9654B] disabled:opacity-60 text-white font-semibold text-sm shrink-0 cursor-pointer"
          >
            {seeding ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Database className="w-4 h-4" />
            )}
            Nạp câu hỏi mẫu (Từ vựng &amp; Ngữ pháp N5–N1)
          </button>
        </div>
      )}

      {/* Multi-criteria Filters */}
      <div className="paper-card p-4 sm:p-5 space-y-3">
        <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          {/* Search */}
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-[#6B726E] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Tìm nội dung câu hỏi, đáp án, bài học..."
              className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#E6E0D4] text-sm focus:outline-none focus:border-[#4A7C59] focus:bg-white"
            />
          </div>

          {/* Skill */}
          <select
            value={filterSkill}
            onChange={(e) => {
              setFilterSkill(e.target.value);
              setFilterType('ALL');
            }}
            className="px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#E6E0D4] text-sm font-medium text-[#2C3531] focus:outline-none focus:border-[#4A7C59]"
          >
            <option value="ALL">Mọi kỹ năng</option>
            {PRIMARY_SKILL_LIST.map((sk) => (
              <option key={sk} value={sk}>
                {SKILLS[sk].label}
              </option>
            ))}
          </select>

          {/* Question Type */}
          <select
            value={filterType}
            onChange={(e) => setFilterType(e.target.value)}
            className="px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#E6E0D4] text-sm font-medium text-[#2C3531] focus:outline-none focus:border-[#4A7C59]"
          >
            <option value="ALL">Mọi dạng bài JLPT</option>
            {filterTypeOptions.map((qt) => (
              <option key={qt.code} value={qt.code}>
                {qt.label}
              </option>
            ))}
          </select>

          {/* Lesson Tag */}
          <select
            value={filterLesson}
            onChange={(e) => setFilterLesson(e.target.value)}
            className="px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#E6E0D4] text-sm font-medium text-[#2C3531] focus:outline-none focus:border-[#4A7C59]"
          >
            <option value="ALL">Mọi bài học / chuyên đề</option>
            {availableLessons.map((tag) => (
              <option key={tag} value={tag}>
                {tag}
              </option>
            ))}
          </select>
        </div>

        {/* Level Pills + Result Count */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setFilterLevel('ALL')}
              className={`px-3 py-1 rounded-full text-xs font-bold border cursor-pointer ${
                filterLevel === 'ALL'
                  ? 'bg-[#2C3531] text-white border-[#2C3531]'
                  : 'bg-white text-[#6B726E] border-[#E6E0D4]'
              }`}
            >
              Tất cả cấp ({questions.length})
            </button>
            {JLPT_LEVEL_LIST.map((lvl) => {
              const info = JLPT_LEVELS[lvl];
              const active = filterLevel === lvl;
              return (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setFilterLevel(lvl)}
                  className={`px-3 py-1 rounded-full text-xs font-bold border cursor-pointer ${
                    active
                      ? `${info.badgeBg} ${info.badgeText} ${info.border} ring-2 ring-[#4A7C59]/25`
                      : 'bg-white text-[#6B726E] border-[#E6E0D4]'
                  }`}
                >
                  {lvl}
                </button>
              );
            })}
          </div>
          <span className="text-xs text-[#6B726E]">
            Đang hiển thị <strong className="text-[#2C3531]">{filteredQuestions.length}</strong> câu hỏi
          </span>
        </div>
      </div>

      {/* Question List */}
      {filteredQuestions.length === 0 ? (
        <div className="paper-card p-10 text-center text-sm text-[#6B726E]">
          Không tìm thấy câu hỏi nào khớp với bộ lọc hiện tại.
        </div>
      ) : (
        <div className="space-y-3">
          {filteredQuestions.map((q) => {
            const lvl = JLPT_LEVELS[q.level] || JLPT_LEVELS.N5;
            const sk = SKILLS[q.skill] || SKILLS.vocab;
            return (
              <div key={q.id} className="paper-card p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${lvl.badgeBg} ${lvl.badgeText} ${lvl.border}`}
                    >
                      {q.level}
                    </span>
                    <span
                      className={`text-xs font-semibold px-2.5 py-0.5 rounded-full border ${sk.badgeBg} ${sk.badgeText} ${sk.border}`}
                    >
                      {getSkillLabel(q.skill)}
                    </span>
                    <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-[#FAF7F2] text-[#2C3531] border border-[#E6E0D4]">
                      {getQuestionTypeLabel(q.question_type)}
                    </span>
                    {q.lesson_tag && (
                      <span className="text-xs text-[#6B726E] bg-[#F4F0E8] px-2.5 py-0.5 rounded-full">
                        {q.lesson_tag}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditModal(q)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] hover:bg-[#EFEAE0] text-[#2C3531] border border-[#E6E0D4] text-xs font-semibold cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5 text-[#4A7C59]" />
                      Sửa
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(q)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FDF0EC] hover:bg-[#F9DFD6] text-[#B54C35] border border-[#F0CBC4] text-xs font-semibold cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Xóa
                    </button>
                  </div>
                </div>

                {q.passage && (
                  <div className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#E6E0D4] font-jp text-sm text-[#2C3531] leading-relaxed whitespace-pre-wrap">
                    <QuestionText text={q.passage} />
                  </div>
                )}

                <div className="font-jp text-base font-medium text-[#2C3531] leading-relaxed">
                  <QuestionText text={q.content} />
                </div>

                <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2">
                  {(q.options || []).map((opt, idx) => {
                    const isCorrect = idx === q.correct_index;
                    return (
                      <div
                        key={`${q.id}-opt-${idx}`}
                        className={`px-3 py-2 rounded-xl border text-sm font-jp flex items-center gap-2 ${
                          isCorrect
                            ? 'bg-[#EDF4EE] border-[#4A7C59] text-[#2B5238] font-bold'
                            : 'bg-[#FAF7F2] border-[#E6E0D4] text-[#6B726E]'
                        }`}
                      >
                        <span className="w-5 h-5 rounded-full bg-white border border-current flex items-center justify-center text-[11px] font-bold shrink-0">
                          {OPTION_LETTERS[idx]}
                        </span>
                        <span className="truncate">{opt}</span>
                      </div>
                    );
                  })}
                </div>

                {q.explanation && (
                  <p className="text-xs text-[#6B726E] bg-[#FAF7F2] px-3.5 py-2 rounded-xl border border-[#EFEAE0]">
                    <strong className="text-[#4A7C59]">Giải thích: </strong>
                    {q.explanation}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* ==================== ADD / EDIT QUESTION MODAL ==================== */}
      {editorOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#2C3531]/40 backdrop-blur-[2px] overflow-y-auto">
          <div className="w-full max-w-2xl bg-white border border-[#E6E0D4] rounded-2xl shadow-lg p-6 my-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-jp font-bold text-lg text-[#2C3531]">
                {editingId ? 'Chỉnh sửa câu hỏi JLPT' : 'Thêm câu hỏi mới vào kho'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setSavedDraft(readDraft(QUESTION_DRAFT_KEY));
                  setEditorOpen(false);
                }}
                className="p-1.5 rounded-lg text-[#6B726E] hover:bg-[#FAF7F2] cursor-pointer"
                title="Đóng tạm (vẫn giữ bản nháp)"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveForm} className="space-y-4">
              <div className="grid sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#2C3531] mb-1">
                    Cấp độ JLPT *
                  </label>
                  <select
                    value={form.level}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, level: e.target.value }))
                    }
                    className="w-full px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#E6E0D4] text-sm font-semibold"
                  >
                    {JLPT_LEVEL_LIST.map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {lvl}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#2C3531] mb-1">
                    Kỹ năng *
                  </label>
                  <select
                    value={form.skill}
                    onChange={(e) => handleSkillChange(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#E6E0D4] text-sm font-semibold"
                  >
                    {PRIMARY_SKILL_LIST.map((sk) => (
                      <option key={sk} value={sk}>
                        {SKILLS[sk].label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#2C3531] mb-1">
                    Dạng bài JLPT *
                  </label>
                  <select
                    value={form.question_type}
                    onChange={(e) =>
                      setForm((prev) => ({
                        ...prev,
                        question_type: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#E6E0D4] text-sm font-semibold"
                  >
                    {editorTypeOptions.map((qt) => (
                      <option key={qt.code} value={qt.code}>
                        {qt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#2C3531] mb-1">
                  Bài học / Chuyên đề (lesson_tag)
                </label>
                <input
                  type="text"
                  value={form.lesson_tag}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, lesson_tag: e.target.value }))
                  }
                  placeholder="VD: Minna 15, Bài 1, Đề 07/2023"
                  className="w-full px-3.5 py-2 rounded-xl bg-[#FAF7F2] border border-[#E6E0D4] text-sm focus:outline-none focus:border-[#4A7C59] focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#2C3531] mb-1">
                  Đoạn văn đính kèm (tùy chọn — dùng cho bài Đục lỗ / Đọc hiểu)
                </label>
                <textarea
                  rows={2}
                  value={form.passage}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, passage: e.target.value }))
                  }
                  placeholder="Để trống nếu là câu đơn..."
                  className="w-full px-3.5 py-2 rounded-xl bg-[#FAF7F2] border border-[#E6E0D4] text-sm font-jp focus:outline-none focus:border-[#4A7C59] focus:bg-white"
                />
              </div>

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                  <label className="text-xs font-bold text-[#2C3531]">
                    Nội dung câu hỏi * (dùng [u]...[/u] để gạch chân, ★ cho hái sao)
                  </label>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          content: `${prev.content}[u][/u]`,
                        }))
                      }
                      className="text-[11px] font-semibold px-2 py-0.5 rounded bg-[#FAF7F2] border border-[#E6E0D4] text-[#4A7C59] hover:bg-[#EDF4EE] cursor-pointer"
                    >
                      + [u]Gạch chân[/u]
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setForm((prev) => ({
                          ...prev,
                          content: `${prev.content} ＿＿ ＿＿ ★ ＿＿ `,
                        }))
                      }
                      className="text-[11px] font-semibold px-2 py-0.5 rounded bg-[#FDF0EC] border border-[#F0CBC4] text-[#B54C35] hover:bg-[#F9DFD6] cursor-pointer"
                    >
                      + Khung Hái sao ★
                    </button>
                  </div>
                </div>
                <textarea
                  rows={3}
                  required
                  value={form.content}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, content: e.target.value }))
                  }
                  placeholder="VD: あした [u]学校[/u] へ いきます。"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#E6E0D4] text-sm font-jp focus:outline-none focus:border-[#4A7C59] focus:bg-white"
                />
                {form.content.trim() && (
                  <div className="mt-2 p-2.5 rounded-xl bg-[#FFFDF9] border border-[#E6E0D4] text-sm font-jp">
                    <span className="text-[11px] font-sans text-[#6B726E] mr-2">
                      Xem trước:
                    </span>
                    <QuestionText text={form.content} />
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-[#2C3531] mb-1.5">
                  4 đáp án &amp; Chọn đáp án đúng *
                </label>
                <div className="grid sm:grid-cols-2 gap-2.5">
                  {OPTION_LETTERS.map((letter, idx) => {
                    const isSelected = form.correct_index === idx;
                    return (
                      <div
                        key={letter}
                        className={`flex items-center gap-2 p-2 rounded-xl border ${
                          isSelected
                            ? 'bg-[#EDF4EE] border-[#4A7C59]'
                            : 'bg-[#FAF7F2] border-[#E6E0D4]'
                        }`}
                      >
                        <input
                          type="radio"
                          name="correct_option"
                          checked={isSelected}
                          onChange={() =>
                            setForm((prev) => ({ ...prev, correct_index: idx }))
                          }
                          className="accent-[#4A7C59] w-4 h-4 shrink-0 cursor-pointer"
                          title={`Đặt đáp án ${letter} là đáp án đúng`}
                        />
                        <span className="text-xs font-bold text-[#4A7C59] w-4">
                          {letter}
                        </span>
                        <input
                          type="text"
                          required
                          value={form.options[idx]}
                          onChange={(e) =>
                            handleOptionChange(idx, e.target.value)
                          }
                          placeholder={`Đáp án ${letter}`}
                          className="flex-1 bg-white px-2.5 py-1.5 rounded-lg border border-[#E6E0D4] text-sm font-jp focus:outline-none focus:border-[#4A7C59]"
                        />
                      </div>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#2C3531] mb-1">
                  Giải thích chi tiết của Trang Sensei
                </label>
                <textarea
                  rows={2}
                  value={form.explanation}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, explanation: e.target.value }))
                  }
                  placeholder="Giải thích ngữ pháp / cách đọc Kanji để học viên xem sau khi nộp bài..."
                  className="w-full px-3.5 py-2 rounded-xl bg-[#FAF7F2] border border-[#E6E0D4] text-sm focus:outline-none focus:border-[#4A7C59] focus:bg-white"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <span className="text-[11px] text-[#4A7C59] font-medium">
                  {isFormNonEmpty
                    ? '✓ Đã tự động lưu nháp trên trình duyệt'
                    : ''}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleDiscardDraftAndClose}
                    className="px-4 py-2 rounded-xl border border-[#F0CBC4] bg-[#FDF0EC] text-sm font-semibold text-[#B54C35] hover:bg-[#F9DFD6] cursor-pointer"
                  >
                    Hủy / Xóa nháp
                  </button>
                  <button
                    type="submit"
                    disabled={savingForm}
                    className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#4A7C59] hover:bg-[#3B6448] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
                  >
                    {savingForm && <Loader2 className="w-4 h-4 animate-spin" />}
                    {editingId ? 'Lưu thay đổi' : 'Thêm vào kho câu hỏi'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== DELETE CONFIRM MODAL ==================== */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#2C3531]/40 backdrop-blur-[2px]">
          <div className="w-full max-w-md bg-white border border-[#E6E0D4] rounded-2xl shadow-lg p-6 space-y-4">
            <h3 className="font-jp font-bold text-lg text-[#2C3531]">
              Xác nhận xóa câu hỏi?
            </h3>
            <p className="text-sm text-[#6B726E]">
              Câu hỏi này sẽ bị xóa khỏi kho câu hỏi trên Supabase. Các đề thi cũ đã tạo trước đó vẫn giữ nguyên bản sao (Snapshot) nên không bị ảnh hưởng.
            </p>
            <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#E6E0D4] font-jp text-sm text-[#2C3531]">
              <QuestionText text={deleteTarget.content} />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl border border-[#E6E0D4] bg-white text-sm font-semibold text-[#6B726E] cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#E07A5F] hover:bg-[#C9654B] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
              >
                {deleting && <Loader2 className="w-4 h-4 animate-spin" />}
                Xóa vĩnh viễn
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== EXCEL / CSV IMPORT PREVIEW MODAL ==================== */}
      {importPreview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#2C3531]/40 backdrop-blur-[2px]">
          <div className="w-full max-w-4xl bg-white border border-[#E6E0D4] rounded-2xl shadow-lg p-6 max-h-[90vh] flex flex-col">
            <div className="flex items-start justify-between gap-3 mb-4">
              <div className="flex items-center gap-2.5">
                <FileSpreadsheet className="w-6 h-6 text-[#4A7C59] shrink-0" />
                <div>
                  <h3 className="font-jp font-bold text-lg text-[#2C3531]">
                    Xem trước dữ liệu nhập từ file
                  </h3>
                  <p className="text-xs text-[#6B726E]">
                    File: <strong>{importPreview.fileName}</strong> • Tổng{' '}
                    {importPreview.rows.length} dòng
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setImportPreview(null)}
                className="p-1.5 rounded-lg text-[#6B726E] hover:bg-[#FAF7F2] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Summary Badges */}
            <div className="flex flex-wrap items-center gap-3 mb-4">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#EDF4EE] border border-[#C6DFCD] text-xs font-bold text-[#356244]">
                <CheckCircle2 className="w-4 h-4" />
                Hợp lệ: {importPreview.validRows.length} câu
              </span>
              {importPreview.invalidRows.length > 0 && (
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#FDF0EC] border border-[#F0CBC4] text-xs font-bold text-[#B54C35]">
                  <AlertCircle className="w-4 h-4" />
                  Dòng bị lỗi (sẽ bỏ qua): {importPreview.invalidRows.length} dòng
                </span>
              )}
            </div>

            {/* Preview Table */}
            <div className="flex-1 overflow-auto border border-[#E6E0D4] rounded-xl mb-4">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead className="sticky top-0 bg-[#FAF7F2] border-b border-[#E6E0D4] text-xs font-bold text-[#6B726E]">
                  <tr>
                    <th className="py-2.5 px-3">Dòng</th>
                    <th className="py-2.5 px-3">Cấp / Dạng</th>
                    <th className="py-2.5 px-3">Nội dung câu hỏi</th>
                    <th className="py-2.5 px-3">Đáp án</th>
                    <th className="py-2.5 px-3">Trạng thái</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EFEAE0]">
                  {importPreview.rows.map((row) => (
                    <tr
                      key={row.rowNumber}
                      className={
                        row.valid ? 'bg-white' : 'bg-[#FDF0EC]/80 text-[#B54C35]'
                      }
                    >
                      <td className="py-2.5 px-3 font-mono font-bold">
                        #{row.rowNumber}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <div className="font-bold">{row.data.level || '—'}</div>
                        <div className="text-[11px] opacity-80">
                          {getQuestionTypeLabel(row.data.question_type)}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 max-w-xs">
                        <div className="font-jp line-clamp-2">
                          <QuestionText text={row.data.content} />
                        </div>
                        {row.data.lesson_tag && (
                          <div className="text-[11px] text-[#6B726E]">
                            {row.data.lesson_tag}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 font-bold">
                        {row.valid ? OPTION_LETTERS[row.data.correct_index] : '—'}
                      </td>
                      <td className="py-2.5 px-3">
                        {row.valid ? (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-[#356244]">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Hợp lệ
                          </span>
                        ) : (
                          <ul className="list-disc pl-4 space-y-0.5 text-xs font-medium text-[#B54C35]">
                            {row.errors.map((errMsg, i) => (
                              <li key={i}>{errMsg}</li>
                            ))}
                          </ul>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-[#6B726E]">
                Hệ thống tự động chia lô 50 câu/lần khi nhập số lượng lớn.
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setImportPreview(null)}
                  className="px-4 py-2 rounded-xl border border-[#E6E0D4] bg-white text-sm font-semibold text-[#6B726E] cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="button"
                  disabled={importPreview.validRows.length === 0 || importing}
                  onClick={handleConfirmImport}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#4A7C59] hover:bg-[#3B6448] disabled:opacity-50 text-white text-sm font-semibold cursor-pointer disabled:cursor-default"
                >
                  {importing && <Loader2 className="w-4 h-4 animate-spin" />}
                  Xác nhận nhập vào kho ({importPreview.validRows.length} câu)
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
