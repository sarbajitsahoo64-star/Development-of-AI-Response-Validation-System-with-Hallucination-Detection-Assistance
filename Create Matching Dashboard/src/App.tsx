import { ChangeEvent, FormEvent, useMemo, useState } from "react";

type Submission = {
  id: number;
  question: string;
  response: string;
  reference: string;
  fileName: string;
  submittedAt: string;
};

const STORAGE_KEY = "ai-response-validation-submissions";

function loadSubmissions(): Submission[] {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? JSON.parse(saved) : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [question, setQuestion] = useState("");
  const [response, setResponse] = useState("");
  const [reference, setReference] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [submissions, setSubmissions] = useState<Submission[]>(loadSubmissions);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const nextId = useMemo(
    () => submissions.reduce((largest, submission) => Math.max(largest, submission.id), 0) + 1,
    [submissions],
  );

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    setFile(event.target.files?.[0] ?? null);
    setMessage(null);
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!question.trim() || !response.trim()) {
      setMessage({
        type: "error",
        text: "Please enter both the original question and the AI-generated response.",
      });
      return;
    }

    const submission: Submission = {
      id: nextId,
      question: question.trim(),
      response: response.trim(),
      reference: reference.trim(),
      fileName: file?.name ?? "",
      submittedAt: new Intl.DateTimeFormat("en-GB", {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date()),
    };

    const updated = [submission, ...submissions];
    setSubmissions(updated);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    setQuestion("");
    setResponse("");
    setReference("");
    setFile(null);
    setMessage({ type: "success", text: "Response submitted successfully." });
    event.currentTarget.reset();
  }

  return (
    <main className="page-shell">
      <div className="app-toolbar" aria-hidden="true">
        <span>Deploy</span>
        <span className="menu-dots">⋮</span>
      </div>

      <div className="content">
        <header className="page-header">
          <h1>AI Response Validation System</h1>
          <p>Milestone 1 — Evaluation input submission</p>
        </header>

        <aside className="info-banner">
          This milestone accepts and stores submissions. Automated judge-agent scoring will be
          implemented in a later milestone.
        </aside>

        <form className="submission-form" onSubmit={handleSubmit} noValidate>
          <div className="field">
            <label htmlFor="question">Question</label>
            <textarea
              id="question"
              rows={3}
              placeholder="Enter the original question..."
              value={question}
              onChange={(event) => {
                setQuestion(event.target.value);
                setMessage(null);
              }}
            />
          </div>

          <div className="field">
            <label htmlFor="response">AI-generated response</label>
            <textarea
              id="response"
              className="response-field"
              rows={6}
              placeholder="Paste the AI response..."
              value={response}
              onChange={(event) => {
                setResponse(event.target.value);
                setMessage(null);
              }}
            />
          </div>

          <div className="field">
            <label htmlFor="reference">Reference answer (optional)</label>
            <textarea
              id="reference"
              rows={4}
              placeholder="Paste a trusted answer, if available..."
              value={reference}
              onChange={(event) => setReference(event.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="source">Source document (optional)</label>
            <p className="field-help">Supported formats: PDF, TXT, DOCX</p>
            <div className="file-picker">
              <input id="source" type="file" accept=".pdf,.txt,.docx" onChange={handleFileChange} />
              <span>{file ? file.name : "No file chosen"}</span>
            </div>
          </div>

          {message && (
            <div className={`form-message ${message.type}`} role="status">
              {message.text}
            </div>
          )}

          <button type="submit">Submit Response</button>
        </form>

        <section className="history" aria-labelledby="history-title">
          <h2 id="history-title">Submission History</h2>
          {submissions.length === 0 ? (
            <p className="empty-history">No submissions yet.</p>
          ) : (
            <div className="history-list">
              {submissions.map((submission) => (
                <details key={submission.id} className="history-item">
                  <summary>
                    <span>Submission #{submission.id}</span>
                    <time>{submission.submittedAt}</time>
                  </summary>
                  <div className="history-content">
                    <h3>Question</h3>
                    <p>{submission.question}</p>
                    <h3>AI-generated response</h3>
                    <p>{submission.response}</p>
                    <h3>Reference answer</h3>
                    <p>{submission.reference || "Not provided"}</p>
                    <h3>Source document</h3>
                    <p>{submission.fileName || "Not provided"}</p>
                  </div>
                </details>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
