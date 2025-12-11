export default function OutputPanel({ output, onClear }) {
  return (
    <div className="output-section">
      <div className="output-header">
        <h2>Output</h2>
        <button className="btn btn-sm btn-secondary" onClick={onClear}>
          <i className="fas fa-trash"></i> Clear
        </button>
      </div>

      <div className="output-content">
        {output ? (
          <pre>{output}</pre>
        ) : (
          <div className="output-placeholder">
            <i className="fas fa-terminal"></i>
            <p>Run your code to see the output here</p>
          </div>
        )}
      </div>
    </div>
  );
}
