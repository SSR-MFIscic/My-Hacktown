import { BrowserRouter, Routes, Route } from "react-router-dom";
import { ChatPage } from "./pages/ChatPage";
import { OverviewPage } from "./pages/OverviewPage";
import { ObjectsPage } from "./pages/ObjectsPage";
import { PodcastPage } from "./pages/PodcastPage";
import { AdminPage } from "./pages/AdminPage";
import { AdminDocsPage } from "./pages/AdminDocsPage";
import { AdminTestPage } from "./pages/AdminTestPage";
import { AdminFeedbackPage } from "./pages/AdminFeedbackPage";
import { AdminSettingsPage } from "./pages/AdminSettingsPage";
import { AdminAnalyticsPage } from "./pages/AdminAnalyticsPage";
import { AdminSourcesPage } from "./pages/AdminSourcesPage";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<OverviewPage />} />
        <Route path="/chat" element={<ChatPage />} />
        <Route path="/objects" element={<ObjectsPage />} />
        <Route path="/podcast" element={<PodcastPage />} />
        <Route path="/admin" element={<AdminPage />} />
        <Route path="/admin/docs" element={<AdminDocsPage />} />
        <Route path="/admin/test" element={<AdminTestPage />} />
        <Route path="/admin/feedback" element={<AdminFeedbackPage />} />
        <Route path="/admin/settings" element={<AdminSettingsPage />} />
        <Route path="/admin/analytics" element={<AdminAnalyticsPage />} />
        <Route path="/admin/sources" element={<AdminSourcesPage />} />
      </Routes>
    </BrowserRouter>
  );
}
