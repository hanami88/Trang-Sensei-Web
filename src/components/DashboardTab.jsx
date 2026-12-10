import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  CalendarDays,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Copy,
  Database,
  Eye,
  FileSpreadsheet,
  Link2,
  Loader2,
  MessageSquareShare,
  Users,
  Volume2,
  X,
  XCircle,
} from 'lucide-react';
import { JLPT_LEVELS } from '../data/mockData';
import { JLPT_LEVEL_LIST } from '../data/questionMeta';
import { exportMonthlySummaryXlsx } from '../utils/monthlyExcel';
import {
  buildReminderZaloMessage,
  buildZaloMessage,
  copyTextToClipboard,
  formatDuration,
  formatShortDueDate,
  isPastDue,
  speakJapanese,
} from '../utils/storage';
import { QuestionText } from './QuestionText';

function getCurrentMonthString() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function getRecordMonth(record) {
  if (record.submittedAtRaw) {
    const d = new Date(record.submittedAtRaw);
    if (!Number.isNaN(d.getTime())) {
      return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    }
  }
  if (typeof record.submittedAt === 'string' && record.submittedAt.length >= 7) {
    return record.submittedAt.slice(0, 7);
  }
  return '';
}

export function DashboardTab({
  classes = [],
  decks = [],
  exams = [],
  results = [],
  students = [],
  isLibraryEmpty,
  seeding,
  onSeedClick,
  onCopyLink,
  onCopyZalo,
  onShowToast,
}) {
  const [subView, setSubView] = useState('daily'); // 'daily' | 'monthly'

  // --- Map studentId -> student profile & classId -> class info ---
  const studentMap = useMemo(() => {
    const m = {};
    students.forEach((s) => {
      m[s.id] = s;
    });
    return m;
  }, [students]);

  const classMap = useMemo(() => {
    const m = {};
    classes.forEach((c) => {
      m[c.id] = c;
    });
    return m;
  }, [classes]);

  const allAssignments = useMemo(
    () => [
      ...decks.map((d) => ({
        key: `flashcard:${d.id}`,
        type: 'flashcard',
        id: d.id,
        title: d.title,
        level: d.level,
        classId: d.classId || null,
        dueDate: d.dueDate || null,
      })),
      ...exams.map((e) => ({
        key: `exam:${e.id}`,
        type: 'exam',
        id: e.id,
        title: e.title,
        level: e.level,
        classId: e.classId || null,
        dueDate: e.dueDate || null,
      })),
    ],
    [decks, exams]
  );

  // --- Zalo quick share selector ---
  const [selectedZaloKey, setSelectedZaloKey] = useState('');
  const selectedZaloItem =
    allAssignments.find((a) => a.key === selectedZaloKey) || allAssignments[0];

  // --- Missing Homework Tracker State ---
  const [trackerClassId, setTrackerClassId] = useState('');
  const activeTrackerClassId =
    trackerClassId || classes.find((c) => c.isActive)?.id || classes[0]?.id || '';

  const trackerAssignments = useMemo(() => {
    if (!activeTrackerClassId) return allAssignments;
    // Ưu tiên bài giao riêng cho lớp lên đầu, sau đó là bài chung
    const forClass = allAssignments.filter(
      (a) => a.classId === activeTrackerClassId
    );
    const shared = allAssignments.filter((a) => !a.classId);
    return [...forClass, ...shared];
  }, [allAssignments, activeTrackerClassId]);

  const [trackerAssignmentKey, setTrackerAssignmentKey] = useState('');
  const [nowMs] = useState(() => Date.now());
  const activeTrackerAssignment =
    trackerAssignments.find((a) => a.key === trackerAssignmentKey) ||
    trackerAssignments[0];

  const trackerStatus = useMemo(() => {
    if (!activeTrackerClassId || !activeTrackerAssignment) {
      return { done: [], missing: [], total: 0, isOverdue: false };
    }
    const classStudents = students.filter(
      (s) => s.class_id === activeTrackerClassId && s.is_active !== false
    );
    const relevantSubs = results.filter(
      (r) =>
        r.assignmentType === activeTrackerAssignment.type &&
        String(r.assignmentId) === String(activeTrackerAssignment.id)
    );

    const dueMs = activeTrackerAssignment.dueDate
      ? new Date(activeTrackerAssignment.dueDate).getTime()
      : null;
    const isOverdue = isPastDue(activeTrackerAssignment.dueDate, nowMs);

    const done = [];
    const missing = [];
    classStudents.forEach((st) => {
      const studentSubs = relevantSubs.filter((r) => r.studentId === st.id);
      if (studentSubs.length > 0) {
        // Lấy bài nộp mới nhất để xem điểm/chi tiết, kiểm tra nộp đúng hạn dựa theo lần nộp sớm nhất
        const latest = studentSubs[0];
        const earliest = studentSubs.reduce((min, cur) => {
          const tCur = cur.submittedAtRaw
            ? new Date(cur.submittedAtRaw).getTime()
            : Number.MAX_SAFE_INTEGER;
          const tMin = min.submittedAtRaw
            ? new Date(min.submittedAtRaw).getTime()
            : Number.MAX_SAFE_INTEGER;
          return tCur < tMin ? cur : min;
        }, studentSubs[0]);

        let timingStatus = null; // 'on_time' | 'late' | null
        if (dueMs && !Number.isNaN(dueMs) && earliest.submittedAtRaw) {
          const subMs = new Date(earliest.submittedAtRaw).getTime();
          if (!Number.isNaN(subMs)) {
            timingStatus = subMs > dueMs ? 'late' : 'on_time';
          }
        }

        done.push({
          student: st,
          score: latest.score,
          submittedAt: latest.submittedAt,
          submission: latest,
          timingStatus,
        });
      } else {
        missing.push(st);
      }
    });

    return { done, missing, total: classStudents.length, isOverdue };
  }, [activeTrackerClassId, activeTrackerAssignment, students, results, nowMs]);

  const handleCopyReminderZalo = async () => {
    if (!activeTrackerAssignment || trackerStatus.missing.length === 0) return;
    const cls = classMap[activeTrackerClassId];
    const msg = buildReminderZaloMessage({
      className: cls?.name || 'mình',
      assignmentTitle: activeTrackerAssignment.title,
      assignmentType: activeTrackerAssignment.type,
      assignmentId: activeTrackerAssignment.id,
      missingNames: trackerStatus.missing.map((s) => s.full_name),
      dueDate: activeTrackerAssignment.dueDate,
    });
    await copyTextToClipboard(msg);
    onShowToast?.('Đã copy danh sách nhắc bài để dán vào nhóm Zalo lớp!');
  };

  // --- Results Table Filters & Detail Modal ---
  const [resFilterClass, setResFilterClass] = useState('ALL');
  const [resFilterType, setResFilterType] = useState('ALL');
  const [resFilterMonth, setResFilterMonth] = useState('ALL');
  const [selectedSubmission, setSelectedSubmission] = useState(null);

  const availableMonths = useMemo(() => {
    const set = new Set([getCurrentMonthString()]);
    results.forEach((r) => {
      const m = getRecordMonth(r);
      if (m) set.add(m);
    });
    return Array.from(set).sort().reverse();
  }, [results]);

  const filteredResults = useMemo(() => {
    return results.filter((r) => {
      if (resFilterType !== 'ALL' && r.assignmentType !== resFilterType) {
        return false;
      }
      if (resFilterMonth !== 'ALL' && getRecordMonth(r) !== resFilterMonth) {
        return false;
      }
      if (resFilterClass !== 'ALL') {
        const st = r.studentId ? studentMap[r.studentId] : null;
        if (!st || st.class_id !== resFilterClass) return false;
      }
      return true;
    });
  }, [results, resFilterType, resFilterMonth, resFilterClass, studentMap]);

  // --- Top Wrong Words Filters (N5-N1 + Class) ---
  const [wrongLevelFilter, setWrongLevelFilter] = useState('ALL');
  const [wrongClassFilter, setWrongClassFilter] = useState('ALL');

  const topWrongWords = useMemo(() => {
    const counter = {};
    results.forEach((r) => {
      if (wrongClassFilter !== 'ALL') {
        const st = r.studentId ? studentMap[r.studentId] : null;
        if (!st || st.class_id !== wrongClassFilter) return;
      }
      (r.wrongWords || []).forEach((w) => {
        const wLevel = w.level || r.level || 'N5';
        if (wrongLevelFilter !== 'ALL' && wLevel !== wrongLevelFilter) return;
        const key = `${w.kanji}|${w.hiragana}`;
        if (!counter[key]) {
          counter[key] = { ...w, level: wLevel, count: 0 };
        }
        counter[key].count += 1;
      });
    });

    return Object.values(counter)
      .sort((a, b) => b.count - a.count)
      .slice(0, 8);
  }, [results, wrongLevelFilter, wrongClassFilter, studentMap]);

  // --- Overall Stats ---
  const overviewStats = useMemo(() => {
    const totalAssignments = decks.length + exams.length;
    const completed = results.filter((r) => r.score !== null);
    const avgScore =
      completed.length > 0
        ? Math.round(
            completed.reduce((sum, r) => sum + (r.score || 0), 0) /
              completed.length
          )
        : 0;
    const activeStudentCount = students.filter((s) => s.is_active !== false).length;
    return {
      totalAssignments,
      completedCount: results.length,
      avgScore,
      activeStudentCount,
    };
  }, [decks.length, exams.length, results, students]);

  // --- Monthly Summary State & Computation ---
  const [summaryMonth, setSummaryMonth] = useState(() =>
    getCurrentMonthString()
  );
  const [summaryClassId, setSummaryClassId] = useState('ALL');

  const monthlyData = useMemo(() => {
    const targetStudents = students.filter((s) => {
      if (s.is_active === false) return false;
      if (summaryClassId === 'ALL') return true;
      return s.class_id === summaryClassId;
    });

    const targetAssignments = allAssignments.filter((a) => {
      if (summaryClassId === 'ALL') return true;
      return a.classId === summaryClassId;
    });

    const monthSubs = results.filter((r) => {
      if (getRecordMonth(r) !== summaryMonth) return false;
      if (summaryClassId !== 'ALL') {
        const st = r.studentId ? studentMap[r.studentId] : null;
        if (!st || st.class_id !== summaryClassId) return false;
      }
      return true;
    });

    const rows = targetStudents.map((st) => {
      const mySubs = monthSubs.filter((r) => r.studentId === st.id);
      const uniqueDoneKeys = new Set(
        mySubs.map((r) => `${r.assignmentType}:${r.assignmentId}`)
      );
      const scored = mySubs.filter((r) => r.score !== null);
      const avgScore =
        scored.length > 0
          ? Math.round(
              scored.reduce((s, r) => s + (r.score || 0), 0) / scored.length
            )
          : null;

      const totalAssigned =
        summaryClassId === 'ALL'
          ? allAssignments.filter(
              (a) => a.classId && a.classId === st.class_id
            ).length
          : targetAssignments.length;

      const doneAssignments = uniqueDoneKeys.size;
      let note = 'Ổn định';
      let badgeType = 'neutral';
      if (mySubs.length === 0) {
        note = 'Chưa nộp bài trong tháng';
        badgeType = 'warn';
      } else if (
        (totalAssigned > 0 && doneAssignments >= totalAssigned) ||
        (avgScore !== null && avgScore >= 85 && mySubs.length >= 2)
      ) {
        note = 'Chăm chỉ ⭐';
        badgeType = 'good';
      } else if (totalAssigned > 0 && doneAssignments < totalAssigned) {
        note = `Thiếu ${totalAssigned - doneAssignments} bài giao`;
        badgeType = 'warn';
      }

      return {
        studentId: st.id,
        fullName: st.full_name,
        className: st.class_id ? classMap[st.class_id]?.name || '' : '',
        doneAssignments,
        totalAssigned,
        submissionCount: mySubs.length,
        avgScore,
        note,
        badgeType,
      };
    });

    // Sắp xếp: điểm trung bình cao xuống thấp, ưu tiên người có làm bài
    rows.sort((a, b) => {
      const scoreA = a.avgScore ?? -1;
      const scoreB = b.avgScore ?? -1;
      if (scoreB !== scoreA) return scoreB - scoreA;
      return b.submissionCount - a.submissionCount;
    });

    const scoredSubs = monthSubs.filter((r) => r.score !== null);
    const avgClassScore =
      scoredSubs.length > 0
        ? Math.round(
            scoredSubs.reduce((sum, r) => sum + (r.score || 0), 0) /
              scoredSubs.length
          )
        : 0;

    const totalExpected = rows.reduce((sum, r) => sum + r.totalAssigned, 0);
    const totalDoneAssigned = rows.reduce(
      (sum, r) => sum + Math.min(r.doneAssignments, r.totalAssigned),
      0
    );
    const completionRate =
      totalExpected > 0
        ? Math.round((totalDoneAssigned / totalExpected) * 100)
        : rows.length > 0
        ? Math.round(
            (rows.filter((r) => r.submissionCount > 0).length / rows.length) *
              100
          )
        : 0;

    return {
      rows,
      summaryStats: {
        totalSubmissions: monthSubs.length,
        avgScore: avgClassScore,
        completionRate,
      },
    };
  }, [
    students,
    allAssignments,
    results,
    summaryMonth,
    summaryClassId,
    studentMap,
    classMap,
  ]);

  const handleExportMonthlyExcel = () => {
    const clsName =
      summaryClassId === 'ALL'
        ? 'Tất cả lớp'
        : classMap[summaryClassId]?.name || 'Lớp học';
    exportMonthlySummaryXlsx({
      monthLabel: summaryMonth,
      className: clsName,
      summaryStats: monthlyData.summaryStats,
      rows: monthlyData.rows,
    });
    onShowToast?.('Đã xuất bảng tổng kết tháng ra file Excel!');
  };

  return (
    <div className="space-y-6">
      {/* Sub-tab switcher: Theo dõi hằng ngày / Tổng kết tháng */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setSubView('daily')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold border cursor-pointer ${
            subView === 'daily'
              ? 'bg-[#2C3531] text-white border-[#2C3531]'
              : 'bg-white text-[#6B726E] border-[#E6E0D4] hover:text-[#2C3531]'
          }`}
        >
          <ClipboardCheck className="w-4 h-4" />
          Theo dõi bài giao &amp; Kết quả
        </button>
        <button
          type="button"
          onClick={() => setSubView('monthly')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold border cursor-pointer ${
            subView === 'monthly'
              ? 'bg-[#2C3531] text-white border-[#2C3531]'
              : 'bg-white text-[#6B726E] border-[#E6E0D4] hover:text-[#2C3531]'
          }`}
        >
          <CalendarDays className="w-4 h-4" />
          Tổng kết tháng
        </button>
      </div>

      {/* ==================== SUBVIEW 1: DAILY TRACKING ==================== */}
      {subView === 'daily' && (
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
                {overviewStats.totalAssignments}
              </div>
              <p className="text-xs text-[#6B726E] mt-1">
                {decks.length} bộ Flashcard • {exams.length} đề thi JLPT
              </p>
            </div>

            <div className="paper-card p-5">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-[#6B726E] uppercase tracking-wider">
                  Tổng lượt nộp bài
                </span>
                <div className="w-9 h-9 rounded-xl bg-[#FDF0EC] text-[#E07A5F] flex items-center justify-center">
                  <Users className="w-4 h-4" />
                </div>
              </div>
              <div className="font-jp font-extrabold text-3xl text-[#4A7C59]">
                {overviewStats.completedCount}
              </div>
              <p className="text-xs text-[#6B726E] mt-1">
                {overviewStats.activeStudentCount} học viên đang học • {classes.filter((c) => c.isActive).length} lớp đang mở
              </p>
            </div>

            <div className="paper-card p-5">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-[#6B726E] uppercase tracking-wider">
                  Điểm trung bình chung
                </span>
                <div className="w-9 h-9 rounded-xl bg-[#F7F2E2] text-[#A87F1E] flex items-center justify-center">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
              </div>
              <div className="font-jp font-extrabold text-3xl text-[#E07A5F]">
                {overviewStats.avgScore}
                <span className="text-base font-semibold text-[#6B726E]">/100</span>
              </div>
              <p className="text-xs text-[#6B726E] mt-1">
                Hệ thống tự động chấm &amp; lưu kết quả
              </p>
            </div>
          </div>

          {isLibraryEmpty && (
            <div className="paper-card p-6 bg-[#FFFDF9] border-[#F0CBC4] flex flex-col sm:flex-row items-center justify-between gap-4">
              <div>
                <h2 className="font-jp font-bold text-base text-[#2C3531] mb-1">
                  Thư viện bài tập hiện đang trống
                </h2>
                <p className="text-sm text-[#6B726E]">
                  Bấm nút bên cạnh để nạp sẵn 3 bộ Flashcard và 3 đề thi mẫu (N5–N3) cho lớp trải nghiệm ngay.
                </p>
              </div>
              <button
                type="button"
                disabled={seeding}
                onClick={onSeedClick}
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

          {/* ==================== THEO DÕI HỌC VIÊN CHƯA LÀM BÀI ==================== */}
          <div className="paper-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-jp font-bold text-lg text-[#2C3531]">
                  Điểm danh bài tập theo lớp &amp; Nhắc bài Zalo
                </h2>
                <p className="text-xs text-[#6B726E]">
                  Chọn lớp và chọn 1 bài tập để xem ngay ai đã nộp và ai còn thiếu.
                </p>
              </div>

              {trackerStatus.missing.length > 0 && activeTrackerAssignment && (
                <button
                  type="button"
                  onClick={handleCopyReminderZalo}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#E07A5F] hover:bg-[#C9654B] text-white text-xs sm:text-sm font-semibold shadow-xs cursor-pointer"
                >
                  <MessageSquareShare className="w-4 h-4" />
                  Copy danh sách nhắc bài Zalo ({trackerStatus.missing.length})
                </button>
              )}
            </div>

            {classes.length === 0 ? (
              <p className="text-sm text-[#6B726E] bg-[#FAF7F2] p-4 rounded-xl border border-[#E6E0D4]">
                Cô Trang hãy vào tab <strong>Lớp học &amp; Học viên</strong> để tạo lớp và xếp học viên vào lớp trước nhé.
              </p>
            ) : (
              <>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-[#2C3531] mb-1">
                      Chọn lớp học
                    </label>
                    <select
                      value={activeTrackerClassId}
                      onChange={(e) => {
                        setTrackerClassId(e.target.value);
                        setTrackerAssignmentKey('');
                      }}
                      className="w-full px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#E6E0D4] text-sm font-semibold text-[#2C3531]"
                    >
                      {classes.map((cls) => (
                        <option key={cls.id} value={cls.id}>
                          [{cls.level}] {cls.name}
                          {!cls.isActive ? ' (Đã kết thúc)' : ''}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#2C3531] mb-1">
                      Chọn bài tập cần kiểm tra
                    </label>
                    <select
                      value={activeTrackerAssignment?.key || ''}
                      onChange={(e) => setTrackerAssignmentKey(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#E6E0D4] text-sm font-semibold text-[#2C3531]"
                    >
                      {trackerAssignments.length === 0 && (
                        <option value="">Chưa có bài tập nào</option>
                      )}
                      {trackerAssignments.map((a) => (
                        <option key={a.key} value={a.key}>
                          {a.classId === activeTrackerClassId ? '★ [Lớp] ' : '[Chung] '}
                          {a.type === 'flashcard' ? 'Flashcard: ' : 'Đề thi: '}
                          {a.title}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {activeTrackerAssignment && (
                  <div className="space-y-3 pt-1">
                    {activeTrackerAssignment.dueDate && (
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span
                          className={`inline-flex items-center gap-1 font-bold px-2.5 py-1 rounded-lg border ${
                            trackerStatus.isOverdue
                              ? 'bg-[#D95D43] text-white border-[#D95D43]'
                              : 'bg-[#FDF0EC] text-[#B54C35] border-[#F0CBC4]'
                          }`}
                        >
                          <Clock className="w-3.5 h-3.5" />
                          Hạn nộp: {formatShortDueDate(activeTrackerAssignment.dueDate)}
                          {trackerStatus.isOverdue ? ' (Đã quá hạn)' : ''}
                        </span>
                      </div>
                    )}

                    <div className="grid md:grid-cols-2 gap-4">
                      {/* Đã hoàn thành */}
                      <div className="p-4 rounded-xl bg-[#EDF4EE]/60 border border-[#C6DFCD] space-y-2.5">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-[#356244] uppercase">
                            Đã hoàn thành ({trackerStatus.done.length}/{trackerStatus.total})
                          </span>
                        </div>
                        {trackerStatus.done.length === 0 ? (
                          <p className="text-xs text-[#6B726E] py-2">
                            Chưa có học viên nào trong lớp nộp bài này.
                          </p>
                        ) : (
                          <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
                            {trackerStatus.done.map((item) => (
                              <button
                                key={item.student.id}
                                type="button"
                                onClick={() => setSelectedSubmission(item.submission)}
                                className="w-full flex items-center justify-between gap-2 bg-white px-3 py-2 rounded-lg border border-[#C6DFCD] text-xs hover:border-[#4A7C59] cursor-pointer text-left"
                              >
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="font-semibold text-[#2C3531]">
                                      {item.student.full_name}
                                    </span>
                                    {item.timingStatus === 'on_time' && (
                                      <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-[#EDF4EE] text-[#356244] border border-[#C6DFCD]">
                                        Đúng hạn
                                      </span>
                                    )}
                                    {item.timingStatus === 'late' && (
                                      <span className="text-[10px] font-bold px-1.5 py-0.2 rounded-full bg-[#FDF0EC] text-[#B54C35] border border-[#F0CBC4]">
                                        Nộp muộn
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[11px] text-[#6B726E]">
                                    {item.submittedAt}
                                  </div>
                                </div>
                                <span className="font-jp font-bold text-[#4A7C59] shrink-0">
                                  {item.score ?? 0}/100
                                </span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Chưa làm bài */}
                      <div
                        className={`p-4 rounded-xl border space-y-2.5 ${
                          trackerStatus.isOverdue && trackerStatus.missing.length > 0
                            ? 'bg-[#FCE5DF] border-[#D95D43]'
                            : 'bg-[#FDF0EC]/70 border-[#F0CBC4]'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span
                            className={`text-xs font-bold uppercase ${
                              trackerStatus.isOverdue && trackerStatus.missing.length > 0
                                ? 'text-[#A62E17]'
                                : 'text-[#B54C35]'
                            }`}
                          >
                            {trackerStatus.missing.length > 0
                              ? trackerStatus.isOverdue
                                ? `Đã quá hạn — Còn thiếu ${trackerStatus.missing.length}/${trackerStatus.total} bạn`
                                : `Chưa làm — Còn thiếu ${trackerStatus.missing.length}/${trackerStatus.total} bạn`
                              : `Đủ 100% lớp (${trackerStatus.total}/${trackerStatus.total}) 🎉`}
                          </span>
                        </div>
                        {trackerStatus.missing.length === 0 ? (
                          <p className="text-xs text-[#356244] py-2 font-medium">
                            Tuyệt vời! Tất cả học viên trong lớp đã hoàn thành bài này.
                          </p>
                        ) : (
                          <div className="flex flex-wrap gap-1.5 max-h-56 overflow-y-auto">
                            {trackerStatus.missing.map((st) => (
                              <span
                                key={st.id}
                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold border ${
                                  trackerStatus.isOverdue
                                    ? 'bg-[#D95D43] text-white border-[#D95D43]'
                                    : 'bg-white text-[#B54C35] border-[#F0CBC4]'
                                }`}
                              >
                                <Clock className="w-3 h-3" />
                                {st.full_name}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}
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

          {/* Student Results Table + Top Wrong Words */}
          <div className="grid lg:grid-cols-[1.55fr_1fr] gap-6 items-start">
            {/* Results Table */}
            <div className="paper-card overflow-hidden">
              <div className="p-5 border-b border-[#E6E0D4] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-jp font-bold text-lg text-[#2C3531]">
                      Danh sách kết quả học viên ({filteredResults.length})
                    </h2>
                    <p className="text-xs text-[#6B726E]">
                      Bấm vào từng dòng để xem chi tiết câu đúng / câu sai. Hệ thống tự động lưu kết quả.
                    </p>
                  </div>
                </div>

                {/* Bộ lọc theo Lớp, Loại bài, Tháng */}
                <div className="grid sm:grid-cols-3 gap-2">
                  <select
                    value={resFilterClass}
                    onChange={(e) => setResFilterClass(e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] border border-[#E6E0D4] text-xs font-semibold text-[#2C3531]"
                  >
                    <option value="ALL">Tất cả lớp</option>
                    {classes.map((cls) => (
                      <option key={cls.id} value={cls.id}>
                        [{cls.level}] {cls.name}
                      </option>
                    ))}
                  </select>

                  <select
                    value={resFilterType}
                    onChange={(e) => setResFilterType(e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] border border-[#E6E0D4] text-xs font-semibold text-[#2C3531]"
                  >
                    <option value="ALL">Mọi loại bài</option>
                    <option value="flashcard">Flashcard</option>
                    <option value="exam">Đề thi JLPT</option>
                  </select>

                  <select
                    value={resFilterMonth}
                    onChange={(e) => setResFilterMonth(e.target.value)}
                    className="px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] border border-[#E6E0D4] text-xs font-semibold text-[#2C3531]"
                  >
                    <option value="ALL">Mọi thời gian</option>
                    {availableMonths.map((m) => (
                      <option key={m} value={m}>
                        Tháng {m}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {filteredResults.length === 0 ? (
                <div className="p-8 text-center text-sm text-[#6B726E]">
                  Chưa có kết quả nào khớp với bộ lọc hiện tại.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-[#FAF7F2] border-b border-[#E6E0D4] text-xs font-bold text-[#6B726E] uppercase">
                        <th className="py-3 px-4">Học viên</th>
                        <th className="py-3 px-4">Bài tập</th>
                        <th className="py-3 px-4">Điểm số</th>
                        <th className="py-3 px-4">Thời gian nộp</th>
                        <th className="py-3 px-4 text-right">Chi tiết</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFEAE0] text-sm">
                      {filteredResults.map((r) => {
                        const st = r.studentId ? studentMap[r.studentId] : null;
                        const cls = st?.class_id ? classMap[st.class_id] : null;
                        return (
                          <tr
                            key={r.id}
                            onClick={() => setSelectedSubmission(r)}
                            className="hover:bg-[#FAF7F2] cursor-pointer transition-colors"
                          >
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <div className="font-semibold text-[#2C3531]">
                                {r.studentName}
                              </div>
                              {cls && (
                                <div className="text-[11px] text-[#4A7C59] font-medium">
                                  {cls.name}
                                </div>
                              )}
                            </td>
                            <td className="py-3.5 px-4">
                              <div className="font-medium text-[#2C3531] line-clamp-1">
                                {r.assignmentTitle}
                              </div>
                              <div className="text-xs text-[#6B726E]">
                                {r.mode}
                              </div>
                            </td>
                            <td className="py-3.5 px-4 whitespace-nowrap">
                              <span className="font-jp font-bold text-[#4A7C59]">
                                {r.score ?? 0}/100
                              </span>
                              <div className="text-[11px] text-[#6B726E]">
                                {r.correctCount}/{r.totalCount} câu đúng
                              </div>
                            </td>
                            <td className="py-3.5 px-4 text-xs text-[#6B726E] whitespace-nowrap">
                              <div>{r.submittedAt}</div>
                              {r.durationSeconds > 0 && (
                                <div className="text-[11px] text-[#9CA39F]">
                                  {formatDuration(r.durationSeconds)}
                                </div>
                              )}
                            </td>
                            <td className="py-3.5 px-4 text-right whitespace-nowrap">
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#EDF4EE] text-[#356244] text-xs font-semibold">
                                <Eye className="w-3.5 h-3.5" />
                                Xem
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Top Mistaken Words with N5-N1 & Class filter */}
            <div className="paper-card p-5 space-y-3">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <AlertTriangle className="w-5 h-5 text-[#E07A5F]" />
                  <h2 className="font-jp font-bold text-lg text-[#2C3531]">
                    Top từ vựng lớp hay sai nhất
                  </h2>
                </div>
                <p className="text-xs text-[#6B726E]">
                  Lọc theo trình độ hoặc lớp học để ôn tập đúng trọng tâm.
                </p>
              </div>

              {/* Quick N5-N1 Filter Pills */}
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setWrongLevelFilter('ALL')}
                  className={`px-2.5 py-1 rounded-full text-xs font-bold border cursor-pointer ${
                    wrongLevelFilter === 'ALL'
                      ? 'bg-[#2C3531] text-white border-[#2C3531]'
                      : 'bg-white text-[#6B726E] border-[#E6E0D4]'
                  }`}
                >
                  Tất cả
                </button>
                {JLPT_LEVEL_LIST.map((lvl) => {
                  const info = JLPT_LEVELS[lvl];
                  const active = wrongLevelFilter === lvl;
                  return (
                    <button
                      key={lvl}
                      type="button"
                      onClick={() => setWrongLevelFilter(lvl)}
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

              {classes.length > 0 && (
                <select
                  value={wrongClassFilter}
                  onChange={(e) => setWrongClassFilter(e.target.value)}
                  className="w-full px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] border border-[#E6E0D4] text-xs font-semibold text-[#2C3531]"
                >
                  <option value="ALL">Tất cả lớp học</option>
                  {classes.map((cls) => (
                    <option key={cls.id} value={cls.id}>
                      [{cls.level}] {cls.name}
                    </option>
                  ))}
                </select>
              )}

              {topWrongWords.length === 0 ? (
                <p className="text-sm text-[#6B726E] py-6 text-center bg-[#FAF7F2] rounded-xl">
                  Chưa có dữ liệu từ làm sai cho bộ lọc này.
                </p>
              ) : (
                <div className="space-y-2">
                  {topWrongWords.map((word, idx) => {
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

                        <div className="flex items-center gap-1.5 shrink-0">
                          <span
                            className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${lvl.badgeBg} ${lvl.badgeText} ${lvl.border}`}
                          >
                            {word.level} • {word.count} lần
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

      {/* ==================== SUBVIEW 2: TỔNG KẾT THÁNG ==================== */}
      {subView === 'monthly' && (
        <div className="space-y-5">
          <div className="paper-card p-5 flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label className="block text-xs font-bold text-[#2C3531] mb-1">
                  Chọn tháng tổng kết
                </label>
                <input
                  type="month"
                  value={summaryMonth}
                  onChange={(e) => setSummaryMonth(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#E6E0D4] text-sm font-semibold text-[#2C3531]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[#2C3531] mb-1">
                  Lọc theo lớp học
                </label>
                <select
                  value={summaryClassId}
                  onChange={(e) => setSummaryClassId(e.target.value)}
                  className="px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#E6E0D4] text-sm font-semibold text-[#2C3531]"
                >
                  <option value="ALL">Tất cả lớp</option>
                  {classes.map((cls) => (
                    <option key={cls.id} value={cls.id}>
                      [{cls.level}] {cls.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <button
              type="button"
              onClick={handleExportMonthlyExcel}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#4A7C59] hover:bg-[#3B6448] text-white text-sm font-semibold shadow-xs cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4" />
              Xuất bảng tổng kết Excel (.xlsx)
            </button>
          </div>

          {/* 3 Monthly Summary Cards */}
          <div className="grid sm:grid-cols-3 gap-4">
            <div className="paper-card p-5">
              <div className="text-xs font-semibold text-[#6B726E] uppercase mb-1">
                Tổng lượt nộp trong tháng {summaryMonth}
              </div>
              <div className="font-jp font-extrabold text-3xl text-[#2C3531]">
                {monthlyData.summaryStats.totalSubmissions}
              </div>
            </div>
            <div className="paper-card p-5">
              <div className="text-xs font-semibold text-[#6B726E] uppercase mb-1">
                Điểm trung bình lớp
              </div>
              <div className="font-jp font-extrabold text-3xl text-[#4A7C59]">
                {monthlyData.summaryStats.avgScore}
                <span className="text-base font-semibold text-[#6B726E]">/100</span>
              </div>
            </div>
            <div className="paper-card p-5">
              <div className="text-xs font-semibold text-[#6B726E] uppercase mb-1">
                Tỷ lệ hoàn thành bài giao
              </div>
              <div className="font-jp font-extrabold text-3xl text-[#E07A5F]">
                {monthlyData.summaryStats.completionRate}%
              </div>
            </div>
          </div>

          {/* Student Monthly Summary Table */}
          <div className="paper-card overflow-hidden">
            <div className="p-5 border-b border-[#E6E0D4]">
              <h2 className="font-jp font-bold text-lg text-[#2C3531]">
                Bảng tổng kết học viên tháng {summaryMonth}
              </h2>
            </div>

            {monthlyData.rows.length === 0 ? (
              <div className="p-10 text-center text-sm text-[#6B726E]">
                Chưa có học viên nào trong lớp được chọn.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-[#FAF7F2] border-b border-[#E6E0D4] text-xs font-bold text-[#6B726E] uppercase">
                      <th className="py-3 px-4">#</th>
                      <th className="py-3 px-4">Họ và tên</th>
                      <th className="py-3 px-4">Số bài đã làm / Giao</th>
                      <th className="py-3 px-4">Điểm TB tháng</th>
                      <th className="py-3 px-4">Xếp hạng / Ghi chú</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#EFEAE0] text-sm">
                    {monthlyData.rows.map((row, idx) => (
                      <tr key={row.studentId} className="hover:bg-[#FAF7F2]/60">
                        <td className="py-3.5 px-4 font-bold text-[#6B726E]">
                          {idx + 1}
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-[#2C3531]">
                            {row.fullName}
                          </div>
                          {row.className && (
                            <div className="text-xs text-[#6B726E]">
                              {row.className}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4 font-semibold text-[#2C3531]">
                          {row.totalAssigned > 0
                            ? `${row.doneAssignments} / ${row.totalAssigned} bài`
                            : `${row.submissionCount} lượt nộp`}
                        </td>
                        <td className="py-3.5 px-4">
                          {row.avgScore !== null ? (
                            <span className="font-jp font-bold text-[#4A7C59]">
                              {row.avgScore}/100
                            </span>
                          ) : (
                            <span className="text-[#9CA39F]">—</span>
                          )}
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                              row.badgeType === 'good'
                                ? 'bg-[#EDF4EE] text-[#356244] border-[#C6DFCD]'
                                : row.badgeType === 'warn'
                                ? 'bg-[#FDF0EC] text-[#B54C35] border-[#F0CBC4]'
                                : 'bg-[#FAF7F2] text-[#6B726E] border-[#E6E0D4]'
                            }`}
                          >
                            {row.badgeType === 'good' && (
                              <Check className="w-3 h-3" />
                            )}
                            {row.note}
                          </span>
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

      {/* ==================== MODAL CHI TIẾT BÀI LÀM ==================== */}
      {selectedSubmission && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#2C3531]/40 backdrop-blur-[2px]">
          <div className="w-full max-w-2xl bg-white border border-[#E6E0D4] rounded-2xl shadow-lg p-6 max-h-[88vh] flex flex-col">
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-[#E6E0D4]">
              <div>
                <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#EDF4EE] text-[#356244] border border-[#C6DFCD]">
                  Chi tiết bài làm • {selectedSubmission.mode}
                </span>
                <h3 className="font-jp font-bold text-lg text-[#2C3531] mt-1.5">
                  {selectedSubmission.studentName} — {selectedSubmission.assignmentTitle}
                </h3>
                <p className="text-xs text-[#6B726E] mt-0.5">
                  Điểm: <strong className="text-[#4A7C59]">{selectedSubmission.score ?? 0}/100</strong> ({selectedSubmission.correctCount}/{selectedSubmission.totalCount} câu đúng) • Nộp lúc {selectedSubmission.submittedAt}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSubmission(null)}
                className="p-1.5 rounded-lg text-[#6B726E] hover:bg-[#FAF7F2] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto py-4 space-y-3">
              {selectedSubmission.details &&
              selectedSubmission.details.length > 0 ? (
                selectedSubmission.details.map((d, idx) => {
                  const isCorrect = Boolean(d.is_correct);
                  return (
                    <div
                      key={idx}
                      className={`p-4 rounded-xl border space-y-2 ${
                        isCorrect
                          ? 'bg-[#EDF4EE]/60 border-[#C6DFCD]'
                          : 'bg-[#FDF0EC]/70 border-[#F0CBC4]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="font-jp font-semibold text-sm text-[#2C3531]">
                          <span className="mr-1.5 text-xs font-bold text-[#6B726E]">
                            #{idx + 1}
                          </span>
                          <QuestionText text={d.prompt || d.question || ''} />
                        </div>
                        {isCorrect ? (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-[#356244] shrink-0">
                            <CheckCircle2 className="w-4 h-4" />
                            Đúng
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-[#B54C35] shrink-0">
                            <XCircle className="w-4 h-4" />
                            Sai
                          </span>
                        )}
                      </div>

                      <div className="text-xs space-y-1">
                        <div>
                          <span className="text-[#6B726E]">Học viên chọn: </span>
                          <strong
                            className={`font-jp ${
                              isCorrect ? 'text-[#356244]' : 'text-[#B54C35]'
                            }`}
                          >
                            {d.userAnswer || '(Chưa trả lời)'}
                          </strong>
                        </div>
                        {!isCorrect && d.correctAnswer && (
                          <div>
                            <span className="text-[#6B726E]">Đáp án đúng: </span>
                            <strong className="font-jp text-[#356244]">
                              {d.correctAnswer}
                            </strong>
                          </div>
                        )}
                        {d.explanation && (
                          <div className="text-[#6B726E] pt-1">
                            <strong className="text-[#4A7C59]">Giải thích: </strong>
                            {d.explanation}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              ) : selectedSubmission.wrongWords &&
                selectedSubmission.wrongWords.length > 0 ? (
                <div className="space-y-2">
                  <p className="text-xs text-[#6B726E] mb-2">
                    Bài nộp này thuộc phiên bản cũ nên hiển thị danh sách từ làm sai:
                  </p>
                  {selectedSubmission.wrongWords.map((w, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-xl bg-[#FDF0EC]/70 border border-[#F0CBC4] flex items-center justify-between"
                    >
                      <div>
                        <span className="font-jp font-bold text-[#2C3531] mr-2">
                          {w.kanji}
                        </span>
                        <span className="text-xs text-[#6B726E]">
                          ({w.hiragana}) — {w.meaning}
                        </span>
                      </div>
                      <span className="text-xs font-bold text-[#B54C35]">
                        Cần ôn lại
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="p-8 text-center text-sm text-[#6B726E]">
                  Bài làm này đạt kết quả trọn vẹn hoặc không có chi tiết câu sai được ghi nhận.
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-[#E6E0D4] flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedSubmission(null)}
                className="px-4 py-2 rounded-xl bg-[#4A7C59] hover:bg-[#3B6448] text-white text-sm font-semibold cursor-pointer"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
