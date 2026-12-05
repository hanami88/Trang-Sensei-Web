import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock,
  Copy,
  Link2,
  MessageSquareShare,
  Play,
  Plus,
  RotateCcw,
  Users,
  Volume2,
} from 'lucide-react';
import { JLPT_LEVELS, QUESTION_CATEGORIES } from '../data/mockData';
import {
  buildZaloMessage,
  formatDuration,
  speakJapanese,
} from '../utils/storage';
import { ManekiNekoIllustration } from './Illustrations';

const LEVEL_LIST = ['N5', 'N4', 'N3', 'N2', 'N1'];

const SAMPLE_PASTE_TEXT = `図書館 | としょかん | Thư viện
飛行機 | ひこうき | Máy bay
新幹線 | しんかんせん | Tàu siêu tốc Shinkansen
天気予報 | てんきよほう | Dự báo thời tiết
携帯電話 | けいたいでんわ | Điện thoại di động`;

export function TeacherView({
  decks,
  exams,
  questionBank,
  results,
  onCreateDeck,
  onCreateExam,
  onCopyLink,
  onCopyZalo,
  onPreviewFlashcard,
  onPreviewExam,
  onResetDemo,
}) {
  const [activeTab, setActiveTab] = useState('dashboard');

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

  const [selectedZaloKey, setSelectedZaloKey] = useState(
    () => allAssignments[0]?.key || ''
  );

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

    // Top wrong words aggregated from flashcard results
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

  const handleCreateDeckSubmit = (e) => {
    e.preventDefault();
    if (!deckTitle.trim() || parsedCards.length === 0) return;

    const now = Date.now();
    const newDeck = {
      id: `fc-custom-${now}`,
      title: deckTitle.trim(),
      level: deckLevel,
      description:
        deckDesc.trim() ||
        `Bộ ${parsedCards.length} thẻ từ vựng ${deckLevel} do Trang Sensei biên soạn.`,
      createdAt: new Date().toISOString().slice(0, 10),
      cards: parsedCards.map((c, idx) => ({ ...c, id: `c-${now}-${idx}` })),
    };

    onCreateDeck(newDeck);
    setCreatedDeck(newDeck);
    setDeckTitle('');
    setDeckDesc('');
    setRawList('');
  };

  // --- Exam Builder State ---
  const [examTitle, setExamTitle] = useState('');
  const [examLevel, setExamLevel] = useState('N4');
  const [examDuration, setExamDuration] = useState(15);
  const [bankLevelFilter, setBankLevelFilter] = useState('N4');
  const [bankCategoryFilter, setBankCategoryFilter] = useState('ALL');
  const [selectedQuestionIds, setSelectedQuestionIds] = useState([]);
  const [createdExam, setCreatedExam] = useState(null);

  const filteredBank = useMemo(() => {
    return questionBank.filter((q) => {
      const matchLvl =
        bankLevelFilter === 'ALL' || q.level === bankLevelFilter;
      const matchCat =
        bankCategoryFilter === 'ALL' || q.category === bankCategoryFilter;
      return matchLvl && matchCat;
    });
  }, [questionBank, bankLevelFilter, bankCategoryFilter]);

  const toggleQuestion = (qid) => {
    setSelectedQuestionIds((prev) =>
      prev.includes(qid) ? prev.filter((id) => id !== qid) : [...prev, qid]
    );
  };

  const handleSelectAllFiltered = () => {
    const filteredIds = filteredBank.map((q) => q.id);
    const allSelected = filteredIds.every((id) =>
      selectedQuestionIds.includes(id)
    );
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

  const handleCreateExamSubmit = (e) => {
    e.preventDefault();
    if (!examTitle.trim() || selectedQuestionIds.length === 0) return;

    const newExam = {
      id: `exam-custom-${Date.now()}`,
      title: examTitle.trim(),
      level: examLevel,
      durationMinutes: Math.max(1, Number(examDuration) || 10),
      questionIds: selectedQuestionIds,
      createdAt: new Date().toISOString().slice(0, 10),
    };

    onCreateExam(newExam);
    setCreatedExam(newExam);
    setExamTitle('');
    setSelectedQuestionIds([]);
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      {/* Teacher Header Banner */}
      <div className="paper-card p-5 sm:p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <ManekiNekoIllustration className="w-16 h-16 sm:w-20 sm:h-20 shrink-0" />
          <div>
            <span className="inline-block text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#EDF4EE] text-[#4A7C59] border border-[#C6DFCD] mb-1">
              Góc Trang Sensei
            </span>
            <h1 className="font-jp font-extrabold text-xl sm:text-2xl text-[#2C3531]">
              Quản lý lớp học, Flashcard &amp; Đề thi JLPT
            </h1>
            <p className="text-xs sm:text-sm text-[#6B726E]">
              Tạo bài tập trong 30 giây, gửi link vào nhóm Zalo và theo dõi tiến độ học viên tự động.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onResetDemo}
          className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-2 rounded-xl border border-[#E6E0D4] bg-[#FAF7F2] text-[#6B726E] hover:text-[#2C3531] hover:bg-[#EFEAE0] cursor-pointer shrink-0"
          title="Khôi phục dữ liệu mẫu ban đầu"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Khôi phục dữ liệu mẫu
        </button>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { id: 'dashboard', label: 'Bảng theo dõi học viên', icon: BarChart3 },
          { id: 'flashcards', label: 'Tạo & Giao Flashcard', icon: BookOpen },
          { id: 'exams', label: 'Ngân hàng & Tạo Đề JLPT', icon: ClipboardList },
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

      {/* ==================== TAB 1: TEACHER DASHBOARD ==================== */}
      {activeTab === 'dashboard' && (
        <div className="space-y-6">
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
                  Tỷ lệ hoàn thành
                </span>
                <div className="w-9 h-9 rounded-xl bg-[#FDF0EC] text-[#E07A5F] flex items-center justify-center">
                  <Users className="w-4 h-4" />
                </div>
              </div>
              <div className="font-jp font-extrabold text-3xl text-[#4A7C59]">
                {dashboardStats.completionRate}%
              </div>
              <p className="text-xs text-[#6B726E] mt-1">
                {dashboardStats.completedCount}/{dashboardStats.totalRecords} lượt đã nộp bài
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
                  <optgroup label="Bộ Flashcard">
                    {decks.map((d) => (
                      <option key={d.id} value={`flashcard:${d.id}`}>
                        [{d.level}] {d.title}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="Đề thi JLPT">
                    {exams.map((ex) => (
                      <option key={ex.id} value={`exam:${ex.id}`}>
                        [{ex.level}] {ex.title}
                      </option>
                    ))}
                  </optgroup>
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
            {/* Student Table */}
            <div className="paper-card overflow-hidden">
              <div className="p-5 border-b border-[#E6E0D4] flex items-center justify-between">
                <h2 className="font-jp font-bold text-lg text-[#2C3531]">
                  Danh sách kết quả học viên
                </h2>
                <span className="text-xs text-[#6B726E]">
                  Cập nhật tự động khi có học viên nộp bài
                </span>
              </div>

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
      )}

      {/* ==================== TAB 2: FLASHCARD CREATOR & LIST ==================== */}
      {activeTab === 'flashcards' && (
        <div className="grid lg:grid-cols-[1.1fr_1fr] gap-6 items-start">
          {/* Quick Paste Creator */}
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
                disabled={!deckTitle.trim() || parsedCards.length === 0}
                className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#E07A5F] hover:bg-[#C9654B] disabled:opacity-50 text-white font-semibold text-sm shadow-sm cursor-pointer disabled:cursor-default"
              >
                <Plus className="w-4 h-4" />
                Tạo bộ Flashcard &amp; Lấy link giao bài
              </button>
            </form>

            {createdDeck && (
              <div className="mt-4 p-4 rounded-xl bg-[#EDF4EE] border border-[#C6DFCD] space-y-2.5">
                <div className="text-sm font-bold text-[#2B5238]">
                  Đã tạo xong bộ &quot;{createdDeck.title}&quot; ({createdDeck.cards.length} thẻ)!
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

          {/* Existing Decks */}
          <div className="space-y-3">
            <h2 className="font-jp font-bold text-lg text-[#2C3531]">
              Danh sách bộ Flashcard ({decks.length})
            </h2>
            {decks.map((deck) => {
              const lvl = JLPT_LEVELS[deck.level] || JLPT_LEVELS.N5;
              return (
                <div key={deck.id} className="paper-card p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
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
            })}
          </div>
        </div>
      )}

      {/* ==================== TAB 3: EXAM BUILDER & LIBRARY ==================== */}
      {activeTab === 'exams' && (
        <div className="grid lg:grid-cols-[1.25fr_1fr] gap-6 items-start">
          {/* Exam Builder Form */}
          <div className="paper-card p-6 space-y-4">
            <div>
              <h2 className="font-jp font-bold text-lg text-[#2C3531]">
                Tạo đề thi JLPT nhanh từ ngân hàng câu hỏi
              </h2>
              <p className="text-xs sm:text-sm text-[#6B726E]">
                Chọn cấp độ, thời gian làm bài và tích chọn các câu hỏi có sẵn lời giải chi tiết.
              </p>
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

              {/* Filter Question Bank */}
              <div className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#E6E0D4] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#2C3531]">
                    Thư viện câu hỏi (Đã chọn {selectedQuestionIds.length} câu)
                  </span>
                  <button
                    type="button"
                    onClick={handleSelectAllFiltered}
                    className="text-xs font-semibold text-[#4A7C59] hover:underline cursor-pointer"
                  >
                    Chọn / Bỏ chọn tất cả đang lọc
                  </button>
                </div>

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

                <div className="flex flex-wrap gap-1.5">
                  {['ALL', ...QUESTION_CATEGORIES].map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setBankCategoryFilter(cat)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-medium border cursor-pointer ${
                        bankCategoryFilter === cat
                          ? 'bg-[#4A7C59] text-white border-[#4A7C59]'
                          : 'bg-white text-[#6B726E] border-[#E6E0D4]'
                      }`}
                    >
                      {cat === 'ALL' ? 'Mọi kỹ năng' : cat}
                    </button>
                  ))}
                </div>

                {/* Question Checklist */}
                <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
                  {filteredBank.map((q) => {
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
                        <div className="text-xs sm:text-sm">
                          <div className="flex items-center gap-1.5 mb-1">
                            <span
                              className={`text-[10px] font-bold px-2 py-0.2 rounded-full border ${lvl.badgeBg} ${lvl.badgeText} ${lvl.border}`}
                            >
                              {q.level}
                            </span>
                            <span className="text-[11px] font-semibold text-[#6B726E]">
                              {q.category}
                            </span>
                          </div>
                          <p className="font-jp text-[#2C3531] leading-snug">
                            {q.question}
                          </p>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              <button
                type="submit"
                disabled={!examTitle.trim() || selectedQuestionIds.length === 0}
                className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-xl bg-[#E07A5F] hover:bg-[#C9654B] disabled:opacity-50 text-white font-semibold text-sm shadow-sm cursor-pointer disabled:cursor-default"
              >
                <Plus className="w-4 h-4" />
                Lưu đề thi ({selectedQuestionIds.length} câu) &amp; Lấy link giao bài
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

          {/* Existing Exams List */}
          <div className="space-y-3">
            <h2 className="font-jp font-bold text-lg text-[#2C3531]">
              Danh sách đề thi JLPT ({exams.length})
            </h2>
            {exams.map((exam) => {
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
                        {exam.questionIds.length} câu • {exam.durationMinutes} phút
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
            })}
          </div>
        </div>
      )}
    </div>
  );
}
