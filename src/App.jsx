import { useState, useEffect } from "react";
import { parseTestLog } from "./utils/parseTestLog";
import {
  loadDeclaredDatabase,
  findDeclaredTime,
  getTestConditionsForPart,
  getEnabledSites
} from "./utils/declaredDatabase";
import "./App.css";

function formatTime(ms) {
  if (ms === null || !Number.isFinite(ms)) {
    return "Pending";
  }

  if (Math.abs(ms) >= 1000) {
    return `${(ms / 1000).toFixed(2)} s`;
  }

  return `${ms.toFixed(2)} ms`;
}

function formatNumber(value) {
  if (value === null || !Number.isFinite(value)) {
    return "Pending";
  }

  return Number(value.toFixed(2)).toString();
}
function App() {
  const [files, setFiles] = useState([]);
  const [database, setDatabase] = useState([]);
  const [databaseError, setDatabaseError] = useState("");

  useEffect(() => {
    loadDeclaredDatabase()
      .then(setDatabase)
      .catch(error => setDatabaseError(error.message));
  }, []);

  const handleFiles = async (event) => {
    const selectedFiles = Array.from(event.target.files);

    const results = await Promise.all(
      selectedFiles.map(async (file) => {
        const content = await file.text();

        return {
          id: `${Date.now()}-${Math.random().toString(36).slice(2)}`,
          name: file.name,
          partNumber: "",
          condition: "",
          declaredTime: "",
          handlerIndexSeconds: 1,
          enabledSites: 1,
          analysis: parseTestLog(content),
        };
      })
    );

    setFiles((previous) => [...previous, ...results]);
    event.target.value = "";
  };

  const updateFile = (id, field, value) => {
    setFiles((previous) =>
      previous.map((file) => {
        if (file.id !== id) {
          return file;
        }

        if (field === "partNumber") {
          const availableConditions = getTestConditionsForPart(database, value);

          const nextCondition = availableConditions.includes(file.condition)
            ? file.condition
            : availableConditions.includes("FT_ROOM")
            ? "FT_ROOM"
            : availableConditions[0] ?? "";

          return {
            ...file,
            partNumber: value,
            condition: nextCondition,
            enabledSites: getEnabledSites(database, value, nextCondition)
          };
        }

        if (field === "condition") {
          return {
            ...file,
            condition: value,
            enabledSites: getEnabledSites(database, file.partNumber, value)
          };
        }

        return { ...file, [field]: value };
      })
    );
  };
  const removeFile = (id) => {
    setFiles((previous) =>
      previous.filter((file) => file.id !== id)
    );
  };

  return (
    <div className="container">
      <header className="dashboard-header">
        <h1>Test Time Analyzer</h1>
        <p>
          Actual Test Time vs. Declared Insertion Time
        </p>
      </header>

      <section className="upload-section">
        <h2>Upload Tester Logs</h2>

        <input
          type="file"
          accept=".txt"
          multiple
          onChange={handleFiles}
        />

        <p>Uploaded Files: {files.length}</p>
      </section>

      <section>
        <h2>Test Time Comparison Dashboard</h2>

        {files.length === 0 && (
          <p>Upload TXT files to begin analysis.</p>
        )}

        <div className="comparison-grid">
          {files.map((file) => {
            const actual =
              file.analysis.totalCycleTime;
            const testConditions = getTestConditionsForPart(
              database,
              file.partNumber
            );
            // Actual IPH
            const actualIPH =
              actual > 0
                ? 3600000 / actual * (file.enabledSites || 1) 
                : 0;
            const declaredSeconds = findDeclaredTime(
                database,
                file.partNumber,
                file.condition
              );

            const hasDeclared =
              declaredSeconds !== null &&
              Number.isFinite(declaredSeconds) &&
              declaredSeconds > 0;

            const declared = hasDeclared
              ? declaredSeconds * 1000
              : null;
            // Declared IPH
            const declaredIPH =
              declared !== null && declared > 0
                ? 3600000 / (declared + (file.handlerIndexSeconds || 0) * 1000) * (file.enabledSites || 1)
                : null;
            const hasSamples =
              file.analysis.samples > 0 &&
              file.analysis.turnaroundTimes.length > 0 &&
              file.analysis.avgRunTime > 0;
              

            const difference =
              hasDeclared && hasSamples
                ? file.analysis.avgRunTime - declared
                : null;

            const percentage =
              difference !== null
                ? (difference / declared) * 100
                : null;

            const status =
              difference === null
                ? "PENDING"
                : difference <= 0
                ? "PASS"
                : "OVER";

            return (
              <div
                key={file.id}
                className="comparison-card"
              >
                <div className="card-header">
                  <h3>{file.name}</h3>

                  <button
                    onClick={() => removeFile(file.id)}
                  >
                    Remove
                  </button>
                </div>

                <div className="input-group">
                  <label>Part Number</label>

                  <input
                    type="text"
                    placeholder="Enter part number"
                    value={file.partNumber}
                    onChange={(e) =>
                      updateFile(
                        file.id,
                        "partNumber",
                        e.target.value
                      )
                    }
                  />
                </div>

                <div className="input-group">
                  <label>Test Condition</label>

                  <select
                    value={file.condition}
                    onChange={(e) =>
                      updateFile(
                        file.id,
                        "condition",
                        e.target.value
                      )
                    }
                  >
                    {testConditions.length === 0 && (
                      <option value="">Select a part number</option>
                    )}
                    {testConditions.map((condition) => (
                      <option key={condition} value={condition}>
                        {condition}
                      </option>
                    ))}
                  </select>

                </div>

                <div className="input-group">
                  <label>Handler / Index Time (seconds)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.1"
                    value={file.handlerIndexSeconds}
                    onChange={(e) =>
                      updateFile(
                        file.id,
                        "handlerIndexSeconds",
                        Math.max(0, Number(e.target.value) || 0)
                      )
                    }
                  />
                </div>
                <div className="input-group">
                  <label>Enabled Sites</label>
                  <div className="suffix-input">
                    <input
                      type="number"
                      min="1"
                      step="1"
                      value={file.enabledSites}
                      onChange={(e) =>
                        updateFile(
                          file.id,
                          "enabledSites",
                          Math.max(1, Number(e.target.value) || 1)
                        )
                      }
                    />
                    <span>enabled sites</span>
                  </div>
                </div>

                <div className="metrics">
                  <div className="metric">
                    <span>Samples</span>
                    <strong>
                      {file.analysis.samples}
                    </strong>
                  </div>

                  <div className="metric">
                    <span>Average Run Time</span>
                    <strong>
                      {formatTime(file.analysis.avgRunTime)}
                    </strong>
                  </div>

                  <div className="metric">
                    <span>Average Turnaround/Index</span>
                    <strong>
                      {formatTime(file.analysis.avgTurnaround)}
                    </strong>
                  </div>

                  <div className="metric highlight">
                    <span>Actual Total Test Time</span>
                    <strong>
                      {formatTime(actual)}
                    </strong>
                  </div>
                    <div className="metric highlight">
                  <span>Actual IPH</span>

                  <strong>
                    {formatNumber(actualIPH)}
                  </strong>
                </div>

                <div className="metric">
                  <span>STD IPH</span>

                  <strong>
                    {formatNumber(declaredIPH)}
                  </strong>
                </div>
                    
                </div>

                <div className="input-group">
                  <label>Setup Sheet Insertion Time</label>

                  <input
                    type="text"
                    readOnly
                    value={
                      hasDeclared
                        ? `${formatNumber(declaredSeconds)} seconds`
                        : "No matching database record"
                    }
                  />
                </div>

                <div className="results">
                  <p>
                    <strong>Difference:</strong>{" "}
                    {formatTime(difference)}
                  </p>

                  <p>
                    <strong>Deviation:</strong>{" "}
                    {percentage !== null
                      ? `${percentage.toFixed(2)}%`
                      : "Pending"}
                  </p>
                </div>

                <div
                  className={`status ${status.toLowerCase()}`}
                >
                  {status}
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

export default App;