
import { useEffect, useState } from "react";
import "./BodyHealthMap.css";
import {
  Activity,
  Trash2,
  UserRound,
  RotateCcw,
  Lightbulb,
  Stethoscope,
  MessageCircle,
  ArrowRight,
  CheckCircle,
  ClipboardList
} from "lucide-react";

const STORAGE_KEY = "elvyra_body_health_records";

const bodyAreas = {
  Front: [
    { name: "Head", x: 150, y: 45 },
    { name: "Neck", x: 150, y: 90 },
    { name: "Chest", x: 150, y: 145 },
    { name: "Stomach", x: 150, y: 205 },
    { name: "Left Arm", x: 90, y: 155 },
    { name: "Right Arm", x: 210, y: 155 },
    { name: "Left Hand", x: 65, y: 245 },
    { name: "Right Hand", x: 235, y: 245 },
    { name: "Left Leg", x: 125, y: 310 },
    { name: "Right Leg", x: 175, y: 310 },
    { name: "Left Foot", x: 115, y: 405 },
    { name: "Right Foot", x: 185, y: 405 }
  ],
  Back: [
    { name: "Head", x: 150, y: 45 },
    { name: "Neck", x: 150, y: 90 },
    { name: "Upper Back", x: 150, y: 145 },
    { name: "Lower Back", x: 150, y: 205 },
    { name: "Left Shoulder", x: 105, y: 115 },
    { name: "Right Shoulder", x: 195, y: 115 },
    { name: "Left Arm", x: 90, y: 185 },
    { name: "Right Arm", x: 210, y: 185 },
    { name: "Left Leg", x: 125, y: 310 },
    { name: "Right Leg", x: 175, y: 310 }
  ]
};

function loadRecords() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return [];

    const parsed = JSON.parse(saved);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.error("Could not load health records:", error);
    return [];
  }
}

function BodyDiagram({ view, selected, onSelect }) {
  return (
    <div className="body-diagram">
      <svg
        viewBox="0 0 300 450"
        className="human-body-svg"
        role="img"
        aria-label={`${view} body diagram`}
      >
        <defs>
          <linearGradient id="bodyGradient" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#d8eee5" />
            <stop offset="100%" stopColor="#a9d2c1" />
          </linearGradient>
        </defs>

        <g className="body-shape">
          <circle cx="150" cy="45" r="27" />
          <path d="M135 72 L135 95 L165 95 L165 72 Z" />
          <path d="M125 95 Q105 100 100 120 L85 185 L75 245 L90 250 L110 180 L120 140 L120 220 L180 220 L180 140 L190 180 L210 250 L225 245 L215 185 L200 120 Q195 100 175 95 Z" />
          <path d="M120 215 L180 215 L185 285 L165 295 L150 285 L135 295 L115 285 Z" />
          <path d="M115 285 L145 285 L140 390 L115 390 Z" />
          <path d="M155 285 L185 285 L185 390 L160 390 Z" />
          <path d="M115 390 L140 390 L138 420 L105 420 Q100 410 115 390 Z" />
          <path d="M160 390 L185 390 Q200 410 195 420 L162 420 Z" />
        </g>

        <g className="body-markers">
          {bodyAreas[view].map((area) => (
            <g
              key={area.name}
              onClick={() => onSelect(area.name)}
              className="body-marker"
              role="button"
              tabIndex="0"
              aria-label={`Select ${area.name}`}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  onSelect(area.name);
                }
              }}
            >
              <circle
                cx={area.x}
                cy={area.y}
                r="9"
                className={
                  selected === area.name
                    ? "body-marker-circle selected"
                    : "body-marker-circle"
                }
              />
              <circle
                cx={area.x}
                cy={area.y}
                r="16"
                className="marker-hit-area"
              />
            </g>
          ))}
        </g>
      </svg>

      <p className="body-diagram-hint">
        Tap a highlighted point to select a body area
      </p>
    </div>
  );
}

export default function BodyHealthMap({ onAskAI, onRecordsChange }) {
  const [view, setView] = useState("Front");
  const [selected, setSelected] = useState("");
  const [symptom, setSymptom] = useState("");
  const [severity, setSeverity] = useState("Mild");
  const [notes, setNotes] = useState("");
  const [records, setRecords] = useState(loadRecords);
  const [aiRequested, setAiRequested] = useState(false);

  // Save records and notify the Dashboard whenever the list changes.
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
      onRecordsChange?.(records.length);
    } catch (error) {
      console.error("Could not save health records:", error);
      alert("Could not save records. Please check your browser storage.");
    }
  }, [records, onRecordsChange]);

  const handleAreaSelect = (area) => {
    setSelected(area);
    setAiRequested(false);
  };

  const resetForm = () => {
    setSelected("");
    setSymptom("");
    setSeverity("Mild");
    setNotes("");
    setAiRequested(false);
  };

  const handleSave = () => {
    if (!selected || !symptom.trim()) {
      alert("Please select a body area and enter your symptom.");
      return;
    }

    const newRecord = {
      id: Date.now(),
      area: selected,
      symptom: symptom.trim(),
      severity,
      notes: notes.trim(),
      date: new Date().toLocaleString()
    };

    setRecords((previous) => [newRecord, ...previous]);
    alert("Health observation saved successfully.");
  };

  const deleteRecord = (id) => {
    setRecords((previous) =>
      previous.filter((record) => record.id !== id)
    );
  };

  const takeToAI = () => {
    if (!selected || !symptom.trim()) {
      alert("Please select a body area and enter your symptom.");
      return;
    }

    if (typeof onAskAI !== "function") {
      alert("AI Assistant connection is not configured. Check App.jsx.");
      return;
    }

    const healthData = {
      type: "body-symptom",
      area: selected,
      symptom: symptom.trim(),
      severity,
      notes: notes.trim(),
      request: `I recorded a symptom in the Body Health Map.

Body area: ${selected}
Symptom: ${symptom.trim()}
Severity: ${severity}
Additional notes: ${notes.trim() || "Not provided"}

Please explain this symptom in simple language. Give general educational information, possible causes without diagnosing, appropriate precautions, and warning signs that need medical attention. Do not prescribe medicines or claim food cures a condition. Do not assume symptoms that have not been reported. If symptoms are severe or urgent, recommend telling a trusted adult and seeking appropriate medical help.`
    };

    setAiRequested(true);
    onAskAI(healthData);
  };

  const hasSymptomDetails = Boolean(selected && symptom.trim());

  return (
    <section className="health-map-page">
      <div className="health-map-header">
        <div>
          <span className="health-map-eyebrow">
            ELVYRA AI HEALTHCARE
          </span>
          <h1>Body Health Map</h1>
          <p>Select a body area and describe what you are experiencing.</p>
        </div>

        <div className="health-map-header-icon">
          <Activity size={28} />
        </div>
      </div>

      <div className="health-map-layout">
        <div className="health-map-card">
          <div className="health-map-card-heading">
            <div>
              <h2>Human Body</h2>
              <p>Select the area you want to record</p>
            </div>

            <button
              className="reset-button"
              onClick={resetForm}
              type="button"
            >
              <RotateCcw size={15} />
              Reset
            </button>
          </div>

          <div className="body-view-tabs">
            <button
              className={view === "Front" ? "active" : ""}
              onClick={() => {
                setView("Front");
                handleAreaSelect("");
              }}
              type="button"
            >
              Front View
            </button>

            <button
              className={view === "Back" ? "active" : ""}
              onClick={() => {
                setView("Back");
                handleAreaSelect("");
              }}
              type="button"
            >
              Back View
            </button>
          </div>

          <BodyDiagram
            view={view}
            selected={selected}
            onSelect={handleAreaSelect}
          />

          <div className="body-area-list">
            {bodyAreas[view].map((area) => (
              <button
                key={area.name}
                type="button"
                className={
                  selected === area.name ? "area-chip active" : "area-chip"
                }
                onClick={() => handleAreaSelect(area.name)}
              >
                {area.name}
              </button>
            ))}
          </div>
        </div>

        <div className="health-map-card observation-card">
          <div className="health-map-card-heading">
            <div>
              <h2>Health Observation</h2>
              <p>Tell us what you are experiencing</p>
            </div>
            <Stethoscope size={25} />
          </div>

          <label className="health-form-label">
            Selected Body Area
          </label>

          <div className="selected-area-box">
            <UserRound size={18} />
            {selected || "No area selected"}
          </div>

          <label className="health-form-label" htmlFor="symptom">
            Describe Your Symptom
          </label>

          <textarea
            id="symptom"
            value={symptom}
            onChange={(event) => {
              setSymptom(event.target.value);
              setAiRequested(false);
            }}
            placeholder="Describe what you are experiencing..."
            rows={4}
          />

          <label className="health-form-label" htmlFor="severity">
            Severity
          </label>

          <select
            id="severity"
            value={severity}
            onChange={(event) => {
              setSeverity(event.target.value);
              setAiRequested(false);
            }}
          >
            <option value="Mild">Mild</option>
            <option value="Moderate">Moderate</option>
            <option value="Severe">Severe</option>
          </select>

          <label className="health-form-label" htmlFor="notes">
            Additional Notes (Optional)
          </label>

          <textarea
            id="notes"
            value={notes}
            onChange={(event) => {
              setNotes(event.target.value);
              setAiRequested(false);
            }}
            placeholder="When did it start? Does anything make it better or worse?"
            rows={3}
          />

          {hasSymptomDetails && (
            <div className="symptom-preview-card">
              <div className="symptom-preview-heading">
                <ClipboardList size={20} />
                <div>
                  <h3>Your Symptom Details</h3>
                  <p>Review your entered information</p>
                </div>
              </div>

              <div className="symptom-preview-row">
                <span>Body Area</span>
                <strong>{selected}</strong>
              </div>

              <div className="symptom-preview-row">
                <span>Symptom</span>
                <strong>{symptom.trim()}</strong>
              </div>

              <div className="symptom-preview-row">
                <span>Severity</span>
                <strong>{severity}</strong>
              </div>

              {notes.trim() && (
                <div className="symptom-preview-row">
                  <span>Additional Notes</span>
                  <strong>{notes.trim()}</strong>
                </div>
              )}

              <div className="symptom-basic-info">
                <Lightbulb size={18} />
                <p>
                  This information describes your reported symptom.
                  ELVYRA AI Assistant can provide general educational
                  information based on these details.
                </p>
              </div>

              {severity === "Severe" && (
                <p className="symptom-next-step">
                  Please tell a trusted adult and seek prompt medical
                  assessment. If symptoms feel urgent, get immediate
                  medical help.
                </p>
              )}

              <p className="symptom-next-step">
                Take your information to ELVYRA AI Assistant for an explanation.
              </p>
            </div>
          )}

          <button
            type="button"
            className="ask-ai-button"
            onClick={takeToAI}
            disabled={!hasSymptomDetails}
          >
            <MessageCircle size={18} />
            Take This Information
            <ArrowRight size={17} />
          </button>

          <button
            type="button"
            className="save-observation-button"
            onClick={handleSave}
          >
            <CheckCircle size={18} />
            Save Observation
          </button>

          {aiRequested && (
            <p className="guidance-text">
              Your details have been sent to ELVYRA AI Assistant.
            </p>
          )}
        </div>
      </div>

      <div className="health-map-card records-card">
        <div className="health-map-card-heading">
          <div>
            <h2>Health Records</h2>
            <p>Your saved observations appear here.</p>
          </div>

          <span className="records-count">
            {records.length} Records
          </span>
        </div>

        {records.length === 0 ? (
          <div className="empty-records">
            <Activity size={30} />
            <p>No health observations saved yet.</p>
          </div>
        ) : (
          <div className="records-list">
            {records.map((record) => (
              <div className="record-item" key={record.id}>
                <div className="record-icon">
                  <Activity size={20} />
                </div>

                <div className="record-details">
                  <h3>{record.area}</h3>
                  <p>{record.symptom}</p>
                  <span>
                    {record.severity} · {record.date}
                  </span>
                  {record.notes && <small>{record.notes}</small>}
                </div>

                <button
                  className="delete-record-button"
                  type="button"
                  onClick={() => deleteRecord(record.id)}
                  aria-label="Delete record"
                >
                  <Trash2 size={18} />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
