
import { useEffect, useState } from "react";
import {
  Languages,
  Type,
  ShieldCheck,
  Info,
  Save,
  CheckCircle,
  HeartPulse
} from "lucide-react";
import "./Settings.css";

const SETTINGS_KEY = "elvyra_app_settings";

const defaultSettings = {
  language: "English",
  textSize: "Normal"
};

function loadSettings() {
  try {
    const saved = localStorage.getItem(SETTINGS_KEY);

    return saved
      ? { ...defaultSettings, ...JSON.parse(saved) }
      : defaultSettings;
  } catch (error) {
    console.error("Could not load settings:", error);
    return defaultSettings;
  }
}

function Settings() {
  const [settings, setSettings] = useState(loadSettings);
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setSaved(false);
  }, [settings]);

  const updateSetting = (name, value) => {
    setSettings(previous => ({
      ...previous,
      [name]: value
    }));
  };

  const saveSettings = () => {
    try {
      localStorage.setItem(
        SETTINGS_KEY,
        JSON.stringify(settings)
      );

      setSaved(true);
    } catch (error) {
      console.error("Could not save settings:", error);
      setSaved(false);
    }
  };

  return (
    <div className={`settings-page text-${settings.textSize.toLowerCase().replace(" ", "-")}`}>

      <header className="settings-header">
        <div>
          <span className="settings-eyebrow">
            PERSONAL PREFERENCES
          </span>

          <h1>Settings</h1>

          <p>
            Manage your ELVYRA AI preferences and information.
          </p>
        </div>

        <div className="settings-header-icon">
          <HeartPulse size={30} />
        </div>
      </header>

      {/* Language Preferences */}

      <section className="settings-card">

        <div className="settings-card-heading">
          <span className="settings-icon">
            <Languages size={22} />
          </span>

          <div>
            <h2>Language Preferences</h2>
            <p>Choose your preferred application language.</p>
          </div>
        </div>

        <label htmlFor="settings-language">
          Preferred Language
        </label>

        <select
          id="settings-language"
          value={settings.language}
          onChange={event =>
            updateSetting("language", event.target.value)
          }
        >
          <option value="English">English</option>
          <option value="Tamil">தமிழ் (Tamil)</option>
          <option value="Hindi">हिन्दी (Hindi)</option>
          <option value="Malayalam">മലയാളം (Malayalam)</option>
        </select>

        <p className="settings-note">
          This preference is saved in your browser. It does not
          automatically change the language selector inside ELVYRA AI.
        </p>

      </section>

      {/* Accessibility */}

      <section className="settings-card">

        <div className="settings-card-heading">
          <span className="settings-icon">
            <Type size={22} />
          </span>

          <div>
            <h2>Accessibility</h2>
            <p>Choose a comfortable text size for this Settings page.</p>
          </div>
        </div>

        <label htmlFor="settings-text-size">
          Text Size
        </label>

        <select
          id="settings-text-size"
          value={settings.textSize}
          onChange={event =>
            updateSetting("textSize", event.target.value)
          }
        >
          <option value="Normal">Normal</option>
          <option value="Large">Large</option>
          <option value="Extra Large">Extra Large</option>
        </select>

        <div className="settings-preview">
          <span>Preview</span>
          <p>Welcome to ELVYRA AI</p>
          <small>Your health information, organised in one place.</small>
        </div>

      </section>

      {/* Privacy */}

      <section className="settings-card">

        <div className="settings-card-heading">
          <span className="settings-icon">
            <ShieldCheck size={22} />
          </span>

          <div>
            <h2>Privacy & Data</h2>
            <p>Understand how this prototype stores information.</p>
          </div>
        </div>

        <div className="settings-information">
          <div>
            <strong>Blood Pressure Records</strong>
            <p>Stored in your browser's local storage.</p>
          </div>

          <div>
            <strong>Body Health Map Records</strong>
            <p>Stored in your browser's local storage.</p>
          </div>

          <div>
            <strong>Reminders</strong>
            <p>Stored in your browser's local storage.</p>
          </div>

          <div>
            <strong>Medical Reports</strong>
            <p>Stored in browser IndexedDB on this device.</p>
          </div>
        </div>

        <p className="settings-warning">
          This is a prototype, not a secure clinical record system.
          Avoid uploading real private medical documents or sensitive
          health information.
        </p>

      </section>

      {/* About */}

      <section className="settings-card">

        <div className="settings-card-heading">
          <span className="settings-icon">
            <Info size={22} />
          </span>

          <div>
            <h2>About ELVYRA AI</h2>
            <p>Application information.</p>
          </div>
        </div>

        <div className="settings-about">
          <h3>ELVYRA AI</h3>
          <p>
            Intelligent Multilingual Healthcare & Preventive Care Platform
          </p>
          <span>Version 1.0 · Prototype</span>
        </div>

        <div className="settings-disclaimer">
          <ShieldCheck size={19} />
          <p>
            ELVYRA AI provides general educational health information.
            It is not a medical diagnosis service and does not replace
            advice from a qualified healthcare professional.
          </p>
        </div>

      </section>

      {/* Save */}

      <div className="settings-save-area">

        {saved && (
          <span className="settings-saved-message">
            <CheckCircle size={17} />
            Settings saved successfully!
          </span>
        )}

        <button
          type="button"
          className="settings-save-button"
          onClick={saveSettings}
        >
          <Save size={18} />
          Save Settings
        </button>

      </div>

    </div>
  );
}

export default Settings;
