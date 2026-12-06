import { useEffect, useState, type FormEvent } from "react";
import type { FavoredQuestion, Send } from "../games/types";

export function FavoredQuestionPrompt({ question, send, className, description }: {
  question: FavoredQuestion | null;
  send: Send;
  className: string;
  description: string;
}) {
  const [answer, setAnswer] = useState(question?.answer ?? "");
  useEffect(() => setAnswer(question?.answer ?? ""), [question?.category, question?.answer]);
  if (!question) return null;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    send({ type: "question_answer", word: answer });
  };
  const skip = () => {
    setAnswer("");
    send({ type: "question_answer", word: null });
  };

  return (
    <section className={`card ${className}`}>
      <h2>Your word question</h2>
      <p>{question.question}</p>
      <form onSubmit={submit}>
        <label>
          Your answer
          <input placeholder={question.category.replace(/_/g, " ").replace(/\b[a-z]/g, letter => letter.toLocaleUpperCase())} value={answer} maxLength={60} onChange={event => setAnswer(event.target.value)} />
        </label>
        <div className="row">
          <button className="primary" type="submit" disabled={!answer.trim() || (question.answered && answer.trim() === question.answer)}>Submit answer</button>
          <button type="button" onClick={skip} disabled={question.answered && !question.answer}>Skip question</button>
        </div>
      </form>
      <p className="muted small">
        {question.answered
          ? question.answer ? "Your answer is saved and can be changed before the game starts." : "You skipped this question. You can still answer before the game starts."
          : description}
      </p>
    </section>
  );
}
