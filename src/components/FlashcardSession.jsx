import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Link2,
  RefreshCw,
  RotateCcw,
  Sparkles,
  Volume2,
  XCircle,
} from 'lucide-react';
import { JLPT_LEVELS } from '../data/mockData';
import { formatDuration, formatTimestamp, speakJapanese } from '../utils/storage';
import { DarumaIllustration, ManekiNekoIllustration } from './Illustrations';

const MODES = [
  { id: 'flip', label: '1. Lật thẻ ôn tập', short: 'Lật thẻ' },
  { id: 'quiz', label: '2. Trắc nghiệm Kanji – Cách đọc', short: 'Trắc nghiệm' },
  { id: 'match', label: '3. Ghép cặp nhanh', short: 'Ghép cặp' },
  { id: 'review', label: '4. Ôn lại từ hay sai', short: 'Ôn từ sai' },
];

const FALLBACK_DISTRACTORS = [
  { kanji: '勉強', hiragana: 'べんきょう' },
  { kanji: '仕事', hiragana: 'しごと' },
  { kanji: '時間', hiragana: 'じかん' },
  { kanji: '友達', hiragana: 'ともだち' },
];

function shuffleArray(list) {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function buildQuizItems(cards, direction) {
  const pool = [...cards, ...FALLBACK_DISTRACTORS];
  return shuffleArray(cards).map((card) => {
    const isKanjiToHira = direction === 'kanji-to-hira';
    const prompt = isKanjiToHira ? card.kanji : card.hiragana;
    const correct = isKanjiToHira ? card.hiragana : card.kanji;

    const distractors = [];
    for (const item of shuffleArray(pool)) {
      const candidate = isKanjiToHira ? item.hiragana : item.kanji;
      if (candidate !== correct && !distractors.includes(candidate)) {
        distractors.push(candidate);
      }
      if (distractors.length === 3) break;
    }

    return {
      card,
      prompt,
      correct,
      options: shuffleArray([correct, ...distractors]),
    };
  });
}

export function FlashcardSession({
  deck,
  studentName,
  previousWrongCards = [],
  onSaveResult,
  onExit,
}) {
  const levelInfo = JLPT_LEVELS[deck.level] || JLPT_LEVELS.N5;
  const [mode, setMode] = useState('flip');
  const [sessionWrongMap, setSessionWrongMap] = useState(() => {
    const initial = {};
    previousWrongCards.forEach((c) => {
      const matched = deck.cards.find((dc) => dc.kanji === c.kanji);
      if (matched) initial[matched.id] = matched;
    });
    return initial;
  });

  // Summary state shared across modes
  const [summary, setSummary] = useState(null);
  const startTimeRef = useRef(0);

  useEffect(() => {
    startTimeRef.current = Date.now();
  }, []);

  // --- Mode 1: Flip state ---
  const [flipIndex, setFlipIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);
  const [flipKnownIds, setFlipKnownIds] = useState([]);
  const [flipWrongIds, setFlipWrongIds] = useState([]);

  // --- Mode 2: Quiz state ---
  const [quizDirection, setQuizDirection] = useState('kanji-to-hira');
  const [quizItems, setQuizItems] = useState(() =>
    buildQuizItems(deck.cards, 'kanji-to-hira')
  );
  const [quizIndex, setQuizIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState(null);
  const [quizCorrectCount, setQuizCorrectCount] = useState(0);
  const [quizWrongList, setQuizWrongList] = useState([]);
  const [quizDetails, setQuizDetails] = useState([]);

  // --- Mode 3: Match state ---
  const [matchLeft, setMatchLeft] = useState(() => shuffleArray(deck.cards));
  const [matchRight, setMatchRight] = useState(() => shuffleArray(deck.cards));
  const [selectedLeftId, setSelectedLeftId] = useState(null);
  const [selectedRightId, setSelectedRightId] = useState(null);
  const [matchedIds, setMatchedIds] = useState([]);
  const [mismatchPair, setMismatchPair] = useState(null);
  const [matchWrongIds, setMatchWrongIds] = useState([]);

  // --- Mode 4: Review state ---
  const [reviewIndex, setReviewIndex] = useState(0);
  const [reviewFlipped, setReviewFlipped] = useState(false);

  const wrongCardsArray = useMemo(
    () => Object.values(sessionWrongMap),
    [sessionWrongMap]
  );

  const addWrongCard = (card) => {
    setSessionWrongMap((prev) => ({ ...prev, [card.id]: card }));
  };

  const removeWrongCard = (cardId) => {
    setSessionWrongMap((prev) => {
      const next = { ...prev };
      delete next[cardId];
      return next;
    });
  };

  const resetModeState = (targetMode, directionOverride) => {
    setSummary(null);
    startTimeRef.current = Date.now();

    if (targetMode === 'flip') {
      setFlipIndex(0);
      setIsFlipped(false);
      setFlipKnownIds([]);
      setFlipWrongIds([]);
    } else if (targetMode === 'quiz') {
      const dir = directionOverride || quizDirection;
      setQuizItems(buildQuizItems(deck.cards, dir));
      setQuizIndex(0);
      setSelectedOption(null);
      setQuizCorrectCount(0);
      setQuizWrongList([]);
      setQuizDetails([]);
    } else if (targetMode === 'match') {
      setMatchLeft(shuffleArray(deck.cards));
      setMatchRight(shuffleArray(deck.cards));
      setSelectedLeftId(null);
      setSelectedRightId(null);
      setMatchedIds([]);
      setMismatchPair(null);
      setMatchWrongIds([]);
    } else if (targetMode === 'review') {
      setReviewIndex(0);
      setReviewFlipped(false);
    }
  };

  const switchMode = (newMode) => {
    setMode(newMode);
    resetModeState(newMode);
  };

  const finalizeSession = ({
    modeLabel,
    correctCount,
    totalCount,
    wrongCards,
    details = [],
  }) => {
    const durationSeconds = Math.max(
      1,
      Math.round((Date.now() - startTimeRef.current) / 1000)
    );
    const score =
      totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 100;

    const resultRecord = {
      id: `res-${Date.now()}`,
      studentName,
      assignmentType: 'flashcard',
      assignmentId: deck.id,
      assignmentTitle: deck.title,
      mode: modeLabel,
      level: deck.level || 'N5',
      status: 'Đã làm',
      score,
      correctCount,
      totalCount,
      durationSeconds,
      submittedAt: formatTimestamp(new Date()),
      wrongWords: wrongCards.map((c) => ({
        kanji: c.kanji,
        hiragana: c.hiragana,
        meaning: c.meaning,
        level: c.level || deck.level,
      })),
      details,
    };

    onSaveResult(resultRecord);
    setSummary({
      modeLabel,
      score,
      correctCount,
      totalCount,
      durationSeconds,
      wrongCards,
    });
  };

  // --- Handlers: Flip Mode ---
  const currentFlipCard = deck.cards[flipIndex];

  const handleFlipDecision = (remembered) => {
    const card = currentFlipCard;
    const nextKnown = remembered ? [...flipKnownIds, card.id] : flipKnownIds;
    const nextWrong = remembered ? flipWrongIds : [...flipWrongIds, card.id];

    if (remembered) {
      setFlipKnownIds(nextKnown);
    } else {
      setFlipWrongIds(nextWrong);
      addWrongCard(card);
    }

    if (flipIndex + 1 < deck.cards.length) {
      setFlipIndex(flipIndex + 1);
      setIsFlipped(false);
    } else {
      const wrongCards = deck.cards.filter((c) => nextWrong.includes(c.id));
      const flipDetails = deck.cards.map((c) => {
        const isRemembered = nextKnown.includes(c.id);
        return {
          prompt: `${c.kanji} (${c.hiragana})`,
          userAnswer: isRemembered ? 'Đã nhớ' : 'Cần ôn lại',
          correctAnswer: c.meaning,
          is_correct: isRemembered,
          explanation: c.exampleJp
            ? `${c.exampleJp}${c.exampleVi ? ` — ${c.exampleVi}` : ''}`
            : '',
        };
      });
      finalizeSession({
        modeLabel: 'Lật thẻ ôn tập',
        correctCount: nextKnown.length,
        totalCount: deck.cards.length,
        wrongCards,
        details: flipDetails,
      });
    }
  };

  // --- Handlers: Quiz Mode ---
  const currentQuiz = quizItems[quizIndex];

  const handleSelectQuizOption = (option) => {
    if (selectedOption !== null) return;
    setSelectedOption(option);
    const isCorrect = option === currentQuiz.correct;
    setQuizDetails((prev) => [
      ...prev,
      {
        prompt: `${currentQuiz.prompt} (${currentQuiz.card.meaning})`,
        userAnswer: option,
        correctAnswer: currentQuiz.correct,
        is_correct: isCorrect,
        explanation: `${currentQuiz.card.kanji} (${currentQuiz.card.hiragana}): ${currentQuiz.card.meaning}`,
      },
    ]);
    if (isCorrect) {
      setQuizCorrectCount((c) => c + 1);
    } else {
      setQuizWrongList((prev) => [...prev, currentQuiz.card]);
      addWrongCard(currentQuiz.card);
    }
  };

  const handleNextQuiz = () => {
    if (quizIndex + 1 < quizItems.length) {
      setQuizIndex(quizIndex + 1);
      setSelectedOption(null);
    } else {
      finalizeSession({
        modeLabel: 'Trắc nghiệm Kanji – Cách đọc',
        correctCount: quizCorrectCount,
        totalCount: quizItems.length,
        wrongCards: quizWrongList,
        details: quizDetails,
      });
    }
  };

  // --- Handlers: Match Mode ---
  const checkMatch = (leftId, rightId) => {
    if (leftId === rightId) {
      const nextMatched = [...matchedIds, leftId];
      setMatchedIds(nextMatched);
      setSelectedLeftId(null);
      setSelectedRightId(null);
      setMismatchPair(null);

      if (nextMatched.length === deck.cards.length) {
        const uniqueWrongIds = Array.from(new Set(matchWrongIds));
        const wrongCards = deck.cards.filter((c) => uniqueWrongIds.includes(c.id));
        const correctCount = Math.max(0, deck.cards.length - wrongCards.length);
        const matchDetails = deck.cards.map((c) => {
          const hadMistake = uniqueWrongIds.includes(c.id);
          return {
            prompt: `${c.kanji} (${c.hiragana})`,
            userAnswer: hadMistake ? 'Ghép nhầm trước khi đúng' : c.meaning,
            correctAnswer: c.meaning,
            is_correct: !hadMistake,
            explanation: '',
          };
        });
        finalizeSession({
          modeLabel: 'Ghép cặp nhanh',
          correctCount,
          totalCount: deck.cards.length,
          wrongCards,
          details: matchDetails,
        });
      }
    } else {
      setMismatchPair({ leftId, rightId });
      const wrongCard = deck.cards.find((c) => c.id === leftId);
      if (wrongCard) {
        addWrongCard(wrongCard);
        setMatchWrongIds((prev) =>
          prev.includes(leftId) ? prev : [...prev, leftId]
        );
      }
      setTimeout(() => {
        setSelectedLeftId(null);
        setSelectedRightId(null);
        setMismatchPair(null);
      }, 650);
    }
  };

  const handlePickLeft = (id) => {
    if (matchedIds.includes(id) || mismatchPair) return;
    setSelectedLeftId(id);
    if (selectedRightId) {
      checkMatch(id, selectedRightId);
    }
  };

  const handlePickRight = (id) => {
    if (matchedIds.includes(id) || mismatchPair) return;
    setSelectedRightId(id);
    if (selectedLeftId) {
      checkMatch(selectedLeftId, id);
    }
  };

  // --- Render Summary Screen ---
  const renderSummary = () => {
    const isGreat = summary.score >= 80;
    return (
      <div className="paper-card p-6 sm:p-8 text-center max-w-2xl mx-auto">
        <div className="flex justify-center mb-3">
          {isGreat ? (
            <DarumaIllustration className="w-28 h-28" />
          ) : (
            <ManekiNekoIllustration className="w-28 h-28" />
          )}
        </div>

        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#EDF4EE] text-[#4A7C59] border border-[#C6DFCD] mb-3">
          <Sparkles className="w-3.5 h-3.5" />
          Hoàn thành • {summary.modeLabel}
        </span>

        <h2 className="font-jp font-bold text-2xl sm:text-3xl text-[#2C3531] mb-1">
          {isGreat
            ? `Xuất sắc lắm, ${studentName}! おめでとう！`
            : `Cố lên nhé, ${studentName}! がんばったね！`}
        </h2>
        <p className="text-sm text-[#6B726E] mb-6">
          Kết quả của em đã được lưu tự động vào bảng theo dõi của Trang Sensei.
        </p>

        <div className="grid grid-cols-3 gap-3 mb-6">
          <div className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#E6E0D4]">
            <div className="text-xs text-[#6B726E] mb-1">Điểm số</div>
            <div className="font-jp font-extrabold text-2xl text-[#4A7C59]">
              {summary.score}/100
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#E6E0D4]">
            <div className="text-xs text-[#6B726E] mb-1">Chính xác</div>
            <div className="font-jp font-extrabold text-2xl text-[#2C3531]">
              {summary.correctCount}/{summary.totalCount}
            </div>
          </div>
          <div className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#E6E0D4]">
            <div className="text-xs text-[#6B726E] mb-1">Thời gian</div>
            <div className="font-jp font-bold text-lg sm:text-xl text-[#E07A5F]">
              {formatDuration(summary.durationSeconds)}
            </div>
          </div>
        </div>

        {summary.wrongCards.length > 0 && (
          <div className="text-left mb-6 p-4 rounded-xl bg-[#FDF0EC] border border-[#F0CBC4]">
            <h3 className="font-jp font-bold text-sm text-[#B54C35] mb-2.5">
              Các từ cần ôn lại ({summary.wrongCards.length} từ):
            </h3>
            <div className="grid sm:grid-cols-2 gap-2">
              {summary.wrongCards.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between bg-white px-3 py-2 rounded-lg border border-[#F0CBC4]"
                >
                  <div>
                    <span className="font-jp font-bold text-[#2C3531] mr-2">
                      {c.kanji}
                    </span>
                    <span className="text-xs text-[#6B726E]">({c.hiragana})</span>
                    <div className="text-xs text-[#6B726E]">{c.meaning}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => speakJapanese(c.kanji)}
                    className="p-1.5 rounded-lg text-[#4A7C59] hover:bg-[#EDF4EE] cursor-pointer"
                    title="Nghe phát âm"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-center gap-3">
          {wrongCardsArray.length > 0 && (
            <button
              type="button"
              onClick={() => switchMode('review')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#E07A5F] hover:bg-[#C9654B] text-white font-semibold text-sm shadow-sm cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              Ôn lại {wrongCardsArray.length} từ hay sai
            </button>
          )}
          <button
            type="button"
            onClick={() => resetModeState(mode)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#4A7C59] hover:bg-[#3B6448] text-white font-semibold text-sm shadow-sm cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            Luyện lại chế độ này
          </button>
          <button
            type="button"
            onClick={onExit}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white hover:bg-[#FAF7F2] text-[#2C3531] border border-[#E6E0D4] font-semibold text-sm cursor-pointer"
          >
            Về danh sách bài
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <button
          type="button"
          onClick={onExit}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#6B726E] hover:text-[#2C3531] cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Quay lại
        </button>

        <div className="flex items-center gap-2">
          <span
            className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${levelInfo.badgeBg} ${levelInfo.badgeText} ${levelInfo.border}`}
          >
            {levelInfo.code}
          </span>
          <h1 className="font-jp font-bold text-lg sm:text-xl text-[#2C3531]">
            {deck.title}
          </h1>
        </div>

        <span className="text-xs font-medium text-[#6B726E] bg-white px-3 py-1 rounded-full border border-[#E6E0D4]">
          Học viên: <strong className="text-[#2C3531]">{studentName}</strong>
        </span>
      </div>

      {/* 4 Mode Tabs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mb-6">
        {MODES.map((m) => {
          const isActive = mode === m.id;
          const badgeCount = m.id === 'review' ? wrongCardsArray.length : null;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => switchMode(m.id)}
              className={`relative flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs sm:text-sm font-semibold border transition-all cursor-pointer ${
                isActive
                  ? 'bg-[#4A7C59] text-white border-[#4A7C59] shadow-sm'
                  : 'bg-white text-[#6B726E] border-[#E6E0D4] hover:border-[#4A7C59]/50 hover:text-[#2C3531]'
              }`}
            >
              <span className="truncate">{m.short}</span>
              {badgeCount !== null && badgeCount > 0 && (
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[11px] font-bold ${
                    isActive
                      ? 'bg-white text-[#4A7C59]'
                      : 'bg-[#E07A5F] text-white'
                  }`}
                >
                  {badgeCount}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Main Content */}
      {summary ? (
        renderSummary()
      ) : (
        <>
          {/* MODE 1: FLIP CARDS */}
          {mode === 'flip' && currentFlipCard && (
            <div className="max-w-xl mx-auto">
              {/* Progress */}
              <div className="flex items-center justify-between text-xs text-[#6B726E] mb-2">
                <span>
                  Thẻ {flipIndex + 1} / {deck.cards.length}
                </span>
                <span>
                  Đã nhớ: <strong className="text-[#4A7C59]">{flipKnownIds.length}</strong> • Cần ôn:{' '}
                  <strong className="text-[#E07A5F]">{flipWrongIds.length}</strong>
                </span>
              </div>
              <div className="w-full h-2 rounded-full bg-[#E6E0D4] overflow-hidden mb-5">
                <div
                  className="h-full bg-[#4A7C59] transition-all duration-300"
                  style={{
                    width: `${((flipIndex + 1) / deck.cards.length) * 100}%`,
                  }}
                />
              </div>

              {/* 3D Flip Card */}
              <div
                onClick={() => setIsFlipped((f) => !f)}
                className="perspective-1000 cursor-pointer select-none mb-5"
              >
                <div
                  className={`relative w-full min-h-[300px] sm:min-h-[330px] transition-transform duration-500 transform-style-3d ${
                    isFlipped ? 'rotate-y-180' : ''
                  }`}
                >
                  {/* Front */}
                  <div className="absolute inset-0 backface-hidden paper-card p-6 sm:p-8 flex flex-col items-center justify-between">
                    <div className="w-full flex items-center justify-between">
                      <span
                        className={`text-xs font-bold px-2.5 py-0.5 rounded-full border ${levelInfo.badgeBg} ${levelInfo.badgeText} ${levelInfo.border}`}
                      >
                        {currentFlipCard.level || deck.level}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          speakJapanese(currentFlipCard.kanji);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#EDF4EE] text-[#4A7C59] hover:bg-[#DCECE0] text-xs font-semibold cursor-pointer"
                      >
                        <Volume2 className="w-4 h-4" />
                        Nghe phát âm
                      </button>
                    </div>

                    <div className="text-center my-4">
                      <div className="font-jp font-extrabold text-5xl sm:text-6xl text-[#2C3531] tracking-wide mb-3">
                        {currentFlipCard.kanji}
                      </div>
                      <p className="text-xs text-[#6B726E]">
                        Chạm vào thẻ để lật xem cách đọc &amp; nghĩa tiếng Việt
                      </p>
                    </div>

                    <div className="text-xs text-[#9CA39F]">Mặt trước • Kanji / Từ vựng</div>
                  </div>

                  {/* Back */}
                  <div className="absolute inset-0 backface-hidden rotate-y-180 paper-card bg-[#FFFDF9] p-6 sm:p-8 flex flex-col justify-between">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#4A7C59]">
                        Mặt sau • Giải nghĩa
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          speakJapanese(currentFlipCard.kanji);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#EDF4EE] text-[#4A7C59] hover:bg-[#DCECE0] text-xs font-semibold cursor-pointer"
                      >
                        <Volume2 className="w-4 h-4" />
                        Đọc từ
                      </button>
                    </div>

                    <div className="text-center my-2">
                      <div className="font-jp text-lg text-[#4A7C59] font-bold mb-1">
                        {currentFlipCard.hiragana}
                      </div>
                      <div className="font-jp font-extrabold text-3xl text-[#2C3531] mb-2">
                        {currentFlipCard.kanji}
                      </div>
                      <div className="inline-block px-4 py-1.5 rounded-xl bg-[#FDF0EC] text-[#C9654B] font-bold text-lg">
                        {currentFlipCard.meaning}
                      </div>
                    </div>

                    {currentFlipCard.exampleJp && (
                      <div className="p-3.5 rounded-xl bg-[#FAF7F2] border border-[#E6E0D4] text-left">
                        <div className="flex items-start justify-between gap-2">
                          <p className="font-jp text-sm text-[#2C3531] font-medium leading-relaxed">
                            {currentFlipCard.exampleJp}
                          </p>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              speakJapanese(currentFlipCard.exampleJp);
                            }}
                            className="shrink-0 p-1.5 rounded-lg text-[#4A7C59] hover:bg-[#EDF4EE] cursor-pointer"
                            title="Nghe câu ví dụ"
                          >
                            <Volume2 className="w-4 h-4" />
                          </button>
                        </div>
                        {currentFlipCard.exampleVi && (
                          <p className="text-xs text-[#6B726E] mt-1">
                            → {currentFlipCard.exampleVi}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Action buttons */}
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => handleFlipDecision(false)}
                  className="flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl bg-[#FDF0EC] hover:bg-[#F9DFD6] text-[#B54C35] border border-[#F0CBC4] font-semibold text-sm sm:text-base transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  Cần ôn lại
                </button>
                <button
                  type="button"
                  onClick={() => handleFlipDecision(true)}
                  className="flex items-center justify-center gap-2 py-3.5 px-4 rounded-xl bg-[#4A7C59] hover:bg-[#3B6448] text-white font-semibold text-sm sm:text-base shadow-sm transition-colors cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Đã nhớ
                </button>
              </div>
            </div>
          )}

          {/* MODE 2: JLPT KANJI - READING QUIZ */}
          {mode === 'quiz' && currentQuiz && (
            <div className="max-w-xl mx-auto">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <span className="text-xs font-medium text-[#6B726E]">
                  Câu {quizIndex + 1} / {quizItems.length} • Đúng:{' '}
                  <strong className="text-[#4A7C59]">{quizCorrectCount}</strong>
                </span>
                <div className="inline-flex rounded-lg bg-[#EFEAE0] p-0.5 border border-[#E6E0D4] text-xs">
                  <button
                    type="button"
                    onClick={() => {
                      setQuizDirection('kanji-to-hira');
                      resetModeState('quiz', 'kanji-to-hira');
                    }}
                    className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                      quizDirection === 'kanji-to-hira'
                        ? 'bg-white text-[#4A7C59] shadow-xs'
                        : 'text-[#6B726E]'
                    }`}
                  >
                    Kanji → Hiragana
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setQuizDirection('hira-to-kanji');
                      resetModeState('quiz', 'hira-to-kanji');
                    }}
                    className={`px-2.5 py-1 rounded-md font-semibold cursor-pointer ${
                      quizDirection === 'hira-to-kanji'
                        ? 'bg-white text-[#4A7C59] shadow-xs'
                        : 'text-[#6B726E]'
                    }`}
                  >
                    Hiragana → Kanji
                  </button>
                </div>
              </div>

              <div className="paper-card p-6 sm:p-8 text-center mb-4">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#6B726E] mb-2">
                  {quizDirection === 'kanji-to-hira'
                    ? 'Chọn cách đọc Hiragana đúng cho từ sau:'
                    : 'Chọn chữ Kanji đúng cho cách đọc sau:'}
                </p>
                <div className="font-jp font-extrabold text-4xl sm:text-5xl text-[#2C3531] my-4">
                  {currentQuiz.prompt}
                </div>
                <button
                  type="button"
                  onClick={() => speakJapanese(currentQuiz.card.kanji)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#FAF7F2] border border-[#E6E0D4] text-xs font-semibold text-[#4A7C59] hover:bg-[#EDF4EE] cursor-pointer"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  Nghe gợi ý phát âm
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
                {currentQuiz.options.map((opt) => {
                  const isAnswered = selectedOption !== null;
                  const isCorrect = opt === currentQuiz.correct;
                  const isPicked = opt === selectedOption;

                  let style =
                    'bg-white border-[#E6E0D4] text-[#2C3531] hover:border-[#4A7C59] hover:bg-[#F7FBF8]';
                  if (isAnswered) {
                    if (isCorrect) {
                      style = 'bg-[#EDF4EE] border-[#4A7C59] text-[#2B5238]';
                    } else if (isPicked) {
                      style = 'bg-[#FDF0EC] border-[#E07A5F] text-[#B54C35]';
                    } else {
                      style = 'bg-[#FAF7F2] border-[#E6E0D4] text-[#9CA39F]';
                    }
                  }

                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={isAnswered}
                      onClick={() => handleSelectQuizOption(opt)}
                      className={`flex items-center justify-between p-4 rounded-xl border-2 font-jp font-bold text-xl transition-all cursor-pointer disabled:cursor-default ${style}`}
                    >
                      <span>{opt}</span>
                      {isAnswered && isCorrect && (
                        <CheckCircle2 className="w-5 h-5 text-[#4A7C59]" />
                      )}
                      {isAnswered && isPicked && !isCorrect && (
                        <XCircle className="w-5 h-5 text-[#E07A5F]" />
                      )}
                    </button>
                  );
                })}
              </div>

              {selectedOption !== null && (
                <div className="paper-card p-4 flex flex-wrap items-center justify-between gap-3 bg-[#FFFDF9]">
                  <div className="text-sm">
                    <span className="font-jp font-bold text-[#2C3531] mr-1.5">
                      {currentQuiz.card.kanji} ({currentQuiz.card.hiragana})
                    </span>
                    <span className="text-[#6B726E]">— {currentQuiz.card.meaning}</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleNextQuiz}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#E07A5F] hover:bg-[#C9654B] text-white font-semibold text-sm cursor-pointer"
                  >
                    {quizIndex + 1 < quizItems.length ? 'Câu tiếp theo' : 'Xem kết quả'}
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          )}

          {/* MODE 3: QUICK MATCH */}
          {mode === 'match' && (
            <div className="max-w-3xl mx-auto">
              <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                <p className="text-sm text-[#6B726E] flex items-center gap-1.5">
                  <Link2 className="w-4 h-4 text-[#4A7C59]" />
                  Chọn 1 từ tiếng Nhật bên trái và ghép với nghĩa tiếng Việt bên phải.
                </p>
                <span className="text-xs font-semibold px-3 py-1 rounded-full bg-[#EDF4EE] text-[#4A7C59] border border-[#C6DFCD]">
                  Đã ghép: {matchedIds.length}/{deck.cards.length}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:gap-5">
                {/* Left: Japanese */}
                <div className="space-y-2.5">
                  <div className="text-xs font-bold uppercase tracking-wider text-[#6B726E] px-1">
                    Tiếng Nhật
                  </div>
                  {matchLeft.map((card) => {
                    const isMatched = matchedIds.includes(card.id);
                    const isSelected = selectedLeftId === card.id;
                    const isMismatch = mismatchPair?.leftId === card.id;

                    let cls =
                      'bg-white border-[#E6E0D4] text-[#2C3531] hover:border-[#4A7C59]';
                    if (isMatched) {
                      cls = 'bg-[#EDF4EE] border-[#C6DFCD] text-[#4A7C59] opacity-70';
                    } else if (isMismatch) {
                      cls = 'bg-[#FDF0EC] border-[#E07A5F] text-[#B54C35]';
                    } else if (isSelected) {
                      cls = 'bg-[#EDF4EE] border-[#4A7C59] text-[#2C3531] ring-2 ring-[#4A7C59]/25';
                    }

                    return (
                      <button
                        key={card.id}
                        type="button"
                        disabled={isMatched}
                        onClick={() => handlePickLeft(card.id)}
                        className={`w-full p-3.5 rounded-xl border-2 text-left flex items-center justify-between transition-all cursor-pointer disabled:cursor-default ${cls}`}
                      >
                        <div>
                          <div className="font-jp font-bold text-lg sm:text-xl leading-tight">
                            {card.kanji}
                          </div>
                          <div className="text-xs text-[#6B726E] mt-0.5">
                            {card.hiragana}
                          </div>
                        </div>
                        {isMatched && <Check className="w-5 h-5 text-[#4A7C59]" />}
                      </button>
                    );
                  })}
                </div>

                {/* Right: Vietnamese meaning */}
                <div className="space-y-2.5">
                  <div className="text-xs font-bold uppercase tracking-wider text-[#6B726E] px-1">
                    Nghĩa tiếng Việt
                  </div>
                  {matchRight.map((card) => {
                    const isMatched = matchedIds.includes(card.id);
                    const isSelected = selectedRightId === card.id;
                    const isMismatch = mismatchPair?.rightId === card.id;

                    let cls =
                      'bg-white border-[#E6E0D4] text-[#2C3531] hover:border-[#E07A5F]';
                    if (isMatched) {
                      cls = 'bg-[#EDF4EE] border-[#C6DFCD] text-[#4A7C59] opacity-70';
                    } else if (isMismatch) {
                      cls = 'bg-[#FDF0EC] border-[#E07A5F] text-[#B54C35]';
                    } else if (isSelected) {
                      cls = 'bg-[#FDF0EC] border-[#E07A5F] text-[#2C3531] ring-2 ring-[#E07A5F]/25';
                    }

                    return (
                      <button
                        key={card.id}
                        type="button"
                        disabled={isMatched}
                        onClick={() => handlePickRight(card.id)}
                        className={`w-full min-h-[68px] p-3.5 rounded-xl border-2 text-left flex items-center justify-between transition-all cursor-pointer disabled:cursor-default ${cls}`}
                      >
                        <span className="font-semibold text-sm sm:text-base">
                          {card.meaning}
                        </span>
                        {isMatched && <Check className="w-5 h-5 text-[#4A7C59]" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* MODE 4: REVIEW WRONG WORDS */}
          {mode === 'review' && (
            <div className="max-w-xl mx-auto">
              {wrongCardsArray.length === 0 ? (
                <div className="paper-card p-8 text-center">
                  <div className="flex justify-center mb-3">
                    <ManekiNekoIllustration className="w-24 h-24" />
                  </div>
                  <h3 className="font-jp font-bold text-xl text-[#2C3531] mb-2">
                    Chưa có từ nào cần ôn lại!
                  </h3>
                  <p className="text-sm text-[#6B726E] mb-5">
                    Trong lúc em lật thẻ, làm trắc nghiệm hoặc ghép cặp, các từ làm sai hoặc đánh dấu &quot;Cần ôn lại&quot; sẽ tự động gom vào đây.
                  </p>
                  <button
                    type="button"
                    onClick={() => switchMode('quiz')}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#4A7C59] hover:bg-[#3B6448] text-white font-semibold text-sm cursor-pointer"
                  >
                    Thử sức Trắc nghiệm Kanji ngay
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <div>
                  <div className="flex items-center justify-between text-xs text-[#6B726E] mb-3">
                    <span>
                      Đang ôn tập{' '}
                      <strong className="text-[#E07A5F]">
                        {wrongCardsArray.length} từ hay sai
                      </strong>
                    </span>
                    <span>
                      Thẻ {Math.min(reviewIndex + 1, wrongCardsArray.length)} /{' '}
                      {wrongCardsArray.length}
                    </span>
                  </div>

                  {(() => {
                    const safeIdx = Math.min(reviewIndex, wrongCardsArray.length - 1);
                    const card = wrongCardsArray[safeIdx];
                    return (
                      <div>
                        <div
                          onClick={() => setReviewFlipped((f) => !f)}
                          className="paper-card p-7 text-center cursor-pointer mb-4 bg-[#FFFDF9]"
                        >
                          <div className="flex justify-between items-center mb-4">
                            <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-[#FDF0EC] text-[#B54C35] border border-[#F0CBC4]">
                              Từ cần ghi nhớ kỹ
                            </span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                speakJapanese(card.kanji);
                              }}
                              className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#EDF4EE] text-[#4A7C59] text-xs font-semibold cursor-pointer"
                            >
                              <Volume2 className="w-3.5 h-3.5" />
                              Nghe
                            </button>
                          </div>

                          <div className="font-jp font-extrabold text-5xl text-[#2C3531] mb-3">
                            {card.kanji}
                          </div>

                          {reviewFlipped ? (
                            <div className="pt-3 border-t border-[#E6E0D4] space-y-2">
                              <div className="font-jp font-bold text-xl text-[#4A7C59]">
                                {card.hiragana}
                              </div>
                              <div className="text-lg font-bold text-[#E07A5F]">
                                {card.meaning}
                              </div>
                              {card.exampleJp && (
                                <p className="text-xs text-[#6B726E] pt-1">
                                  {card.exampleJp} — {card.exampleVi}
                                </p>
                              )}
                            </div>
                          ) : (
                            <p className="text-xs text-[#6B726E]">
                              Chạm để xem đáp án &amp; ví dụ
                            </p>
                          )}
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <button
                            type="button"
                            onClick={() => {
                              setReviewFlipped(false);
                              setReviewIndex((safeIdx + 1) % wrongCardsArray.length);
                            }}
                            className="py-3 px-4 rounded-xl bg-white border border-[#E6E0D4] text-[#2C3531] font-semibold text-sm hover:bg-[#FAF7F2] cursor-pointer"
                          >
                            Giữ lại, xem từ tiếp
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              removeWrongCard(card.id);
                              setReviewFlipped(false);
                              setReviewIndex(0);
                            }}
                            className="py-3 px-4 rounded-xl bg-[#4A7C59] hover:bg-[#3B6448] text-white font-semibold text-sm cursor-pointer"
                          >
                            Đã thuộc từ này!
                          </button>
                        </div>
                      </div>
                    );
                  })()}
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
