import { useState, useEffect } from "react";
import CodeEditor from "./CodeEditor.jsx";
import OutputPanel from "./OutputPanel.jsx";

export default function CompetitionPanel() {
  const [output, setOutput] = useState("");
  const [timeLeft, setTimeLeft] = useState(90 * 60); // 1.5 hours

  const runCode = (lang, code) => {
    if (!code.trim()) {
      setOutput("⚠️ Please write some code before running.");
      return;
    }
    setOutput(`✅ Running ${lang} code...\nHello World!`);
  };

  const submitCode = (lang, code) => {
    if (!code.trim()) {
      setOutput("⚠️ Cannot submit empty code.");
      return;
    }
    setOutput(`🚀 Submitted ${lang} code for evaluation.`);
  };

  const clearOutput = () => setOutput("");

  // countdown
  useEffect(() => {
    const interval = setInterval(() => {
      setTimeLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const formatTime = (seconds) => {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = seconds % 60;
    return `${h.toString().padStart(2, "0")}:${m
      .toString()
      .padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  return (
    <div className="competition-panel">
      {/* Header */}
      <div className="competition-header">
        <h1>Coding Competition</h1>
        <div className="competition-info">
          <span>Team: CodeMasters</span>
          <span>Event: Algorithm Challenge</span>
        </div>
      </div>

      {/* Timer */}
      <div className="timer-container">
        <i className="fas fa-clock"></i>
        <span className="timer-display">{formatTime(timeLeft)}</span>
      </div>

      {/* Question */}
      <div className="question-section">
        <h2>Problem Statement</h2>
        <div className="question-content">
          <h3>Two Sum</h3>
          <p>
            Given an array of integers nums and an integer target, return indices of
            the two numbers such that they add up to target.
          </p>
          <pre>Input: nums = [2,7,11,15], target = 9{"\n"}Output: [0,1]</pre>
        </div>
        <div className="question-meta">
          <span>Difficulty: Easy</span>
          <span>Time Limit: 2s</span>
          <span>Memory: 256MB</span>
        </div>
      </div>

      {/* Code Editor */}
      <CodeEditor onRun={runCode} onSubmit={submitCode} />

      {/* Output */}
      <OutputPanel output={output} onClear={clearOutput} />
    </div>
  );
}
