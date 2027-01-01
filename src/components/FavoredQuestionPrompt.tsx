import { useEffect, useState, type FormEvent } from "react";
import type { FavoredQuestion, Send } from "../games/types";

export function FavoredQuestionPrompt({ question, send, className, description, answerLabel = "Your answer", showSavedNote = true, title = "Do you want to add a word to a category?" }: {
  question: FavoredQuestion | null;
  send: Send;
  className: string;
  title?: string;
  /** Hint shown below the form until an answer is saved; omit to show none. */
  description?: string;
  /** Visible input label; pass "" to hide it (the input keeps "Your answer" as its accessible name). */
  answerLabel?: string;
  /** Show the "answer is saved" note once an answer is stored; pass false to hide it. */
  showSavedNote?: boolean;
}) {
  const [answer, setAnswer] = useState(question?.answer ?? "");
  useEffect(() => setAnswer(question?.answer ?? ""), [question?.category, question?.answer]);
  if (!question) return null;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    send({ type: "question_answer", word: answer });
  };
  return (
    <section className={`card ${className}`}>
      <h2>{title}</h2>
      <p>{question.question}</p>
      {!(question.answered && question.answer)
        && <button type="button" className="favored-question-new" onClick={() => send({ type: "question_new" })}>New question</button>}
      <form onSubmit={submit}>
        <label>
          {answerLabel}
          <input aria-label={answerLabel ? undefined : "Your answer"} placeholder={question.category.replace(/_/g, " ").replace(/\b[a-z]/g, letter => letter.toLocaleUpperCase())} value={answer} maxLength={60} onChange={event => setAnswer(event.target.value)} />
        </label>
        <div className="row">
          <button className="primary" type="submit" disabled={!answer.trim() || (question.answered && answer.trim() === question.answer)}>Submit</button>
        </div>
      </form>
      {question.answered && question.answer
        ? showSavedNote && <p className="muted small">Your answer is saved and can be changed before the game starts.</p>
        : description && <p className="muted small">{description}</p>}
    </section>
  );
}
