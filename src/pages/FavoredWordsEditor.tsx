import { useEffect, useState, type FormEvent } from "react";
import { api } from "../api";

interface ManagedWord {
  category: string;
  word: string;
  banned: boolean;
}

const categoryLabel = (category: string) =>
  category.replace(/_/g, " ").replace(/\b[a-z]/g, letter => letter.toLocaleUpperCase());

export function FavoredWordsEditor() {
  const [categories, setCategories] = useState<string[]>([]);
  const [words, setWords] = useState<ManagedWord[]>([]);
  const [category, setCategory] = useState("");
  const [word, setWord] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    void api<{ categories: string[]; words: ManagedWord[] }>("/api/admin/favored-words")
      .then(result => {
        if (!active) return;
        setCategories(result.categories);
        setWords(result.words);
        setCategory(result.categories[0] ?? "");
      })
      .catch(reason => {
        if (active) setError(reason instanceof Error ? reason.message : "Could not load Favored Words.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const add = async (event: FormEvent) => {
    event.preventDefault();
    if (!category || !word.trim() || busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const saved = await api<{ category: string; word: string }>("/api/admin/favored-words", {
        method: "POST",
        body: JSON.stringify({ category, word })
      });
      setWords(current => [...current, { ...saved, banned: false }]);
      setWord("");
      setMessage(`Added "${saved.word}".`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not add this word.");
    } finally {
      setBusy(false);
    }
  };

  const changeBan = async (entry: ManagedWord) => {
    if (busy || (!entry.banned && !window.confirm(`Remove "${entry.word}" from Favored Words and move it to the banned list?`))) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await api("/api/admin/favored-words", {
        method: entry.banned ? "PUT" : "DELETE",
        body: JSON.stringify({ category: entry.category, word: entry.word })
      });
      setWords(current => current.map(item => item === entry ? { ...item, banned: !item.banned } : item));
      setMessage(entry.banned ? `Restored "${entry.word}".` : `Moved "${entry.word}" to the banned list.`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not update this word.");
    } finally {
      setBusy(false);
    }
  };

  const entries = (banned: boolean) => words
    .filter(item => item.category === category && item.banned === banned)
    .sort((a, b) => a.word.localeCompare(b.word));

  const list = (banned: boolean) => {
    const items = entries(banned);
    return items.length === 0 ? <p className="muted">{banned ? "No banned words in this category." : "No Favored Words in this category."}</p> : (
      <ul className="favored-word-list">
        {items.map(item => <li key={item.word}>
          <span>{item.word}</span>
          <button type="button" className={banned ? "" : "danger"} disabled={busy}
            aria-label={`${banned ? "Restore" : "Remove"} ${item.word}`}
            onClick={() => void changeBan(item)}>{banned ? "Restore" : "Remove"}</button>
        </li>)}
      </ul>
    );
  };

  return (
    <div className="favored-words-editor">
      <h2>Favored Words</h2>
      <p className="muted small">Manage the shared Favored Words used in Woerdgoem and 31 Seconds. Removed words stay banned until an admin restores them.</p>
      <label>
        Word category
        <select value={category} disabled={loading || busy} onChange={event => { setCategory(event.target.value); setError(""); setMessage(""); }}>
          <option value="">{loading ? "Loading categories…" : "Select a category"}</option>
          {categories.map(item => <option key={item} value={item}>{categoryLabel(item)} ({words.filter(entry => entry.category === item && !entry.banned).length})</option>)}
        </select>
      </label>
      {error && <p className="error" role="alert">{error}</p>}
      {message && <p className="success" role="status">{message}</p>}
      {loading && <p className="muted">Loading Favored Words…</p>}
      {category && <>
        <form className="favored-word-add" onSubmit={event => void add(event)}>
          <label>
            Add a Favored Word
            <input value={word} maxLength={60} required disabled={busy} onChange={event => setWord(event.target.value)} />
          </label>
          <button className="primary" type="submit" disabled={busy || !word.trim()}>Add word</button>
        </form>
        <section>
          <h3>Favored Words ({entries(false).length})</h3>
          {list(false)}
        </section>
        <section>
          <h3>Banned words ({entries(true).length})</h3>
          {list(true)}
        </section>
      </>}
    </div>
  );
}
