import { useEffect, useState, type FormEvent } from "react";
import { api } from "../api";

interface FavoredQuestionCategory {
  category: string;
  preSentence: string;
  question: string;
}

type EditableField = "preSentence" | "question";

function categoryLabel(category: string) {
  return category.replace(/_/g, " ").replace(/\b[a-z]/g, letter => letter.toLocaleUpperCase());
}

export function FavoredQuestionsEditor({ onDirtyChange }: { onDirtyChange: (dirty: boolean) => void }) {
  const [categories, setCategories] = useState<FavoredQuestionCategory[]>([]);
  const [savedCategories, setSavedCategories] = useState<FavoredQuestionCategory[]>([]);
  const [selectedCategory, setSelectedCategory] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState("");
  const [savedMessage, setSavedMessage] = useState("");

  useEffect(() => {
    let active = true;
    void api<{ categories: FavoredQuestionCategory[] }>("/api/admin/favored-questions")
      .then(result => {
        if (!active) return;
        setCategories(result.categories);
        setSavedCategories(result.categories);
        setSelectedCategory(result.categories[0]?.category ?? "");
      })
      .catch(reason => {
        if (active) setError(reason instanceof Error ? reason.message : "Could not load favored questions.");
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  const selected = categories.find(item => item.category === selectedCategory);
  const savedSelected = savedCategories.find(item => item.category === selectedCategory);

  const selectCategory = (category: string) => {
    if (dirty && !window.confirm("Discard your unsaved favored question edits?")) return;
    if (dirty) {
      setCategories(savedCategories);
      setDirty(false);
      onDirtyChange(false);
    }
    setSelectedCategory(category);
    setError("");
    setSavedMessage("");
  };

  const edit = (field: EditableField, value: string) => {
    if (!selected || !savedSelected) return;
    const updated = { ...selected, [field]: value };
    setCategories(current => current.map(item => item.category === selectedCategory ? updated : item));
    const changed = updated.preSentence !== savedSelected.preSentence || updated.question !== savedSelected.question;
    setDirty(changed);
    onDirtyChange(changed);
    setSavedMessage("");
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    if (!selected || !dirty || saving) return;
    setSaving(true);
    setError("");
    setSavedMessage("");
    try {
      const saved = await api<FavoredQuestionCategory>("/api/admin/favored-questions", {
        method: "PUT",
        body: JSON.stringify(selected)
      });
      const updated = categories.map(item => item.category === saved.category ? saved : item);
      setCategories(updated);
      setSavedCategories(updated);
      setDirty(false);
      onDirtyChange(false);
      setSavedMessage("Changes saved.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save this favored question.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="favored-question-editor">
      <h2>Favored Questions</h2>
      <p className="muted small">Edit a category's pre-sentence and question. Changes are saved for this category only.</p>
      <label className="favored-question-category">
        Word category
        <select value={selectedCategory} disabled={loading || saving} onChange={event => selectCategory(event.target.value)}>
          <option value="">{loading ? "Loading categories…" : "Select a category"}</option>
          {categories.map(item => (
            <option key={item.category} value={item.category}>{categoryLabel(item.category)}</option>
          ))}
        </select>
      </label>
      {error && <p className="error" role="alert">{error}</p>}
      {savedMessage && <p className="success" role="status">{savedMessage}</p>}
      {loading && <p className="muted">Loading favored questions…</p>}
      {selected && (
        <form onSubmit={event => void save(event)}>
          <fieldset className="favored-question-fields">
            <legend>{categoryLabel(selected.category)}</legend>
            <label>
              Pre-sentence
              <textarea value={selected.preSentence} maxLength={250} rows={2} required disabled={saving}
                onChange={event => edit("preSentence", event.target.value)} />
            </label>
            <label>
              Question
              <textarea value={selected.question} maxLength={400} rows={3} required disabled={saving}
                onChange={event => edit("question", event.target.value)} />
            </label>
          </fieldset>
          <button className="primary" type="submit" disabled={!dirty || saving}>
            {saving ? "Saving…" : "Save category"}
          </button>
        </form>
      )}
    </div>
  );
}
