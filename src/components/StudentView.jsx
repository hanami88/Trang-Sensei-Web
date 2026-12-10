import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Clock,
  History,
  Layers,
  Link2,
  School,
  Sparkles,
} from 'lucide-react';
import { JLPT_LEVELS } from '../data/mockData';
import { formatDueDate, formatDuration } from '../utils/storage';
import { ManekiNekoIllustration, TrangSenseiIllustration } from './Illustrations';

const LEVEL_LIST = ['N5', 'N4', 'N3', 'N2', 'N1'];

export function StudentView({
  profile,
  classes = [],
  decks = [],
  exams = [],
  submissions = [],
  onSelectFlashcard,
  onSelectExam,
  onCopyLink,
}) {
  const [activeTab, setActiveTab] = useState('practice');
  const [selectedLevel, setSelectedLevel] = useState('ALL');

  const myClass = useMemo(
    () => classes.find((c) => c.id === profile?.class_id) || null,
    [classes, profile?.class_id]
  );

  // Tập các bài học viên đã hoàn thành (key: "flashcard:<id>" hoặc "exam:<id>")
  const completedKeys = useMemo(() => {
    const map = {};
    submissions.forEach((s) => {
      const key = `${s.assignmentType}:${s.assignmentId}`;
      if (!map[key] || (s.score ?? 0) > (map[key].score ?? 0)) {
        map[key] = s;
      }
    });
    return map;
  }, [submissions]);

  const studentClassId = profile?.class_id || null;

  // Tách bài giao riêng cho lớp của học viên vs thư viện luyện thêm chung
  const classDecks = useMemo(
    () => (studentClassId ? decks.filter((d) => d.classId === studentClassId) : []),
    [decks, studentClassId]
  );

  const classExams = useMemo(
    () => (studentClassId ? exams.filter((e) => e.classId === studentClassId) : []),
    [exams, studentClassId]
  );

  const sharedDecks = useMemo(
    () => decks.filter((d) => !d.classId),
    [decks]
  );

  const sharedExams = useMemo(
    () => exams.filter((e) => !e.classId),
    [exams]
  );

  const filteredSharedExams =
    selectedLevel === 'ALL'
      ? sharedExams
      : sharedExams.filter((e) => e.level === selectedLevel);

  const classHomeworkItems = useMemo(() => {
    const list = [
      ...classDecks.map((d) => ({ kind: 'flashcard', data: d })),
      ...classExams.map((e) => ({ kind: 'exam', data: e })),
    ];
    // Ưu tiên bài chưa làm lên trước
    return list.sort((a, b) => {
      const aDone = Boolean(completedKeys[`${a.kind}:${a.data.id}`]);
      const bDone = Boolean(completedKeys[`${b.kind}:${b.data.id}`]);
      if (aDone !== bDone) return aDone ? 1 : -1;
      return 0;
    });
  }, [classDecks, classExams, completedKeys]);

  const personalStats = useMemo(() => {
    const completed = submissions.filter((s) => s.score !== null);
    const avgScore =
      completed.length > 0
        ? Math.round(
            completed.reduce((sum, s) => sum + (s.score || 0), 0) /
              completed.length
          )
        : 0;
    return {
      totalDone: submissions.length,
      avgScore,
    };
  }, [submissions]);

  const renderStatusBadge = (type, id) => {
    const sub = completedKeys[`${type}:${id}`];
    if (sub) {
      return (
        <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#EDF4EE] text-[#356244] border border-[#C6DFCD]">
          <CheckCircle2 className="w-3 h-3" />
          Đã làm ({sub.score ?? 0}đ)
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#FDF1E6] text-[#A85926] border border-[#F2D5BC]">
        <Clock className="w-3 h-3" />
        Chưa làm
      </span>
    );
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      {/* Warm Notebook Welcome Banner */}
      <section className="paper-card p-6 sm:p-8 bg-[#FFFFFF]">
        <div className="flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="space-y-3 text-center md:text-left max-w-2xl">
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full bg-[#EDF4EE] text-[#4A7C59] border border-[#C6DFCD]">
                <Sparkles className="w-3.5 h-3.5" />
                Xin chào {profile?.full_name || 'bạn'}
              </span>
              {myClass && (
                <span className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full bg-[#FDF0EC] text-[#B54C35] border border-[#F0CBC4]">
                  <School className="w-3.5 h-3.5" />
                  Lớp: {myClass.name} ({myClass.level})
                </span>
              )}
            </div>
            <h1 className="font-jp font-extrabold text-2xl sm:text-3xl text-[#2C3531] leading-snug">
              Học tiếng Nhật nhẹ nhàng như ghi chép vào sổ tay mỗi ngày 🍵
            </h1>
            <p className="text-sm sm:text-base text-[#6B726E] leading-relaxed">
              Hoàn thành bài tập lớp được giao trước, sau đó luyện thêm Flashcard &amp; Đề thi JLPT ở thư viện bên dưới nhé!
            </p>
          </div>
          <div className="shrink-0">
            <TrangSenseiIllustration className="w-28 h-28 sm:w-32 sm:h-32" />
          </div>
        </div>
      </section>

      {/* Student Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setActiveTab('practice')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold border transition-all cursor-pointer ${
            activeTab === 'practice'
              ? 'bg-[#4A7C59] text-white border-[#4A7C59] shadow-sm'
              : 'bg-white text-[#6B726E] border-[#E6E0D4] hover:border-[#4A7C59]/50 hover:text-[#2C3531]'
          }`}
        >
          <BookOpen className="w-4 h-4" />
          Bài tập &amp; Luyện thi
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('history')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold border transition-all cursor-pointer ${
            activeTab === 'history'
              ? 'bg-[#4A7C59] text-white border-[#4A7C59] shadow-sm'
              : 'bg-white text-[#6B726E] border-[#E6E0D4] hover:border-[#4A7C59]/50 hover:text-[#2C3531]'
          }`}
        >
          <History className="w-4 h-4" />
          Lịch sử điểm của em
          <span
            className={`px-2 py-0.5 rounded-full text-xs font-bold ${
              activeTab === 'history'
                ? 'bg-white/20 text-white'
                : 'bg-[#EDF4EE] text-[#4A7C59]'
            }`}
          >
            {submissions.length}
          </span>
        </button>
      </div>

      {/* ==================== TAB 1: PRACTICE ==================== */}
      {activeTab === 'practice' && (
        <div className="space-y-10">
          {/* PRIORITY SECTION: BÀI TẬP LỚP CỦA BẠN */}
          {profile?.class_id && (
            <section className="space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2 text-[#E07A5F] font-semibold text-xs uppercase tracking-wider mb-1">
                    <School className="w-4 h-4" />
                    Ưu tiên hoàn thành • {myClass ? myClass.name : 'Lớp của bạn'}
                  </div>
                  <h2 className="font-jp font-bold text-xl sm:text-2xl text-[#2C3531]">
                    Bài tập lớp của bạn ({classHomeworkItems.length})
                  </h2>
                </div>
              </div>

              {classHomeworkItems.length === 0 ? (
                <div className="paper-card p-6 text-center text-sm text-[#6B726E] bg-[#FFFDF9]">
                  Lớp của bạn hiện chưa có bài tập riêng mới nào. Bạn có thể luyện thêm ở Thư viện bên dưới nhé!
                </div>
              ) : (
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
                  {classHomeworkItems.map(({ kind, data }) => {
                    const isFlashcard = kind === 'flashcard';
                    const levelInfo =
                      JLPT_LEVELS[data.level] || JLPT_LEVELS.N5;
                    return (
                      <div
                        key={`${kind}-${data.id}`}
                        className="paper-card p-5 flex flex-col justify-between border-[#E07A5F]/40 bg-[#FFFDF9] hover:border-[#4A7C59] transition-colors"
                      >
                        <div>
                          <div className="flex flex-wrap items-center justify-between gap-1.5 mb-3">
                            <span
                              className={`inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-full border ${levelInfo.badgeBg} ${levelInfo.badgeText} ${levelInfo.border}`}
                            >
                              {isFlashcard ? 'Flashcard' : 'Đề thi'} {levelInfo.code}
                            </span>
                            {renderStatusBadge(kind, data.id)}
                          </div>

                          <h3 className="font-jp font-bold text-base sm:text-lg text-[#2C3531] mb-2 leading-snug">
                            {data.title}
                          </h3>

                          {data.dueDate && (
                            <div className="inline-flex items-center gap-1 text-xs font-semibold text-[#B54C35] bg-[#FDF0EC] px-2.5 py-1 rounded-lg border border-[#F0CBC4] mb-3">
                              <CalendarClock className="w-3.5 h-3.5" />
                              Hạn nộp: {formatDueDate(data.dueDate)}
                            </div>
                          )}
                        </div>

                        <div>
                          <div className="flex items-center justify-between text-xs text-[#6B726E] pb-3 mb-3 border-b border-[#EFEAE0]">
                            {isFlashcard ? (
                              <>
                                <span>{data.cards.length} thẻ từ vựng</span>
                                <span>4 chế độ luyện</span>
                              </>
                            ) : (
                              <>
                                <span>
                                  {data.questions?.length ||
                                    data.questionIds?.length ||
                                    0}{' '}
                                  câu hỏi
                                </span>
                                <span>{data.durationMinutes} phút</span>
                              </>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() =>
                              isFlashcard
                                ? onSelectFlashcard(data)
                                : onSelectExam(data)
                            }
                            className={`w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-white font-semibold text-sm shadow-xs transition-colors cursor-pointer ${
                              isFlashcard
                                ? 'bg-[#4A7C59] hover:bg-[#3B6448]'
                                : 'bg-[#E07A5F] hover:bg-[#C9654B]'
                            }`}
                          >
                            <span>
                              {isFlashcard ? 'Vào luyện tập' : 'Làm đề ngay'}
                            </span>
                            <ArrowRight className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          )}

          {/* SHARED LIBRARY SECTION: THƯ VIỆN LUYỆN TẬP THÊM */}
          <div className="space-y-8">
            <div className="border-t border-[#E6E0D4] pt-6">
              <div className="flex items-center gap-2 text-[#4A7C59] font-semibold text-xs uppercase tracking-wider mb-1">
                <Layers className="w-4 h-4" />
                Thư viện luyện tập thêm (Tài liệu chung)
              </div>
              <h2 className="font-jp font-bold text-xl sm:text-2xl text-[#2C3531]">
                Bộ thẻ Flashcard Từ vựng &amp; Kanji
              </h2>
            </div>

            {sharedDecks.length === 0 ? (
              <div className="paper-card p-8 text-center">
                <div className="flex justify-center mb-3">
                  <ManekiNekoIllustration className="w-20 h-20" />
                </div>
                <p className="font-jp font-bold text-[#2C3531] mb-1">
                  Hiện chưa có bộ Flashcard chung nào
                </p>
                <p className="text-sm text-[#6B726E]">
                  Trang Sensei đang chuẩn bị thêm bài mới. Em quay lại sau nhé!
                </p>
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
                {sharedDecks.map((deck) => {
                  const levelInfo = JLPT_LEVELS[deck.level] || JLPT_LEVELS.N5;
                  return (
                    <div
                      key={deck.id}
                      className="paper-card p-5 flex flex-col justify-between hover:border-[#4A7C59]/60 transition-colors"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-3">
                          <span
                            className={`inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-0.5 rounded-full border ${levelInfo.badgeBg} ${levelInfo.badgeText} ${levelInfo.border}`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${levelInfo.dot}`}
                            />
                            {levelInfo.code}
                          </span>
                          <div className="flex items-center gap-1.5">
                            {renderStatusBadge('flashcard', deck.id)}
                            <button
                              type="button"
                              onClick={() => onCopyLink('flashcard', deck.id)}
                              className="p-1 rounded-lg text-[#6B726E] hover:text-[#4A7C59] hover:bg-[#FAF7F2] cursor-pointer"
                              title="Copy link bài tập này"
                            >
                              <Link2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <h3 className="font-jp font-bold text-lg text-[#2C3531] mb-1.5">
                          {deck.title}
                        </h3>
                        <p className="text-xs sm:text-sm text-[#6B726E] leading-relaxed mb-4">
                          {deck.description ||
                            'Bộ thẻ từ vựng luyện tập theo chuẩn JLPT.'}
                        </p>
                      </div>

                      <div>
                        <div className="flex items-center justify-between text-xs text-[#6B726E] pb-3 mb-3 border-b border-[#EFEAE0]">
                          <span className="inline-flex items-center gap-1">
                            <BookOpen className="w-3.5 h-3.5 text-[#4A7C59]" />
                            {deck.cards.length} thẻ từ vựng
                          </span>
                          <span>Lật thẻ • Quiz • Ghép cặp</span>
                        </div>

                        <button
                          type="button"
                          onClick={() => onSelectFlashcard(deck)}
                          className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#4A7C59] hover:bg-[#3B6448] text-white font-semibold text-sm shadow-xs transition-colors cursor-pointer"
                        >
                          <span>Vào luyện tập</span>
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Shared JLPT Exam Library N5 - N1 */}
            <section className="space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-[#E07A5F] font-semibold text-xs uppercase tracking-wider mb-1">
                    <ClipboardList className="w-4 h-4" />
                    Chấm điểm tức thì &amp; Giải thích chi tiết
                  </div>
                  <h2 className="font-jp font-bold text-xl sm:text-2xl text-[#2C3531]">
                    Thư viện Đề thi JLPT (N5 – N1)
                  </h2>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSelectedLevel('ALL')}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                      selectedLevel === 'ALL'
                        ? 'bg-[#2C3531] text-white border-[#2C3531]'
                        : 'bg-white text-[#6B726E] border-[#E6E0D4] hover:border-[#2C3531]/40'
                    }`}
                  >
                    Tất cả ({sharedExams.length})
                  </button>
                  {LEVEL_LIST.map((lvl) => {
                    const info = JLPT_LEVELS[lvl];
                    const isSelected = selectedLevel === lvl;
                    return (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setSelectedLevel(lvl)}
                        className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                          isSelected
                            ? `${info.badgeBg} ${info.badgeText} ${info.border} ring-2 ring-offset-1 ring-[#4A7C59]/30`
                            : `bg-white ${info.badgeText} border-[#E6E0D4] hover:${info.badgeBg}`
                        }`}
                      >
                        {lvl}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-5 gap-2 sm:gap-3">
                {LEVEL_LIST.map((lvl) => {
                  const info = JLPT_LEVELS[lvl];
                  const count = sharedExams.filter((e) => e.level === lvl).length;
                  const isActive = selectedLevel === lvl;
                  return (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setSelectedLevel(isActive ? 'ALL' : lvl)}
                      className={`p-2.5 sm:p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${info.cardBg} ${info.border} ${
                        isActive
                          ? 'ring-2 ring-[#4A7C59]/40 shadow-sm'
                          : 'hover:shadow-xs'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-0.5">
                        <span
                          className={`font-jp font-extrabold text-base sm:text-lg ${info.badgeText}`}
                        >
                          {lvl}
                        </span>
                        <span className={`w-2 h-2 rounded-full ${info.dot}`} />
                      </div>
                      <div className="text-[11px] sm:text-xs text-[#6B726E] truncate">
                        {count} đề thi
                      </div>
                    </button>
                  );
                })}
              </div>

              {filteredSharedExams.length === 0 ? (
                <div className="paper-card p-8 text-center text-sm text-[#6B726E]">
                  Chưa có đề thi chung nào cho cấp độ này.
                </div>
              ) : (
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
                  {filteredSharedExams.map((exam) => {
                    const levelInfo = JLPT_LEVELS[exam.level] || JLPT_LEVELS.N5;
                    return (
                      <div
                        key={exam.id}
                        className="paper-card p-5 flex flex-col justify-between hover:border-[#E07A5F]/60 transition-colors"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-3">
                            <span
                              className={`inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-0.5 rounded-full border ${levelInfo.badgeBg} ${levelInfo.badgeText} ${levelInfo.border}`}
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${levelInfo.dot}`}
                              />
                              JLPT {levelInfo.code}
                            </span>
                            <div className="flex items-center gap-1.5">
                              {renderStatusBadge('exam', exam.id)}
                              <button
                                type="button"
                                onClick={() => onCopyLink('exam', exam.id)}
                                className="p-1 rounded-lg text-[#6B726E] hover:text-[#E07A5F] hover:bg-[#FAF7F2] cursor-pointer"
                                title="Copy link đề thi này"
                              >
                                <Link2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>

                          <h3 className="font-jp font-bold text-base sm:text-lg text-[#2C3531] mb-3 leading-snug">
                            {exam.title}
                          </h3>
                        </div>

                        <div>
                          <div className="flex items-center justify-between text-xs text-[#6B726E] pb-3 mb-3 border-b border-[#EFEAE0]">
                            <span className="inline-flex items-center gap-1">
                              <ClipboardList className="w-3.5 h-3.5 text-[#E07A5F]" />
                              {exam.questions?.length ||
                                exam.questionIds?.length ||
                                0}{' '}
                              câu hỏi
                            </span>
                            <span className="inline-flex items-center gap-1">
                              <Clock className="w-3.5 h-3.5 text-[#4A7C59]" />
                              {exam.durationMinutes} phút
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={() => onSelectExam(exam)}
                            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#E07A5F] hover:bg-[#C9654B] text-white font-semibold text-sm shadow-xs transition-colors cursor-pointer"
                          >
                            <span>Làm đề ngay</span>
                            <ArrowRight className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        </div>
      )}

      {/* ==================== TAB 2: PERSONAL SCORE HISTORY ==================== */}
      {activeTab === 'history' && (
        <div className="space-y-5">
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="paper-card p-5 flex items-center justify-between">
              <div>
                <div className="text-xs font-semibold text-[#6B726E] uppercase tracking-wider mb-1">
                  Số bài đã hoàn thành
                </div>
                <div className="font-jp font-extrabold text-3xl text-[#2C3531]">
                  {personalStats.totalDone}
                </div>
              </div>
              <div className="w-11 h-11 rounded-xl bg-[#EDF4EE] text-[#4A7C59] flex items-center justify-center">
                <BookOpen className="w-5 h-5" />
              </div>
            </div>

            <div className="paper-card p-5 flex items-center justify-between">
              <div>
                <div className="text-xs font-semibold text-[#6B726E] uppercase tracking-wider mb-1">
                  Điểm trung bình của em
                </div>
                <div className="font-jp font-extrabold text-3xl text-[#4A7C59]">
                  {personalStats.avgScore}
                  <span className="text-base font-semibold text-[#6B726E]">
                    /100
                  </span>
                </div>
              </div>
              <div className="w-11 h-11 rounded-xl bg-[#FDF0EC] text-[#E07A5F] flex items-center justify-center">
                <Award className="w-5 h-5" />
              </div>
            </div>
          </div>

          <div className="paper-card overflow-hidden">
            <div className="p-5 border-b border-[#E6E0D4]">
              <h2 className="font-jp font-bold text-lg text-[#2C3531]">
                Bảng điểm chi tiết của {profile?.full_name}
              </h2>
            </div>

            {submissions.length === 0 ? (
              <div className="p-10 text-center">
                <div className="flex justify-center mb-3">
                  <ManekiNekoIllustration className="w-20 h-20" />
                </div>
                <p className="font-jp font-bold text-[#2C3531] mb-1">
                  Em chưa có bài làm nào được lưu
                </p>
                <p className="text-sm text-[#6B726E] mb-4">
                  Hãy chọn một bộ Flashcard hoặc đề thi JLPT để bắt đầu ghi điểm nhé!
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('practice')}
                  className="px-4 py-2 rounded-xl bg-[#4A7C59] hover:bg-[#3B6448] text-white text-sm font-semibold cursor-pointer"
                >
                  Đi làm bài ngay
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#FAF7F2] border-b border-[#E6E0D4] text-xs font-bold text-[#6B726E] uppercase">
                      <th className="py-3 px-4">Bài tập</th>
                      <th className="py-3 px-4">Hình thức</th>
                      <th className="py-3 px-4">Kết quả</th>
                      <th className="py-3 px-4">Thời gian làm</th>
                      <th className="py-3 px-4">Ngày nộp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFEAE0] text-sm">
                    {submissions.map((item) => (
                      <tr key={item.id} className="hover:bg-[#FAF7F2]/60">
                        <td className="py-3.5 px-4 font-semibold text-[#2C3531]">
                          {item.assignmentTitle}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-[#6B726E]">
                          {item.mode ||
                            (item.assignmentType === 'flashcard'
                              ? 'Flashcard'
                              : 'Đề thi JLPT')}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span className="font-jp font-bold text-[#4A7C59] mr-1.5">
                            {item.score ?? 0}/100
                          </span>
                          <span className="text-xs text-[#6B726E]">
                            ({item.correctCount}/{item.totalCount})
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-xs text-[#6B726E] whitespace-nowrap">
                          {formatDuration(item.durationSeconds)}
                        </td>
                        <td className="py-3.5 px-4 text-xs text-[#6B726E] whitespace-nowrap">
                          {item.submittedAt}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
