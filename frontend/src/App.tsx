import { Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "./components/AppShell";
import { RequireAuth } from "./lib/auth";
import { ActivityPage } from "./pages/ActivityPage";
import { AssessmentPage } from "./pages/AssessmentPage";
import { ForgotPasswordPage, LoginPage, RegisterPage, ResetPasswordPage } from "./pages/AuthPages";
import { FlashcardEditorPage } from "./pages/FlashcardEditorPage";
import { FlashcardSetPage } from "./pages/FlashcardSetPage";
import { FlashcardsPage } from "./pages/FlashcardsPage";
import { LearnPage } from "./pages/LearnPage";
import { MePage } from "./pages/MePage";
import { NewsPage } from "./pages/NewsPage";
import { NewSubjectPage } from "./pages/NewSubjectPage";
import { NotificationsPage } from "./pages/NotificationsPage";
import { PlanPage } from "./pages/PlanPage";
import { ProgressPage } from "./pages/ProgressPage";
import { StudyPage } from "./pages/StudyPage";
import { SubjectPage } from "./pages/SubjectPage";
import { TeamPage } from "./pages/TeamPage";
import { TodayPage } from "./pages/TodayPage";
import { TopicPage } from "./pages/TopicPage";

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      <Route path="/reset-password" element={<ResetPasswordPage />} />
      <Route element={<RequireAuth />}>
        <Route element={<AppShell />}>
          <Route path="/today" element={<TodayPage />} />
          <Route path="/study" element={<StudyPage />} />
          <Route path="/flashcards" element={<FlashcardsPage />} />
          <Route path="/flashcards/new" element={<FlashcardEditorPage />} />
          <Route path="/flashcards/:setId" element={<FlashcardSetPage />} />
          <Route path="/flashcards/:setId/edit" element={<FlashcardEditorPage />} />
          <Route path="/learn" element={<LearnPage />} />
          <Route path="/learn/subjects/new" element={<NewSubjectPage />} />
          <Route path="/learn/subjects/:subjectId" element={<SubjectPage />} />
          <Route path="/learn/topics/:topicId" element={<TopicPage />} />
          <Route path="/assessment/:topicId/:mode" element={<AssessmentPage />} />
          <Route path="/activity/:recommendationId" element={<ActivityPage />} />
          <Route path="/plan" element={<PlanPage />} />
          <Route path="/progress" element={<ProgressPage />} />
          <Route path="/news" element={<NewsPage />} />
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route path="/me" element={<MePage />} />
          <Route path="/team" element={<TeamPage />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/today" replace />} />
    </Routes>
  );
}
