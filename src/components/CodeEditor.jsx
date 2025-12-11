import { useState } from "react";

export default function CodeEditor({ onRun, onSubmit }) {
  const [language, setLanguage] = useState("java");
  const [code, setCode] = useState("");

  const handleRun = () => {
    onRun(language, code);
  };

  const handleSubmit = () => {
    onSubmit(language, code);
  };

  return (
    <div className="code-editor-section">
      <div className="editor-header">
        <h2>Code Editor</h2>
        <div className="language-selector">
          <label htmlFor="language-select">Language:</label>
          <select
            id="language-select"
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
          >
            <option value="java">Java</option>
            <option value="python">Python</option>
            <option value="cpp">C++</option>
          </select>
        </div>
      </div>

      <textarea
        id="code-editor"
        placeholder="Write your code here..."
        value={code}
        onChange={(e) => setCode(e.target.value)}
      />

      <div className="editor-actions">
        <button className="btn btn-secondary" onClick={handleRun}>
          <i className="fas fa-play"></i> Run Code
        </button>
        <button className="btn btn-primary" onClick={handleSubmit}>
          <i className="fas fa-paper-plane"></i> Submit
        </button>
      </div>
    </div>
  );
}
