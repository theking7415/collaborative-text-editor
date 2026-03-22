import { useState } from 'react';
import './FindReplace.css';

function FindReplace({ quillRef, onClose }) {
  const [findText, setFindText] = useState('');
  const [replaceText, setReplaceText] = useState('');
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [currentMatch, setCurrentMatch] = useState(0);
  const [totalMatches, setTotalMatches] = useState(0);
  const [matches, setMatches] = useState([]);

  // Find all matches in the document
  const findAll = (searchText) => {
    if (!quillRef.current || !searchText) {
      setMatches([]);
      setTotalMatches(0);
      setCurrentMatch(0);
      return [];
    }

    const quill = quillRef.current.getEditor();
    const text = quill.getText();
    const foundMatches = [];

    let searchPattern = searchText;
    if (!caseSensitive) {
      searchPattern = searchText.toLowerCase();
    }

    let searchIndex = 0;
    let textToSearch = caseSensitive ? text : text.toLowerCase();

    while (searchIndex < textToSearch.length) {
      const index = textToSearch.indexOf(searchPattern, searchIndex);
      if (index === -1) break;

      foundMatches.push({
        index: index,
        length: searchText.length
      });

      searchIndex = index + 1;
    }

    setMatches(foundMatches);
    setTotalMatches(foundMatches.length);

    if (foundMatches.length > 0) {
      setCurrentMatch(1);
      highlightMatch(0, foundMatches);
    } else {
      setCurrentMatch(0);
    }

    return foundMatches;
  };

  // Highlight a specific match
  const highlightMatch = (matchIndex, matchList = matches) => {
    if (!quillRef.current || matchList.length === 0) return;

    const quill = quillRef.current.getEditor();
    const match = matchList[matchIndex];

    // Scroll to and select the match (without focusing to keep cursor in find input)
    quill.setSelection(match.index, match.length);
  };

  // Handle find next
  const handleFindNext = () => {
    if (matches.length === 0) {
      findAll(findText);
      return;
    }

    const nextMatch = currentMatch >= matches.length ? 1 : currentMatch + 1;
    setCurrentMatch(nextMatch);
    highlightMatch(nextMatch - 1);
  };

  // Handle find previous
  const handleFindPrevious = () => {
    if (matches.length === 0) {
      findAll(findText);
      return;
    }

    const prevMatch = currentMatch <= 1 ? matches.length : currentMatch - 1;
    setCurrentMatch(prevMatch);
    highlightMatch(prevMatch - 1);
  };

  // Handle replace current
  const handleReplace = () => {
    if (!quillRef.current || matches.length === 0 || currentMatch === 0) return;

    const quill = quillRef.current.getEditor();
    const match = matches[currentMatch - 1];

    // Replace the current match
    quill.deleteText(match.index, match.length);
    quill.insertText(match.index, replaceText);

    // Update matches after replacement
    setTimeout(() => {
      const newMatches = findAll(findText);
      if (newMatches.length > 0 && currentMatch <= newMatches.length) {
        highlightMatch(Math.min(currentMatch - 1, newMatches.length - 1), newMatches);
      }
    }, 100);
  };

  // Handle replace all
  const handleReplaceAll = () => {
    if (!quillRef.current || matches.length === 0) return;

    const quill = quillRef.current.getEditor();

    // Replace from end to start to maintain indices
    for (let i = matches.length - 1; i >= 0; i--) {
      const match = matches[i];
      quill.deleteText(match.index, match.length);
      quill.insertText(match.index, replaceText);
    }

    // Clear matches after replacing all
    setMatches([]);
    setTotalMatches(0);
    setCurrentMatch(0);
  };

  // Handle find text change
  const handleFindTextChange = (e) => {
    const text = e.target.value;
    setFindText(text);

    if (text) {
      findAll(text);
    } else {
      setMatches([]);
      setTotalMatches(0);
      setCurrentMatch(0);
    }
  };

  // Handle keyboard shortcuts
  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      if (e.shiftKey) {
        handleFindPrevious();
      } else {
        handleFindNext();
      }
    } else if (e.key === 'Escape') {
      onClose();
    }
  };

  return (
    <div className="find-replace-container">
      <div className="find-replace-header">
        <h3>Find and Replace</h3>
        <button onClick={onClose} className="close-button">×</button>
      </div>

      <div className="find-replace-body">
        {/* Find input */}
        <div className="input-row">
          <input
            type="text"
            placeholder="Find"
            value={findText}
            onChange={handleFindTextChange}
            onKeyDown={handleKeyDown}
            className="find-input"
            autoFocus
          />
          <div className="match-counter">
            {totalMatches > 0 ? `${currentMatch} of ${totalMatches}` : 'No matches'}
          </div>
        </div>

        {/* Replace input */}
        <div className="input-row">
          <input
            type="text"
            placeholder="Replace with"
            value={replaceText}
            onChange={(e) => setReplaceText(e.target.value)}
            onKeyDown={handleKeyDown}
            className="replace-input"
          />
        </div>

        {/* Options */}
        <div className="options-row">
          <label className="checkbox-label">
            <input
              type="checkbox"
              checked={caseSensitive}
              onChange={(e) => {
                setCaseSensitive(e.target.checked);
                if (findText) {
                  findAll(findText);
                }
              }}
            />
            <span>Case sensitive</span>
          </label>
        </div>

        {/* Buttons */}
        <div className="buttons-row">
          <button onClick={handleFindPrevious} className="btn-secondary" disabled={matches.length === 0}>
            ← Previous
          </button>
          <button onClick={handleFindNext} className="btn-secondary" disabled={matches.length === 0}>
            Next →
          </button>
          <button onClick={handleReplace} className="btn-primary" disabled={matches.length === 0}>
            Replace
          </button>
          <button onClick={handleReplaceAll} className="btn-primary" disabled={matches.length === 0}>
            Replace All
          </button>
        </div>

        {/* Help text */}
        <div className="help-text">
          <small>
            Press Enter for next, Shift+Enter for previous, Esc to close
          </small>
        </div>
      </div>
    </div>
  );
}

export default FindReplace;
