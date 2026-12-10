import { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Award,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  ClipboardList,
  Clock,
  History,
  School,
  Sparkles,
} from 'lucide-react';
import { JLPT_LEVELS } from '../data/mockData';
import {
  formatDuration,
  formatShortDueDate,
  isPastDue,
} from '../utils/storage';
import { ManekiNekoIllustration, TrangSenseiIllustration } from './Illustrations';

function isSubmissionLate(sub, dueDate) {
  if (!dueDate || !sub?.submittedAtRaw) return false;
  const subMs = new Date(sub.submittedAtRaw).getTime();
  const dueMs = new Date(dueDate).getTime();
  if (Number.isNaN(subMs) || Number.isNaN(dueMs)) return false;
  return subMs > dueMs;
}

export function StudentView({
  profile,
  classes = [],
  decks = [],
  exams = [],
  submissions = [],
  onSelectFlashcard,
  onSelectExam,
}) {
  const [activeTab, setActiveTab] = useState('assignments');
  const [nowMs] = useState(() => Date.now());

  const studentClassId = profile?.class_id || null;

  const myClass = useMemo(
    () =>
      studentClassId
        ? classes.find((c) => c.id === studentClassId) || null
        : null,
    [classes, studentClassId]
  );

  // Ghi nhận bài đã làm (ưu tiên điểm cao nhất + kiểm tra xem đã từng nộp đúng hạn chưa)
  const completionMap = useMemo(() => {
    const map = {};
    submissions.forEach((s) => {
      const key = `${s.assignmentType}:${s.assignmentId}`;
      const existing = map[key];
      if (!existing) {
        map[key] = {
          bestScore: s.score ?? 0,
          latestSub: s,
          earliestSub: s,
        };
      } else {
        if ((s.score ?? 0) > existing.bestScore) {
          existing.bestScore = s.score ?? 0;
        }
        const sTime = s.submittedAtRaw ? new Date(s.submittedAtRaw).getTime() : 0;
        const earliestTime = existing.earliestSub?.submittedAtRaw
          ? new Date(existing.earliestSub.submittedAtRaw).getTime()
          : Number.MAX_SAFE_INTEGER;
        if (sTime > 0 && sTime < earliestTime) {
          existing.earliestSub = s;
        }
      }
    });
    return map;
  }, [submissions]);

  // Chỉ lấy đúng các bài thuộc lớp của học viên và chia 2 nhóm: Cần hoàn thành & Đã hoàn thành
  const { pendingItems, completedItems, overdueCount } = useMemo(() => {
    if (!studentClassId) {
      return { pendingItems: [], completedItems: [], overdueCount: 0 };
    }

    const classDecks = decks.filter((d) => d.classId === studentClassId);
    const classExams = exams.filter((e) => e.classId === studentClassId);

    const allClassItems = [
      ...classDecks.map((d) => ({ kind: 'flashcard', data: d })),
      ...classExams.map((e) => ({ kind: 'exam', data: e })),
    ];

    const pending = [];
    const completed = [];

    allClassItems.forEach((item) => {
      const key = `${item.kind}:${item.data.id}`;
      const record = completionMap[key];
      if (record) {
        const wasLate = isSubmissionLate(record.earliestSub, item.data.dueDate);
        completed.push({ ...item, record, wasLate });
      } else {
        const overdue = isPastDue(item.data.dueDate, nowMs);
        const dueMs = item.data.dueDate
          ? new Date(item.data.dueDate).getTime()
          : Number.MAX_SAFE_INTEGER;
        pending.push({ ...item, overdue, dueMs });
      }
    });

    // Sắp xếp nhóm Chưa làm: Quá hạn lên đầu -> Sắp đến hạn (dueMs nhỏ trước) -> Không hạn nộp
    pending.sort((a, b) => {
      if (a.overdue !== b.overdue) return a.overdue ? -1 : 1;
      if (a.dueMs !== b.dueMs) return a.dueMs - b.dueMs;
      return 0;
    });

    return {
      pendingItems: pending,
      completedItems: completed,
      overdueCount: pending.filter((p) => p.overdue).length,
    };
  }, [studentClassId, decks, exams, completionMap, nowMs]);

  const personalStats = useMemo(() => {
    const scored = submissions.filter((s) => s.score !== null);
    const avgScore =
      scored.length > 0
        ? Math.round(
            scored.reduce((sum, s) => sum + (s.score || 0), 0) / scored.length
          )
        : 0;
    return {
      totalDone: submissions.length,
      avgScore,
    };
  }, [submissions]);

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      {/* Header Banner: Lớp hiện tại của học viên */}
      <section className="paper-card p-6 sm:p-7 bg-[#FFFFFF]">
        <div className="flex flex-col md:flex-row items-center justify-between gap-5">
          <div className="space-y-2.5 text-center md:text-left max-w-2xl">
            <div className="flex flex-wrap items-center justify-center md:justify-start gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full bg-[#EDF4EE] text-[#4A7C59] border border-[#C6DFCD]">
                <Sparkles className="w-3.5 h-3.5" />
                Xin chào, {profile?.full_name || 'bạn'}
              </span>
              {myClass && (
                <span className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1 rounded-full bg-[#FDF0EC] text-[#B54C35] border border-[#F0CBC4]">
                  <School className="w-3.5 h-3.5" />
                  Lớp của bạn: {myClass.name} • Cấp độ {myClass.level}
                </span>
              )}
            </div>

            <h1 className="font-jp font-extrabold text-2xl sm:text-3xl text-[#2C3531] leading-snug">
              {myClass
                ? `Lớp ${myClass.name} — Cấp độ ${myClass.level}`
                : 'Lớp tiếng Nhật Trang Sensei'}
            </h1>
            {myClass?.description && (
              <p className="text-sm text-[#6B726E]">{myClass.description}</p>
            )}
          </div>
          <div className="shrink-0">
            <TrangSenseiIllustration className="w-24 h-24 sm:w-28 sm:h-28" />
          </div>
        </div>

        {/* Thẻ tóm tắt nhỏ số bài chưa làm */}
        {studentClassId && (
          <div
            className={`mt-5 p-3.5 sm:p-4 rounded-xl border flex flex-wrap items-center justify-between gap-3 ${
              overdueCount > 0
                ? 'bg-[#FDF0EC] border-[#F0CBC4] text-[#B54C35]'
                : pendingItems.length > 0
                ? 'bg-[#FFF8F1] border-[#F2D5BC] text-[#A85926]'
                : 'bg-[#EDF4EE] border-[#C6DFCD] text-[#356244]'
            }`}
          >
            <div className="flex items-center gap-2.5 text-sm font-semibold">
              {overdueCount > 0 ? (
                <AlertCircle className="w-5 h-5 shrink-0 text-[#D95D43]" />
              ) : pendingItems.length > 0 ? (
                <Clock className="w-5 h-5 shrink-0 text-[#E07A5F]" />
              ) : (
                <CheckCircle2 className="w-5 h-5 shrink-0 text-[#4A7C59]" />
              )}
              <span>
                {pendingItems.length > 0 ? (
                  <>
                    Bạn còn <strong>{pendingItems.length}</strong> bài tập/Flashcard chưa làm
                    {overdueCount > 0 && (
                      <span className="ml-1.5 font-bold text-[#C9442A]">
                        (trong đó {overdueCount} bài đã quá hạn)
                      </span>
                    )}
                  </>
                ) : (
                  'Tuyệt vời! Bạn đã hoàn thành tất cả bài tập của lớp rồi 🎉'
                )}
              </span>
            </div>
            <span className="text-xs font-bold opacity-85">
              Đã xong: {completedItems.length}/{pendingItems.length + completedItems.length} bài
            </span>
          </div>
        )}
      </section>

      {/* Tabs: Bài tập lớp / Lịch sử điểm */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setActiveTab('assignments')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold border transition-all cursor-pointer ${
            activeTab === 'assignments'
              ? 'bg-[#4A7C59] text-white border-[#4A7C59] shadow-sm'
              : 'bg-white text-[#6B726E] border-[#E6E0D4] hover:border-[#4A7C59]/50 hover:text-[#2C3531]'
          }`}
        >
          <BookOpen className="w-4 h-4" />
          Bài tập lớp của bạn
          {pendingItems.length > 0 && (
            <span
              className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                activeTab === 'assignments'
                  ? 'bg-[#E07A5F] text-white'
                  : 'bg-[#FDF0EC] text-[#B54C35]'
              }`}
            >
              {pendingItems.length} chưa làm
            </span>
          )}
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

      {/* ==================== TAB 1: BÀI TẬP LỚP CỦA BẠN ==================== */}
      {activeTab === 'assignments' && (
        <>
          {!studentClassId ? (
            <div className="paper-card p-8 sm:p-10 text-center max-w-xl mx-auto">
              <div className="flex justify-center mb-3">
                <ManekiNekoIllustration className="w-24 h-24" />
              </div>
              <h2 className="font-jp font-bold text-xl text-[#2C3531] mb-2">
                Chưa được xếp lớp học
              </h2>
              <p className="text-sm sm:text-base text-[#6B726E] leading-relaxed">
                Tài khoản của bạn chưa được xếp lớp. Vui lòng nhắn cô Trang Sensei để được thêm vào lớp học.
              </p>
            </div>
          ) : pendingItems.length === 0 && completedItems.length === 0 ? (
            <div className="paper-card p-10 text-center">
              <div className="flex justify-center mb-3">
                <ManekiNekoIllustration className="w-24 h-24" />
              </div>
              <h2 className="font-jp font-bold text-lg text-[#2C3531] mb-1">
                Lớp của bạn hiện chưa có bài tập nào được giao
              </h2>
              <p className="text-sm text-[#6B726E]">
                Khi cô Trang giao Flashcard hoặc Đề thi mới cho lớp, bài sẽ xuất hiện ngay tại đây nhé!
              </p>
            </div>
          ) : (
            <div className="space-y-8">
              {/* NHÓM 1: CẦN HOÀN THÀNH (CHƯA LÀM) */}
              <section className="space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#E07A5F]" />
                    <h2 className="font-jp font-bold text-lg sm:text-xl text-[#2C3531]">
                      Cần hoàn thành ({pendingItems.length})
                    </h2>
                  </div>
                </div>

                {pendingItems.length === 0 ? (
                  <div className="paper-card p-6 text-center text-sm text-[#356244] bg-[#EDF4EE]/50 border-[#C6DFCD]">
                    Bạn không còn bài tập nào chưa làm. Cứ giữ vững phong độ nhé! 🌸
                  </div>
                ) : (
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {pendingItems.map(({ kind, data, overdue }) => {
                      const isFlashcard = kind === 'flashcard';
                      const lvl = JLPT_LEVELS[data.level] || JLPT_LEVELS.N5;
                      return (
                        <div
                          key={`${kind}-${data.id}`}
                          className={`paper-card p-5 flex flex-col justify-between transition-colors ${
                            overdue
                              ? 'border-[#D95D43]/70 bg-[#FFF8F6]'
                              : 'border-[#E6E0D4] bg-white hover:border-[#E07A5F]'
                          }`}
                        >
                          <div>
                            <div className="flex flex-wrap items-center justify-between gap-1.5 mb-3">
                              <span
                                className={`inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-full border ${lvl.badgeBg} ${lvl.badgeText} ${lvl.border}`}
                              >
                                {isFlashcard ? 'Flashcard' : 'Đề thi'} {lvl.code}
                              </span>

                              {overdue ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#D95D43] text-white">
                                  <AlertCircle className="w-3 h-3" />
                                  Quá hạn — Chưa làm
                                </span>
                              ) : data.dueDate ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#FDF0EC] text-[#C9654B] border border-[#E07A5F]/50">
                                  <CalendarClock className="w-3 h-3" />
                                  Hạn nộp: {formatShortDueDate(data.dueDate)}
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#FDF1E6] text-[#A85926] border border-[#F2D5BC]">
                                  <Clock className="w-3 h-3" />
                                  Chưa làm
                                </span>
                              )}
                            </div>

                            <h3 className="font-jp font-bold text-base sm:text-lg text-[#2C3531] mb-2 leading-snug">
                              {data.title}
                            </h3>

                            {overdue && data.dueDate && (
                              <p className="text-xs text-[#B54C35] font-medium mb-3">
                                Hạn cũ: {formatShortDueDate(data.dueDate)} (Vẫn có thể làm bù)
                              </p>
                            )}
                          </div>

                          <div>
                            <div className="flex items-center justify-between text-xs text-[#6B726E] pb-3 mb-3 border-b border-[#EFEAE0]">
                              {isFlashcard ? (
                                <>
                                  <span className="inline-flex items-center gap-1">
                                    <BookOpen className="w-3.5 h-3.5 text-[#4A7C59]" />
                                    {data.cards.length} thẻ từ vựng
                                  </span>
                                  <span>4 chế độ luyện</span>
                                </>
                              ) : (
                                <>
                                  <span className="inline-flex items-center gap-1">
                                    <ClipboardList className="w-3.5 h-3.5 text-[#E07A5F]" />
                                    {data.questions?.length ||
                                      data.questionIds?.length ||
                                      0}{' '}
                                    câu hỏi
                                  </span>
                                  <span className="inline-flex items-center gap-1">
                                    <Clock className="w-3.5 h-3.5 text-[#4A7C59]" />
                                    {data.durationMinutes} phút
                                  </span>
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
                                overdue
                                  ? 'bg-[#D95D43] hover:bg-[#B84932]'
                                  : isFlashcard
                                  ? 'bg-[#4A7C59] hover:bg-[#3B6448]'
                                  : 'bg-[#E07A5F] hover:bg-[#C9654B]'
                              }`}
                            >
                              <span>
                                {overdue
                                  ? 'Làm bù ngay'
                                  : isFlashcard
                                  ? 'Vào luyện tập'
                                  : 'Làm đề ngay'}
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

              {/* NHÓM 2: ĐÃ HOÀN THÀNH */}
              {completedItems.length > 0 && (
                <section className="space-y-4 pt-2 border-t border-[#E6E0D4]">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#4A7C59]" />
                    <h2 className="font-jp font-bold text-lg sm:text-xl text-[#2C3531]">
                      Đã hoàn thành ({completedItems.length})
                    </h2>
                  </div>

                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {completedItems.map(({ kind, data, record, wasLate }) => {
                      const isFlashcard = kind === 'flashcard';
                      const lvl = JLPT_LEVELS[data.level] || JLPT_LEVELS.N5;
                      return (
                        <div
                          key={`${kind}-${data.id}`}
                          className="paper-card p-5 flex flex-col justify-between bg-[#FCFDFB] border-[#C6DFCD]"
                        >
                          <div>
                            <div className="flex flex-wrap items-center justify-between gap-1.5 mb-3">
                              <span
                                className={`inline-flex items-center gap-1 text-xs font-bold px-2.5 py-0.5 rounded-full border ${lvl.badgeBg} ${lvl.badgeText} ${lvl.border}`}
                              >
                                {isFlashcard ? 'Flashcard' : 'Đề thi'} {lvl.code}
                              </span>

                              <div className="flex items-center gap-1">
                                <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#4A7C59] text-white">
                                  <CheckCircle2 className="w-3 h-3" />
                                  {record.bestScore}/100
                                </span>
                                {wasLate && (
                                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#FDF0EC] text-[#B54C35] border border-[#F0CBC4]">
                                    Nộp muộn
                                  </span>
                                )}
                              </div>
                            </div>

                            <h3 className="font-jp font-bold text-base text-[#2C3531] mb-2 leading-snug">
                              {data.title}
                            </h3>
                            <p className="text-xs text-[#6B726E] mb-3">
                              Nộp gần nhất: {record.latestSub.submittedAt}
                            </p>
                          </div>

                          <button
                            type="button"
                            onClick={() =>
                              isFlashcard
                                ? onSelectFlashcard(data)
                                : onSelectExam(data)
                            }
                            className="w-full flex items-center justify-center gap-1.5 py-2 px-4 rounded-xl bg-[#EDF4EE] hover:bg-[#DCECE0] text-[#356244] border border-[#C6DFCD] font-semibold text-xs sm:text-sm transition-colors cursor-pointer"
                          >
                            <span>Luyện lại để nâng điểm</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}
            </div>
          )}
        </>
      )}

      {/* ==================== TAB 2: LỊCH SỬ ĐIỂM CỦA EM ==================== */}
      {activeTab === 'history' && (
        <div className="space-y-5">
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="paper-card p-5 flex items-center justify-between">
              <div>
                <div className="text-xs font-semibold text-[#6B726E] uppercase tracking-wider mb-1">
                  Số lượt bài đã hoàn thành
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
                  Hãy hoàn thành bài tập lớp được giao để bắt đầu ghi điểm nhé!
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab('assignments')}
                  className="px-4 py-2 rounded-xl bg-[#4A7C59] hover:bg-[#3B6448] text-white text-sm font-semibold cursor-pointer"
                >
                  Xem bài tập lớp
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
