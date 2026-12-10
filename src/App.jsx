import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { ExamSession } from './components/ExamSession';
import { FlashcardSession } from './components/FlashcardSession';
import { Header } from './components/Header';
import { LoginView } from './components/LoginView';
import { StudentView } from './components/StudentView';
import { TeacherView } from './components/TeacherView';
import { QUESTION_BANK } from './data/mockData';
import { isSupabaseConfigured, supabase } from './lib/supabase';
import {
  bulkInsertQuestions,
  callManageStudentApi,
  createClass,
  createExam,
  createFlashcardSet,
  createQuestion,
  createSubmission,
  deleteExam,
  deleteFlashcardSet,
  deleteQuestion,
  fetchClasses,
  fetchExams,
  fetchFlashcardSets,
  fetchProfile,
  fetchQuestions,
  fetchStudents,
  fetchSubmissions,
  seedDemoData,
  seedSampleQuestions,
  toggleClassStatus,
  updateClass,
  updateExam,
  updateFlashcardSet,
  updateQuestion,
} from './services/supabaseService';
import {
  buildAssignmentLink,
  buildZaloMessage,
  copyTextToClipboard,
  downloadJsonBackup,
} from './utils/storage';

const LOCKED_ACCOUNT_MESSAGE =
  'Tài khoản của bạn đã bị tạm khóa. Vui lòng liên hệ Trang Sensei.';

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
  const [authLoading, setAuthLoading] = useState(isSupabaseConfigured);
  const [authError, setAuthError] = useState('');
  const [profile, setProfile] = useState(null);

  const [dataLoading, setDataLoading] = useState(false);
  const [classes, setClasses] = useState([]);
  const [decks, setDecks] = useState([]);
  const [exams, setExams] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [students, setStudents] = useState([]);

  const [activeSession, setActiveSession] = useState(null);
  const [toast, setToast] = useState(null);
  const currentUserIdRef = useRef(null);

  const showToast = useCallback((message, variant = 'success') => {
    setToast({ message, variant });
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  const loadWorkspaceData = useCallback(
    async (userProfile) => {
      setDataLoading(true);
      try {
        const isTeacherRole = userProfile.role === 'teacher';
        const studentClassId = !isTeacherRole ? userProfile.class_id || null : null;

        const [
          fetchedClasses,
          fetchedDecks,
          fetchedExams,
          fetchedSubs,
          fetchedStudents,
          fetchedQuestions,
        ] = await Promise.all([
          fetchClasses().catch(() => []),
          isTeacherRole
            ? fetchFlashcardSets()
            : studentClassId
            ? fetchFlashcardSets(studentClassId)
            : Promise.resolve([]),
          isTeacherRole
            ? fetchExams()
            : studentClassId
            ? fetchExams(studentClassId)
            : Promise.resolve([]),
          fetchSubmissions({
            role: userProfile.role,
            studentId: userProfile.id,
          }),
          isTeacherRole ? fetchStudents() : Promise.resolve([]),
          isTeacherRole ? fetchQuestions() : Promise.resolve([]),
        ]);

        setClasses(fetchedClasses);
        setDecks(fetchedDecks);
        setExams(fetchedExams);
        setSubmissions(fetchedSubs);
        setStudents(fetchedStudents);
        setQuestions(fetchedQuestions);

        const fromUrl = readUrlAssignment();
        if (fromUrl) {
          if (
            fromUrl.type === 'flashcard' &&
            fetchedDecks.some((d) => String(d.id) === String(fromUrl.id))
          ) {
            setActiveSession({
              type: 'flashcard',
              id: fromUrl.id,
              studentName: userProfile.full_name || userProfile.username,
            });
          } else if (
            fromUrl.type === 'exam' &&
            fetchedExams.some((e) => String(e.id) === String(fromUrl.id))
          ) {
            setActiveSession({
              type: 'exam',
              id: fromUrl.id,
              studentName: userProfile.full_name || userProfile.username,
            });
          }
        }
      } catch (err) {
        showToast(
          err?.message || 'Không thể tải dữ liệu lớp học. Vui lòng thử lại.',
          'error'
        );
      } finally {
        setDataLoading(false);
      }
    },
    [showToast]
  );

  const verifyAndLoadSession = useCallback(
    async (session) => {
      const nextUserId = session?.user?.id || null;

      if (!nextUserId) {
        currentUserIdRef.current = null;
        setProfile(null);
        setActiveSession(null);
        setClasses([]);
        setDecks([]);
        setExams([]);
        setQuestions([]);
        setSubmissions([]);
        setStudents([]);
        setAuthLoading(false);
        return;
      }

      if (currentUserIdRef.current === nextUserId) {
        setAuthLoading(false);
        return;
      }

      currentUserIdRef.current = nextUserId;

      try {
        const userProfile = await fetchProfile(nextUserId);

        if (!userProfile) {
          currentUserIdRef.current = null;
          await supabase.auth.signOut();
          setProfile(null);
          setAuthError(
            'Không tìm thấy hồ sơ người dùng. Vui lòng liên hệ Trang Sensei.'
          );
          setAuthLoading(false);
          return;
        }

        if (userProfile.is_active === false) {
          currentUserIdRef.current = null;
          await supabase.auth.signOut();
          setProfile(null);
          setAuthError(LOCKED_ACCOUNT_MESSAGE);
          setAuthLoading(false);
          return;
        }

        setAuthError('');
        setProfile(userProfile);
        setAuthLoading(false);
        await loadWorkspaceData(userProfile);
      } catch (err) {
        currentUserIdRef.current = null;
        await supabase.auth.signOut();
        setProfile(null);
        setAuthError(
          err?.message ||
            'Không thể xác minh tài khoản. Vui lòng đăng nhập lại.'
        );
        setAuthLoading(false);
      }
    },
    [loadWorkspaceData]
  );

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      return undefined;
    }

    let mounted = true;
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (mounted) {
        verifyAndLoadSession(session);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;
      if (event === 'TOKEN_REFRESHED') return;
      if (
        session?.user?.id &&
        currentUserIdRef.current === session.user.id
      ) {
        return;
      }
      verifyAndLoadSession(session);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [verifyAndLoadSession]);

  useEffect(() => {
    const onPopState = () => {
      const fromUrl = readUrlAssignment();
      if (!fromUrl) {
        setActiveSession(null);
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const handleSignOut = async () => {
    currentUserIdRef.current = null;
    if (supabase) {
      await supabase.auth.signOut();
    }
    setProfile(null);
    setActiveSession(null);
    updateUrlQuery(null, null);
  };

  const handleOpenFlashcard = (deck) => {
    if (!profile) return;
    updateUrlQuery('flashcard', deck.id);
    setActiveSession({
      type: 'flashcard',
      id: deck.id,
      studentName: profile.full_name || profile.username,
    });
  };

  const handleOpenExam = (exam) => {
    if (!profile) return;
    updateUrlQuery('exam', exam.id);
    setActiveSession({
      type: 'exam',
      id: exam.id,
      studentName: profile.full_name || profile.username,
    });
  };

  const handleExitSession = () => {
    setActiveSession(null);
    updateUrlQuery(null, null);
  };

  const handleSaveResult = useCallback(
    async (record) => {
      if (!profile) return;
      try {
        const saved = await createSubmission(record, profile.id);
        setSubmissions((prev) => [saved, ...prev]);
        showToast('Hệ thống đã tự động lưu kết quả làm bài!');
      } catch (err) {
        showToast(
          err?.message || 'Lưu kết quả chưa thành công. Vui lòng thử lại.',
          'error'
        );
      }
    },
    [profile, showToast]
  );

  // --- Class CRUD ---
  const handleCreateClass = async (payload) => {
    if (!profile) return false;
    try {
      const saved = await createClass(payload, profile.id);
      setClasses((prev) => [saved, ...prev]);
      showToast(`Đã tạo lớp "${saved.name}" thành công!`);
      return true;
    } catch (err) {
      showToast(err?.message || 'Không thể tạo lớp học.', 'error');
      return false;
    }
  };

  const handleUpdateClass = async (id, payload) => {
    try {
      const updated = await updateClass(id, payload);
      setClasses((prev) => prev.map((c) => (c.id === id ? updated : c)));
      showToast(`Đã cập nhật thông tin lớp "${updated.name}".`);
      return true;
    } catch (err) {
      showToast(err?.message || 'Không thể cập nhật lớp học.', 'error');
      return false;
    }
  };

  const handleToggleClassStatus = async (id, nextActive) => {
    try {
      const updated = await toggleClassStatus(id, nextActive);
      setClasses((prev) => prev.map((c) => (c.id === id ? updated : c)));
      showToast(
        nextActive
          ? `Đã mở lại lớp "${updated.name}".`
          : `Đã ẩn / kết thúc lớp "${updated.name}".`
      );
    } catch (err) {
      showToast(err?.message || 'Không thể đổi trạng thái lớp học.', 'error');
    }
  };

  // --- Flashcard CRUD ---
  const handleCreateDeck = async (deckPayload) => {
    if (!profile) return null;
    try {
      const saved = await createFlashcardSet(deckPayload, profile.id);
      setDecks((prev) => [saved, ...prev]);
      showToast(`Đã tạo bộ Flashcard "${saved.title}"!`);
      return saved;
    } catch (err) {
      showToast(err?.message || 'Không thể tạo bộ Flashcard.', 'error');
      return null;
    }
  };

  const handleUpdateDeck = async (id, deckPayload) => {
    try {
      const updated = await updateFlashcardSet(id, deckPayload);
      setDecks((prev) => prev.map((d) => (d.id === id ? updated : d)));
      showToast(`Đã cập nhật bộ Flashcard "${updated.title}"!`);
      return updated;
    } catch (err) {
      showToast(err?.message || 'Không thể cập nhật bộ Flashcard.', 'error');
      return null;
    }
  };

  const handleDeleteDeck = async (id) => {
    try {
      await deleteFlashcardSet(id);
      setDecks((prev) => prev.filter((d) => d.id !== id));
      showToast('Đã xóa bộ Flashcard khỏi danh sách.');
      return true;
    } catch (err) {
      showToast(err?.message || 'Không thể xóa bộ Flashcard.', 'error');
      return false;
    }
  };

  // --- Exam CRUD ---
  const handleCreateExam = async (examPayload) => {
    if (!profile) return null;
    try {
      const saved = await createExam(examPayload, profile.id);
      setExams((prev) => [saved, ...prev]);
      showToast(`Đã lưu đề thi "${saved.title}"!`);
      return saved;
    } catch (err) {
      showToast(err?.message || 'Không thể tạo đề thi.', 'error');
      return null;
    }
  };

  const handleUpdateExam = async (id, examPayload) => {
    try {
      const updated = await updateExam(id, examPayload);
      setExams((prev) => prev.map((e) => (e.id === id ? updated : e)));
      showToast(`Đã cập nhật đề thi "${updated.title}"!`);
      return updated;
    } catch (err) {
      showToast(err?.message || 'Không thể cập nhật đề thi.', 'error');
      return null;
    }
  };

  const handleDeleteExam = async (id) => {
    try {
      await deleteExam(id);
      setExams((prev) => prev.filter((e) => e.id !== id));
      showToast('Đã xóa đề thi khỏi danh sách.');
      return true;
    } catch (err) {
      showToast(err?.message || 'Không thể xóa đề thi.', 'error');
      return false;
    }
  };

  // --- Question Bank CRUD ---
  const handleCreateQuestion = async (payload) => {
    try {
      const saved = await createQuestion(payload);
      setQuestions((prev) => [saved, ...prev]);
      showToast('Đã thêm câu hỏi mới vào kho!');
      return true;
    } catch (err) {
      showToast(err?.message || 'Không thể thêm câu hỏi.', 'error');
      return false;
    }
  };

  const handleUpdateQuestion = async (id, payload) => {
    try {
      const updated = await updateQuestion(id, payload);
      setQuestions((prev) => prev.map((q) => (q.id === id ? updated : q)));
      showToast('Đã cập nhật câu hỏi thành công!');
      return true;
    } catch (err) {
      showToast(err?.message || 'Không thể cập nhật câu hỏi.', 'error');
      return false;
    }
  };

  const handleDeleteQuestion = async (id) => {
    try {
      await deleteQuestion(id);
      setQuestions((prev) => prev.filter((q) => q.id !== id));
      showToast('Đã xóa câu hỏi khỏi kho.');
      return true;
    } catch (err) {
      showToast(err?.message || 'Không thể xóa câu hỏi.', 'error');
      return false;
    }
  };

  const handleBulkImportQuestions = async (validPayloads) => {
    try {
      const inserted = await bulkInsertQuestions(validPayloads, 50);
      setQuestions((prev) => [...inserted, ...prev]);
      showToast(`Đã nhập thành công ${inserted.length} câu hỏi vào kho!`);
      return true;
    } catch (err) {
      showToast(err?.message || 'Nhập câu hỏi từ file chưa thành công.', 'error');
      return false;
    }
  };

  const handleSeedQuestions = async () => {
    try {
      const inserted = await seedSampleQuestions();
      setQuestions((prev) => [...inserted, ...prev]);
      showToast(`Đã nạp ${inserted.length} câu hỏi mẫu JLPT (N5–N1) vào kho!`);
    } catch (err) {
      showToast(err?.message || 'Không thể nạp câu hỏi mẫu.', 'error');
    }
  };

  const handleSeedDemo = async () => {
    if (!profile) return;
    try {
      const seeded = await seedDemoData(profile.id);
      setDecks((prev) => [...seeded.decks, ...prev]);
      setExams((prev) => [...seeded.exams, ...prev]);
      showToast(
        `Đã nạp ${seeded.decks.length} bộ Flashcard và ${seeded.exams.length} đề thi mẫu (N5–N3)!`
      );
    } catch (err) {
      showToast(err?.message || 'Không thể nạp dữ liệu mẫu.', 'error');
    }
  };

  const handleExportBackup = () => {
    downloadJsonBackup({
      exportedAt: new Date().toISOString(),
      exportedBy: profile?.full_name || profile?.username || 'teacher',
      classes,
      flashcard_sets: decks,
      questions,
      exams,
      submissions,
      students,
    });
    showToast('Đã tải bản sao lưu dữ liệu lớp học về máy!');
  };

  // --- Student Management ---
  const handleCreateStudent = async ({
    fullName,
    username,
    password,
    classId,
  }) => {
    const res = await callManageStudentApi({
      action: 'create',
      fullName,
      username,
      password,
      classId,
    });
    if (res.student) {
      setStudents((prev) => [res.student, ...prev]);
      showToast(`Đã cấp tài khoản cho học viên ${res.student.full_name}!`);
      return res.student;
    }
    return null;
  };

  const handleToggleStudentStatus = async (studentId, nextActive) => {
    try {
      const res = await callManageStudentApi({
        action: 'toggle_status',
        studentId,
        isActive: nextActive,
      });
      if (res.student) {
        setStudents((prev) =>
          prev.map((st) => (st.id === studentId ? res.student : st))
        );
        showToast(
          nextActive
            ? `Đã mở khóa tài khoản ${res.student.full_name}.`
            : `Đã tạm khóa tài khoản ${res.student.full_name} (giữ nguyên lịch sử điểm).`
        );
      }
    } catch (err) {
      showToast(
        err?.message || 'Không thể cập nhật trạng thái học viên.',
        'error'
      );
    }
  };

  const handleResetStudentPassword = async (studentId, newPassword) => {
    try {
      await callManageStudentApi({
        action: 'reset_password',
        studentId,
        newPassword,
      });
      showToast('Đã đặt lại mật khẩu mới cho học viên!');
      return true;
    } catch (err) {
      showToast(err?.message || 'Không thể đặt lại mật khẩu.', 'error');
      return false;
    }
  };

  const handleUpdateStudentClass = async (studentId, classId) => {
    try {
      const res = await callManageStudentApi({
        action: 'update_class',
        studentId,
        classId,
      });
      if (res.student) {
        setStudents((prev) =>
          prev.map((st) => (st.id === studentId ? res.student : st))
        );
        showToast(`Đã cập nhật lớp học cho ${res.student.full_name}.`);
      }
    } catch (err) {
      showToast(err?.message || 'Không thể chuyển lớp cho học viên.', 'error');
    }
  };

  const handleCopyLink = async (type, id) => {
    const link = buildAssignmentLink(type, id);
    await copyTextToClipboard(link);
    showToast('Đã copy link giao bài!');
  };

  const handleCopyZalo = async (item) => {
    const message = buildZaloMessage(item);
    await copyTextToClipboard(message);
    showToast('Đã copy lời nhắn giao bài kèm link để gửi nhóm Zalo!');
  };

  const activeDeck = useMemo(
    () =>
      activeSession?.type === 'flashcard'
        ? decks.find((d) => String(d.id) === String(activeSession.id))
        : null,
    [activeSession, decks]
  );

  const activeExam = useMemo(
    () =>
      activeSession?.type === 'exam'
        ? exams.find((e) => String(e.id) === String(activeSession.id))
        : null,
    [activeSession, exams]
  );

  const previousWrongForActiveDeck = useMemo(() => {
    if (!activeDeck || !profile) return [];
    const matched = submissions.filter(
      (s) =>
        s.assignmentType === 'flashcard' &&
        String(s.assignmentId) === String(activeDeck.id) &&
        s.studentId === profile.id
    );
    return matched.flatMap((s) => s.wrongWords || []);
  }, [activeDeck, profile, submissions]);

  if (authLoading) {
    return (
      <div className="min-h-screen washi-dots flex flex-col items-center justify-center p-6 text-[#2C3531]">
        <Loader2 className="w-8 h-8 text-[#4A7C59] animate-spin mb-3" />
        <p className="font-jp font-semibold text-sm text-[#6B726E]">
          Đang mở sổ tay Lớp tiếng Nhật Trang Sensei...
        </p>
      </div>
    );
  }

  if (!profile) {
    return (
      <LoginView
        externalError={authError}
        onClearExternalError={() => setAuthError('')}
      />
    );
  }

  const isTeacher = profile.role === 'teacher';

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF7F2] text-[#2C3531]">
      <Header
        profile={profile}
        onGoHome={handleExitSession}
        onSignOut={handleSignOut}
      />

      <main className="flex-1 washi-dots">
        {dataLoading ? (
          <div className="max-w-4xl mx-auto px-4 py-20 text-center">
            <Loader2 className="w-8 h-8 text-[#4A7C59] animate-spin mx-auto mb-3" />
            <p className="text-sm text-[#6B726E]">
              Đang tải dữ liệu lớp học...
            </p>
          </div>
        ) : activeDeck ? (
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
        ) : isTeacher ? (
          <TeacherView
            classes={classes}
            decks={decks}
            exams={exams}
            questions={questions}
            results={submissions}
            students={students}
            onCreateClass={handleCreateClass}
            onUpdateClass={handleUpdateClass}
            onToggleClassStatus={handleToggleClassStatus}
            onCreateDeck={handleCreateDeck}
            onUpdateDeck={handleUpdateDeck}
            onDeleteDeck={handleDeleteDeck}
            onCreateExam={handleCreateExam}
            onUpdateExam={handleUpdateExam}
            onDeleteExam={handleDeleteExam}
            onCreateQuestion={handleCreateQuestion}
            onUpdateQuestion={handleUpdateQuestion}
            onDeleteQuestion={handleDeleteQuestion}
            onBulkImportQuestions={handleBulkImportQuestions}
            onSeedQuestions={handleSeedQuestions}
            onCopyLink={handleCopyLink}
            onCopyZalo={handleCopyZalo}
            onPreviewFlashcard={handleOpenFlashcard}
            onPreviewExam={handleOpenExam}
            onSeedDemo={handleSeedDemo}
            onExportBackup={handleExportBackup}
            onCreateStudent={handleCreateStudent}
            onToggleStudentStatus={handleToggleStudentStatus}
            onResetStudentPassword={handleResetStudentPassword}
            onUpdateStudentClass={handleUpdateStudentClass}
            onShowToast={showToast}
          />
        ) : (
          <StudentView
            profile={profile}
            classes={classes}
            decks={decks}
            exams={exams}
            submissions={submissions}
            onSelectFlashcard={handleOpenFlashcard}
            onSelectExam={handleOpenExam}
            onCopyLink={handleCopyLink}
          />
        )}
      </main>

      <footer className="border-t border-[#E6E0D4] bg-[#FAF7F2] py-5 text-center text-xs text-[#6B726E]">
        <div className="max-w-6xl mx-auto px-4">
          <span className="font-jp font-bold text-[#4A7C59]">
            Lớp tiếng Nhật Trang Sensei
          </span>{' '}
          — Sổ tay học tiếng Nhật &amp; Luyện thi JLPT (N5 – N1)
        </div>
      </footer>

      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 max-w-sm px-4 py-3 rounded-xl shadow-lg flex items-center gap-2.5 text-sm font-medium border ${
            toast.variant === 'error'
              ? 'bg-[#FDF0EC] text-[#B54C35] border-[#F0CBC4]'
              : 'bg-[#2C3531] text-[#FAF7F2] border-[#4A7C59]'
          }`}
        >
          {toast.variant === 'error' ? (
            <AlertCircle className="w-4 h-4 text-[#E07A5F] shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 text-[#8BC39A] shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}

export default App;
