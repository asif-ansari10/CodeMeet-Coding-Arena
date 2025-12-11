import "../assets/styles/codingScreen.css";
import { useState } from "react";

export default function CodingScreen() {
  const [output, setOutput] = useState("");

  const runCode = () => {
    setOutput("✅ Code executed successfully!\nHello World");
  };

  const clearOutput = () => setOutput("");

  return (
    <>
      <nav className="navbar">
        <div className="nav-container">
          <div className="nav-logo">
            <i className="fas fa-code"></i>
            <span>CodeArena</span>
          </div>
        </div>
      </nav>

      <div className="coding-container">
        <div className="left-panel">
          <div className="competition-header">
            <h1>Coding Competition</h1>
            <div className="competition-info">
              <span>Team: CodeMasters</span>
              <span>Event: Algorithm Challenge</span>
            </div>
          </div>

          <div className="question-section">
            <h2>Problem Statement</h2>
            <div className="question-content">
              <h3>Two Sum</h3>
              <p>Given an array of integers nums and an integer target, return indices of the two numbers such that they add up to target.</p>
            </div>
            <div className="question-meta">
              <span>Difficulty: Easy</span>
              <span>Time Limit: 2s</span>
              <span>Memory: 256MB</span>
            </div>
          </div>

          <div className="code-editor-section">
            <div className="editor-header">
              <h2>Code Editor</h2>
              <div className="language-selector">
                <label htmlFor="language-select">Language:</label>
                <select id="language-select">
                  <option>Java</option>
                  <option>Python</option>
                  <option>C++</option>
                </select>
              </div>
            </div>
            <textarea id="code-editor" placeholder="Write your code here..."></textarea>
            <div className="editor-actions">
              <button className="btn btn-secondary" onClick={runCode}>
                Run Code
              </button>
              <button className="btn btn-primary">Submit</button>
            </div>
          </div>

          <div className="output-section">
            <div className="output-header">
              <h2>Output</h2>
              <button className="btn btn-sm btn-secondary" onClick={clearOutput}>Clear</button>
            </div>
            <pre className="output-content">{output || "Run your code to see output..."}</pre>
          </div>
        </div>
      </div>
    </>
  );
}
