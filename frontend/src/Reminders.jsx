
import { useEffect, useState } from "react";
import {
  Bell,
  CalendarDays,
  Clock,
  Plus,
  Check,
  Trash2,
  ClipboardList,
  BellRing
} from "lucide-react";

const NOTIFIED_KEY = "elvyra_notified_reminders";

function getNotifiedIds() {
  try {
    return JSON.parse(localStorage.getItem(NOTIFIED_KEY) || "[]");
  } catch {
    return [];
  }
}

function saveNotifiedIds(ids) {
  localStorage.setItem(NOTIFIED_KEY, JSON.stringify(ids));
}

function Reminders({ reminders, setReminders }) {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("General");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");

  const [notificationPermission, setNotificationPermission] =
    useState(() => {
      return "Notification" in window
        ? Notification.permission
        : "unsupported";
    });

  // Ask permission only after the user clicks the button
  const enableNotifications = async () => {
    if (!("Notification" in window)) {
      alert("Your browser does not support notifications.");
      return;
    }

    try {
      const permission = await Notification.requestPermission();
      setNotificationPermission(permission);

      if (permission === "granted") {
        alert("Notifications enabled successfully!");
      } else if (permission === "denied") {
        alert(
          "Notifications are blocked. Please allow them in your browser site settings."
        );
      }
    } catch (error) {
      console.error("Notification permission error:", error);
      alert("Could not enable notifications.");
    }
  };

  // Check pending reminders and notify when they become due
  useEffect(() => {
    if (
      notificationPermission !== "granted" ||
      !("Notification" in window)
    ) {
      return;
    }

    const checkReminders = () => {
      const now = Date.now();
      const notifiedIds = getNotifiedIds();
      let updated = false;

      reminders.forEach(item => {
        if (item.completed) return;

        const id = String(item.id);

        if (notifiedIds.includes(id)) return;

        const reminderTime = new Date(
          `${item.date}T${item.time}:00`
        ).getTime();

        if (!Number.isFinite(reminderTime)) return;
        if (now < reminderTime) return;

        // Do not show very old reminders as new notifications
        if (now - reminderTime > 15 * 60 * 1000) {
          notifiedIds.push(id);
          updated = true;
          return;
        }

        try {
          const notification = new Notification(
            "ELVYRA Reminder",
            {
              body: `${item.title} — ${item.category}`,
              icon: "/favicon.ico",
              tag: `elvyra-reminder-${id}`
            }
          );

          notification.onclick = () => {
            window.focus();
            notification.close();
          };

          notifiedIds.push(id);
          updated = true;
        } catch (error) {
          console.error("Could not show notification:", error);
        }
      });

      if (updated) {
        saveNotifiedIds(notifiedIds);
      }
    };

    checkReminders();

    const interval = setInterval(checkReminders, 10000);

    return () => clearInterval(interval);
  }, [reminders, notificationPermission]);

  const addReminder = (e) => {
    e.preventDefault();

    if (!title.trim() || !date || !time) {
      alert("Please fill in all the fields.");
      return;
    }

    const scheduledTime = new Date(`${date}T${time}:00`);

    if (scheduledTime.getTime() <= Date.now()) {
      alert("Please select a future date and time.");
      return;
    }

    const newReminder = {
      id: Date.now(),
      title: title.trim(),
      category,
      date,
      time,
      completed: false
    };

    setReminders(previous => [...previous, newReminder]);

    setTitle("");
    setCategory("General");
    setDate("");
    setTime("");
  };

  const toggleComplete = (id) => {
    setReminders(previous =>
      previous.map(item =>
        item.id === id
          ? { ...item, completed: !item.completed }
          : item
      )
    );
  };

  const deleteReminder = (id) => {
    setReminders(previous =>
      previous.filter(item => item.id !== id)
    );
  };

  const completedCount = reminders.filter(
    item => item.completed
  ).length;

  const pendingCount = reminders.length - completedCount;

  return (
    <div className="page-content">
      <div className="page-heading">
        <small>PERSONAL HEALTH MANAGEMENT</small>
        <h1>Reminders</h1>
        <p>
          Organise your health-related schedules and daily activities.
        </p>
      </div>

      <div className="reminder-layout">
        <div className="reminder-form-card">
          <h2>
            <Plus size={20} />
            Add New Reminder
          </h2>

          <form onSubmit={addReminder}>
            <label>Reminder Title</label>
            <input
              type="text"
              placeholder="Enter reminder title"
              value={title}
              onChange={e => setTitle(e.target.value)}
            />

            <label>Category</label>
            <select
              value={category}
              onChange={e => setCategory(e.target.value)}
            >
              <option value="General">General</option>
              <option value="Appointment">Doctor Appointment</option>
              <option value="Health Check">Health Check</option>
              <option value="Medication">Prescribed Medication</option>
              <option value="Activity">Daily Activity</option>
            </select>

            <label>Date</label>
            <input
              type="date"
              value={date}
              onChange={e => setDate(e.target.value)}
              min={new Date().toLocaleDateString("en-CA")}
            />

            <label>Time</label>
            <input
              type="time"
              value={time}
              onChange={e => setTime(e.target.value)}
            />

            <button type="submit" className="reminder-add-button">
              <Plus size={17} />
              Add Reminder
            </button>
          </form>

          <p className="health-note">
            Medication reminders should follow the schedule
            prescribed by a qualified healthcare professional.
          </p>
        </div>

        <div className="reminder-list-card">
          <div className="reminder-list-heading">
            <div>
              <h2>My Reminders</h2>
              <p>Manage your scheduled activities</p>
            </div>
            <CalendarDays size={23} color="#52775b" />
          </div>

          <div className="reminder-summary">
            <div>
              <span>Total</span>
              <strong>{reminders.length}</strong>
            </div>
            <div>
              <span>Pending</span>
              <strong>{pendingCount}</strong>
            </div>
            <div>
              <span>Completed</span>
              <strong>{completedCount}</strong>
            </div>
          </div>

          {reminders.length === 0 ? (
            <div className="reminder-empty">
              <ClipboardList size={40} />
              <h3>No reminders yet</h3>
              <p>Your scheduled reminders will appear here.</p>
            </div>
          ) : (
            <div className="reminder-items">
              {reminders.map(item => (
                <div
                  className={`reminder-item ${
                    item.completed ? "completed" : ""
                  }`}
                  key={item.id}
                >
                  <div className="reminder-details">
                    <span className="reminder-category">
                      {item.category}
                    </span>
                    <h3>{item.title}</h3>
                    <p>
                      <CalendarDays size={14} />
                      {item.date}
                      <Clock size={14} />
                      {item.time}
                    </p>
                  </div>

                  <div className="reminder-actions">
                    <button
                      type="button"
                      onClick={() => toggleComplete(item.id)}
                      title={
                        item.completed
                          ? "Mark as pending"
                          : "Mark as completed"
                      }
                    >
                      <Check size={17} />
                    </button>

                    <button
                      type="button"
                      onClick={() => deleteReminder(item.id)}
                      title="Delete reminder"
                    >
                      <Trash2 size={17} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="reminder-notification-card">
        <div>
          <h3>
            <BellRing size={19} />
            Browser Notifications
          </h3>

          <p>
            {notificationPermission === "granted"
              ? "Notifications are enabled. Keep ELVYRA open to receive scheduled alerts."
              : notificationPermission === "denied"
              ? "Notifications are blocked. Allow them in your browser site settings."
              : notificationPermission === "unsupported"
              ? "Your browser does not support notifications."
              : "Enable notifications to receive alerts when your reminders are due."}
          </p>
        </div>

        {notificationPermission !== "granted" &&
          notificationPermission !== "unsupported" && (
            <button
              type="button"
              onClick={enableNotifications}
              className="reminder-add-button"
            >
              <Bell size={17} />
              Enable Notifications
            </button>
          )}
      </div>

      <div className="reminder-note">
        <Bell size={17} />
        <p>
          Notifications work while ELVYRA is open in the browser.
          They may be delayed if the browser suspends the page.
          Notifications are not guaranteed when the browser is closed.
        </p>
      </div>
    </div>
  );
}

export default Reminders;
