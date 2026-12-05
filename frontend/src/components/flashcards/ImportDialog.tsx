import { useState, type FormEvent } from "react";
import { parseImport, type CardSeparator, type Flashcard, type TermSeparator } from "../../lib/flashcards";
import { Button, Dialog, SelectInput, TextArea } from "../ui";

export function ImportDialog({ open, onClose, onImport }: { open: boolean; onClose: () => void; onImport: (cards: Flashcard[]) => void }) {
  const [text, setText] = useState("");
  const [term, setTerm] = useState<TermSeparator>("tab");
  const [card, setCard] = useState<CardSeparator>("line");
  const { cards, skipped } = parseImport(text, term, card);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    onImport(cards);
    setText("");
    onClose();
  };
  return (
    <Dialog open={open} onClose={onClose} title="Import cards">
      <form onSubmit={submit} className="space-y-4">
        <TextArea
          label="Paste your terms and definitions"
          hint="From Word, Excel, Google Docs or your notes."
          rows={7}
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        <div className="grid grid-cols-2 gap-3">
          <SelectInput label="Between term and definition" value={term} onChange={(e) => setTerm(e.target.value as TermSeparator)}>
            <option value="tab">Tab</option>
            <option value="comma">Comma</option>
            <option value="dash">Dash with spaces</option>
          </SelectInput>
          <SelectInput label="Between cards" value={card} onChange={(e) => setCard(e.target.value as CardSeparator)}>
            <option value="line">New line</option>
            <option value="semicolon">Semicolon</option>
          </SelectInput>
        </div>
        <p role="status" className="num text-sm text-ink-soft">
          {text.trim()
            ? `${cards.length} ${cards.length === 1 ? "card" : "cards"} found${skipped ? `, ${skipped} skipped for missing a side` : ""}.`
            : "Nothing pasted yet."}
        </p>
        {cards.length > 0 && (
          <ul className="max-h-40 divide-y divide-line overflow-y-auto border-y border-line text-sm">
            {cards.slice(0, 20).map((item, index) => (
              <li key={index} className="grid grid-cols-2 gap-3 py-1">
                <span className="break-words font-medium">{item.term}</span>
                <span className="break-words">{item.definition}</span>
              </li>
            ))}
          </ul>
        )}
        <div className="flex justify-end gap-3">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={cards.length === 0}>
            Add cards
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
