import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Navbar from './components/Navbar';
import LandingPage from './pages/LandingPage';
import UploadPage from './pages/UploadPage';
import RunPage from './pages/RunPage';
import HistoryPage from './pages/HistoryPage';
import HowItWorks from './pages/HowItWorks';
import ComparePage from './pages/ComparePage';

export default function App() {
  return (
    <BrowserRouter>
      <div className="app-container">
        <Navbar />
        <main className="main-content">
          <Routes>
            {/* Public Landing Page */}
            <Route path="/" element={<LandingPage />} />
            
            {/* Authenticated / Recruiter Workspace */}
            <Route path="/app" element={<UploadPage />} />
            
            {/* Evaluation Run Details */}
            <Route path="/runs/:id" element={<RunPage />} />
            
            {/* Evaluation History */}
            <Route path="/history" element={<HistoryPage />} />
            
            {/* Version & Candidate Comparison Lab */}
            <Route path="/compare" element={<ComparePage />} />
            
            {/* Architecture & Methodology Guide */}
            <Route path="/how-it-works" element={<HowItWorks />} />
            
            {/* Fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}
