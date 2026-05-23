"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import styles from "./dashboard.module.css";

export default function DashboardPage() {
  const [screenings, setScreenings] = useState<any[]>([]);
  const [count, setCount] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(10);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [username, setUsername] = useState("");


  const [activeScreening, setActiveScreening] = useState<any>(null);

  const router = useRouter();

  useEffect(() => {
    if (typeof window !== "undefined") {
      setUsername(localStorage.getItem("username") || "HR Manager");
    }
  }, []);

  const fetchScreenings = async (targetPage: number) => {
    setIsLoading(true);
    setError("");

    try {
      const token = localStorage.getItem("token");
      if (!token) {
        throw new Error("Session expired. Please log in again.");
      }

      const res = await fetch(`http://localhost:8000/api/screenings/?page=${targetPage}`, {
        method: "GET",
        headers: {
          "Authorization": `Bearer ${token}`
        }
      });

      const data = await res.json();

      if (!res.ok) {
        if (res.status === 401) {
          handleLogout();
          return;
        }
        throw new Error(data.detail || "Failed to fetch screenings.");
      }

      setScreenings(data.results || []);
      setCount(data.count || 0);
    } catch (err: any) {
      setError(err.message || "An error occurred fetching dashboard data.");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchScreenings(page);
  }, [page]);

  const handleLogout = () => {
    document.cookie = "token=; path=/; max-age=0";
    localStorage.clear();
    router.push("/login");
  };

  const getScoreClass = (score: number) => {
    if (score < 5) return styles.scoreRed;
    if (score <= 7) return styles.scoreAmber;
    return styles.scoreGreen;
  };

  const totalPages = Math.ceil(count / pageSize);

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <div className={styles.logo}>
          <div className={styles.logoIcon}>S</div>
          <span>ScreenIQ</span>
        </div>
        <div className={styles.navActions}>
          <Link href="/screen" className={styles.btnCreate}>
            + Start Screening
          </Link>
          <span className={styles.userBadge}>{username}</span>
          <button onClick={handleLogout} className={styles.logoutBtn}>
            Sign Out
          </button>
        </div>
      </header>

      <main className={styles.content}>
        <div className={styles.dashboardHeader}>
          <div>
            <h1 className={styles.title}>Screening History</h1>
            <p className={styles.subtitle}>
              Manage and review all applicant evaluations. High-performance, paginated tables supporting 500+ records.
            </p>
          </div>
          <div className={styles.statsCard}>
            <span className={styles.statsLabel}>Total Evaluated</span>
            <span className={styles.statsNum}>{count}</span>
          </div>
        </div>

        {error && <div className={styles.errorBox}>{error}</div>}

        <div className={`${styles.tableWrapper} glass-panel`}>
          {isLoading ? (
            <div className={styles.loadingContainer}>
              <div className={styles.spinner}></div>
              <p>Loading screenings data...</p>
            </div>
          ) : screenings.length === 0 ? (
            <div className={styles.emptyState}>
              <div className={styles.emptyIcon}>📂</div>
              <h3>No Screenings Found</h3>
              <p>You haven&apos;t screened any candidates yet. Click below to begin your first AI analysis!</p>
              <Link href="/screen" className={styles.btnPrimary}>
                Screen First Candidate
              </Link>
            </div>
          ) : (
            <>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Candidate Name</th>
                    <th>AI Score</th>
                    <th>Date Screened</th>
                    <th style={{ textAlign: "right" }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {screenings.map((app) => (
                    <tr key={app.id} className={styles.row}>
                      <td>
                        <div className={styles.candidateCell}>
                          <span className={styles.candidateAvatar}>
                            {app.candidate_name ? app.candidate_name[0] : "?"}
                          </span>
                          <span className={styles.candidateNameText}>
                            {app.candidate_name || "Unknown Candidate"}
                          </span>
                        </div>
                      </td>
                      <td>
                        <span className={`${styles.scoreTag} ${getScoreClass(app.ai_score)}`}>
                          {app.ai_score.toFixed(1)} / 10
                        </span>
                      </td>
                      <td className={styles.dateCell}>
                        {new Date(app.created_at).toLocaleDateString()}
                      </td>
                      <td style={{ textAlign: "right" }}>
                        <button
                          onClick={() => setActiveScreening(app)}
                          className={styles.btnDetail}
                        >
                          View Detail
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className={styles.paginationBar}>
                <span className={styles.pageInfo}>
                  Showing Page <strong>{page}</strong> of <strong>{totalPages || 1}</strong> ({count} entries)
                </span>
                <div className={styles.paginationActions}>
                  <button
                    disabled={page === 1}
                    onClick={() => setPage(page - 1)}
                    className={styles.pageBtn}
                  >
                    Previous
                  </button>
                  <button
                    disabled={page >= totalPages}
                    onClick={() => setPage(page + 1)}
                    className={styles.pageBtn}
                  >
                    Next
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </main>

      {activeScreening && (
        <div className={styles.backdrop} onClick={() => setActiveScreening(null)}>
          <div className={`${styles.drawer} glass-panel`} onClick={(e) => e.stopPropagation()}>
            <div className={styles.drawerHeader}>
              <h2 className={styles.drawerTitle}>Evaluation Detail</h2>
              <button
                onClick={() => setActiveScreening(null)}
                className={styles.closeBtn}
              >
                &times;
              </button>
            </div>

            <div className={styles.drawerContent}>
              <div className={`${styles.drawerScoreCard} ${getScoreClass(activeScreening.ai_score)}`}>
                <div className={styles.drawerScoreValue}>
                  {activeScreening.ai_score.toFixed(1)}
                  <span style={{ fontSize: "1rem", opacity: 0.8 }}> / 10</span>
                </div>
                <div>
                  <h3 className={styles.drawerCandidateName}>{activeScreening.candidate_name}</h3>
                  <p style={{ fontSize: "0.85rem", opacity: 0.8 }}>
                    Screened on {new Date(activeScreening.created_at).toLocaleString()}
                  </p>
                </div>
              </div>

              <div className={styles.drawerSection}>
                <h4 className={styles.drawerSectionTitle}>AI Actionable Reasons</h4>
                <div className={styles.drawerReasonsList}>
                  {activeScreening.ai_reasons.map((reason: string, idx: number) => (
                    <div key={idx} className={styles.drawerReasonItem}>
                      <span className={styles.drawerReasonIndex}>0{idx + 1}</span>
                      <p>{reason}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className={styles.drawerSection}>
                <h4 className={styles.drawerSectionTitle}>Job Description</h4>
                <div className={styles.textBlock}>{activeScreening.job_description}</div>
              </div>

              <div className={styles.drawerSection}>
                <h4 className={styles.drawerSectionTitle}>Resume</h4>
                <div className={styles.textBlock}>{activeScreening.resume}</div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
