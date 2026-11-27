
import { useEffect, useState } from "react";

import {
  Activity,
  HeartPulse,
  FileText,
  CalendarDays,
  LayoutDashboard,
  Settings,
  Bell,
  Search,
  Brain,
  ArrowUpRight,
  TrendingUp,
  Clock3,
  ShieldCheck
} from "lucide-react";

import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  BarChart,
  Bar
} from "recharts";

import BodyHealthMap from "./BodyHealthMap";
import BloodPressure from "./BloodPressure";
import Assistant from "./Assistant";
import MedicalReports from "./MedicalReports";
import Reminders from "./Reminders";
import SettingsPage from "./Settings";

import "./App.css";

const BODY_RECORDS_KEY = "elvyra_body_health_records";
const BP_STORAGE_KEY = "elvyra_blood_pressure_readings";

const sampleActivityData = [
  { day: "Mon", activity: 35 },
  { day: "Tue", activity: 55 },
  { day: "Wed", activity: 42 },
  { day: "Thu", activity: 68 },
  { day: "Fri", activity: 50 },
  { day: "Sat", activity: 75 },
  { day: "Sun", activity: 45 }
];

// Read saved blood pressure readings.
function getBloodPressureReadings() {
  try {
    const saved = localStorage.getItem(BP_STORAGE_KEY);
    const parsed = saved ? JSON.parse(saved) : [];

    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    console.error("Could not load blood pressure readings:", error);
    return [];
  }
}

// Read the number of reports saved in IndexedDB.
function getMedicalReportCount() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("ELVYRA_MedicalReports", 1);

    request.onsuccess = () => {
      const db = request.result;

      if (!db.objectStoreNames.contains("reports")) {
        db.close();
        resolve(0);
        return;
      }

      const transaction = db.transaction("reports", "readonly");
      const countRequest = transaction.objectStore("reports").count();

      countRequest.onsuccess = () => {
        resolve(countRequest.result);
      };

      countRequest.onerror = () => {
        reject(countRequest.error);
      };

      transaction.oncomplete = () => {
        db.close();
      };

      transaction.onerror = () => {
        db.close();
        reject(transaction.error);
      };
    };

    request.onerror = () => {
      reject(request.error);
    };
  });
}

// Read saved Body Health Map records.
function getBodyHealthRecordCount() {
  try {
    const savedRecords = localStorage.getItem(BODY_RECORDS_KEY);

    if (!savedRecords) return 0;

    const parsedRecords = JSON.parse(savedRecords);

    return Array.isArray(parsedRecords) ? parsedRecords.length : 0;
  } catch (error) {
    console.error("Could not load Body Health Map records:", error);
    return 0;
  }
}

function App() {
  const [activePage, setActivePage] = useState("Dashboard");

  const [reportCount, setReportCount] = useState(0);

  const [healthRecordCount, setHealthRecordCount] = useState(
    getBodyHealthRecordCount
  );

  // Load saved blood pressure readings.
  const [bpReadings, setBpReadings] = useState(
    getBloodPressureReadings
  );

  // Load saved reminders from browser storage.
  const [reminders, setReminders] = useState(() => {
    try {
      const savedReminders = localStorage.getItem("elvyra_reminders");

      if (!savedReminders) {
        return [];
      }

      const parsedReminders = JSON.parse(savedReminders);

      return Array.isArray(parsedReminders) ? parsedReminders : [];
    } catch (error) {
      console.error("Could not load reminders:", error);
      return [];
    }
  });

  // Save reminders whenever they change.
  useEffect(() => {
    try {
      localStorage.setItem(
        "elvyra_reminders",
        JSON.stringify(reminders)
      );
    } catch (error) {
      console.error("Could not save reminders:", error);
    }
  }, [reminders]);

  // Load the saved medical report count.
  useEffect(() => {
    let active = true;

    const loadReportCount = async () => {
      try {
        const count = await getMedicalReportCount();

        if (active) {
          setReportCount(count);
        }
      } catch (error) {
        console.error("Could not load medical report count:", error);
      }
    };

    loadReportCount();

    return () => {
      active = false;
    };
  }, []);

  // Refresh saved records when changing pages.
  useEffect(() => {
    setHealthRecordCount(getBodyHealthRecordCount());
    setBpReadings(getBloodPressureReadings());
  }, [activePage]);

  // Health information received from other components.
  const [aiHealthRequest, setAiHealthRequest] = useState(null);

  const menuItems = [
    { name: "Dashboard", icon: LayoutDashboard },
    { name: "Body Health Map", icon: Activity },
    { name: "Blood Pressure", icon: HeartPulse },
    { name: "ELVYRA AI", icon: Brain },
    { name: "Medical Reports", icon: FileText },
    { name: "Reminders", icon: CalendarDays }
  ];

  const openPage = (page) => {
    setActivePage(page);
  };

  const handleHealthRequest = (data) => {
    if (!data) return;

    setAiHealthRequest({
      ...data,
      request: data.request || ""
    });

    setActivePage("ELVYRA AI");
  };

  // Update Dashboard when Body Health Map records change.
  const handleBodyRecordsChange = (count) => {
    setHealthRecordCount(count);
  };

  // Update Dashboard when blood pressure readings change.
  const handleBPReadingsChange = (readings) => {
    setBpReadings(Array.isArray(readings) ? readings : []);
  };

  // Find the latest blood pressure reading.
  const latestBP = bpReadings.length
    ? [...bpReadings].sort(
        (a, b) =>
          new Date(b.date) - new Date(a.date) || b.id - a.id
      )[0]
    : null;

  // Prepare actual saved readings for the Dashboard chart.
  const bpChartData = [...bpReadings]
    .sort(
      (a, b) =>
        new Date(a.date) - new Date(b.date) || a.id - b.id
    )
    .map((item) => ({
      ...item,
      chartDate: new Date(
        item.date + "T00:00:00"
      ).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short"
      })
    }));

  // Reminder calculations.
  const totalReminders = reminders.length;

  const pendingReminders = reminders
    .filter(item => !item.completed)
    .sort((a, b) =>
      `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`)
    );

  const completedReminders = reminders.filter(
    item => item.completed
  ).length;

  return (
    <div className="app">

      <aside className="sidebar">

        <h2 className="brand">ELVYRA AI</h2>

        <p className="menu-label">WORKSPACE</p>

        <nav>
          {menuItems.map((item) => {
            const Icon = item.icon;

            return (
              <button
                key={item.name}
                type="button"
                className={`sidebar-link ${activePage === item.name ? "active" : ""}`}
                onClick={() => openPage(item.name)}
              >
                <Icon size={19} />
                <span>{item.name}</span>
              </button>
            );
          })}
        </nav>

        <div className="sidebar-bottom">

          <button
            type="button"
            className={`sidebar-link ${activePage === "Settings" ? "active" : ""}`}
            onClick={() => openPage("Settings")}
          >
            <Settings size={19} />
            <span>Settings</span>
          </button>

          <div className="sidebar-account">
            <div className="account-avatar">U</div>
            <div>
              <strong>Patient Account</strong>
              <span>Personal Health Space</span>
            </div>
          </div>

        </div>

      </aside>

      <main className="main">

        {activePage === "Dashboard" ? (

          <div className="dashboard-page">

            <header className="dashboard-topbar">

              <div className="dashboard-search">
                <Search size={18} />
                <input
                  type="text"
                  placeholder="Search your health information..."
                  aria-label="Search health information"
                />
              </div>

              <div className="dashboard-top-actions">
                <span className="dashboard-date">
                  <CalendarDays size={16} />
                  Health Overview
                </span>

                <span className="dashboard-avatar">U</span>
              </div>

            </header>

            <section className="dashboard-welcome">

              <div>
                <span className="dashboard-eyebrow">
                  PERSONAL HEALTH DASHBOARD
                </span>

                <h1>Welcome to ELVYRA AI</h1>

                <p>
                  Your health information, organised in one place.
                </p>
              </div>

              <div className="welcome-icon">
                <HeartPulse size={30} />
              </div>

            </section>

            <section className="dashboard-section-title">
              <div>
                <h2>Health Overview</h2>
                <p>A quick summary of your health records</p>
              </div>
            </section>

            <section className="dashboard-kpi-grid">

              {/* Blood Pressure */}
              <div className="dashboard-kpi-card">
                <div className="kpi-top">
                  <span className="kpi-icon teal">
                    <HeartPulse size={20} />
                  </span>
                  <span className="kpi-label">BLOOD PRESSURE</span>
                </div>

                <h3>
                  {latestBP
                    ? `${latestBP.systolic}/${latestBP.diastolic}`
                    : "-- / --"}
                </h3>

                <p>
                  {latestBP
                    ? `Latest pulse: ${latestBP.pulse} bpm · ${bpReadings.length} readings`
                    : "No reading added yet"}
                </p>

                <button onClick={() => openPage("Blood Pressure")}>
                  View readings <ArrowUpRight size={14} />
                </button>
              </div>

              {/* Medical Reports */}
              <div className="dashboard-kpi-card">
                <div className="kpi-top">
                  <span className="kpi-icon blue">
                    <FileText size={20} />
                  </span>
                  <span className="kpi-label">MEDICAL REPORTS</span>
                </div>
                <h3>{reportCount}</h3>
                <p>Reports uploaded</p>
                <button onClick={() => openPage("Medical Reports")}>
                  View reports <ArrowUpRight size={14} />
                </button>
              </div>

              {/* Reminders */}
              <div className="dashboard-kpi-card">
                <div className="kpi-top">
                  <span className="kpi-icon gold">
                    <CalendarDays size={20} />
                  </span>
                  <span className="kpi-label">REMINDERS</span>
                </div>
                <h3>{pendingReminders.length}</h3>
                <p>Upcoming reminders</p>
                <button onClick={() => openPage("Reminders")}>
                  View reminders <ArrowUpRight size={14} />
                </button>
              </div>

              {/* Health Records */}
              <div className="dashboard-kpi-card">
                <div className="kpi-top">
                  <span className="kpi-icon purple">
                    <Activity size={20} />
                  </span>
                  <span className="kpi-label">HEALTH RECORDS</span>
                </div>
                <h3>{healthRecordCount}</h3>
                <p>Body Health Map observations</p>
                <button onClick={() => openPage("Body Health Map")}>
                  View records <ArrowUpRight size={14} />
                </button>
              </div>

            </section>

            {/* Reminder statistics */}
            <section className="dashboard-section-title">
              <div>
                <h2>Reminder Overview</h2>
                <p>Your saved health schedules at a glance</p>
              </div>
            </section>

            <section className="dashboard-kpi-grid">

              <div className="dashboard-kpi-card">
                <div className="kpi-top">
                  <span className="kpi-icon blue">
                    <CalendarDays size={20} />
                  </span>
                  <span className="kpi-label">TOTAL REMINDERS</span>
                </div>
                <h3>{totalReminders}</h3>
                <p>All saved reminders</p>
                <button onClick={() => openPage("Reminders")}>
                  Manage reminders <ArrowUpRight size={14} />
                </button>
              </div>

              <div className="dashboard-kpi-card">
                <div className="kpi-top">
                  <span className="kpi-icon gold">
                    <Clock3 size={20} />
                  </span>
                  <span className="kpi-label">PENDING REMINDERS</span>
                </div>
                <h3>{pendingReminders.length}</h3>
                <p>Not marked as completed</p>
                <button onClick={() => openPage("Reminders")}>
                  View pending <ArrowUpRight size={14} />
                </button>
              </div>

              <div className="dashboard-kpi-card">
                <div className="kpi-top">
                  <span className="kpi-icon teal">
                    <ShieldCheck size={20} />
                  </span>
                  <span className="kpi-label">COMPLETED REMINDERS</span>
                </div>
                <h3>{completedReminders}</h3>
                <p>Marked as completed</p>
                <button onClick={() => openPage("Reminders")}>
                  View reminders <ArrowUpRight size={14} />
                </button>
              </div>

            </section>

            <section className="dashboard-analytics-grid">

              {/* Actual Blood Pressure Chart */}
              <div className="dashboard-panel">

                <div className="panel-heading">
                  <div>
                    <h2>
                      <HeartPulse size={19} />
                      Blood Pressure Trends
                    </h2>
                    <p>
                      {bpReadings.length > 0
                        ? "Your saved systolic and diastolic readings"
                        : "No personal readings available yet"}
                    </p>
                  </div>

                  <button onClick={() => openPage("Blood Pressure")}>
                    View details <ArrowUpRight size={14} />
                  </button>
                </div>

                {bpChartData.length > 0 ? (
                  <>
                    <div className="dashboard-chart">
                      <ResponsiveContainer width="100%" height="100%">
                        <LineChart data={bpChartData}>
                          <CartesianGrid
                            stroke="#edf0ef"
                            strokeDasharray="4 4"
                          />
                          <XAxis
                            dataKey="chartDate"
                            tick={{ fill: "#7b898e", fontSize: 11 }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <YAxis
                            domain={["auto", "auto"]}
                            tick={{ fill: "#7b898e", fontSize: 11 }}
                            axisLine={false}
                            tickLine={false}
                          />
                          <Tooltip />
                          <Line
                            type="monotone"
                            dataKey="systolic"
                            name="Systolic"
                            stroke="#397c78"
                            strokeWidth={2.5}
                            dot={{ r: 3 }}
                          />
                          <Line
                            type="monotone"
                            dataKey="diastolic"
                            name="Diastolic"
                            stroke="#9bbf83"
                            strokeWidth={2.5}
                            dot={{ r: 3 }}
                          />
                        </LineChart>
                      </ResponsiveContainer>
                    </div>

                    <div className="chart-legend">
                      <span><i className="legend-teal"></i> Systolic</span>
                      <span><i className="legend-green"></i> Diastolic</span>
                    </div>
                  </>
                ) : (
                  <div className="dashboard-empty-state">
                    <div className="empty-state-icon">
                      <HeartPulse size={23} />
                    </div>
                    <h3>No BP readings yet</h3>
                    <p>Save a reading to see your personal trend chart.</p>
                    <button onClick={() => openPage("Blood Pressure")}>
                      Add a reading
                    </button>
                  </div>
                )}

              </div>

              {/* Activity Chart */}
              <div className="dashboard-panel">

                <div className="panel-heading">
                  <div>
                    <h2>
                      <TrendingUp size={19} />
                      Health Activity
                    </h2>
                    <p>Illustrative weekly activity data</p>
                  </div>
                </div>

                <div className="dashboard-chart">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={sampleActivityData}>
                      <CartesianGrid
                        stroke="#edf0ef"
                        strokeDasharray="4 4"
                      />
                      <XAxis
                        dataKey="day"
                        tick={{ fill: "#7b898e", fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fill: "#7b898e", fontSize: 11 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip />
                      <Bar
                        dataKey="activity"
                        name="Activity"
                        fill="#78a69b"
                        radius={[5, 5, 0, 0]}
                        barSize={22}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <p className="chart-footnote">
                  Sample values are shown for layout demonstration only.
                </p>

              </div>

            </section>

            <section className="dashboard-bottom-grid">

              <div className="dashboard-panel overview-panel">

                <div className="panel-heading">
                  <div>
                    <h2>
                      <ShieldCheck size={19} />
                      Health Services
                    </h2>
                    <p>Your available healthcare tools</p>
                  </div>
                </div>

                <div className="service-overview-list">

                  <button onClick={() => openPage("Body Health Map")}>
                    <span className="overview-icon">
                      <Activity size={19} />
                    </span>
                    <span>
                      <strong>Body Health Map</strong>
                      <small>Record symptoms by body area</small>
                    </span>
                    <ArrowUpRight size={17} />
                  </button>

                  <button onClick={() => openPage("ELVYRA AI")}>
                    <span className="overview-icon">
                      <Brain size={19} />
                    </span>
                    <span>
                      <strong>AI Health Assistant</strong>
                      <small>General health information</small>
                    </span>
                    <ArrowUpRight size={17} />
                  </button>

                  <button onClick={() => openPage("Medical Reports")}>
                    <span className="overview-icon">
                      <FileText size={19} />
                    </span>
                    <span>
                      <strong>Medical Reports</strong>
                      <small>Upload and review documents</small>
                    </span>
                    <ArrowUpRight size={17} />
                  </button>

                </div>

              </div>

              <div className="dashboard-panel overview-panel">

                <div className="panel-heading">
                  <div>
                    <h2>
                      <Clock3 size={19} />
                      Upcoming Reminders
                    </h2>
                    <p>Keep track of your scheduled activities</p>
                  </div>

                  <button onClick={() => openPage("Reminders")}>
                    View all <ArrowUpRight size={14} />
                  </button>
                </div>

                <div className="dashboard-empty-state">

                  {pendingReminders.length === 0 ? (
                    <>
                      <div className="empty-state-icon">
                        <Bell size={23} />
                      </div>
                      <h3>No reminders yet</h3>
                      <p>Your scheduled reminders will appear here.</p>
                      <button onClick={() => openPage("Reminders")}>
                        Add a reminder
                      </button>
                    </>
                  ) : (
                    <div className="dashboard-reminder-list">
                      {pendingReminders.map(item => (
                        <div
                          className="dashboard-reminder-item"
                          key={item.id}
                        >
                          <div>
                            <strong>{item.title}</strong>
                            <p>{item.category}</p>
                            <small>
                              {item.date} · {item.time}
                            </small>
                          </div>
                          <CalendarDays size={18} />
                        </div>
                      ))}
                    </div>
                  )}

                </div>

              </div>

            </section>

            <footer className="dashboard-footer">
              ELVYRA AI · Intelligent Multilingual Healthcare & Preventive Care Platform
            </footer>

          </div>

        ) : activePage === "Body Health Map" ? (

          <BodyHealthMap
            onAskAI={handleHealthRequest}
            onRecordsChange={handleBodyRecordsChange}
          />

        ) : activePage === "Blood Pressure" ? (

          <BloodPressure
            onAskAI={handleHealthRequest}
            onReadingsChange={handleBPReadingsChange}
          />

        ) : activePage === "ELVYRA AI" ? (

          <Assistant
            initialHealthRequest={aiHealthRequest}
          />

        ) : activePage === "Medical Reports" ? (

          <MedicalReports onReportsChange={setReportCount} />

        ) : activePage === "Reminders" ? (

          <Reminders
            reminders={reminders}
            setReminders={setReminders}
          />

        ) : activePage === "Settings" ? (

          <SettingsPage />

        ) : (

          <div className="page-content">
            <h1>{activePage}</h1>
            <p>This section will be developed next.</p>
          </div>

        )}

      </main>

    </div>
  );
}

export default App;
