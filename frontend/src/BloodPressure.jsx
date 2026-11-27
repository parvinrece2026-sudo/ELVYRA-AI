
import { useEffect, useState } from "react";
import {
  HeartPulse,
  Save,
  Activity,
  CalendarDays,
  Trash2,
  TrendingUp,
  Gauge,
  AlertTriangle
} from "lucide-react";

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend
} from "recharts";

const STORAGE_KEY = "elvyra_blood_pressure_readings";

function loadReadings() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    const parsed = saved ? JSON.parse(saved) : [];

    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function BloodPressure({ onAskAI, onReadingsChange }) {
  const [systolic, setSystolic] = useState("");
  const [diastolic, setDiastolic] = useState("");
  const [pulse, setPulse] = useState("");
  const [notes, setNotes] = useState("");

  const [date, setDate] = useState(
    new Date().toISOString().split("T")[0]
  );

  const [readings, setReadings] = useState(loadReadings);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(readings));
      onReadingsChange?.(readings);
    } catch (error) {
      console.error("Unable to save blood pressure readings:", error);
      alert("Unable to save readings in this browser.");
    }
  }, [readings, onReadingsChange]);

  const saveReading = (e) => {
    e.preventDefault();

    if (!systolic || !diastolic || !pulse || !date) {
      alert("Please enter all details.");
      return;
    }

    const sys = Number(systolic);
    const dia = Number(diastolic);
    const pulseValue = Number(pulse);

    if (
      !Number.isFinite(sys) ||
      !Number.isFinite(dia) ||
      !Number.isFinite(pulseValue) ||
      sys < 1 || sys > 300 ||
      dia < 1 || dia > 200 ||
      pulseValue < 1 || pulseValue > 250 ||
      dia >= sys
    ) {
      alert("Please enter valid values. Diastolic should be lower than systolic.");
      return;
    }

    const today = new Date().toISOString().split("T")[0];

    if (date > today) {
      alert("Reading date cannot be in the future.");
      return;
    }

    const newReading = {
      id: Date.now(),
      systolic: sys,
      diastolic: dia,
      pulse: pulseValue,
      date,
      notes: notes.trim()
    };

    setReadings((previous) =>
      [...previous, newReading].sort(
        (a, b) =>
          new Date(a.date) - new Date(b.date) || a.id - b.id
      )
    );

    setSystolic("");
    setDiastolic("");
    setPulse("");
    setNotes("");
  };

  const deleteReading = (id) => {
    if (!window.confirm("Delete this reading?")) return;

    setReadings((previous) =>
      previous.filter((item) => item.id !== id)
    );
  };

  const latest = readings.length
    ? [...readings].sort(
        (a, b) =>
          new Date(b.date) - new Date(a.date) || b.id - a.id
      )[0]
    : null;

  const takeToAI = () => {
    if (!latest) {
      alert("Please save a reading first.");
      return;
    }

    onAskAI?.({
      type: "blood-pressure",
      systolic: latest.systolic,
      diastolic: latest.diastolic,
      pulse: latest.pulse,
      date: latest.date,
      notes: latest.notes || ""
    });
  };

  const chartData = readings.map((item) => ({
    ...item,
    chartDate: new Date(item.date + "T00:00:00").toLocaleDateString(
      "en-IN",
      { day: "2-digit", month: "short" }
    )
  }));

  return (
    <div className="bp-page">
      <header className="bp-page-header">
        <div>
          <span className="bp-eyebrow">PERSONAL HEALTH TRACKER</span>
          <h1>Blood Pressure</h1>
          <p>Record, monitor and review your blood pressure readings.</p>
        </div>

        <div className="bp-header-icon">
          <HeartPulse size={27} />
        </div>
      </header>

      <section className="bp-overview-grid">
        <div className="bp-overview-card">
          <div className="bp-overview-icon"><HeartPulse /></div>
          <div>
            <span>Latest Blood Pressure</span>
            <h2>{latest ? `${latest.systolic}/${latest.diastolic}` : "--/--"}</h2>
            <small>mmHg</small>
          </div>
        </div>

        <div className="bp-overview-card">
          <div className="bp-overview-icon pulse-icon"><Activity /></div>
          <div>
            <span>Latest Pulse</span>
            <h2>{latest ? latest.pulse : "--"}</h2>
            <small>bpm</small>
          </div>
        </div>

        <div className="bp-overview-card">
          <div className="bp-overview-icon records-icon"><CalendarDays /></div>
          <div>
            <span>Total Readings</span>
            <h2>{readings.length}</h2>
            <small>Saved records</small>
          </div>
        </div>
      </section>

      <section className="bp-main-grid">
        <div className="bp-panel bp-form-panel">
          <div className="bp-panel-heading">
            <div>
              <h2>Add New Reading</h2>
              <p>Enter the values shown on your BP monitor.</p>
            </div>
            <Gauge size={22} />
          </div>

          <form onSubmit={saveReading} className="bp-entry-form">
            <label>Systolic Pressure <span>(mmHg)</span></label>
            <input
              type="number"
              min="1"
              max="300"
              value={systolic}
              onChange={(e) => setSystolic(e.target.value)}
              placeholder="Example: 120"
              required
            />

            <label>Diastolic Pressure <span>(mmHg)</span></label>
            <input
              type="number"
              min="1"
              max="200"
              value={diastolic}
              onChange={(e) => setDiastolic(e.target.value)}
              placeholder="Example: 80"
              required
            />

            <label>Pulse Rate <span>(bpm)</span></label>
            <input
              type="number"
              min="1"
              max="250"
              value={pulse}
              onChange={(e) => setPulse(e.target.value)}
              placeholder="Example: 72"
              required
            />

            <label>Reading Date</label>
            <input
              type="date"
              value={date}
              max={new Date().toISOString().split("T")[0]}
              onChange={(e) => setDate(e.target.value)}
              required
            />

            <label>Additional Details (Optional)</label>
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Enter optional notes..."
              rows="3"
            />

            <button type="submit" className="bp-submit-button">
              <Save size={17} />
              Save Reading
            </button>
          </form>
        </div>

        <div className="bp-panel bp-latest-panel">
          <div className="bp-panel-heading">
            <div>
              <h2>Latest Reading</h2>
              <p>Your most recently recorded measurement.</p>
            </div>
            <TrendingUp size={22} />
          </div>

          {latest ? (
            <>
              <div className="bp-monitor-display">
                <div className="bp-monitor-top">
                  <span>BP MONITOR</span>
                  <span className="bp-live-dot" />
                </div>

                <div className="bp-monitor-values">
                  <div>
                    <span>SYS</span>
                    <strong>{latest.systolic}</strong>
                    <small>mmHg</small>
                  </div>
                  <div>
                    <span>DIA</span>
                    <strong>{latest.diastolic}</strong>
                    <small>mmHg</small>
                  </div>
                </div>

                <div className="bp-monitor-pulse">
                  <HeartPulse size={19} />
                  <span>Pulse</span>
                  <strong>{latest.pulse}</strong>
                  <small>bpm</small>
                </div>
              </div>

              <div className="bp-latest-date">
                <CalendarDays size={16} />
                Recorded on {new Date(latest.date + "T00:00:00").toLocaleDateString(
                  "en-IN",
                  {
                    day: "numeric",
                    month: "long",
                    year: "numeric"
                  }
                )}
              </div>

              <button
                type="button"
                className="bp-submit-button"
                onClick={takeToAI}
              >
                <HeartPulse size={17} />
                Take This Information to AI
              </button>
            </>
          ) : (
            <div className="bp-empty-latest">
              <HeartPulse size={38} />
              <h3>No readings yet</h3>
              <p>Add your first reading to view it here.</p>
            </div>
          )}
        </div>
      </section>

      <section className="bp-panel bp-guidance">
        <div className="bp-panel-heading">
          <div>
            <span className="bp-eyebrow">HEALTH INFORMATION</span>
            <h2>Understanding Blood Pressure</h2>
            <p>
              Blood pressure contains two measurements: systolic and diastolic.
              A single reading cannot determine a person's overall health.
            </p>
          </div>
          <AlertTriangle size={25} />
        </div>

        <div className="bp-guidance-meaning">
          <h3><Activity size={17} /> What do the numbers mean?</h3>
          <p>
            Systolic pressure is the pressure when the heart beats.
            Diastolic pressure is the pressure when the heart rests between beats.
          </p>
          <p>
            Blood pressure interpretation for children and teenagers depends
            on age, height and other clinical factors. Ask a healthcare
            professional to interpret readings.
          </p>
        </div>

        <div className="bp-guidance-warning">
          <strong>Important Health Notice</strong>
          <p>
            This tracker stores manually entered measurements. It does not
            diagnose health conditions. Do not change medicines or treatment
            based on this app.
          </p>
          <p>
            If a reading concerns you, discuss it with a healthcare professional.
            Seek urgent medical help for severe symptoms such as chest pain,
            difficulty breathing, fainting or sudden weakness.
          </p>
        </div>
      </section>

      <section className="bp-panel bp-chart-panel">
        <div className="bp-panel-heading">
          <div>
            <h2>Blood Pressure Trend</h2>
            <p>Visual history of systolic and diastolic measurements.</p>
          </div>
          <Activity size={22} />
        </div>

        {readings.length > 0 ? (
          <div className="bp-chart-area">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 15, right: 20, left: 0, bottom: 5 }}>
                <CartesianGrid stroke="#e9efed" strokeDasharray="4 4" />
                <XAxis dataKey="chartDate" tick={{ fill: "#82918d", fontSize: 11 }} />
                <YAxis domain={["auto", "auto"]} tick={{ fill: "#82918d", fontSize: 11 }} width={42} />
                <Tooltip
                  contentStyle={{
                    borderRadius: "10px",
                    border: "1px solid #e5ece9",
                    fontSize: "12px"
                  }}
                  formatter={(value, name) => [`${value} mmHg`, name]}
                />
                <Legend />
                <Line
                  type="monotone"
                  dataKey="systolic"
                  name="Systolic"
                  stroke="#478b80"
                  strokeWidth={3}
                  dot={{ r: 4, fill: "#478b80" }}
                  activeDot={{ r: 7 }}
                />
                <Line
                  type="monotone"
                  dataKey="diastolic"
                  name="Diastolic"
                  stroke="#526d91"
                  strokeWidth={3}
                  dot={{ r: 4, fill: "#526d91" }}
                  activeDot={{ r: 7 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="bp-chart-empty">
            <TrendingUp size={35} />
            <p>Your blood pressure trend chart will appear after adding readings.</p>
          </div>
        )}
      </section>

      <section className="bp-panel bp-chart-panel">
        <div className="bp-panel-heading">
          <div>
            <h2>Pulse Rate Trend</h2>
            <p>Visual history of recorded pulse measurements.</p>
          </div>
          <HeartPulse size={22} />
        </div>

        {readings.length > 0 ? (
          <div className="bp-chart-area bp-pulse-chart">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 15, right: 20, left: 0, bottom: 5 }}>
                <CartesianGrid stroke="#e9efed" strokeDasharray="4 4" />
                <XAxis dataKey="chartDate" tick={{ fill: "#82918d", fontSize: 11 }} />
                <YAxis domain={["auto", "auto"]} tick={{ fill: "#82918d", fontSize: 11 }} width={42} />
                <Tooltip
                  contentStyle={{
                    borderRadius: "10px",
                    border: "1px solid #e5ece9",
                    fontSize: "12px"
                  }}
                  formatter={(value) => [`${value} bpm`, "Pulse"]}
                />
                <Line
                  type="monotone"
                  dataKey="pulse"
                  name="Pulse"
                  stroke="#c28a58"
                  strokeWidth={3}
                  dot={{ r: 4, fill: "#c28a58" }}
                  activeDot={{ r: 7 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        ) : (
          <div className="bp-chart-empty">
            <HeartPulse size={35} />
            <p>Your pulse trend chart will appear after adding readings.</p>
          </div>
        )}
      </section>

      <section className="bp-panel bp-history-panel">
        <div className="bp-panel-heading">
          <div>
            <h2>Reading History</h2>
            <p>Review and manage your saved measurements.</p>
          </div>
          <span className="bp-record-count">{readings.length} Records</span>
        </div>

        {readings.length > 0 ? (
          <div className="bp-table-scroll">
            <table className="bp-history-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Systolic</th>
                  <th>Diastolic</th>
                  <th>Pulse</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {[...readings].reverse().map((item) => (
                  <tr key={item.id}>
                    <td>{new Date(item.date + "T00:00:00").toLocaleDateString("en-IN")}</td>
                    <td>{item.systolic} <small>mmHg</small></td>
                    <td>{item.diastolic} <small>mmHg</small></td>
                    <td>{item.pulse} <small>bpm</small></td>
                    <td>
                      <button
                        type="button"
                        className="bp-delete-button"
                        onClick={() => deleteReading(item.id)}
                        aria-label="Delete reading"
                      >
                        <Trash2 size={16} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="bp-history-empty">
            <CalendarDays size={28} />
            <p>No reading records available.</p>
          </div>
        )}
      </section>

      <div className="bp-health-note">
        <Activity size={18} />
        <p>
          Readings are manually entered and are for tracking purposes only.
          Children and teenagers need age-appropriate BP interpretation.
          Consult a qualified healthcare professional for assessment.
        </p>
      </div>
    </div>
  );
}

export default BloodPressure;
