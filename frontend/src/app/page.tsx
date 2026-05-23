import Link from "next/link";
import styles from "./page.module.css";

export default function Home() {
  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <div className={styles.logo}>
          <div className={styles.logoIcon}>S</div>
          <span>ScreenIQ</span>
        </div>
        <nav className={styles.nav}>
          <Link href="#features" className={styles.navLink}>
            Features
          </Link>
          <a
            href="https://github.com/google-deepmind"
            target="_blank"
            rel="noopener noreferrer"
            className={styles.navLink}
          >
            Docs
          </a>
        </nav>
      </header>

      <main className={styles.main}>
        <section className={styles.hero}>
          <div className={styles.badge}>Next-Gen AI Assistant</div>
          <h1 className={styles.title}>
            Screen Job Candidates Instantly with AI
          </h1>
          <p className={styles.subtitle}>
            ScreenIQ uses Google Gemini AI to analyze resumes against job
            descriptions, giving your HR team actionable shortlisting scores,
            skills mapping, and deep qualitative reasoning.
          </p>
          <div className={styles.actions}>
            <Link href="/screen" className={styles.btnPrimary}>
              Start New Screening
            </Link>
            <Link href="/dashboard" className={styles.btnSecondary}>
              View Screening History
            </Link>
          </div>
        </section>

        <section id="features" className={styles.featuresGrid}>
          <div className={`${styles.featureCard} glass-panel`}>
            <div className={styles.iconWrapper}>
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z" />
                <polyline points="14 2 14 8 20 8" />
                <line x1="16" y1="13" x2="8" y2="13" />
                <line x1="16" y1="17" x2="8" y2="17" />
                <line x1="10" y1="9" x2="8" y2="9" />
              </svg>
            </div>
            <h3 className={styles.featureTitle}>Deep Analysis</h3>
            <p className={styles.featureDesc}>
              Compare candidate resumes with complex job descriptions to map core
              skills, experiences, and cultural alignment.
            </p>
          </div>

          <div className={`${styles.featureCard} glass-panel`}>
            <div className={styles.iconWrapper}>
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="16" x2="12" y2="12" />
                <line x1="12" y1="8" x2="12.01" y2="8" />
              </svg>
            </div>
            <h3 className={styles.featureTitle}>AI Insights</h3>
            <p className={styles.featureDesc}>
              Get structured shortlisting scores from 0-100 accompanied by deep
              qualitative reasoning highlighting pros, cons, and missing items.
            </p>
          </div>

          <div className={`${styles.featureCard} glass-panel`}>
            <div className={styles.iconWrapper}>
              <svg
                width="24"
                height="24"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M12 8v4l3 3" />
                <circle cx="12" cy="12" r="9" />
              </svg>
            </div>
            <h3 className={styles.featureTitle}>Screening History</h3>
            <p className={styles.featureDesc}>
              Store, retrieve, and manage all past applicant screenings in a unified
              list view for easy collaboration across HR teams.
            </p>
          </div>
        </section>
      </main>

      <footer className={styles.footer}>
        <p>&copy; {new Date().getFullYear()} ScreenIQ. All rights reserved.</p>
        <p>Powered by Google Gemini AI</p>
      </footer>
    </div>
  );
}
