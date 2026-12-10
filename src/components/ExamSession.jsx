import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Loader2,
  MessageCircleHeart,
  RotateCcw,
  Send,
  XCircle,
} from 'lucide-react';
import { JLPT_LEVELS } from '../data/mockData';
import { getQuestionTypeLabel } from '../data/questionMeta';
import { formatDuration, formatTimestamp } from '../utils/storage';
import { DarumaIllustration, ManekiNekoIllustration } from './Illustrations';
import { QuestionText } from './QuestionText';

const OPTION_LETTERS = ['A', 'B', 'C', 'D'];

function normalizeExamQuestion(q, idx) {
  return {
    id: q.id || `snap-${idx}`,
    content: q.content || q.question || '',
    passage: q.passage || '',
    question_type: q.question_type || '',
    category: q.question_type
      ? getQuestionTypeLabel(q.question_type)
      : q.category || 'Tổng hợp',
    options: Array.isArray(q.options) ? q.options : [],
    correctIndex: Number.isInteger(q.correct_index)
      ? q.correct_index
      : Number.isInteger(q.correctIndex)
      ? q.correctIndex
      : 0,
    explanation: q.explanation || '',
  };
}

export function ExamSession({
  exam,
  questionBank = [],
  studentName,
  onSaveResult,
  onExit,
}) {
  const levelInfo = JLPT_LEVELS[exam.level] || JLPT_LEVELS.N5;

  // Đọc trực tiếp từ Snapshot exams.questions (KHÔNG truy vấn public.questions)
  const questions = useMemo(() => {
    if (Array.isArray(exam.questions) && exam.questions.length > 0) {
      return exam.questions.map(normalizeExamQuestion);
    }
    return (exam.questionIds || [])
      .map((qid) => questionBank.find((q) => q.id === qid))
      .filter(Boolean)
      .map(normalizeExamQuestion);
  }, [exam.questions, exam.questionIds, questionBank]);

  const totalSeconds = (exam.durationMinutes || 10) * 60;
  const [secondsLeft, setSecondsLeft] = useState(totalSeconds);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedResult, setSubmittedResult] = useState(null);
  const startTimeRef = useRef(0);
  const hasSubmittedRef = useRef(false);

  useEffect(() => {
    startTimeRef.current = Date.now();
  }, []);

  const handleSubmit = useCallback(async () => {
    if (hasSubmittedRef.current) return;
    hasSubmittedRef.current = true;
    setIsSubmitting(true);

    let correctCount = 0;
    const details = questions.map((q) => {
      const chosenIdx = answers[q.id];
      const isCorrect = chosenIdx === q.correctIndex;
      if (isCorrect) correctCount += 1;
      return {
        prompt: q.content,
        passage: q.passage || '',
        userAnswer:
          chosenIdx !== undefined && q.options[chosenIdx] !== undefined
            ? `${OPTION_LETTERS[chosenIdx]}. ${q.options[chosenIdx]}`
            : '(Chưa trả lời)',
        correctAnswer:
          q.options[q.correctIndex] !== undefined
            ? `${OPTION_LETTERS[q.correctIndex]}. ${q.options[q.correctIndex]}`
            : '',
        is_correct: isCorrect,
        explanation: q.explanation || '',
      };
    });

    const durationSeconds = Math.max(
      1,
      Math.round((Date.now() - startTimeRef.current) / 1000)
    );
    const score =
      questions.length > 0
        ? Math.round((correctCount / questions.length) * 100)
        : 0;

    const record = {
      id: `res-${Date.now()}`,
      studentName,
      assignmentType: 'exam',
      assignmentId: exam.id,
      assignmentTitle: exam.title,
      mode: 'Thi thử JLPT',
      level: exam.level || 'N5',
      status: 'Đã làm',
      score,
      correctCount,
      totalCount: questions.length,
      durationSeconds,
      submittedAt: formatTimestamp(new Date()),
      wrongWords: [],
      details,
    };

    try {
      await Promise.resolve(onSaveResult(record));
    } finally {
      setIsSubmitting(false);
      setSubmittedResult({
        score,
        correctCount,
        totalCount: questions.length,
        durationSeconds,
      });
    }
  }, [answers, exam.id, exam.level, exam.title, onSaveResult, questions, studentName]);

  useEffect(() => {
    if (submittedResult || isSubmitting) return undefined;
    const timer = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          handleSubmit();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [submittedResult, isSubmitting, handleSubmit]);

  const formatClock = (secs) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const handleRetry = () => {
    hasSubmittedRef.current = false;
    startTimeRef.current = Date.now();
    setAnswers({});
    setCurrentIndex(0);
    setSecondsLeft(totalSeconds);
    setIsSubmitting(false);
    setSubmittedResult(null);
  };

  const answeredCount = Object.keys(answers).length;
  const currentQ = questions[currentIndex];
  const isLowTime = secondsLeft <= 120;

  if (questions.length === 0) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-12 text-center">
        <div className="paper-card p-8">
          <p className="text-[#6B726E] mb-4">Đề thi này chưa có câu hỏi nào.</p>
          <button
            type="button"
            onClick={onExit}
            className="px-5 py-2.5 rounded-xl bg-[#4A7C59] text-white font-semibold text-sm cursor-pointer"
          >
            Quay lại
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
      {/* Header Bar */}
      <div className="paper-card p-4 mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onExit}
            className="p-2 rounded-xl hover:bg-[#FAF7F2] text-[#6B726E] hover:text-[#2C3531] cursor-pointer"
            title="Quay lại"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <span
                className={`text-xs font-bold px-2 py-0.5 rounded-full border ${levelInfo.badgeBg} ${levelInfo.badgeText} ${levelInfo.border}`}
              >
                {levelInfo.code}
              </span>
              <h1 className="font-jp font-bold text-base sm:text-lg text-[#2C3531]">
                {exam.title}
              </h1>
            </div>
            <p className="text-xs text-[#6B726E] mt-0.5">
              Học viên: <strong className="text-[#2C3531]">{studentName}</strong> • Đã chọn{' '}
              {answeredCount}/{questions.length} câu
            </p>
          </div>
        </div>

        {!submittedResult && (
          <div className="flex items-center gap-3">
            <div
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl font-jp font-bold text-base border ${
                isLowTime
                  ? 'bg-[#FDF0EC] text-[#C9654B] border-[#F0CBC4]'
                  : 'bg-[#FAF7F2] text-[#2C3531] border-[#E6E0D4]'
              }`}
            >
              <Clock className="w-4 h-4" />
              {formatClock(secondsLeft)}
            </div>
            <button
              type="button"
              disabled={isSubmitting}
              onClick={handleSubmit}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#E07A5F] hover:bg-[#C9654B] disabled:opacity-60 text-white font-semibold text-sm shadow-sm cursor-pointer disabled:cursor-not-allowed"
            >
              {isSubmitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Send className="w-4 h-4" />
              )}
              {isSubmitting ? 'Đang nộp...' : 'Nộp bài'}
            </button>
          </div>
        )}
      </div>

      {/* SUBMITTED VIEW: SCORE + TRANG SENSEI EXPLANATIONS */}
      {submittedResult ? (
        <div className="space-y-6">
          <div className="paper-card p-6 sm:p-8 text-center">
            <div className="flex justify-center mb-3">
              {submittedResult.score >= 60 ? (
                <DarumaIllustration className="w-28 h-28" />
              ) : (
                <ManekiNekoIllustration className="w-28 h-28" />
              )}
            </div>

            <h2 className="font-jp font-bold text-2xl sm:text-3xl text-[#2C3531] mb-1">
              {submittedResult.score >= 80
                ? `Tuyệt vời quá, ${studentName}! 合格間違いなし！`
                : submittedResult.score >= 60
                ? `Làm tốt lắm, ${studentName}! Xem giải thích bên dưới nhé.`
                : `Cố gắng thêm chút nữa nhé, ${studentName}!`}
            </h2>
            <p className="text-sm text-[#6B726E] mb-6">
              Điểm của em đã được ghi nhận vào sổ theo dõi lớp của Trang Sensei.
            </p>

            <div className="grid grid-cols-3 gap-3 max-w-lg mx-auto mb-6">
              <div className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#E6E0D4]">
                <div className="text-xs text-[#6B726E] mb-1">Điểm số</div>
                <div className="font-jp font-extrabold text-2xl text-[#4A7C59]">
                  {submittedResult.score}/100
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#E6E0D4]">
                <div className="text-xs text-[#6B726E] mb-1">Số câu đúng</div>
                <div className="font-jp font-extrabold text-2xl text-[#2C3531]">
                  {submittedResult.correctCount}/{submittedResult.totalCount}
                </div>
              </div>
              <div className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#E6E0D4]">
                <div className="text-xs text-[#6B726E] mb-1">Thời gian</div>
                <div className="font-jp font-bold text-lg text-[#E07A5F]">
                  {formatDuration(submittedResult.durationSeconds)}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap justify-center gap-3">
              <button
                type="button"
                onClick={handleRetry}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#4A7C59] hover:bg-[#3B6448] text-white font-semibold text-sm cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Làm lại đề này
              </button>
              <button
                type="button"
                onClick={onExit}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white hover:bg-[#FAF7F2] text-[#2C3531] border border-[#E6E0D4] font-semibold text-sm cursor-pointer"
              >
                Về trang chủ
              </button>
            </div>
          </div>

          {/* Detailed Explanations */}
          <div className="space-y-4">
            <h3 className="font-jp font-bold text-xl text-[#2C3531]">
              Chi tiết đáp án &amp; Giải thích của Trang Sensei
            </h3>
            {questions.map((q, idx) => {
              const chosen = answers[q.id];
              const isCorrect = chosen === q.correctIndex;
              return (
                <div key={q.id} className="paper-card p-5 sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2">
                      <span className="font-jp font-bold text-sm px-2.5 py-0.5 rounded-lg bg-[#FAF7F2] border border-[#E6E0D4] text-[#2C3531]">
                        Câu {idx + 1}
                      </span>
                      <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-[#EDF4EE] text-[#4A7C59] border border-[#C6DFCD]">
                        {q.category}
                      </span>
                    </div>
                    {isCorrect ? (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-[#4A7C59] bg-[#EDF4EE] px-2.5 py-1 rounded-full">
                        <CheckCircle2 className="w-4 h-4" />
                        Chính xác
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-bold text-[#B54C35] bg-[#FDF0EC] px-2.5 py-1 rounded-full">
                        <XCircle className="w-4 h-4" />
                        {chosen === undefined ? 'Chưa trả lời' : 'Chưa đúng'}
                      </span>
                    )}
                  </div>

                  {q.passage && (
                    <div className="mb-3 p-3.5 rounded-xl bg-[#FAF7F2] border border-[#E6E0D4] font-jp text-sm text-[#2C3531] leading-relaxed whitespace-pre-wrap">
                      <QuestionText text={q.passage} />
                    </div>
                  )}

                  <p className="font-jp text-base text-[#2C3531] font-medium leading-relaxed mb-4">
                    <QuestionText text={q.content} />
                  </p>

                  <div className="grid sm:grid-cols-2 gap-2.5 mb-4">
                    {q.options.map((opt, oIdx) => {
                      const isRightOpt = oIdx === q.correctIndex;
                      const isPickedOpt = oIdx === chosen;
                      let optStyle = 'bg-[#FAF7F2] border-[#E6E0D4] text-[#6B726E]';
                      if (isRightOpt) {
                        optStyle =
                          'bg-[#EDF4EE] border-[#4A7C59] text-[#2B5238] font-semibold';
                      } else if (isPickedOpt) {
                        optStyle =
                          'bg-[#FDF0EC] border-[#E07A5F] text-[#B54C35] font-semibold';
                      }
                      return (
                        <div
                          key={`${q.id}-opt-${oIdx}`}
                          className={`p-3 rounded-xl border text-sm flex items-center gap-2.5 ${optStyle}`}
                        >
                          <span className="w-6 h-6 rounded-full bg-white border border-current flex items-center justify-center text-xs font-bold shrink-0">
                            {OPTION_LETTERS[oIdx]}
                          </span>
                          <span className="font-jp">{opt}</span>
                        </div>
                      );
                    })}
                  </div>

                  {q.explanation && (
                    <div className="p-4 rounded-xl bg-[#EDF4EE]/70 border border-[#C6DFCD] flex items-start gap-3">
                      <MessageCircleHeart className="w-5 h-5 text-[#4A7C59] shrink-0 mt-0.5" />
                      <div className="text-sm text-[#2C3531] leading-relaxed">
                        <span className="font-bold text-[#356244]">
                          Trang Sensei giải thích:{' '}
                        </span>
                        {q.explanation}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* TAKING EXAM VIEW */
        <div className="grid lg:grid-cols-[1fr_280px] gap-6 items-start">
          {/* Question Area */}
          <div className="paper-card p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <span className="font-jp font-bold text-sm text-[#4A7C59]">
                Câu {currentIndex + 1} / {questions.length}
              </span>
              <span
                className={`text-xs font-bold px-3 py-1 rounded-full border ${
                  currentQ.question_type === 'star_order'
                    ? 'bg-[#FDF0EC] border-[#F0CBC4] text-[#B54C35]'
                    : 'bg-[#EDF4EE] border-[#C6DFCD] text-[#356244]'
                }`}
              >
                {currentQ.category}
              </span>
            </div>

            {currentQ.passage && (
              <div className="mb-4 p-4 rounded-xl bg-[#FAF7F2] border border-[#E6E0D4] font-jp text-sm sm:text-base text-[#2C3531] leading-relaxed whitespace-pre-wrap">
                <QuestionText text={currentQ.passage} />
              </div>
            )}

            <p className="font-jp text-lg sm:text-xl text-[#2C3531] font-medium leading-relaxed mb-6">
              <QuestionText text={currentQ.content} />
            </p>

            <div className="space-y-3 mb-7">
              {currentQ.options.map((opt, idx) => {
                const isSelected = answers[currentQ.id] === idx;
                return (
                  <button
                    key={`${currentQ.id}-ans-${idx}`}
                    type="button"
                    disabled={isSubmitting}
                    onClick={() =>
                      setAnswers((prev) => ({ ...prev, [currentQ.id]: idx }))
                    }
                    className={`w-full p-4 rounded-xl border-2 text-left flex items-center gap-3.5 transition-all cursor-pointer disabled:cursor-not-allowed ${
                      isSelected
                        ? 'bg-[#EDF4EE] border-[#4A7C59] text-[#2C3531]'
                        : 'bg-white border-[#E6E0D4] text-[#2C3531] hover:border-[#4A7C59]/60 hover:bg-[#FAF7F2]'
                    }`}
                  >
                    <span
                      className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-sm shrink-0 border ${
                        isSelected
                          ? 'bg-[#4A7C59] text-white border-[#4A7C59]'
                          : 'bg-[#FAF7F2] text-[#6B726E] border-[#E6E0D4]'
                      }`}
                    >
                      {OPTION_LETTERS[idx]}
                    </span>
                    <span className="font-jp text-base sm:text-lg">{opt}</span>
                  </button>
                );
              })}
            </div>

            {/* Prev / Next Navigation */}
            <div className="flex items-center justify-between pt-4 border-t border-[#E6E0D4]">
              <button
                type="button"
                disabled={currentIndex === 0 || isSubmitting}
                onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-[#E6E0D4] bg-white hover:bg-[#FAF7F2] text-sm font-semibold text-[#2C3531] disabled:opacity-40 cursor-pointer disabled:cursor-default"
              >
                <ArrowLeft className="w-4 h-4" />
                Câu trước
              </button>

              {currentIndex + 1 < questions.length ? (
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() =>
                    setCurrentIndex((i) => Math.min(questions.length - 1, i + 1))
                  }
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#4A7C59] hover:bg-[#3B6448] text-white text-sm font-semibold cursor-pointer"
                >
                  Câu tiếp theo
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={handleSubmit}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-[#E07A5F] hover:bg-[#C9654B] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer disabled:cursor-not-allowed"
                >
                  {isSubmitting ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                  {isSubmitting ? 'Đang nộp bài...' : 'Hoàn thành & Nộp bài'}
                </button>
              )}
            </div>
          </div>

          {/* Question Navigator Sidebar */}
          <aside className="paper-card p-5 lg:sticky lg:top-22">
            <h3 className="font-jp font-bold text-sm text-[#2C3531] mb-3">
              Bảng câu hỏi ({answeredCount}/{questions.length})
            </h3>
            <div className="grid grid-cols-5 gap-2 mb-5">
              {questions.map((q, idx) => {
                const isCurrent = idx === currentIndex;
                const isAnswered = answers[q.id] !== undefined;
                let btnCls = 'bg-[#FAF7F2] text-[#6B726E] border-[#E6E0D4]';
                if (isCurrent) {
                  btnCls =
                    'bg-[#4A7C59] text-white border-[#4A7C59] ring-2 ring-[#4A7C59]/30';
                } else if (isAnswered) {
                  btnCls = 'bg-[#EDF4EE] text-[#356244] border-[#C6DFCD]';
                }
                return (
                  <button
                    key={q.id}
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => setCurrentIndex(idx)}
                    className={`h-10 rounded-xl border font-bold text-sm transition-all cursor-pointer ${btnCls}`}
                  >
                    {idx + 1}
                  </button>
                );
              })}
            </div>

            <div className="space-y-1.5 text-xs text-[#6B726E] mb-4">
              <div className="flex items-center gap-2">
                <span className="w-3.5 h-3.5 rounded bg-[#4A7C59] inline-block" />
                Câu đang làm
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3.5 h-3.5 rounded bg-[#EDF4EE] border border-[#C6DFCD] inline-block" />
                Đã chọn đáp án
              </div>
              <div className="flex items-center gap-2">
                <span className="w-3.5 h-3.5 rounded bg-[#FAF7F2] border border-[#E6E0D4] inline-block" />
                Chưa trả lời
              </div>
            </div>

            <button
              type="button"
              disabled={isSubmitting}
              onClick={handleSubmit}
              className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-[#E07A5F] hover:bg-[#C9654B] disabled:opacity-60 text-white font-semibold text-sm shadow-sm cursor-pointer disabled:cursor-not-allowed"
            >
              {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
              {isSubmitting ? 'Đang nộp bài...' : 'Nộp bài ngay'}
            </button>
          </aside>
        </div>
      )}
    </div>
  );
}
