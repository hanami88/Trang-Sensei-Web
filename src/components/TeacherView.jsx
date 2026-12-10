import { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  CalendarClock,
  ClipboardList,
  Copy,
  Database,
  Download,
  Edit3,
  Layers,
  Link2,
  Loader2,
  Play,
  Plus,
  Shuffle,
  Trash2,
  Users,
} from 'lucide-react';
import { JLPT_LEVELS } from '../data/mockData';
import {
  getQuestionTypeLabel,
  getQuestionTypesBySkill,
  getSkillLabel,
  PRIMARY_SKILL_LIST,
  SKILLS,
} from '../data/questionMeta';
import {
  clearDraft,
  formatDueDate,
  readDraft,
  toDateTimeLocalValue,
  writeDraft,
} from '../utils/storage';
import { ClassesAndStudentsTab } from './ClassesAndStudentsTab';
import { DashboardTab } from './DashboardTab';
import { ManekiNekoIllustration } from './Illustrations';
import { QuestionBankTab } from './QuestionBankTab';
import { QuestionText } from './QuestionText';

const LEVEL_LIST = ['N5', 'N4', 'N3', 'N2', 'N1'];
const EXAM_DRAFT_KEY = 'trang_sensei_draft_exam_v1';

const SAMPLE_PASTE_TEXT = `図書館 | としょかん | Thư viện
飛行機 | ひこうき | Máy bay
新幹線 | しんかんせん | Tàu siêu tốc Shinkansen
天気予報 | てんきよほう | Dự báo thời tiết
携帯電話 | けいたいでんわ | Điện thoại di động`;

function cardsToPasteText(cards = []) {
  return cards
    .map((c) => {
      const base = `${c.kanji} | ${c.hiragana} | ${c.meaning}`;
      if (c.exampleJp || c.exampleVi) {
        return `${base} | ${c.exampleJp || ''} | ${c.exampleVi || ''}`;
      }
      return base;
    })
    .join('\n');
}

export function TeacherView({
  classes = [],
  decks = [],
  exams = [],
  questions = [],
  results = [],
  students = [],
  onCreateClass,
  onUpdateClass,
  onToggleClassStatus,
  onCreateDeck,
  onUpdateDeck,
  onDeleteDeck,
  onCreateExam,
  onUpdateExam,
  onDeleteExam,
  onCreateQuestion,
  onUpdateQuestion,
  onDeleteQuestion,
  onBulkImportQuestions,
  onSeedQuestions,
  onCopyLink,
  onCopyZalo,
  onPreviewFlashcard,
  onPreviewExam,
  onSeedDemo,
  onExportBackup,
  onCreateStudent,
  onToggleStudentStatus,
  onResetStudentPassword,
  onUpdateStudentClass,
  onShowToast,
}) {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [seeding, setSeeding] = useState(false);

  const isLibraryEmpty = decks.length === 0 && exams.length === 0;

  const classMap = useMemo(() => {
    const m = {};
    classes.forEach((c) => {
      m[c.id] = c;
    });
    return m;
  }, [classes]);

  const activeClasses = useMemo(
    () => classes.filter((c) => c.isActive),
    [classes]
  );

  // ==================== FLASHCARD CRUD & FILTERS ====================
  const [editingDeckId, setEditingDeckId] = useState(null);
  const [deckTitle, setDeckTitle] = useState('');
  const [deckLevel, setDeckLevel] = useState('N4');
  const [deckClassId, setDeckClassId] = useState('');
  const [deckDueDate, setDeckDueDate] = useState('');
  const [deckDesc, setDeckDesc] = useState('');
  const [rawList, setRawList] = useState('');
  const [savingDeck, setSavingDeck] = useState(false);
  const [createdDeck, setCreatedDeck] = useState(null);
  const [deckFilterClass, setDeckFilterClass] = useState('ALL');
  const [deckFilterLevel, setDeckFilterLevel] = useState('ALL');
  const [deleteDeckTarget, setDeleteDeckTarget] = useState(null);
  const [deletingDeck, setDeletingDeck] = useState(false);

  const parsedCards = useMemo(() => {
    return rawList
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line, idx) => {
        const parts = line.split('|').map((p) => p.trim());
        if (parts.length < 3) return null;
        return {
          id: `custom-${idx}`,
          kanji: parts[0],
          hiragana: parts[1],
          meaning: parts[2],
          exampleJp: parts[3] || '',
          exampleVi: parts[4] || '',
          level: deckLevel,
        };
      })
      .filter(Boolean);
  }, [rawList, deckLevel]);

  const filteredDecks = useMemo(() => {
    return decks.filter((d) => {
      if (deckFilterLevel !== 'ALL' && d.level !== deckFilterLevel) return false;
      if (deckFilterClass === 'SHARED' && d.classId) return false;
      if (
        deckFilterClass !== 'ALL' &&
        deckFilterClass !== 'SHARED' &&
        d.classId !== deckFilterClass
      ) {
        return false;
      }
      return true;
    });
  }, [decks, deckFilterLevel, deckFilterClass]);

  const handleSelectDeckClass = (nextClassId) => {
    setDeckClassId(nextClassId);
    if (!editingDeckId && nextClassId && classMap[nextClassId]) {
      const cls = classMap[nextClassId];
      setDeckLevel(cls.level || 'N4');
      if (!deckTitle.trim() || deckTitle.startsWith('[')) {
        setDeckTitle(`[${cls.name}] Flashcard Bài `);
      }
    }
  };

  const handleStartEditDeck = (deck) => {
    setEditingDeckId(deck.id);
    setDeckTitle(deck.title);
    setDeckLevel(deck.level || 'N4');
    setDeckClassId(deck.classId || '');
    setDeckDueDate(toDateTimeLocalValue(deck.dueDate));
    setDeckDesc(deck.description || '');
    setRawList(cardsToPasteText(deck.cards));
    setCreatedDeck(null);
  };

  const handleCancelEditDeck = () => {
    setEditingDeckId(null);
    setDeckTitle('');
    setDeckLevel('N4');
    setDeckClassId('');
    setDeckDueDate('');
    setDeckDesc('');
    setRawList('');
  };

  const handleSaveDeckSubmit = async (e) => {
    e.preventDefault();
    if (!deckTitle.trim() || parsedCards.length === 0 || savingDeck) return;

    setSavingDeck(true);
    try {
      const now = Date.now();
      const payload = {
        title: deckTitle.trim(),
        level: deckLevel,
        classId: deckClassId || null,
        dueDate: deckDueDate ? new Date(deckDueDate).toISOString() : null,
        description:
          deckDesc.trim() ||
          `Bộ ${parsedCards.length} thẻ từ vựng ${deckLevel} do Trang Sensei biên soạn.`,
        cards: parsedCards.map((c, idx) => ({ ...c, id: `c-${now}-${idx}` })),
      };

      const saved = editingDeckId
        ? await onUpdateDeck(editingDeckId, payload)
        : await onCreateDeck(payload);

      if (saved) {
        setCreatedDeck(saved);
        handleCancelEditDeck();
      }
    } finally {
      setSavingDeck(false);
    }
  };

  const handleConfirmDeleteDeck = async () => {
    if (!deleteDeckTarget || deletingDeck) return;
    setDeletingDeck(true);
    try {
      const ok = await onDeleteDeck(deleteDeckTarget.id);
      if (ok) {
        if (editingDeckId === deleteDeckTarget.id) handleCancelEditDeck();
        setDeleteDeckTarget(null);
      }
    } finally {
      setDeletingDeck(false);
    }
  };

  // ==================== EXAM BUILDER CRUD, DRAFT & FILTERS ====================
  const initialExamDraft = useMemo(() => readDraft(EXAM_DRAFT_KEY), []);
  const [editingExamId, setEditingExamId] = useState(null);
  const [examTitle, setExamTitle] = useState(
    () => initialExamDraft?.examTitle || ''
  );
  const [examLevel, setExamLevel] = useState(
    () => initialExamDraft?.examLevel || 'N4'
  );
  const [examClassId, setExamClassId] = useState(
    () => initialExamDraft?.examClassId || ''
  );
  const [examDueDate, setExamDueDate] = useState(
    () => initialExamDraft?.examDueDate || ''
  );
  const [examDuration, setExamDuration] = useState(
    () => initialExamDraft?.examDuration ?? 15
  );
  const [bankLevelFilter, setBankLevelFilter] = useState('ALL');
  const [bankSkillFilter, setBankSkillFilter] = useState('ALL');
  const [bankTypeFilter, setBankTypeFilter] = useState('ALL');
  const [bankLessonFilter, setBankLessonFilter] = useState('ALL');
  const [randomPickCount, setRandomPickCount] = useState(5);
  const [selectedQuestionIds, setSelectedQuestionIds] = useState(() =>
    Array.isArray(initialExamDraft?.selectedQuestionIds)
      ? initialExamDraft.selectedQuestionIds
      : []
  );
  const [editingFallbackQuestions, setEditingFallbackQuestions] = useState([]);
  const [savingExam, setSavingExam] = useState(false);
  const [createdExam, setCreatedExam] = useState(null);

  const [examFilterClass, setExamFilterClass] = useState('ALL');
  const [examFilterLevel, setExamFilterLevel] = useState('ALL');
  const [deleteExamTarget, setDeleteExamTarget] = useState(null);
  const [deletingExam, setDeletingExam] = useState(false);

  const hasExamDraft =
    !editingExamId &&
    (examTitle.trim().length > 0 || selectedQuestionIds.length > 0);

  useEffect(() => {
    if (!editingExamId && hasExamDraft) {
      writeDraft(EXAM_DRAFT_KEY, {
        examTitle,
        examLevel,
        examClassId,
        examDueDate,
        examDuration,
        selectedQuestionIds,
      });
    }
  }, [
    editingExamId,
    hasExamDraft,
    examTitle,
    examLevel,
    examClassId,
    examDueDate,
    examDuration,
    selectedQuestionIds,
  ]);

  const handleClearExamDraft = () => {
    clearDraft(EXAM_DRAFT_KEY);
    setEditingExamId(null);
    setEditingFallbackQuestions([]);
    setExamTitle('');
    setExamLevel('N4');
    setExamClassId('');
    setExamDueDate('');
    setExamDuration(15);
    setSelectedQuestionIds([]);
    onShowToast?.('Đã xóa bản nháp đề thi.');
  };

  const handleSelectExamClass = (nextClassId) => {
    setExamClassId(nextClassId);
    if (!editingExamId && nextClassId && classMap[nextClassId]) {
      const cls = classMap[nextClassId];
      setExamLevel(cls.level || 'N4');
      if (!examTitle.trim() || examTitle.startsWith('[')) {
        setExamTitle(`[${cls.name}] Kiểm tra `);
      }
    }
  };

  const handleStartEditExam = (exam) => {
    setEditingExamId(exam.id);
    setExamTitle(exam.title);
    setExamLevel(exam.level || 'N4');
    setExamClassId(exam.classId || '');
    setExamDueDate(toDateTimeLocalValue(exam.dueDate));
    setExamDuration(exam.durationMinutes || 15);
    const snapQuestions = Array.isArray(exam.questions) ? exam.questions : [];
    setEditingFallbackQuestions(snapQuestions);
    const ids =
      snapQuestions.length > 0
        ? snapQuestions.map((q) => q.id)
        : exam.questionIds || [];
    setSelectedQuestionIds(ids);
    setCreatedExam(null);
  };

  const handleCancelEditExam = () => {
    setEditingExamId(null);
    setEditingFallbackQuestions([]);
    const draft = readDraft(EXAM_DRAFT_KEY);
    setExamTitle(draft?.examTitle || '');
    setExamLevel(draft?.examLevel || 'N4');
    setExamClassId(draft?.examClassId || '');
    setExamDueDate(draft?.examDueDate || '');
    setExamDuration(draft?.examDuration ?? 15);
    setSelectedQuestionIds(
      Array.isArray(draft?.selectedQuestionIds) ? draft.selectedQuestionIds : []
    );
  };

  const bankLessonTags = useMemo(() => {
    const set = new Set();
    questions.forEach((q) => {
      if (q.lesson_tag && q.lesson_tag.trim()) set.add(q.lesson_tag.trim());
    });
    return Array.from(set).sort();
  }, [questions]);

  const bankTypeOptions = useMemo(
    () => getQuestionTypesBySkill(bankSkillFilter),
    [bankSkillFilter]
  );

  const filteredBank = useMemo(() => {
    return questions.filter((q) => {
      if (bankLevelFilter !== 'ALL' && q.level !== bankLevelFilter) return false;
      if (bankSkillFilter !== 'ALL' && q.skill !== bankSkillFilter) return false;
      if (bankTypeFilter !== 'ALL' && q.question_type !== bankTypeFilter) {
        return false;
      }
      if (bankLessonFilter !== 'ALL' && q.lesson_tag !== bankLessonFilter) {
        return false;
      }
      return true;
    });
  }, [
    questions,
    bankLevelFilter,
    bankSkillFilter,
    bankTypeFilter,
    bankLessonFilter,
  ]);

  const filteredExams = useMemo(() => {
    return exams.filter((ex) => {
      if (examFilterLevel !== 'ALL' && ex.level !== examFilterLevel) return false;
      if (examFilterClass === 'SHARED' && ex.classId) return false;
      if (
        examFilterClass !== 'ALL' &&
        examFilterClass !== 'SHARED' &&
        ex.classId !== examFilterClass
      ) {
        return false;
      }
      return true;
    });
  }, [exams, examFilterLevel, examFilterClass]);

  const toggleQuestion = (qid) => {
    setSelectedQuestionIds((prev) =>
      prev.includes(qid) ? prev.filter((id) => id !== qid) : [...prev, qid]
    );
  };

  const handleSelectAllFiltered = () => {
    const filteredIds = filteredBank.map((q) => q.id);
    const allSelected =
      filteredIds.length > 0 &&
      filteredIds.every((id) => selectedQuestionIds.includes(id));
    if (allSelected) {
      setSelectedQuestionIds((prev) =>
        prev.filter((id) => !filteredIds.includes(id))
      );
    } else {
      setSelectedQuestionIds((prev) =>
        Array.from(new Set([...prev, ...filteredIds]))
      );
    }
  };

  const handleRandomPick = () => {
    const count = Math.max(1, Number(randomPickCount) || 1);
    if (filteredBank.length === 0) {
      onShowToast?.(
        'Không có câu hỏi nào trong bộ lọc để bốc ngẫu nhiên.',
        'error'
      );
      return;
    }
    const shuffled = [...filteredBank];
    for (let i = shuffled.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    const pickedIds = shuffled
      .slice(0, Math.min(count, shuffled.length))
      .map((q) => q.id);
    setSelectedQuestionIds((prev) =>
      Array.from(new Set([...prev, ...pickedIds]))
    );
    onShowToast?.(
      `Đã bốc ngẫu nhiên ${pickedIds.length} câu từ bộ lọc hiện tại!`
    );
  };

  const handleSaveExamSubmit = async (e) => {
    e.preventDefault();
    if (!examTitle.trim() || selectedQuestionIds.length === 0 || savingExam) {
      return;
    }

    const selectedQuestions = selectedQuestionIds
      .map(
        (qid) =>
          questions.find((q) => q.id === qid) ||
          editingFallbackQuestions.find((q) => q.id === qid)
      )
      .filter(Boolean);

    if (selectedQuestions.length === 0) {
      onShowToast?.('Vui lòng chọn ít nhất 1 câu hỏi cho đề thi.', 'error');
      return;
    }

    setSavingExam(true);
    try {
      const payload = {
        title: examTitle.trim(),
        level: examLevel,
        classId: examClassId || null,
        dueDate: examDueDate ? new Date(examDueDate).toISOString() : null,
        durationMinutes: Math.max(1, Number(examDuration) || 10),
        questions: selectedQuestions,
      };

      const saved = editingExamId
        ? await onUpdateExam(editingExamId, payload)
        : await onCreateExam(payload);

      if (saved) {
        if (!editingExamId) {
          clearDraft(EXAM_DRAFT_KEY);
        }
        setEditingExamId(null);
        setEditingFallbackQuestions([]);
        setCreatedExam(saved);
        setExamTitle('');
        setExamClassId('');
        setExamDueDate('');
        setSelectedQuestionIds([]);
      }
    } finally {
      setSavingExam(false);
    }
  };

  const handleConfirmDeleteExam = async () => {
    if (!deleteExamTarget || deletingExam) return;
    setDeletingExam(true);
    try {
      const ok = await onDeleteExam(deleteExamTarget.id);
      if (ok) {
        if (editingExamId === deleteExamTarget.id) handleCancelEditExam();
        setDeleteExamTarget(null);
      }
    } finally {
      setDeletingExam(false);
    }
  };

  const handleSeedClick = async () => {
    if (seeding) return;
    setSeeding(true);
    try {
      await onSeedDemo();
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      {/* Teacher Header Banner */}
      <div className="paper-card p-5 sm:p-6 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <ManekiNekoIllustration className="w-16 h-16 sm:w-20 sm:h-20 shrink-0" />
          <div>
            <span className="inline-block text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#EDF4EE] text-[#4A7C59] border border-[#C6DFCD] mb-1">
              Góc Trang Sensei
            </span>
            <h1 className="font-jp font-extrabold text-xl sm:text-2xl text-[#2C3531]">
              Lớp tiếng Nhật Trang Sensei — Bảng quản lý
            </h1>
            <p className="text-xs sm:text-sm text-[#6B726E]">
              Quản lý lớp học, giao bài tập Flashcard &amp; Đề thi JLPT, điểm danh bài nộp và tổng kết tháng.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {isLibraryEmpty && (
            <button
              type="button"
              disabled={seeding}
              onClick={handleSeedClick}
              className="inline-flex items-center gap-1.5 text-xs font-semibold px-3.5 py-2.5 rounded-xl bg-[#E07A5F] hover:bg-[#C9654B] disabled:opacity-60 text-white shadow-xs cursor-pointer"
            >
              {seeding ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Database className="w-4 h-4" />
              )}
              Nạp dữ liệu mẫu (N5–N3)
            </button>
          )}

          <button
            type="button"
            onClick={onExportBackup}
            className="inline-flex items-center gap-1.5 text-xs font-semibold px-3.5 py-2.5 rounded-xl border border-[#E6E0D4] bg-[#FAF7F2] text-[#2C3531] hover:bg-[#EFEAE0] cursor-pointer"
            title="Tải bản sao lưu toàn bộ bài học và bảng điểm về máy"
          >
            <Download className="w-4 h-4 text-[#4A7C59]" />
            Tải bản sao lưu
          </button>
        </div>
      </div>

      {/* 5 Main Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'dashboard', label: 'Tổng quan & Tổng kết', icon: BarChart3 },
          {
            id: 'questions',
            label: `Ngân hàng câu hỏi (${questions.length})`,
            icon: Layers,
          },
          { id: 'exams', label: `Quản lý Đề thi (${exams.length})`, icon: ClipboardList },
          { id: 'flashcards', label: `Quản lý Flashcard (${decks.length})`, icon: BookOpen },
          {
            id: 'students',
            label: `Lớp học & Học viên (${students.length})`,
            icon: Users,
          },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold border transition-all cursor-pointer ${
                isActive
                  ? 'bg-[#4A7C59] text-white border-[#4A7C59] shadow-sm'
                  : 'bg-white text-[#6B726E] border-[#E6E0D4] hover:border-[#4A7C59]/50 hover:text-[#2C3531]'
              }`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* ==================== TAB 1: TỔNG QUAN & TỔNG KẾT THÁNG ==================== */}
      <div className={activeTab === 'dashboard' ? '' : 'hidden'}>
        <DashboardTab
          classes={classes}
          decks={decks}
          exams={exams}
          results={results}
          students={students}
          isLibraryEmpty={isLibraryEmpty}
          seeding={seeding}
          onSeedClick={handleSeedClick}
          onCopyLink={onCopyLink}
          onCopyZalo={onCopyZalo}
          onShowToast={onShowToast}
        />
      </div>

      {/* ==================== TAB 2: NGÂN HÀNG CÂU HỎI ==================== */}
      <div className={activeTab === 'questions' ? '' : 'hidden'}>
        <QuestionBankTab
          questions={questions}
          onCreateQuestion={onCreateQuestion}
          onUpdateQuestion={onUpdateQuestion}
          onDeleteQuestion={onDeleteQuestion}
          onBulkImportQuestions={onBulkImportQuestions}
          onSeedQuestions={onSeedQuestions}
          onShowToast={onShowToast}
        />
      </div>

      {/* ==================== TAB 3: QUẢN LÝ FLASHCARD ==================== */}
      <div
        className={
          activeTab === 'flashcards'
            ? 'grid lg:grid-cols-[1.1fr_1fr] gap-6 items-start'
            : 'hidden'
        }
      >
        <div className="paper-card p-6">
          <div className="flex items-center justify-between gap-2 mb-1">
            <h2 className="font-jp font-bold text-lg text-[#2C3531]">
              {editingDeckId
                ? 'Chỉnh sửa bộ Flashcard'
                : 'Tạo nhanh bộ Flashcard mới'}
            </h2>
            {editingDeckId && (
              <button
                type="button"
                onClick={handleCancelEditDeck}
                className="text-xs font-semibold text-[#B54C35] hover:underline cursor-pointer"
              >
                Hủy sửa
              </button>
            )}
          </div>
          <p className="text-xs sm:text-sm text-[#6B726E] mb-4">
            Dán danh sách từ vựng theo định dạng{' '}
            <code className="px-1.5 py-0.5 rounded bg-[#FAF7F2] border border-[#E6E0D4] text-[#4A7C59] font-semibold">
              Kanji | Hiragana | Nghĩa
            </code>{' '}
            (mỗi dòng 1 từ).
          </p>

          <form onSubmit={handleSaveDeckSubmit} className="space-y-4">
            {/* Giao cho lớp (bắt buộc khi có lớp) + Hạn nộp rõ ràng */}
            <div className="p-3.5 rounded-xl bg-[#FFFDF9] border border-[#E6E0D4] grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#2C3531] mb-1">
                  Giao cho lớp học {activeClasses.length > 0 ? '*' : ''}
                </label>
                <select
                  required={activeClasses.length > 0}
                  value={deckClassId}
                  onChange={(e) => handleSelectDeckClass(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-white border border-[#4A7C59]/40 text-sm font-semibold text-[#2C3531] focus:outline-none focus:border-[#4A7C59]"
                >
                  <option value="">
                    {activeClasses.length > 0
                      ? '-- Chọn lớp để giao bài --'
                      : 'Chưa có lớp (tạo ở tab Lớp học)'}
                  </option>
                  {activeClasses.map((cls) => (
                    <option key={cls.id} value={cls.id}>
                      [{cls.level}] {cls.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="flex items-center gap-1 text-xs font-bold text-[#B54C35] mb-1">
                  <CalendarClock className="w-3.5 h-3.5" />
                  Hạn nộp (Deadline - ngày &amp; giờ)
                </label>
                <input
                  type="datetime-local"
                  value={deckDueDate}
                  onChange={(e) => setDeckDueDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-[#E07A5F]/50 text-sm font-medium text-[#2C3531] focus:outline-none focus:border-[#E07A5F]"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-[1fr_110px] gap-3">
              <div>
                <label className="block text-xs font-bold text-[#2C3531] mb-1">
                  Tên bộ Flashcard *
                </label>
                <input
                  type="text"
                  required
                  value={deckTitle}
                  onChange={(e) => setDeckTitle(e.target.value)}
                  placeholder="VD: [N4 Tối 2-4-6] Flashcard Bài 5"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#E6E0D4] text-sm focus:outline-none focus:border-[#4A7C59] focus:bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#2C3531] mb-1">
                  Cấp độ
                </label>
                <select
                  value={deckLevel}
                  onChange={(e) => setDeckLevel(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#E6E0D4] text-sm font-semibold focus:outline-none focus:border-[#4A7C59]"
                >
                  {LEVEL_LIST.map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {lvl}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#2C3531] mb-1">
                Mô tả ngắn (tuỳ chọn)
              </label>
              <input
                type="text"
                value={deckDesc}
                onChange={(e) => setDeckDesc(e.target.value)}
                placeholder="Ghi chú nhắc học viên trước khi học..."
                className="w-full px-3.5 py-2 rounded-xl bg-[#FAF7F2] border border-[#E6E0D4] text-sm focus:outline-none focus:border-[#4A7C59] focus:bg-white"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-bold text-[#2C3531]">
                  Danh sách từ vựng * ({parsedCards.length} từ hợp lệ)
                </label>
                {!editingDeckId && (
                  <button
                    type="button"
                    onClick={() => {
                      if (!deckTitle)
                        setDeckTitle('N4 - Từ vựng du lịch & đời sống');
                      setRawList(SAMPLE_PASTE_TEXT);
                    }}
                    className="text-xs font-semibold text-[#4A7C59] hover:underline cursor-pointer"
                  >
                    + Điền mẫu thử nhanh
                  </button>
                )}
              </div>
              <textarea
                rows={6}
                required
                value={rawList}
                onChange={(e) => setRawList(e.target.value)}
                placeholder={`食べる | たべる | Ăn\n飲む | のむ | Uống\n図書館 | としょかん | Thư viện`}
                className="w-full px-3.5 py-3 rounded-xl bg-[#FAF7F2] border border-[#E6E0D4] text-sm font-jp focus:outline-none focus:border-[#4A7C59] focus:bg-white"
              />
            </div>

            <button
              type="submit"
              disabled={!deckTitle.trim() || parsedCards.length === 0 || savingDeck}
              className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#E07A5F] hover:bg-[#C9654B] disabled:opacity-50 text-white font-semibold text-sm shadow-sm cursor-pointer disabled:cursor-default"
            >
              {savingDeck ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Plus className="w-4 h-4" />
              )}
              {savingDeck
                ? 'Đang lưu...'
                : editingDeckId
                ? 'Lưu thay đổi bộ Flashcard'
                : 'Tạo bộ Flashcard & Lấy link giao bài'}
            </button>
          </form>

          {createdDeck && (
            <div className="mt-4 p-4 rounded-xl bg-[#EDF4EE] border border-[#C6DFCD] space-y-2.5">
              <div className="text-sm font-bold text-[#2B5238]">
                Đã lưu bộ &quot;{createdDeck.title}&quot; ({createdDeck.cards.length} thẻ)!
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onCopyLink('flashcard', createdDeck.id)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#4A7C59] text-white text-xs font-semibold cursor-pointer"
                >
                  <Link2 className="w-3.5 h-3.5" />
                  Copy link giao bài
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onCopyZalo({
                      type: 'flashcard',
                      id: createdDeck.id,
                      title: createdDeck.title,
                      level: createdDeck.level,
                      dueDate: createdDeck.dueDate,
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#C6DFCD] text-[#356244] text-xs font-semibold cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Copy lời nhắn Zalo
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Danh sách Flashcard + Bộ lọc Lớp & Cấp độ */}
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-jp font-bold text-lg text-[#2C3531]">
              Danh sách bộ Flashcard ({filteredDecks.length}/{decks.length})
            </h2>
          </div>

          <div className="grid sm:grid-cols-2 gap-2">
            <select
              value={deckFilterClass}
              onChange={(e) => setDeckFilterClass(e.target.value)}
              className="px-3 py-2 rounded-xl bg-white border border-[#E6E0D4] text-xs font-semibold text-[#2C3531]"
            >
              <option value="ALL">Mọi lớp học</option>
              <option value="SHARED">Bài luyện chung</option>
              {classes.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  [{cls.level}] {cls.name}
                </option>
              ))}
            </select>
            <select
              value={deckFilterLevel}
              onChange={(e) => setDeckFilterLevel(e.target.value)}
              className="px-3 py-2 rounded-xl bg-white border border-[#E6E0D4] text-xs font-semibold text-[#2C3531]"
            >
              <option value="ALL">Mọi cấp độ (N5–N1)</option>
              {LEVEL_LIST.map((lvl) => (
                <option key={lvl} value={lvl}>
                  JLPT {lvl}
                </option>
              ))}
            </select>
          </div>

          {filteredDecks.length === 0 ? (
            <div className="paper-card p-6 text-center text-sm text-[#6B726E]">
              Chưa có bộ Flashcard nào khớp bộ lọc.
            </div>
          ) : (
            filteredDecks.map((deck) => {
              const lvl = JLPT_LEVELS[deck.level] || JLPT_LEVELS.N5;
              const cls = deck.classId ? classMap[deck.classId] : null;
              return (
                <div key={deck.id} className="paper-card p-4 space-y-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5 mb-1">
                      <span
                        className={`text-xs font-bold px-2 py-0.5 rounded-full border ${lvl.badgeBg} ${lvl.badgeText} ${lvl.border}`}
                      >
                        {deck.level}
                      </span>
                      {cls ? (
                        <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-[#EDF4EE] text-[#356244] border border-[#C6DFCD]">
                          Lớp: {cls.name}
                        </span>
                      ) : (
                        <span className="text-xs text-[#6B726E] bg-[#FAF7F2] px-2 py-0.5 rounded-full border border-[#E6E0D4]">
                          Thư viện chung
                        </span>
                      )}
                      <span className="text-xs text-[#6B726E]">
                        • {deck.cards.length} thẻ
                      </span>
                    </div>
                    <h3 className="font-jp font-bold text-base text-[#2C3531]">
                      {deck.title}
                    </h3>
                    {deck.dueDate && (
                      <div className="inline-flex items-center gap-1 text-xs text-[#B54C35] mt-1">
                        <CalendarClock className="w-3.5 h-3.5" />
                        Hạn nộp: {formatDueDate(deck.dueDate)}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => onCopyLink('flashcard', deck.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#4A7C59] hover:bg-[#3B6448] text-white text-xs font-semibold cursor-pointer"
                    >
                      <Link2 className="w-3.5 h-3.5" />
                      Copy link
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onCopyZalo({
                          type: 'flashcard',
                          id: deck.id,
                          title: deck.title,
                          level: deck.level,
                          dueDate: deck.dueDate,
                        })
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FDF0EC] hover:bg-[#F9DFD6] text-[#B54C35] border border-[#F0CBC4] text-xs font-semibold cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      Zalo
                    </button>
                    <button
                      type="button"
                      onClick={() => onPreviewFlashcard(deck)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] hover:bg-[#EFEAE0] text-[#2C3531] border border-[#E6E0D4] text-xs font-semibold cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5" />
                      Học thử
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStartEditDeck(deck)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-[#FAF7F2] text-[#2C3531] border border-[#E6E0D4] text-xs font-semibold cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5 text-[#4A7C59]" />
                      Sửa
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteDeckTarget(deck)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-[#FDF0EC] text-[#B54C35] border border-[#F0CBC4] text-xs font-semibold cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Xóa
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* ==================== TAB 4: QUẢN LÝ ĐỀ THI ==================== */}
      <div
        className={
          activeTab === 'exams'
            ? 'grid lg:grid-cols-[1.25fr_1fr] gap-6 items-start'
            : 'hidden'
        }
      >
        <div className="paper-card p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="font-jp font-bold text-lg text-[#2C3531]">
                {editingExamId
                  ? 'Chỉnh sửa đề thi JLPT'
                  : 'Tạo đề thi JLPT nhanh từ ngân hàng câu hỏi'}
              </h2>
              <p className="text-xs sm:text-sm text-[#6B726E]">
                Chọn lớp giao bài, thời gian làm bài và tích chọn hoặc bốc ngẫu nhiên câu hỏi từ kho.
              </p>
            </div>
            {editingExamId ? (
              <button
                type="button"
                onClick={handleCancelEditExam}
                className="text-xs font-semibold text-[#B54C35] hover:underline cursor-pointer"
              >
                Hủy sửa
              </button>
            ) : (
              hasExamDraft && (
                <div className="flex items-center gap-2 shrink-0">
                  <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[#EDF4EE] text-[#356244] border border-[#C6DFCD]">
                    Đã lưu nháp tự động
                  </span>
                  <button
                    type="button"
                    onClick={handleClearExamDraft}
                    className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-[#FDF0EC] hover:bg-[#F9DFD6] text-[#B54C35] border border-[#F0CBC4] cursor-pointer"
                  >
                    Xóa nháp
                  </button>
                </div>
              )
            )}
          </div>

          <form onSubmit={handleSaveExamSubmit} className="space-y-4">
            {/* Giao cho lớp (bắt buộc khi có lớp) + Hạn nộp rõ ràng */}
            <div className="p-3.5 rounded-xl bg-[#FFFDF9] border border-[#E6E0D4] grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#2C3531] mb-1">
                  Giao cho lớp học {activeClasses.length > 0 ? '*' : ''}
                </label>
                <select
                  required={activeClasses.length > 0}
                  value={examClassId}
                  onChange={(e) => handleSelectExamClass(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl bg-white border border-[#4A7C59]/40 text-sm font-semibold text-[#2C3531] focus:outline-none focus:border-[#4A7C59]"
                >
                  <option value="">
                    {activeClasses.length > 0
                      ? '-- Chọn lớp để giao bài --'
                      : 'Chưa có lớp (tạo ở tab Lớp học)'}
                  </option>
                  {activeClasses.map((cls) => (
                    <option key={cls.id} value={cls.id}>
                      [{cls.level}] {cls.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="flex items-center gap-1 text-xs font-bold text-[#B54C35] mb-1">
                  <CalendarClock className="w-3.5 h-3.5" />
                  Hạn nộp (Deadline - ngày &amp; giờ)
                </label>
                <input
                  type="datetime-local"
                  value={examDueDate}
                  onChange={(e) => setExamDueDate(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-[#E07A5F]/50 text-sm font-medium text-[#2C3531] focus:outline-none focus:border-[#E07A5F]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#2C3531] mb-1">
                Tên đề thi *
              </label>
              <input
                type="text"
                required
                value={examTitle}
                onChange={(e) => setExamTitle(e.target.value)}
                placeholder="VD: [N4 Tối 2-4-6] Kiểm tra giữa kỳ"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#E6E0D4] text-sm focus:outline-none focus:border-[#4A7C59] focus:bg-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#2C3531] mb-1">
                  Cấp độ JLPT
                </label>
                <select
                  value={examLevel}
                  onChange={(e) => {
                    setExamLevel(e.target.value);
                    setBankLevelFilter(e.target.value);
                  }}
                  className="w-full px-3 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#E6E0D4] text-sm font-semibold focus:outline-none focus:border-[#4A7C59]"
                >
                  {LEVEL_LIST.map((lvl) => (
                    <option key={lvl} value={lvl}>
                      JLPT {lvl}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#2C3531] mb-1">
                  Thời gian (phút)
                </label>
                <input
                  type="number"
                  min={1}
                  max={120}
                  value={examDuration}
                  onChange={(e) => setExamDuration(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#E6E0D4] text-sm focus:outline-none focus:border-[#4A7C59]"
                />
              </div>
            </div>

            {/* Kho câu hỏi */}
            <div className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#E6E0D4] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#2C3531]">
                  Ngân hàng câu hỏi (Đã chọn {selectedQuestionIds.length} câu • Đang lọc {filteredBank.length} câu)
                </span>
                <div className="flex items-center gap-2">
                  {selectedQuestionIds.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedQuestionIds([])}
                      className="text-xs font-semibold text-[#B54C35] hover:underline cursor-pointer"
                    >
                      Bỏ chọn hết
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleSelectAllFiltered}
                    className="text-xs font-semibold text-[#4A7C59] hover:underline cursor-pointer"
                  >
                    Chọn tất cả đang lọc
                  </button>
                </div>
              </div>

              <div className="grid sm:grid-cols-3 gap-2">
                <select
                  value={bankSkillFilter}
                  onChange={(e) => {
                    setBankSkillFilter(e.target.value);
                    setBankTypeFilter('ALL');
                  }}
                  className="px-2.5 py-1.5 rounded-lg bg-white border border-[#E6E0D4] text-xs font-semibold text-[#2C3531]"
                >
                  <option value="ALL">Mọi kỹ năng</option>
                  {PRIMARY_SKILL_LIST.map((sk) => (
                    <option key={sk} value={sk}>
                      {SKILLS[sk].label}
                    </option>
                  ))}
                </select>

                <select
                  value={bankTypeFilter}
                  onChange={(e) => setBankTypeFilter(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg bg-white border border-[#E6E0D4] text-xs font-semibold text-[#2C3531]"
                >
                  <option value="ALL">Mọi dạng bài</option>
                  {bankTypeOptions.map((qt) => (
                    <option key={qt.code} value={qt.code}>
                      {qt.label}
                    </option>
                  ))}
                </select>

                <select
                  value={bankLessonFilter}
                  onChange={(e) => setBankLessonFilter(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg bg-white border border-[#E6E0D4] text-xs font-semibold text-[#2C3531]"
                >
                  <option value="ALL">Mọi bài học</option>
                  {bankLessonTags.map((tag) => (
                    <option key={tag} value={tag}>
                      {tag}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setBankLevelFilter('ALL')}
                    className={`px-2.5 py-1 rounded-full text-xs font-bold border cursor-pointer ${
                      bankLevelFilter === 'ALL'
                        ? 'bg-[#2C3531] text-white border-[#2C3531]'
                        : 'bg-white text-[#6B726E] border-[#E6E0D4]'
                    }`}
                  >
                    Tất cả cấp
                  </button>
                  {LEVEL_LIST.map((lvl) => {
                    const info = JLPT_LEVELS[lvl];
                    const active = bankLevelFilter === lvl;
                    return (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setBankLevelFilter(lvl)}
                        className={`px-2.5 py-1 rounded-full text-xs font-bold border cursor-pointer ${
                          active
                            ? `${info.badgeBg} ${info.badgeText} ${info.border}`
                            : 'bg-white text-[#6B726E] border-[#E6E0D4]'
                        }`}
                      >
                        {lvl}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={randomPickCount}
                    onChange={(e) => setRandomPickCount(e.target.value)}
                    className="w-14 px-2 py-1 rounded-lg bg-white border border-[#E6E0D4] text-xs font-bold text-center"
                    aria-label="Số câu bốc ngẫu nhiên"
                  />
                  <button
                    type="button"
                    onClick={handleRandomPick}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EDF4EE] hover:bg-[#DCECE0] text-[#356244] border border-[#C6DFCD] text-xs font-semibold cursor-pointer"
                  >
                    <Shuffle className="w-3.5 h-3.5" />
                    Bốc ngẫu nhiên
                  </button>
                </div>
              </div>

              <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
                {questions.length === 0 ? (
                  <div className="p-5 text-center bg-white rounded-xl border border-[#E6E0D4] space-y-2">
                    <p className="text-xs text-[#6B726E]">
                      Ngân hàng câu hỏi hiện đang trống. Hãy sang tab{' '}
                      <strong>Ngân hàng câu hỏi</strong> để nạp mẫu hoặc nhập từ file Excel!
                    </p>
                    <button
                      type="button"
                      onClick={() => setActiveTab('questions')}
                      className="px-3 py-1.5 rounded-lg bg-[#4A7C59] text-white text-xs font-semibold cursor-pointer"
                    >
                      Mở Ngân hàng câu hỏi
                    </button>
                  </div>
                ) : filteredBank.length === 0 ? (
                  <p className="text-xs text-center text-[#6B726E] py-4 bg-white rounded-xl border border-[#E6E0D4]">
                    Không có câu hỏi nào khớp với bộ lọc.
                  </p>
                ) : (
                  filteredBank.map((q) => {
                    const checked = selectedQuestionIds.includes(q.id);
                    const lvl = JLPT_LEVELS[q.level] || JLPT_LEVELS.N5;
                    return (
                      <label
                        key={q.id}
                        className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                          checked
                            ? 'bg-[#EDF4EE] border-[#4A7C59]'
                            : 'bg-white border-[#E6E0D4] hover:border-[#4A7C59]/40'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleQuestion(q.id)}
                          className="mt-1 accent-[#4A7C59] w-4 h-4 shrink-0"
                        />
                        <div className="text-xs sm:text-sm min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5 mb-1">
                            <span
                              className={`text-[10px] font-bold px-2 py-0.2 rounded-full border ${lvl.badgeBg} ${lvl.badgeText} ${lvl.border}`}
                            >
                              {q.level}
                            </span>
                            <span className="text-[11px] font-semibold text-[#4A7C59]">
                              {getSkillLabel(q.skill)}
                            </span>
                            <span className="text-[11px] text-[#6B726E]">
                              • {getQuestionTypeLabel(q.question_type)}
                            </span>
                            {q.lesson_tag && (
                              <span className="text-[10px] bg-[#FAF7F2] px-1.5 py-0.2 rounded text-[#6B726E] border border-[#E6E0D4]">
                                {q.lesson_tag}
                              </span>
                            )}
                          </div>
                          <p className="font-jp text-[#2C3531] leading-snug">
                            <QuestionText text={q.content} />
                          </p>
                        </div>
                      </label>
                    );
                  })
                )}
              </div>
            </div>

            <button
              type="submit"
              disabled={
                !examTitle.trim() ||
                selectedQuestionIds.length === 0 ||
                savingExam
              }
              className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#E07A5F] hover:bg-[#C9654B] disabled:opacity-50 text-white font-semibold text-sm shadow-sm cursor-pointer disabled:cursor-default"
            >
              {savingExam ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Plus className="w-4 h-4" />
              )}
              {savingExam
                ? 'Đang lưu đề thi...'
                : editingExamId
                ? `Lưu thay đổi đề thi (${selectedQuestionIds.length} câu)`
                : `Lưu đề thi (${selectedQuestionIds.length} câu) & Lấy link giao bài`}
            </button>
          </form>

          {createdExam && (
            <div className="p-4 rounded-xl bg-[#EDF4EE] border border-[#C6DFCD] space-y-2.5">
              <div className="text-sm font-bold text-[#2B5238]">
                Đã lưu đề &quot;{createdExam.title}&quot; thành công!
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onCopyLink('exam', createdExam.id)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#4A7C59] text-white text-xs font-semibold cursor-pointer"
                >
                  <Link2 className="w-3.5 h-3.5" />
                  Copy link giao bài
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onCopyZalo({
                      type: 'exam',
                      id: createdExam.id,
                      title: createdExam.title,
                      level: createdExam.level,
                      dueDate: createdExam.dueDate,
                    })
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#C6DFCD] text-[#356244] text-xs font-semibold cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Copy lời nhắn Zalo
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Danh sách Đề thi + Bộ lọc Lớp & Cấp độ */}
        <div className="space-y-3">
          <h2 className="font-jp font-bold text-lg text-[#2C3531]">
            Danh sách đề thi JLPT ({filteredExams.length}/{exams.length})
          </h2>

          <div className="grid sm:grid-cols-2 gap-2">
            <select
              value={examFilterClass}
              onChange={(e) => setExamFilterClass(e.target.value)}
              className="px-3 py-2 rounded-xl bg-white border border-[#E6E0D4] text-xs font-semibold text-[#2C3531]"
            >
              <option value="ALL">Mọi lớp học</option>
              <option value="SHARED">Đề luyện chung</option>
              {classes.map((cls) => (
                <option key={cls.id} value={cls.id}>
                  [{cls.level}] {cls.name}
                </option>
              ))}
            </select>
            <select
              value={examFilterLevel}
              onChange={(e) => setExamFilterLevel(e.target.value)}
              className="px-3 py-2 rounded-xl bg-white border border-[#E6E0D4] text-xs font-semibold text-[#2C3531]"
            >
              <option value="ALL">Mọi cấp độ (N5–N1)</option>
              {LEVEL_LIST.map((lvl) => (
                <option key={lvl} value={lvl}>
                  JLPT {lvl}
                </option>
              ))}
            </select>
          </div>

          {filteredExams.length === 0 ? (
            <div className="paper-card p-6 text-center text-sm text-[#6B726E]">
              Chưa có đề thi nào khớp bộ lọc.
            </div>
          ) : (
            filteredExams.map((exam) => {
              const lvl = JLPT_LEVELS[exam.level] || JLPT_LEVELS.N5;
              const cls = exam.classId ? classMap[exam.classId] : null;
              return (
                <div key={exam.id} className="paper-card p-4 space-y-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5 mb-1">
                      <span
                        className={`text-xs font-bold px-2 py-0.5 rounded-full border ${lvl.badgeBg} ${lvl.badgeText} ${lvl.border}`}
                      >
                        JLPT {exam.level}
                      </span>
                      {cls ? (
                        <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-[#EDF4EE] text-[#356244] border border-[#C6DFCD]">
                          Lớp: {cls.name}
                        </span>
                      ) : (
                        <span className="text-xs text-[#6B726E] bg-[#FAF7F2] px-2 py-0.5 rounded-full border border-[#E6E0D4]">
                          Thư viện chung
                        </span>
                      )}
                      <span className="text-xs text-[#6B726E]">
                        • {exam.questions?.length || exam.questionIds?.length || 0} câu • {exam.durationMinutes} phút
                      </span>
                    </div>
                    <h3 className="font-jp font-bold text-base text-[#2C3531]">
                      {exam.title}
                    </h3>
                    {exam.dueDate && (
                      <div className="inline-flex items-center gap-1 text-xs text-[#B54C35] mt-1">
                        <CalendarClock className="w-3.5 h-3.5" />
                        Hạn nộp: {formatDueDate(exam.dueDate)}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => onCopyLink('exam', exam.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#4A7C59] hover:bg-[#3B6448] text-white text-xs font-semibold cursor-pointer"
                    >
                      <Link2 className="w-3.5 h-3.5" />
                      Copy link
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onCopyZalo({
                          type: 'exam',
                          id: exam.id,
                          title: exam.title,
                          level: exam.level,
                          dueDate: exam.dueDate,
                        })
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FDF0EC] hover:bg-[#F9DFD6] text-[#B54C35] border border-[#F0CBC4] text-xs font-semibold cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      Zalo
                    </button>
                    <button
                      type="button"
                      onClick={() => onPreviewExam(exam)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] hover:bg-[#EFEAE0] text-[#2C3531] border border-[#E6E0D4] text-xs font-semibold cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5" />
                      Làm thử
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStartEditExam(exam)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-[#FAF7F2] text-[#2C3531] border border-[#E6E0D4] text-xs font-semibold cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5 text-[#4A7C59]" />
                      Sửa
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteExamTarget(exam)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white hover:bg-[#FDF0EC] text-[#B54C35] border border-[#F0CBC4] text-xs font-semibold cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Xóa
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* ==================== TAB 5: LỚP HỌC & HỌC VIÊN ==================== */}
      <div className={activeTab === 'students' ? '' : 'hidden'}>
        <ClassesAndStudentsTab
          classes={classes}
          students={students}
          onCreateClass={onCreateClass}
          onUpdateClass={onUpdateClass}
          onToggleClassStatus={onToggleClassStatus}
          onCreateStudent={onCreateStudent}
          onToggleStudentStatus={onToggleStudentStatus}
          onResetStudentPassword={onResetStudentPassword}
          onUpdateStudentClass={onUpdateStudentClass}
          onShowToast={onShowToast}
        />
      </div>

      {/* Confirm Delete Flashcard Modal */}
      {deleteDeckTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#2C3531]/40 backdrop-blur-[2px]">
          <div className="w-full max-w-md bg-white border border-[#E6E0D4] rounded-2xl shadow-lg p-6 space-y-4">
            <h3 className="font-jp font-bold text-lg text-[#2C3531]">
              Xác nhận xóa bộ Flashcard?
            </h3>
            <p className="text-sm text-[#6B726E]">
              Bộ thẻ <strong className="text-[#2C3531]">{deleteDeckTarget.title}</strong> sẽ bị xóa khỏi danh sách bài giao. Lịch sử điểm đã nộp của học viên vẫn được giữ lại.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteDeckTarget(null)}
                className="px-4 py-2 rounded-xl border border-[#E6E0D4] bg-white text-sm font-semibold text-[#6B726E] cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={deletingDeck}
                onClick={handleConfirmDeleteDeck}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#E07A5F] hover:bg-[#C9654B] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
              >
                {deletingDeck && <Loader2 className="w-4 h-4 animate-spin" />}
                Xóa bộ thẻ
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Delete Exam Modal */}
      {deleteExamTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#2C3531]/40 backdrop-blur-[2px]">
          <div className="w-full max-w-md bg-white border border-[#E6E0D4] rounded-2xl shadow-lg p-6 space-y-4">
            <h3 className="font-jp font-bold text-lg text-[#2C3531]">
              Xác nhận xóa đề thi?
            </h3>
            <p className="text-sm text-[#6B726E]">
              Đề thi <strong className="text-[#2C3531]">{deleteExamTarget.title}</strong> sẽ bị xóa khỏi danh sách. Lịch sử điểm đã nộp của học viên vẫn được giữ nguyên.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteExamTarget(null)}
                className="px-4 py-2 rounded-xl border border-[#E6E0D4] bg-white text-sm font-semibold text-[#6B726E] cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={deletingExam}
                onClick={handleConfirmDeleteExam}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#E07A5F] hover:bg-[#C9654B] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
              >
                {deletingExam && <Loader2 className="w-4 h-4 animate-spin" />}
                Xóa đề thi
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
