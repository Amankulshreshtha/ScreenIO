"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import styles from "./screen.module.css";

export default function ScreenPage() {
  const [jobDescription, setJobDescription] = useState("");
  const [resume, setResume] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [rawText, setRawText] = useState("");
  const [application, setApplication] = useState<any>(null);
  const [error, setError] = useState("");
  const [username, setUsername] = useState("");
  
  const router = useRouter();

  useEffect(() => {
    if (typeof window !== "undefined") {
      setUsername(localStorage.getItem("username") || "HR Manager");
    }
  }, []);

  const handleLogout = () => {
    document.cookie = "token=; path=/; max-age=0";
    localStorage.clear();
    router.push("/login");
  };

  const handleScreen = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!jobDescription.trim() || !resume.trim()) {
      setError("Please fill out both the job description and candidate resume.");
      return;
    }

    setError("");
    setRawText("");
    setApplication(null);
    setIsStreaming(true);

    try {
      const token = localStorage.getItem("token");
      if (!token) {
        throw new Error("Session expired. Please log in again.");
      }

      const res = await fetch("http://localhost:8000/api/screenings/screen/", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({
          job_description: jobDescription,
          resume: resume
        })
      });

      if (!res.ok) {
        if (res.status === 401) {
          handleLogout();
          return;
        }
        const errData = await res.json();
        throw new Error(errData.error || "Failed to start screening.");
      }

      // Read SSE stream
      const reader = res.body?.getReader();
      const decoder = new TextDecoder();
      if (!reader) {
        throw new Error("Failed to initialize stream reader.");
      }

      let buffer = "";
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          if (line.startsWith("data: ")) {
            const dataStr = line.replace("data: ", "").trim();
            try {
              const data = JSON.parse(dataStr);
              if (data.chunk) {
                setRawText((prev) => prev + data.chunk);
              }
              if (data.done) {
                setApplication(data.application);
                setIsStreaming(false);
              }
              if (data.error) {
                throw new Error(data.error);
              }
            } catch (e) {
              // Ignore partial JSON parse errors
            }
          }
        }
      }
    } catch (err: any) {
      setError(err.message || "An error occurred during screening.");
      setIsStreaming(false);
    }
  };

  // Helper to color-code scores (Task B-2 / B-1 alignment)
  const getScoreColorClass = (score: number) => {
    if (score < 5) return styles.scoreRed;
    if (score <= 7) return styles.scoreAmber;
    return styles.scoreGreen;
  };

  return (
    <div className={styles.container}>
      {/* Navigation Header */}
      <header className={styles.header}>
        <div className={styles.logo}>
          <div className={styles.logoIcon}>S</div>
          <span>ScreenIQ</span>
        </div>
        <div className={styles.navActions}>
          <Link href="/dashboard" className={styles.navLink}>
            Dashboard
          </Link>
          <span className={styles.userBadge}>{username}</span>
          <button onClick={handleLogout} className={styles.logoutBtn}>
            Sign Out
          </button>
        </div>
      </header>

      {/* Main Workspace */}
      <main className={styles.workspace}>
        <div className={styles.splitGrid}>
          {/* Left Panel: Inputs */}
          <div className={`${styles.panel} glass-panel`}>
            <h2 className={styles.panelTitle}>New Screening</h2>
            <p className={styles.panelSubtitle}>Input job and resume text to run evaluation</p>

            {error && <div className={styles.errorBox}>{error}</div>}

            <form onSubmit={handleScreen} className={styles.form}>
              <div className={styles.inputGroup}>
                <label className={styles.label}>Job Description</label>
                <textarea
                  required
                  placeholder="Paste the full job description details here..."
                  value={jobDescription}
                  onChange={(e) => setJobDescription(e.target.value)}
                  className={styles.textarea}
                  disabled={isStreaming}
                />
              </div>

              <div className={styles.inputGroup}>
                <label className={styles.label}>Candidate Resume</label>
                <textarea
                  required
                  placeholder="Paste the plain text of the applicant's resume here..."
                  value={resume}
                  onChange={(e) => setResume(e.target.value)}
                  className={styles.textarea}
                  disabled={isStreaming}
                />
              </div>

              <button
                type="submit"
                disabled={isStreaming}
                className={styles.submitBtn}
              >
                {isStreaming ? "Analyzing Stream..." : "Screen Candidate"}
              </button>
            </form>
          </div>

          {/* Right Panel: Output Analysis */}
          <div className={`${styles.panel} glass-panel ${styles.outputPanel}`}>
            <h2 className={styles.panelTitle}>AI Screening Insights</h2>
            
            {!isStreaming && !rawText && !application && (
              <div className={styles.emptyState}>
                <div className={styles.emptyIcon}>🤖</div>
                <h3>Awaiting Inputs</h3>
                <p>Submit a screening request to stream the AI evaluation results here in real time.</p>
              </div>
            )}

            {(isStreaming || rawText) && !application && (
              <div className={styles.streamingContainer}>
                <div className={styles.pulseBadge}>
                  <span className={styles.pulseDot}></span>
                  Streaming Gemini AI Analysis...
                </div>
                <pre className={styles.streamPre}>{rawText}</pre>
              </div>
            )}

            {application && (
              <div className={styles.resultContainer}>
                {/* Score Header */}
                <div className={styles.resultHeader}>
                  <div className={`${styles.scoreGauge} ${getScoreColorClass(application.ai_score)}`}>
                    <span className={styles.scoreNum}>{application.ai_score}</span>
                    <span className={styles.scoreMax}>/ 10</span>
                  </div>
                  <div>
                    <h3 className={styles.candidateName}>{application.candidate_name}</h3>
                    <p className={styles.screenedDate}>
                      Screened on {new Date(application.created_at).toLocaleDateString()}
                    </p>
                  </div>
                </div>

                {/* Qualitative Reasons */}
                <div className={styles.reasonsSection}>
                  <h4 className={styles.reasonsTitle}>AI Actionable Feedback</h4>
                  <div className={styles.reasonsList}>
                    {application.ai_reasons.map((reason: string, idx: number) => (
                      <div key={idx} className={`${styles.reasonCard} glass-panel`}>
                        <div className={styles.reasonIdx}>0{idx + 1}</div>
                        <p className={styles.reasonText}>{reason}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className={styles.resultActions}>
                  <Link href="/dashboard" className={styles.btnHistory}>
                    View History Dashboard
                  </Link>
                  <button
                    onClick={() => {
                      setJobDescription("");
                      setResume("");
                      setApplication(null);
                      setRawText("");
                    }}
                    className={styles.btnReset}
                  >
                    Screen Another Candidate
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
