import { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { ExamSession } from './components/ExamSession';
import { FlashcardSession } from './components/FlashcardSession';
import { Header } from './components/Header';
import { NameEntryModal } from './components/NameEntryModal';
import { StudentView } from './components/StudentView';
import { TeacherView } from './components/TeacherView';
import { QUESTION_BANK } from './data/mockData';
import {
  buildAssignmentLink,
  buildZaloMessage,
  copyTextToClipboard,
  loadDecks,
  loadExams,
  loadLastStudentName,
  loadResults,
  resetAllDemoData,
  saveDecks,
  saveExams,
  saveLastStudentName,
  saveResults,
} from './utils/storage';

function readUrlAssignment() {
  const params = new URLSearchParams(window.location.search);
  const type = params.get('type');
  const id = params.get('id');
  if ((type === 'flashcard' || type === 'exam') && id) {
    return { type, id };
  }
  return null;
}

function updateUrlQuery(type, id) {
  const url = new URL(window.location.href);
  if (type && id) {
    url.searchParams.set('type', type);
    url.searchParams.set('id', id);
  } else {
    url.searchParams.delete('type');
    url.searchParams.delete('id');
  }
  window.history.replaceState({}, '', url.toString());
}

export function App() {
  const [decks, setDecks] = useState(() => loadDecks());
  const [exams, setExams] = useState(() => loadExams());
  const [results, setResults] = useState(() => loadResults());
  const [role, setRole] = useState('student');
  const [studentName, setStudentName] = useState(() => loadLastStudentName());

  // Pending assignment waiting for student name modal
  const [pendingAssignment, setPendingAssignment] = useState(() => {
    const fromUrl = readUrlAssignment();
    if (!fromUrl) return null;
    if (fromUrl.type === 'flashcard') {
      const found = loadDecks().find((d) => d.id === fromUrl.id);
      if (found) {
        return {
          type: 'flashcard',
          id: found.id,
          title: found.title,
          level: found.level,
          count: found.cards.length,
        };
      }
    } else if (fromUrl.type === 'exam') {
      const found = loadExams().find((e) => e.id === fromUrl.id);
      if (found) {
        return {
          type: 'exam',
          id: found.id,
          title: found.title,
          level: found.level,
          count: found.questionIds.length,
          durationMinutes: found.durationMinutes,
        };
      }
    }
    return null;
  });

  // Active session after entering name
  const [activeSession, setActiveSession] = useState(null);
  const [toast, setToast] = useState('');

  const showToast = useCallback((message) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(''), 2800);
    return () => clearTimeout(t);
  }, [toast]);

  // Listen to browser back/forward
  useEffect(() => {
    const onPopState = () => {
      const fromUrl = readUrlAssignment();
      if (!fromUrl) {
        setActiveSession(null);
        setPendingAssignment(null);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const handleOpenFlashcard = (deck) => {
    setRole('student');
    setActiveSession(null);
    updateUrlQuery('flashcard', deck.id);
    setPendingAssignment({
      type: 'flashcard',
      id: deck.id,
      title: deck.title,
      level: deck.level,
      count: deck.cards.length,
    });
  };

  const handleOpenExam = (exam) => {
    setRole('student');
    setActiveSession(null);
    updateUrlQuery('exam', exam.id);
    setPendingAssignment({
      type: 'exam',
      id: exam.id,
      title: exam.title,
      level: exam.level,
      count: exam.questionIds.length,
      durationMinutes: exam.durationMinutes,
    });
  };

  const handleConfirmName = (enteredName) => {
    setStudentName(enteredName);
    saveLastStudentName(enteredName);
    if (pendingAssignment) {
      setActiveSession({
        type: pendingAssignment.type,
        id: pendingAssignment.id,
        studentName: enteredName,
      });
      setPendingAssignment(null);
    }
  };

  const handleCancelModal = () => {
    setPendingAssignment(null);
    updateUrlQuery(null, null);
  };

  const handleExitSession = () => {
    setActiveSession(null);
    updateUrlQuery(null, null);
  };

  const handleSwitchRole = (nextRole) => {
    setRole(nextRole);
    setActiveSession(null);
    setPendingAssignment(null);
    updateUrlQuery(null, null);
  };

  const handleGoHome = () => {
    setActiveSession(null);
    setPendingAssignment(null);
    updateUrlQuery(null, null);
  };

  const handleSaveResult = useCallback((record) => {
    setResults((prev) => {
      const next = [record, ...prev];
      saveResults(next);
      return next;
    });
  }, []);

  const handleCreateDeck = (newDeck) => {
    setDecks((prev) => {
      const next = [newDeck, ...prev];
      saveDecks(next);
      return next;
    });
    showToast(`Đã tạo bộ Flashcard "${newDeck.title}"!`);
  };

  const handleCreateExam = (newExam) => {
    setExams((prev) => {
      const next = [newExam, ...prev];
      saveExams(next);
      return next;
    });
    showToast(`Đã tạo đề thi "${newExam.title}"!`);
  };

  const handleCopyLink = async (type, id) => {
    const link = buildAssignmentLink(type, id);
    await copyTextToClipboard(link);
    showToast('Đã copy link giao bài! Dán sang tab mới để vào làm bài ngay.');
  };

  const handleCopyZalo = async (item) => {
    const message = buildZaloMessage(item);
    await copyTextToClipboard(message);
    showToast('Đã copy lời nhắn giao bài kèm link để gửi nhóm Zalo!');
  };

  const handleResetDemo = () => {
    const fresh = resetAllDemoData();
    setDecks(fresh.decks);
    setExams(fresh.exams);
    setResults(fresh.results);
    showToast('Đã khôi phục toàn bộ dữ liệu mẫu ban đầu.');
  };

  const activeDeck = useMemo(
    () =>
      activeSession?.type === 'flashcard'
        ? decks.find((d) => d.id === activeSession.id)
        : null,
    [activeSession, decks]
  );

  const activeExam = useMemo(
    () =>
      activeSession?.type === 'exam'
        ? exams.find((e) => e.id === activeSession.id)
        : null,
    [activeSession, exams]
  );

  const previousWrongForActiveDeck = useMemo(() => {
    if (!activeDeck || !activeSession) return [];
    const matchedResults = results.filter(
      (r) =>
        r.assignmentType === 'flashcard' &&
        r.assignmentId === activeDeck.id &&
        r.studentName.toLowerCase() === activeSession.studentName.toLowerCase()
    );
    return matchedResults.flatMap((r) => r.wrongWords || []);
  }, [activeDeck, activeSession, results]);

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF7F2] text-[#2C3531]">
      <Header
        role={role}
        onSwitchRole={handleSwitchRole}
        onGoHome={handleGoHome}
        studentName={studentName}
      />

      <main className="flex-1 washi-dots">
        {activeDeck ? (
          <FlashcardSession
            key={activeDeck.id}
            deck={activeDeck}
            studentName={activeSession.studentName}
            previousWrongCards={previousWrongForActiveDeck}
            onSaveResult={handleSaveResult}
            onExit={handleExitSession}
          />
        ) : activeExam ? (
          <ExamSession
            key={activeExam.id}
            exam={activeExam}
            questionBank={QUESTION_BANK}
            studentName={activeSession.studentName}
            onSaveResult={handleSaveResult}
            onExit={handleExitSession}
          />
        ) : role === 'teacher' ? (
          <TeacherView
            decks={decks}
            exams={exams}
            questionBank={QUESTION_BANK}
            results={results}
            onCreateDeck={handleCreateDeck}
            onCreateExam={handleCreateExam}
            onCopyLink={handleCopyLink}
            onCopyZalo={handleCopyZalo}
            onPreviewFlashcard={handleOpenFlashcard}
            onPreviewExam={handleOpenExam}
            onResetDemo={handleResetDemo}
          />
        ) : (
          <StudentView
            decks={decks}
            exams={exams}
            onSelectFlashcard={handleOpenFlashcard}
            onSelectExam={handleOpenExam}
            onCopyLink={handleCopyLink}
          />
        )}
      </main>

      <footer className="border-t border-[#E6E0D4] bg-[#FAF7F2] py-5 text-center text-xs text-[#6B726E]">
        <div className="max-w-6xl mx-auto px-4">
          <span className="font-jp font-bold text-[#4A7C59]">Trang Sensei</span> — Sổ tay học tiếng Nhật &amp; Luyện thi JLPT (N5 – N1) • Dữ liệu lưu trực tiếp trên trình duyệt của bạn.
        </div>
      </footer>

      {/* Quizizz/Azota-style Student Name Entry Modal */}
      {pendingAssignment && (
        <NameEntryModal
          assignment={pendingAssignment}
          defaultName={studentName}
          onConfirm={handleConfirmName}
          onCancel={handleCancelModal}
        />
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 max-w-sm bg-[#2C3531] text-[#FAF7F2] px-4 py-3 rounded-xl shadow-lg flex items-center gap-2.5 text-sm font-medium border border-[#4A7C59]">
          <CheckCircle2 className="w-4 h-4 text-[#8BC39A] shrink-0" />
          <span>{toast}</span>
        </div>
      )}
    </div>
  );
}

export default App;
