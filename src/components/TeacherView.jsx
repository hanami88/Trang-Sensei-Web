import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock,
  Copy,
  Database,
  Download,
  KeyRound,
  Layers,
  Link2,
  Loader2,
  Lock,
  MessageSquareShare,
  Play,
  Plus,
  Shuffle,
  Unlock,
  UserPlus,
  Users,
  Volume2,
  X,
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
  buildStudentCredentialsMessage,
  buildZaloMessage,
  clearDraft,
  copyTextToClipboard,
  formatDuration,
  readDraft,
  speakJapanese,
  writeDraft,
} from '../utils/storage';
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

function generateSimplePassword() {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  let result = '';
  for (let i = 0; i < 8; i += 1) {
    result += chars[Math.floor(Math.random() * chars.length)];
  }
  return result;
}

export function TeacherView({
  decks,
  exams,
  questions = [],
  results,
  students,
  onCreateDeck,
  onCreateExam,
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
  onShowToast,
}) {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [seeding, setSeeding] = useState(false);

  const isLibraryEmpty = decks.length === 0 && exams.length === 0;

  // --- Dashboard Zalo selector ---
  const allAssignments = useMemo(
    () => [
      ...decks.map((d) => ({
        key: `flashcard:${d.id}`,
        type: 'flashcard',
        id: d.id,
        title: d.title,
        level: d.level,
      })),
      ...exams.map((e) => ({
        key: `exam:${e.id}`,
        type: 'exam',
        id: e.id,
        title: e.title,
        level: e.level,
      })),
    ],
    [decks, exams]
  );

  const [selectedZaloKey, setSelectedZaloKey] = useState('');
  const selectedZaloItem =
    allAssignments.find((a) => a.key === selectedZaloKey) || allAssignments[0];

  // --- Dashboard Stats ---
  const dashboardStats = useMemo(() => {
    const totalAssignments = decks.length + exams.length;
    const completed = results.filter((r) => r.status === 'Đã làm');
    const completionRate =
      results.length > 0
        ? Math.round((completed.length / results.length) * 100)
        : 0;
    const avgScore =
      completed.length > 0
        ? Math.round(
            completed.reduce((sum, r) => sum + (r.score || 0), 0) /
              completed.length
          )
        : 0;

    const wrongCounter = {};
    results.forEach((r) => {
      (r.wrongWords || []).forEach((w) => {
        const key = `${w.kanji}|${w.hiragana}`;
        if (!wrongCounter[key]) {
          wrongCounter[key] = { ...w, count: 0 };
        }
        wrongCounter[key].count += 1;
      });
    });

    const topWrongWords = Object.values(wrongCounter)
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);

    return {
      totalAssignments,
      completedCount: completed.length,
      totalRecords: results.length,
      completionRate,
      avgScore,
      topWrongWords,
    };
  }, [decks.length, exams.length, results]);

  // --- Flashcard Quick-Create State ---
  const [deckTitle, setDeckTitle] = useState('');
  const [deckLevel, setDeckLevel] = useState('N4');
  const [deckDesc, setDeckDesc] = useState('');
  const [rawList, setRawList] = useState('');
  const [savingDeck, setSavingDeck] = useState(false);
  const [createdDeck, setCreatedDeck] = useState(null);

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

  const handleCreateDeckSubmit = async (e) => {
    e.preventDefault();
    if (!deckTitle.trim() || parsedCards.length === 0 || savingDeck) return;

    setSavingDeck(true);
    try {
      const now = Date.now();
      const saved = await onCreateDeck({
        title: deckTitle.trim(),
        level: deckLevel,
        description:
          deckDesc.trim() ||
          `Bộ ${parsedCards.length} thẻ từ vựng ${deckLevel} do Trang Sensei biên soạn.`,
        cards: parsedCards.map((c, idx) => ({ ...c, id: `c-${now}-${idx}` })),
      });
      if (saved) {
        setCreatedDeck(saved);
        setDeckTitle('');
        setDeckDesc('');
        setRawList('');
      }
    } finally {
      setSavingDeck(false);
    }
  };

  // --- Exam Builder State (reads from Supabase public.questions & auto-saves draft) ---
  const initialExamDraft = useMemo(() => readDraft(EXAM_DRAFT_KEY), []);
  const [examTitle, setExamTitle] = useState(
    () => initialExamDraft?.examTitle || ''
  );
  const [examLevel, setExamLevel] = useState(
    () => initialExamDraft?.examLevel || 'N4'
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
  const [savingExam, setSavingExam] = useState(false);
  const [createdExam, setCreatedExam] = useState(null);

  const hasExamDraft =
    examTitle.trim().length > 0 || selectedQuestionIds.length > 0;

  useEffect(() => {
    if (hasExamDraft) {
      writeDraft(EXAM_DRAFT_KEY, {
        examTitle,
        examLevel,
        examDuration,
        selectedQuestionIds,
      });
    }
  }, [hasExamDraft, examTitle, examLevel, examDuration, selectedQuestionIds]);

  const handleClearExamDraft = () => {
    clearDraft(EXAM_DRAFT_KEY);
    setExamTitle('');
    setExamLevel('N4');
    setExamDuration(15);
    setSelectedQuestionIds([]);
    onShowToast?.('Đã xóa bản nháp đề thi.');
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
      onShowToast?.('Không có câu hỏi nào trong bộ lọc để bốc ngẫu nhiên.', 'error');
      return;
    }
    const shuffled = [...filteredBank];
    for (let i = shuffled.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    const pickedIds = shuffled.slice(0, Math.min(count, shuffled.length)).map((q) => q.id);
    setSelectedQuestionIds((prev) => Array.from(new Set([...prev, ...pickedIds])));
    onShowToast?.(`Đã bốc ngẫu nhiên ${pickedIds.length} câu từ bộ lọc hiện tại!`);
  };

  const handleCreateExamSubmit = async (e) => {
    e.preventDefault();
    if (!examTitle.trim() || selectedQuestionIds.length === 0 || savingExam) {
      return;
    }

    const selectedQuestions = selectedQuestionIds
      .map((qid) => questions.find((q) => q.id === qid))
      .filter(Boolean);

    if (selectedQuestions.length === 0) return;

    setSavingExam(true);
    try {
      const saved = await onCreateExam({
        title: examTitle.trim(),
        level: examLevel,
        durationMinutes: Math.max(1, Number(examDuration) || 10),
        questions: selectedQuestions,
      });
      if (saved) {
        clearDraft(EXAM_DRAFT_KEY);
        setCreatedExam(saved);
        setExamTitle('');
        setSelectedQuestionIds([]);
      }
    } finally {
      setSavingExam(false);
    }
  };

  // --- Student Management State ---
  const [studentFullName, setStudentFullName] = useState('');
  const [studentUsername, setStudentUsername] = useState('');
  const [studentPassword, setStudentPassword] = useState('');
  const [creatingStudent, setCreatingStudent] = useState(false);
  const [studentError, setStudentError] = useState('');
  const [recentCredential, setRecentCredential] = useState(null);
  const [busyStudentId, setBusyStudentId] = useState(null);
  const [resetTarget, setResetTarget] = useState(null);
  const [resetPasswordValue, setResetPasswordValue] = useState('');
  const [resettingPassword, setResettingPassword] = useState(false);

  const handleCreateStudentSubmit = async (e) => {
    e.preventDefault();
    setStudentError('');
    if (creatingStudent) return;

    const fullName = studentFullName.trim();
    const username = studentUsername.trim().toLowerCase();
    const password = studentPassword;

    if (!fullName || !username || password.length < 6) {
      setStudentError(
        'Vui lòng nhập đầy đủ họ tên, tên đăng nhập và mật khẩu tối thiểu 6 ký tự.'
      );
      return;
    }

    setCreatingStudent(true);
    try {
      const created = await onCreateStudent({ fullName, username, password });
      if (created) {
        setRecentCredential({
          fullName: created.full_name,
          username: created.username,
          password,
        });
        setStudentFullName('');
        setStudentUsername('');
        setStudentPassword('');
      }
    } catch (err) {
      setStudentError(err?.message || 'Không thể tạo tài khoản học viên.');
    } finally {
      setCreatingStudent(false);
    }
  };

  const handleToggleStatusClick = async (student) => {
    setBusyStudentId(student.id);
    try {
      await onToggleStudentStatus(student.id, !student.is_active);
    } finally {
      setBusyStudentId(null);
    }
  };

  const handleResetPasswordSubmit = async (e) => {
    e.preventDefault();
    if (!resetTarget || resetPasswordValue.length < 6 || resettingPassword) {
      return;
    }

    setResettingPassword(true);
    try {
      const ok = await onResetStudentPassword(
        resetTarget.id,
        resetPasswordValue
      );
      if (ok) {
        setRecentCredential({
          fullName: resetTarget.full_name,
          username: resetTarget.username,
          password: resetPasswordValue,
        });
        setResetTarget(null);
        setResetPasswordValue('');
      }
    } finally {
      setResettingPassword(false);
    }
  };

  const handleCopyCredentials = async (cred) => {
    const msg = buildStudentCredentialsMessage(cred);
    await copyTextToClipboard(msg);
    if (onShowToast) {
      onShowToast('Đã copy thông tin đăng nhập để gửi Zalo cho học viên!');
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
              Quản lý lớp học, Flashcard, Đề thi &amp; Học viên
            </h1>
            <p className="text-xs sm:text-sm text-[#6B726E]">
              Dữ liệu đồng bộ trực tiếp với Supabase • Phân quyền bảo mật cho giáo viên.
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
            title="Tải toàn bộ Flashcard, Đề thi và Bảng điểm về máy dưới dạng JSON"
          >
            <Download className="w-4 h-4 text-[#4A7C59]" />
            Sao lưu dữ liệu (Export JSON)
          </button>
        </div>
      </div>

      {/* 5 Sub-navigation Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'dashboard', label: 'Tổng quan lớp', icon: BarChart3 },
          {
            id: 'questions',
            label: `Ngân hàng câu hỏi (${questions.length})`,
            icon: Layers,
          },
          { id: 'exams', label: 'Quản lý Đề thi', icon: ClipboardList },
          { id: 'flashcards', label: 'Quản lý Flashcard', icon: BookOpen },
          {
            id: 'students',
            label: `Quản lý Học viên (${students.length})`,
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

      {/* ==================== TAB 1: TỔNG QUAN LỚP ==================== */}
      <div className={activeTab === 'dashboard' ? 'space-y-6' : 'hidden'}>
          {/* 3 Overview Stat Cards */}
          <div className="grid sm:grid-cols-3 gap-4">
            <div className="paper-card p-5">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-[#6B726E] uppercase tracking-wider">
                  Số bài đã giao
                </span>
                <div className="w-9 h-9 rounded-xl bg-[#EDF4EE] text-[#4A7C59] flex items-center justify-center">
                  <BookOpen className="w-4 h-4" />
                </div>
              </div>
              <div className="font-jp font-extrabold text-3xl text-[#2C3531]">
                {dashboardStats.totalAssignments}
              </div>
              <p className="text-xs text-[#6B726E] mt-1">
                {decks.length} bộ Flashcard • {exams.length} đề thi JLPT
              </p>
            </div>

            <div className="paper-card p-5">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-[#6B726E] uppercase tracking-wider">
                  Lượt nộp bài &amp; Hoàn thành
                </span>
                <div className="w-9 h-9 rounded-xl bg-[#FDF0EC] text-[#E07A5F] flex items-center justify-center">
                  <Users className="w-4 h-4" />
                </div>
              </div>
              <div className="font-jp font-extrabold text-3xl text-[#4A7C59]">
                {dashboardStats.completionRate}%
              </div>
              <p className="text-xs text-[#6B726E] mt-1">
                {dashboardStats.completedCount} bài đã nộp • {students.length} học viên
              </p>
            </div>

            <div className="paper-card p-5">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-[#6B726E] uppercase tracking-wider">
                  Điểm trung bình lớp
                </span>
                <div className="w-9 h-9 rounded-xl bg-[#F7F2E2] text-[#A87F1E] flex items-center justify-center">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
              </div>
              <div className="font-jp font-extrabold text-3xl text-[#E07A5F]">
                {dashboardStats.avgScore}
                <span className="text-base font-semibold text-[#6B726E]">/100</span>
              </div>
              <p className="text-xs text-[#6B726E] mt-1">
                Tính trên các bài học viên đã hoàn thành
              </p>
            </div>
          </div>

          {/* Empty library prompt */}
          {isLibraryEmpty && (
            <div className="paper-card p-6 bg-[#FFFDF9] border-[#F0CBC4] flex flex-col sm:flex-row items-center justify-between gap-4">
              <div>
                <h2 className="font-jp font-bold text-base text-[#2C3531] mb-1">
                  Thư viện bài tập trên Supabase đang trống
                </h2>
                <p className="text-sm text-[#6B726E]">
                  Bấm nút bên cạnh để nạp sẵn 3 bộ Flashcard và 3 đề thi mẫu (N5–N3) vào cơ sở dữ liệu ngay lập tức.
                </p>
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
                Nạp dữ liệu mẫu (N5–N3)
              </button>
            </div>
          )}

          {/* Quick Copy Zalo Message Box */}
          {selectedZaloItem && (
            <div className="paper-card p-5 bg-[#FFFDF9]">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                <div className="flex items-center gap-2">
                  <MessageSquareShare className="w-5 h-5 text-[#4A7C59]" />
                  <h2 className="font-jp font-bold text-base sm:text-lg text-[#2C3531]">
                    Tạo nhanh lời nhắn giao bài gửi nhóm Zalo lớp
                  </h2>
                </div>
                <select
                  value={selectedZaloItem.key}
                  onChange={(e) => setSelectedZaloKey(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-white border border-[#E6E0D4] text-sm text-[#2C3531] focus:outline-none focus:border-[#4A7C59]"
                >
                  {decks.length > 0 && (
                    <optgroup label="Bộ Flashcard">
                      {decks.map((d) => (
                        <option key={d.id} value={`flashcard:${d.id}`}>
                          [{d.level}] {d.title}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {exams.length > 0 && (
                    <optgroup label="Đề thi JLPT">
                      {exams.map((ex) => (
                        <option key={ex.id} value={`exam:${ex.id}`}>
                          [{ex.level}] {ex.title}
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>
              </div>

              <pre className="whitespace-pre-wrap font-sans text-xs sm:text-sm text-[#2C3531] bg-[#FAF7F2] border border-[#E6E0D4] rounded-xl p-3.5 mb-3 leading-relaxed">
                {buildZaloMessage(selectedZaloItem)}
              </pre>

              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => onCopyZalo(selectedZaloItem)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#E07A5F] hover:bg-[#C9654B] text-white font-semibold text-sm shadow-xs cursor-pointer"
                >
                  <Copy className="w-4 h-4" />
                  Copy lời nhắn gửi Zalo
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onCopyLink(selectedZaloItem.type, selectedZaloItem.id)
                  }
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white hover:bg-[#FAF7F2] text-[#2C3531] border border-[#E6E0D4] font-semibold text-sm cursor-pointer"
                >
                  <Link2 className="w-4 h-4 text-[#4A7C59]" />
                  Chỉ copy link bài tập
                </button>
              </div>
            </div>
          )}

          {/* Student Tracking Table + Top Wrong Words */}
          <div className="grid lg:grid-cols-[1.6fr_1fr] gap-6 items-start">
            <div className="paper-card overflow-hidden">
              <div className="p-5 border-b border-[#E6E0D4] flex items-center justify-between">
                <h2 className="font-jp font-bold text-lg text-[#2C3531]">
                  Danh sách kết quả học viên
                </h2>
                <span className="text-xs text-[#6B726E]">
                  Lưu trữ trên Supabase
                </span>
              </div>

              {results.length === 0 ? (
                <div className="p-8 text-center text-sm text-[#6B726E]">
                  Chưa có học viên nào nộp bài. Khi học viên làm xong Flashcard hoặc Đề thi, kết quả sẽ hiện ngay tại đây.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#FAF7F2] border-b border-[#E6E0D4] text-xs font-bold text-[#6B726E] uppercase">
                        <th className="py-3 px-4">Học viên</th>
                        <th className="py-3 px-4">Bài tập</th>
                        <th className="py-3 px-4">Trạng thái</th>
                        <th className="py-3 px-4">Điểm số</th>
                        <th className="py-3 px-4">Thời gian nộp</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFEAE0] text-sm">
                      {results.map((r) => (
                        <tr key={r.id} className="hover:bg-[#FAF7F2]/60">
                          <td className="py-3.5 px-4 font-semibold text-[#2C3531] whitespace-nowrap">
                            {r.studentName}
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="font-medium text-[#2C3531] line-clamp-1">
                              {r.assignmentTitle}
                            </div>
                            <div className="text-xs text-[#6B726E]">{r.mode}</div>
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            {r.status === 'Đã làm' ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#EDF4EE] text-[#356244] border border-[#C6DFCD]">
                                <Check className="w-3 h-3" />
                                Đã làm
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#FDF1E6] text-[#A85926] border border-[#F2D5BC]">
                                <Clock className="w-3 h-3" />
                                Chưa làm
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            {r.score !== null ? (
                              <span className="font-jp font-bold text-[#4A7C59]">
                                {r.score}/100
                              </span>
                            ) : (
                              <span className="text-[#9CA39F]">—</span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-xs text-[#6B726E] whitespace-nowrap">
                            <div>{r.submittedAt}</div>
                            {r.durationSeconds > 0 && (
                              <div className="text-[11px] text-[#9CA39F]">
                                Làm trong {formatDuration(r.durationSeconds)}
                              </div>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Top Mistaken Words */}
            <div className="paper-card p-5">
              <div className="flex items-center gap-2 mb-1">
                <AlertTriangle className="w-5 h-5 text-[#E07A5F]" />
                <h2 className="font-jp font-bold text-lg text-[#2C3531]">
                  Top từ vựng lớp hay sai nhất
                </h2>
              </div>
              <p className="text-xs text-[#6B726E] mb-4">
                Tổng hợp từ kết quả luyện Flashcard để Sensei ôn lại trên lớp.
              </p>

              {dashboardStats.topWrongWords.length === 0 ? (
                <p className="text-sm text-[#6B726E] py-6 text-center bg-[#FAF7F2] rounded-xl">
                  Chưa có dữ liệu từ làm sai.
                </p>
              ) : (
                <div className="space-y-2.5">
                  {dashboardStats.topWrongWords.map((word, idx) => {
                    const lvl = JLPT_LEVELS[word.level] || JLPT_LEVELS.N4;
                    return (
                      <div
                        key={`${word.kanji}-${word.hiragana}`}
                        className="flex items-center justify-between gap-2 p-3 rounded-xl bg-[#FAF7F2] border border-[#E6E0D4]"
                      >
                        <div className="flex items-center gap-3">
                          <span className="w-6 h-6 rounded-full bg-[#FDF0EC] text-[#B54C35] font-bold text-xs flex items-center justify-center shrink-0">
                            {idx + 1}
                          </span>
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="font-jp font-bold text-base text-[#2C3531]">
                                {word.kanji}
                              </span>
                              <span className="text-xs text-[#6B726E]">
                                ({word.hiragana})
                              </span>
                            </div>
                            <div className="text-xs text-[#6B726E]">
                              {word.meaning}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span
                            className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${lvl.badgeBg} ${lvl.badgeText} ${lvl.border}`}
                          >
                            {word.count} lần sai
                          </span>
                          <button
                            type="button"
                            onClick={() => speakJapanese(word.kanji)}
                            className="p-1.5 rounded-lg text-[#4A7C59] hover:bg-[#EDF4EE] cursor-pointer"
                            title="Nghe phát âm"
                          >
                            <Volume2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

      {/* ==================== TAB 1.5: NGÂN HÀNG CÂU HỎI ==================== */}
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

      {/* ==================== TAB 2: QUẢN LÝ FLASHCARD ==================== */}
      <div
        className={
          activeTab === 'flashcards'
            ? 'grid lg:grid-cols-[1.1fr_1fr] gap-6 items-start'
            : 'hidden'
        }
      >
          <div className="paper-card p-6">
            <h2 className="font-jp font-bold text-lg text-[#2C3531] mb-1">
              Tạo nhanh bộ Flashcard mới
            </h2>
            <p className="text-xs sm:text-sm text-[#6B726E] mb-4">
              Dán danh sách từ vựng theo định dạng{' '}
              <code className="px-1.5 py-0.5 rounded bg-[#FAF7F2] border border-[#E6E0D4] text-[#4A7C59] font-semibold">
                Kanji | Hiragana | Nghĩa
              </code>{' '}
              (mỗi dòng 1 từ).
            </p>

            <form onSubmit={handleCreateDeckSubmit} className="space-y-4">
              <div className="grid sm:grid-cols-[1fr_120px] gap-3">
                <div>
                  <label className="block text-xs font-bold text-[#2C3531] mb-1">
                    Tên bộ Flashcard *
                  </label>
                  <input
                    type="text"
                    required
                    value={deckTitle}
                    onChange={(e) => setDeckTitle(e.target.value)}
                    placeholder="VD: N4 - Từ vựng giao thông & du lịch"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#E6E0D4] text-sm focus:outline-none focus:border-[#4A7C59] focus:bg-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#2C3531] mb-1">
                    Cấp độ JLPT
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
                  <button
                    type="button"
                    onClick={() => {
                      if (!deckTitle) setDeckTitle('N4 - Từ vựng du lịch & đời sống');
                      setRawList(SAMPLE_PASTE_TEXT);
                    }}
                    className="text-xs font-semibold text-[#4A7C59] hover:underline cursor-pointer"
                  >
                    + Điền mẫu thử nhanh
                  </button>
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
                  ? 'Đang lưu vào Supabase...'
                  : 'Tạo bộ Flashcard & Lấy link giao bài'}
              </button>
            </form>

            {createdDeck && (
              <div className="mt-4 p-4 rounded-xl bg-[#EDF4EE] border border-[#C6DFCD] space-y-2.5">
                <div className="text-sm font-bold text-[#2B5238]">
                  Đã lưu bộ &quot;{createdDeck.title}&quot; ({createdDeck.cards.length} thẻ) vào Supabase!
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

          <div className="space-y-3">
            <h2 className="font-jp font-bold text-lg text-[#2C3531]">
              Danh sách bộ Flashcard ({decks.length})
            </h2>
            {decks.length === 0 ? (
              <div className="paper-card p-6 text-center text-sm text-[#6B726E]">
                Chưa có bộ Flashcard nào. Tạo mới ở bên trái hoặc bấm &quot;Nạp dữ liệu mẫu (N5–N3)&quot; ở đầu trang.
              </div>
            ) : (
              decks.map((deck) => {
                const lvl = JLPT_LEVELS[deck.level] || JLPT_LEVELS.N5;
                return (
                  <div key={deck.id} className="paper-card p-4 space-y-3">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span
                          className={`text-xs font-bold px-2 py-0.5 rounded-full border ${lvl.badgeBg} ${lvl.badgeText} ${lvl.border}`}
                        >
                          {deck.level}
                        </span>
                        <span className="text-xs text-[#6B726E]">
                          {deck.cards.length} thẻ
                        </span>
                      </div>
                      <h3 className="font-jp font-bold text-base text-[#2C3531]">
                        {deck.title}
                      </h3>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => onCopyLink('flashcard', deck.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#4A7C59] hover:bg-[#3B6448] text-white text-xs font-semibold cursor-pointer"
                      >
                        <Link2 className="w-3.5 h-3.5" />
                        Copy link giao bài
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onCopyZalo({
                            type: 'flashcard',
                            id: deck.id,
                            title: deck.title,
                            level: deck.level,
                          })
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FDF0EC] hover:bg-[#F9DFD6] text-[#B54C35] border border-[#F0CBC4] text-xs font-semibold cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        Copy Zalo
                      </button>
                      <button
                        type="button"
                        onClick={() => onPreviewFlashcard(deck)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#FAF7F2] hover:bg-[#EFEAE0] text-[#2C3531] border border-[#E6E0D4] text-xs font-semibold cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5" />
                        Học thử
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

      {/* ==================== TAB 3: QUẢN LÝ ĐỀ THI ==================== */}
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
                  Tạo đề thi JLPT nhanh từ ngân hàng câu hỏi
                </h2>
                <p className="text-xs sm:text-sm text-[#6B726E]">
                  Chọn cấp độ, thời gian làm bài và tích chọn các câu hỏi có sẵn lời giải chi tiết.
                </p>
              </div>
              {hasExamDraft && (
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
              )}
            </div>

            <form onSubmit={handleCreateExamSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#2C3531] mb-1">
                  Tên đề thi *
                </label>
                <input
                  type="text"
                  required
                  value={examTitle}
                  onChange={(e) => setExamTitle(e.target.value)}
                  placeholder="VD: Kiểm tra giữa kỳ lớp N4 tối thứ 3"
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

              <div className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#E6E0D4] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#2C3531]">
                    Kho câu hỏi Supabase (Đã chọn {selectedQuestionIds.length} câu • Đang lọc {filteredBank.length} câu)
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

                {/* Bộ lọc: Cấp độ, Kỹ năng, Dạng bài, Bài học */}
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

                  {/* Bốc ngẫu nhiên N câu */}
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
                        Kho câu hỏi Supabase đang trống. Hãy sang tab{' '}
                        <strong>Ngân hàng câu hỏi</strong> để nạp mẫu hoặc nhập Excel!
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
                  : `Lưu đề thi (${selectedQuestionIds.length} câu) & Lấy link giao bài`}
              </button>
            </form>

            {createdExam && (
              <div className="p-4 rounded-xl bg-[#EDF4EE] border border-[#C6DFCD] space-y-2.5">
                <div className="text-sm font-bold text-[#2B5238]">
                  Đã lưu đề &quot;{createdExam.title}&quot; vào Supabase thành công!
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

          <div className="space-y-3">
            <h2 className="font-jp font-bold text-lg text-[#2C3531]">
              Danh sách đề thi JLPT ({exams.length})
            </h2>
            {exams.length === 0 ? (
              <div className="paper-card p-6 text-center text-sm text-[#6B726E]">
                Chưa có đề thi nào. Tạo mới ở bên trái hoặc bấm &quot;Nạp dữ liệu mẫu (N5–N3)&quot;.
              </div>
            ) : (
              exams.map((exam) => {
                const lvl = JLPT_LEVELS[exam.level] || JLPT_LEVELS.N5;
                return (
                  <div key={exam.id} className="paper-card p-4 space-y-3">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span
                          className={`text-xs font-bold px-2 py-0.5 rounded-full border ${lvl.badgeBg} ${lvl.badgeText} ${lvl.border}`}
                        >
                          JLPT {exam.level}
                        </span>
                        <span className="text-xs text-[#6B726E]">
                          {exam.questions?.length || exam.questionIds?.length || 0} câu • {exam.durationMinutes} phút
                        </span>
                      </div>
                      <h3 className="font-jp font-bold text-base text-[#2C3531]">
                        {exam.title}
                      </h3>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => onCopyLink('exam', exam.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#4A7C59] hover:bg-[#3B6448] text-white text-xs font-semibold cursor-pointer"
                      >
                        <Link2 className="w-3.5 h-3.5" />
                        Copy link giao bài
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          onCopyZalo({
                            type: 'exam',
                            id: exam.id,
                            title: exam.title,
                            level: exam.level,
                          })
                        }
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FDF0EC] hover:bg-[#F9DFD6] text-[#B54C35] border border-[#F0CBC4] text-xs font-semibold cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        Copy Zalo
                      </button>
                      <button
                        type="button"
                        onClick={() => onPreviewExam(exam)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#FAF7F2] hover:bg-[#EFEAE0] text-[#2C3531] border border-[#E6E0D4] text-xs font-semibold cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5" />
                        Làm thử
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

      {/* ==================== TAB 4: QUẢN LÝ HỌC VIÊN ==================== */}
      <div
        className={
          activeTab === 'students'
            ? 'grid lg:grid-cols-[380px_1fr] gap-6 items-start'
            : 'hidden'
        }
      >
          {/* Form Cấp tài khoản học viên mới */}
          <div className="paper-card p-6 space-y-4">
            <div className="flex items-center gap-2">
              <UserPlus className="w-5 h-5 text-[#4A7C59]" />
              <h2 className="font-jp font-bold text-lg text-[#2C3531]">
                Cấp tài khoản học viên mới
              </h2>
            </div>
            <p className="text-xs text-[#6B726E] leading-relaxed">
              Học viên không thể tự đăng ký. Cô Trang tạo tên đăng nhập &amp; mật khẩu rồi copy gửi qua Zalo cho từng bạn.
            </p>

            {studentError && (
              <div className="p-3 rounded-xl bg-[#FDF0EC] border border-[#F0CBC4] text-xs text-[#B54C35]">
                {studentError}
              </div>
            )}

            <form onSubmit={handleCreateStudentSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-[#2C3531] mb-1">
                  Họ và tên học viên *
                </label>
                <input
                  type="text"
                  required
                  value={studentFullName}
                  onChange={(e) => setStudentFullName(e.target.value)}
                  placeholder="VD: Nguyễn Minh Anh"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#E6E0D4] text-sm focus:outline-none focus:border-[#4A7C59] focus:bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#2C3531] mb-1">
                  Tên đăng nhập * (không dấu, không khoảng trắng)
                </label>
                <input
                  type="text"
                  required
                  value={studentUsername}
                  onChange={(e) =>
                    setStudentUsername(e.target.value.replace(/\s+/g, ''))
                  }
                  placeholder="VD: minh_n4"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#E6E0D4] text-sm focus:outline-none focus:border-[#4A7C59] focus:bg-white"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-[#2C3531]">
                    Mật khẩu * (tối thiểu 6 ký tự)
                  </label>
                  <button
                    type="button"
                    onClick={() => setStudentPassword(generateSimplePassword())}
                    className="text-xs font-semibold text-[#4A7C59] hover:underline cursor-pointer"
                  >
                    Tạo mật khẩu ngẫu nhiên
                  </button>
                </div>
                <input
                  type="text"
                  required
                  minLength={6}
                  value={studentPassword}
                  onChange={(e) => setStudentPassword(e.target.value)}
                  placeholder="VD: sakura2026"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#E6E0D4] text-sm font-mono focus:outline-none focus:border-[#4A7C59] focus:bg-white"
                />
              </div>

              <button
                type="submit"
                disabled={creatingStudent}
                className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#4A7C59] hover:bg-[#3B6448] disabled:opacity-60 text-white font-semibold text-sm shadow-sm cursor-pointer"
              >
                {creatingStudent ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <UserPlus className="w-4 h-4" />
                )}
                {creatingStudent ? 'Đang tạo tài khoản...' : 'Cấp tài khoản học viên'}
              </button>
            </form>

            {/* Quick copy newly created/reset credentials */}
            {recentCredential && (
              <div className="p-4 rounded-xl bg-[#EDF4EE] border border-[#C6DFCD] space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#2B5238]">
                    Thông tin sẵn sàng gửi Zalo:
                  </span>
                  <button
                    type="button"
                    onClick={() => setRecentCredential(null)}
                    className="text-[#4A7C59] hover:text-[#2B5238] cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="text-xs text-[#2C3531] bg-white/80 p-2.5 rounded-lg border border-[#C6DFCD] space-y-1">
                  <div>
                    Học viên: <strong>{recentCredential.fullName}</strong>
                  </div>
                  <div>
                    Tên đăng nhập:{' '}
                    <code className="font-mono font-bold text-[#4A7C59]">
                      {recentCredential.username}
                    </code>
                  </div>
                  <div>
                    Mật khẩu:{' '}
                    <code className="font-mono font-bold text-[#E07A5F]">
                      {recentCredential.password}
                    </code>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopyCredentials(recentCredential)}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-[#E07A5F] hover:bg-[#C9654B] text-white text-xs font-semibold cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Copy thông tin gửi Zalo cho học viên
                </button>
              </div>
            )}
          </div>

          {/* Danh sách tài khoản học viên */}
          <div className="paper-card overflow-hidden">
            <div className="p-5 border-b border-[#E6E0D4] flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-jp font-bold text-lg text-[#2C3531]">
                  Danh sách học viên ({students.length})
                </h2>
                <p className="text-xs text-[#6B726E]">
                  Khóa tài khoản sẽ chặn đăng nhập nhưng vẫn giữ nguyên toàn bộ lịch sử điểm.
                </p>
              </div>
            </div>

            {students.length === 0 ? (
              <div className="p-10 text-center text-sm text-[#6B726E]">
                Chưa có học viên nào. Hãy cấp tài khoản đầu tiên ở khung bên trái nhé!
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#FAF7F2] border-b border-[#E6E0D4] text-xs font-bold text-[#6B726E] uppercase">
                      <th className="py-3 px-4">Học viên</th>
                      <th className="py-3 px-4">Tên đăng nhập</th>
                      <th className="py-3 px-4">Trạng thái</th>
                      <th className="py-3 px-4 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFEAE0] text-sm">
                    {students.map((st) => {
                      const isBusy = busyStudentId === st.id;
                      const isActive = st.is_active !== false;
                      return (
                        <tr key={st.id} className="hover:bg-[#FAF7F2]/60">
                          <td className="py-3.5 px-4 font-semibold text-[#2C3531]">
                            {st.full_name}
                          </td>
                          <td className="py-3.5 px-4 font-mono text-xs text-[#4A7C59]">
                            {st.username}
                          </td>
                          <td className="py-3.5 px-4 whitespace-nowrap">
                            {isActive ? (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#EDF4EE] text-[#356244] border border-[#C6DFCD]">
                                <Check className="w-3 h-3" />
                                Hoạt động
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#FDF0EC] text-[#B54C35] border border-[#F0CBC4]">
                                <Lock className="w-3 h-3" />
                                Đã khóa
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="flex items-center justify-end gap-1.5 flex-wrap">
                              <button
                                type="button"
                                onClick={() =>
                                  handleCopyCredentials({
                                    fullName: st.full_name,
                                    username: st.username,
                                    password: '',
                                  })
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] hover:bg-[#EFEAE0] text-[#2C3531] border border-[#E6E0D4] text-xs font-semibold cursor-pointer"
                                title="Copy thông tin đăng nhập gửi Zalo"
                              >
                                <Copy className="w-3.5 h-3.5 text-[#4A7C59]" />
                                Zalo
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  setResetTarget(st);
                                  setResetPasswordValue(generateSimplePassword());
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] hover:bg-[#EFEAE0] text-[#2C3531] border border-[#E6E0D4] text-xs font-semibold cursor-pointer"
                                title="Đặt lại mật khẩu mới"
                              >
                                <KeyRound className="w-3.5 h-3.5 text-[#E07A5F]" />
                                Đổi MK
                              </button>

                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleToggleStatusClick(st)}
                                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer disabled:opacity-50 ${
                                  isActive
                                    ? 'bg-[#FDF0EC] hover:bg-[#F9DFD6] text-[#B54C35] border-[#F0CBC4]'
                                    : 'bg-[#EDF4EE] hover:bg-[#DCECE0] text-[#356244] border-[#C6DFCD]'
                                }`}
                              >
                                {isBusy ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : isActive ? (
                                  <Lock className="w-3.5 h-3.5" />
                                ) : (
                                  <Unlock className="w-3.5 h-3.5" />
                                )}
                                {isActive ? 'Khóa' : 'Mở khóa'}
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>

      {/* Modal Đổi mật khẩu học viên */}
      {resetTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#2C3531]/40 backdrop-blur-[2px]">
          <div className="w-full max-w-md bg-white border border-[#E6E0D4] rounded-2xl shadow-lg p-6">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-jp font-bold text-lg text-[#2C3531]">
                Đặt lại mật khẩu học viên
              </h3>
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="p-1 rounded-lg text-[#6B726E] hover:bg-[#FAF7F2] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-[#6B726E] mb-4">
              Cấp mật khẩu mới cho{' '}
              <strong className="text-[#2C3531]">{resetTarget.full_name}</strong>{' '}
              (<code className="font-mono text-[#4A7C59]">{resetTarget.username}</code>):
            </p>
            <form onSubmit={handleResetPasswordSubmit} className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-[#2C3531]">
                    Mật khẩu mới (tối thiểu 6 ký tự)
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setResetPasswordValue(generateSimplePassword())
                    }
                    className="text-xs font-semibold text-[#4A7C59] hover:underline cursor-pointer"
                  >
                    Tạo ngẫu nhiên
                  </button>
                </div>
                <input
                  type="text"
                  required
                  minLength={6}
                  autoFocus
                  value={resetPasswordValue}
                  onChange={(e) => setResetPasswordValue(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#E6E0D4] text-sm font-mono focus:outline-none focus:border-[#4A7C59] focus:bg-white"
                />
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setResetTarget(null)}
                  className="px-4 py-2 rounded-xl border border-[#E6E0D4] bg-white text-sm font-semibold text-[#6B726E] hover:bg-[#FAF7F2] cursor-pointer"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={resettingPassword || resetPasswordValue.length < 6}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#E07A5F] hover:bg-[#C9654B] disabled:opacity-50 text-white text-sm font-semibold cursor-pointer"
                >
                  {resettingPassword && (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  )}
                  Lưu mật khẩu mới
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
