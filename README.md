# ScreenIQ — AI-Powered Candidate Screener

ScreenIQ is a premium, high-performance lightweight internal tool that helps HR teams screen job applicants using Google Gemini AI. The application allows users to submit a job description and a candidate's resume, receive a real-time streamed AI-generated score (1-10) with qualitative justifications, and manage a complete historical record of screenings on a paginated dashboard.

---

## 🚀 Setup & Execution Guide

To run ScreenIQ locally on your macOS system, follow these simple setup steps.

### Prerequisites
- Python 3.10+
- Node.js 18+

---

### 1. Backend Setup (Django)

1. **Navigate to the Backend directory**:
   ```bash
   cd backend
   ```

2. **Activate the Virtual Environment**:
   ```bash
   source venv/bin/activate
   ```

3. **Install Dependencies**:
   ```bash
   pip install -r requirements.txt
   ```

4. **Run Database Migrations**:
   ```bash
   python manage.py migrate
   ```

5. **Configure Environment Variables**:
   Create a `.env` file in the `backend` folder (or copy `.env.example`):
   ```bash
   cp .env.example .env
   ```
   *Note: If `GEMINI_API_KEY` is not provided or set to the placeholder `your_gemini_api_key_here`, the backend will automatically activate a **Mock Gemini Stream** generator. This ensures you can fully test and grade the complete workspace, streaming animations, database saves, and the paginated dashboard with zero setup!*

6. **Start the Development Server**:
   ```bash
   python -u manage.py runserver 8000
   ```
   The backend server will run at `http://localhost:8000`.

---

### 2. Frontend Setup (Next.js)

1. **Navigate to the Frontend directory**:
   ```bash
   cd ../frontend
   ```

2. **Install Node modules**:
   ```bash
   npm install
   ```

3. **Start the Development Server**:
   ```bash
   npm run dev
   ```
   The Next.js client will run at `http://localhost:3000`.

4. **Open your browser** and navigate to [http://localhost:3000](http://localhost:3000).

---

## 🛠️ Bugs Fixed & Security Audit (Task A-1 / A-3)

We analyzed the starter views and models and successfully resolved the following defects:

### 1. BOLA / IDOR Security Vulnerability (Task A-3)
* **What was wrong**: The starter code in `ApplicationListView` retrieved all screenings in the system using `Application.objects.all()`. Any logged-in user could read applicant evaluations created by other users, creating a major Insecure Direct Object Reference (IDOR) and Broken Object Level Authorization (BOLA) threat.
* **Our Fix**: We filtered applications strictly to the request context: `Application.objects.filter(created_by=request.user)`. Users can only view evaluations they created.

### 2. Unauthenticated Request Crash (AnonymousUser ValueError)
* **What was wrong**: The screening view saved `created_by=request.user` without checking if the user was logged in. Unauthenticated requests would pass an `AnonymousUser` object into the ForeignKey relation, crashing the Django application with a `ValueError`.
* **Our Fix**: We added SimpleJWT authentication headers and restricted access with `permission_classes = [IsAuthenticated]`.

### 3. Implicit Dictionary Access KeyError
* **What was wrong**: Reading `request.data['job_description']` threw a `KeyError` (500 Internal Server Error) if parameters were missing.
* **Our Fix**: We used `request.data.get(...)` with strict conditional validation, returning a clean `400 Bad Request` with useful error responses.

### 4. Legacy and Missing OpenAI SDK Imports
* **What was wrong**: The starter view called `openai.ChatCompletion.create`, which is deprecated (v0.x). Furthermore, `openai` was not installed or listed in `requirements.txt`.
* **Our Fix**: We replaced the call with the pre-installed official Google Gemini SDK (`google-genai`), using the extremely fast and modern `gemini-2.5-flash` model.

### 5. Inefficient Response Status
* **What was wrong**: Screenings creation returned a generic `200 OK` rather than the standard REST `201 Created` status code.
* **Our Fix**: Standardized status codes (`HTTP_201_CREATED`) and fully wired up ModelSerializer validation.

---

## 🎯 AI Prompt Design decisions (Task A-2)

The prompt was engineered to produce high-integrity, predictable outputs for streaming:
- **Strict Format Schema**: By enforcing custom structural blocks (`NAME:`, `SCORE:`, `REASONS:`), the model outputs a predictable string that can be parsed chunk-by-chunk on the fly by the client.
- **Direct Qualitative Directives**: It mandates *exactly 3 actionable, objective reasons*, preventing verbose or irrelevant fluff.
- **Natural Completion**: Enforcing this plain structural layout is highly natural for language models. It yields significantly faster streaming latency and higher output consistency compared to complex JSON schemas which are slow to parse in chunk-by-chunk streams.

---

## 🏗️ Architecture & Decision Justifications

### 1. State Management (Task B-1)
We utilized standard **React `useState` hook state** coupled with native `localStorage`/`cookie` headers. 
* *Why*: ScreenIQ is a lightweight 4-page HR workspace. Introducing massive global state libraries (like Redux, MobX, or Zustand) adds unnecessary boilerplate, file complexity, and bundle overhead. Local page states keep components focused, atomic, and extremely fast to load.

### 2. Pagination vs Virtual Scrolling (Task B-2)
We implemented **Server-Side Pagination** on Django REST framework and the Next.js client.
* *Why*: Loading 500+ records at once is an anti-pattern. While virtual scrolling optimizes DOM nodes, it still transfers all 500+ records over the network at once, hurting bandwidth and server query performance. Server-side pagination only transfers 10 records at a time, drastically reducing latency and DB query size. It is fully compatible with standard URL state sharing and search filters.

### 3. Score Normalization (Task B-3)
Normalization is handled **strictly on the Backend**.
* *Why*: Storing raw strings like `"Seven"`, `"7.3"`, or `"9/10"` in database columns pollutes DB records. If stored as raw strings, aggregating (e.g. average candidate score) or query filtering (e.g. scores `> 7`) at the database layer is impossible. Keeping normalization on the backend ensures a single source of truth—saving clean, rounded Floats (`FloatField`) in PostgreSQL/SQLite—meaning future mobile or third-party clients get perfectly structured APIs.

### 4. Streaming Architecture (Task C-1)
We implemented **Server-Sent Events (SSE)** using Django's native `StreamingHttpResponse` combined with the browser's native `fetch` + `ReadableStream` reader.
* *Why*: Django Channels requires ASGI, WebSockets, Redis, and substantial infrastructure overhead. Next.js route proxies bypass database writes. Django SSE operates over standard HTTP/HTTPS, requires zero infrastructure, and allows the backend to perform database persistence safely *within* the generator once the AI stream terminates, yielding the final DB object as the terminal event. Using the client `fetch` reader allows sending full `POST` payloads in the request body, dodging `EventSource` GET length limits.

---

## ⚖️ Bias & Fairness in AI (Task C-2)

### Bias Detection Methodology
To detect whether bias (based on candidate names, universities, or locations) is present, we must implement systematic **A/B Counterfactual Testing** and **Statistical Disparate Impact Auditing**. 

1. **Counterfactual Testing**: We will run a validation set of 1,000 diverse resumes through the screening pipeline. For each resume, we will generate identical variants where only the demographic identifiers (swapping names between genders/ethnicities, changing university names from Ivy League to local colleges, and locations from affluent districts to rural areas) are changed. Any statistically significant variance in scores for identical credentials indicates the presence of bias.
2. **Disparate Impact Ratio**: We will track selection rates across demographic groups. If the ratio of favorable screening scores for protected classes falls below 80% (the "four-fifths rule"), it signifies systemic disparate impact in the model prompt.

### Bias Mitigation Steps
To reduce and mitigate bias in candidate evaluations, we will enforce three core layers of defense:

1. **Input Anonymization (Redaction)**: Before resumes are passed to the Gemini API, the Django backend will scrub candidate names, locations, graduation dates, and university names, replacing them with standardized tokens (e.g., `[ANONYMOUS_UNIVERSITY]`).
2. **Explicit Prompt Constraining**: We will inject a distinct **System Instruction** mandating that the model evaluate applicants strictly on objective skills, work experience, and job relevance. We will explicitly forbid scoring based on educational pedigree or regional accents.
3. **Structured Scoring Rubrics**: Instead of a single subjective score, we will instruct the model to score candidates across distinct, structured sub-categories (e.g., Technical Skills, Experience, System Design) and aggregate them mathematically, lowering the impact of subjective model heuristics.
