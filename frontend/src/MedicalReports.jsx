
import { useEffect, useRef, useState } from "react";
import {
  FileText,
  Upload,
  File,
  Image,
  X,
  Eye,
  ShieldCheck,
  Stethoscope,
  ArrowRight,
  Clock,
  FileCheck,
  Trash2
} from "lucide-react";

// Browser database for permanent report storage
const DB_NAME = "ELVYRA_MedicalReports";
const STORE_NAME = "reports";

function openReportsDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 2);

    request.onupgradeneeded = () => {
      const db = request.result;

      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function saveReportToDB(report) {
  const db = await openReportsDB();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readwrite");
    transaction.objectStore(STORE_NAME).put(report);

    transaction.oncomplete = () => {
      db.close();
      resolve();
    };

    transaction.onerror = () => {
      db.close();
      reject(transaction.error);
    };
  });
}

async function getReportsFromDB() {
  const db = await openReportsDB();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readonly");
    const request = transaction.objectStore(STORE_NAME).getAll();

    request.onsuccess = () => {
      const result = request.result || [];
      db.close();
      resolve(result);
    };

    request.onerror = () => {
      db.close();
      reject(request.error);
    };
  });
}

async function deleteReportFromDB(id) {
  const db = await openReportsDB();

  return new Promise((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, "readwrite");
    transaction.objectStore(STORE_NAME).delete(id);

    transaction.oncomplete = () => {
      db.close();
      resolve();
    };

    transaction.onerror = () => {
      db.close();
      reject(transaction.error);
    };
  });
}

function MedicalReports({ onReportsChange }) {
  const [reports, setReports] = useState([]);
  const [selectedReport, setSelectedReport] = useState(null);
  const previewUrls = useRef(new Set());

  // Load saved reports whenever the page opens
  useEffect(() => {
    let active = true;

    const loadReports = async () => {
      try {
        const savedReports = await getReportsFromDB();

        if (!active) return;

        const loadedReports = savedReports.map(report => {
          const previewUrl = URL.createObjectURL(report.file);

          previewUrls.current.add(previewUrl);

          return {
            ...report,
            previewUrl
          };
        });

        setReports(loadedReports);
        onReportsChange?.(loadedReports.length);
      } catch (error) {
        console.error("Could not load medical reports:", error);
        alert("Could not load saved reports. Please try again.");
      }
    };

    loadReports();

    return () => {
      active = false;

      previewUrls.current.forEach(url => {
        URL.revokeObjectURL(url);
      });

      previewUrls.current.clear();
    };
  }, [onReportsChange]);

  const handleFileUpload = async (event) => {
    const files = Array.from(event.target.files || []);

    const allowedTypes = [
      "application/pdf",
      "image/jpeg",
      "image/png",
      "image/webp"
    ];

    const validFiles = files.filter(file => {
      if (!allowedTypes.includes(file.type)) {
        alert(`${file.name}: Unsupported file format.`);
        return false;
      }

      if (file.size > 10 * 1024 * 1024) {
        alert(`${file.name}: File size must be 10 MB or less.`);
        return false;
      }

      return true;
    });

    try {
      const newReports = [];

      for (const file of validFiles) {
        const report = {
          id: `${Date.now()}-${Math.random()}`,
          file,
          name: file.name,
          type: file.type,
          size: file.size,
          uploadDate: new Date().toLocaleString(),
          createdAt: Date.now()
        };

        // Save the actual file in IndexedDB
        await saveReportToDB(report);

        const previewUrl = URL.createObjectURL(file);
        previewUrls.current.add(previewUrl);

        newReports.push({
          ...report,
          previewUrl
        });
      }

      if (newReports.length > 0) {
        setReports(previous => {
          const updatedReports = [...newReports, ...previous];

          onReportsChange?.(updatedReports.length);

          return updatedReports;
        });

        alert("Medical report saved successfully.");
      }
    } catch (error) {
      console.error("Report upload error:", error);
      alert(
        `Could not save the report. Reason: ${error?.message || error?.name || "Unknown error"}`
      );
    }

    event.target.value = "";
  };

  const removeReport = async (id) => {
    try {
      await deleteReportFromDB(id);

      const reportToRemove = reports.find(item => item.id === id);

      if (reportToRemove) {
        URL.revokeObjectURL(reportToRemove.previewUrl);
        previewUrls.current.delete(reportToRemove.previewUrl);
      }

      setReports(previous => {
        const updatedReports = previous.filter(item => item.id !== id);

        onReportsChange?.(updatedReports.length);

        return updatedReports;
      });

      if (selectedReport?.id === id) {
        setSelectedReport(null);
      }
    } catch (error) {
      console.error("Report deletion error:", error);
      alert("Could not delete the report. Please try again.");
    }
  };

  const workflowSteps = [
    {
      title: "Upload Report",
      description: "Select your medical document",
      icon: Upload
    },
    {
      title: "File Validation",
      description: "Format and size verification",
      icon: ShieldCheck
    },
    {
      title: "Report Preview",
      description: "View your uploaded document",
      icon: Eye
    },
    {
      title: "Doctor Review",
      description: "Professional medical interpretation",
      icon: Stethoscope
    }
  ];

  return (
    <div className="page-content">

      <div className="section-heading">
        <div>
          <h1>Medical Reports</h1>
          <p>Upload and manage your medical documents securely.</p>
        </div>
      </div>

      <div className="report-layout">

        <div className="card report-upload-card">
          <FileText size={30} color="#54847f" />

          <h2>Upload Medical Report</h2>

          <p>
            Select medical reports from your device.
            Supported formats: PDF, JPG, PNG and WEBP.
          </p>

          <label
            htmlFor="report-upload"
            className="report-upload-button"
          >
            <Upload size={18} />
            Choose Files
          </label>

          <input
            id="report-upload"
            type="file"
            accept=".pdf,.jpg,.jpeg,.png,.webp"
            onChange={handleFileUpload}
            multiple
            hidden
          />
        </div>

        <div className="card report-info-card">
          <h2>Report Information</h2>

          {reports.length > 0 ? (
            <div className="report-summary">
              <div className="report-summary-icon">
                <FileCheck size={25} />
              </div>

              <div>
                <h3>{reports.length}</h3>
                <p>Total uploaded reports</p>
              </div>
            </div>
          ) : (
            <div className="report-empty-state">
              <FileText size={35} />
              <p>No medical report uploaded yet.</p>
              <small>Your report details will appear here.</small>
            </div>
          )}

          <div className="report-metadata">
            <p>
              <ShieldCheck size={15} />
              Accepted formats: PDF, JPG, PNG, WEBP
            </p>
          </div>
        </div>

      </div>

      <div className="card report-workflow-card">
        <div className="report-workflow-heading">
          <div>
            <h2>Medical Report Workflow</h2>
            <p>Steps involved in managing your medical documents</p>
          </div>

          <FileCheck size={25} color="#54847f" />
        </div>

        <div className="report-workflow">
          {workflowSteps.map((step, index) => {
            const StepIcon = step.icon;

            const completed =
              index === 0 || index === 1 || index === 2
                ? reports.length > 0
                : false;

            return (
              <div
                className="report-workflow-item"
                key={step.title}
              >
                <div
                  className={`report-step-icon ${
                    completed ? "completed" : "pending"
                  }`}
                >
                  <StepIcon size={23} />
                </div>

                <h3>{step.title}</h3>
                <p>{step.description}</p>

                <span
                  className={`report-step-status ${
                    completed ? "completed" : "pending"
                  }`}
                >
                  {completed ? "Completed" : "Pending"}
                </span>

                {index !== workflowSteps.length - 1 && (
                  <ArrowRight
                    className="report-step-arrow"
                    size={20}
                  />
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="card report-history-card">
        <div className="report-workflow-heading">
          <div>
            <h2>Uploaded Reports</h2>
            <p>View and manage your uploaded medical documents</p>
          </div>

          <FileText size={25} color="#54847f" />
        </div>

        {reports.length === 0 ? (
          <div className="report-empty-state">
            <FileText size={35} />
            <h3>No reports available</h3>
            <p>Upload a medical report to see it here.</p>
          </div>
        ) : (
          <div className="report-history-list">
            {reports.map(report => (
              <div
                className="report-history-item"
                key={report.id}
              >
                <div className="report-history-file">
                  {report.type === "application/pdf" ? (
                    <File size={27} color="#54847f" />
                  ) : (
                    <Image size={27} color="#54847f" />
                  )}

                  <div>
                    <strong>{report.name}</strong>

                    <p>
                      {(report.size / 1024).toFixed(2)} KB
                    </p>

                    <small>
                      <Clock size={13} />
                      {report.uploadDate}
                    </small>
                  </div>
                </div>

                <div className="report-history-actions">
                  <button
                    type="button"
                    onClick={() => setSelectedReport(report)}
                    title="View report"
                  >
                    <Eye size={17} />
                  </button>

                  <button
                    type="button"
                    onClick={() => removeReport(report.id)}
                    title="Delete report"
                  >
                    <Trash2 size={17} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {selectedReport && (
        <div className="report-preview-overlay">
          <div className="report-preview-modal">
            <div className="report-preview-heading">
              <div>
                <h2>Report Preview</h2>
                <p>{selectedReport.name}</p>
              </div>

              <button
                type="button"
                onClick={() => setSelectedReport(null)}
                className="report-close-button"
              >
                <X size={20} />
              </button>
            </div>

            {selectedReport.type === "application/pdf" ? (
              <iframe
                src={selectedReport.previewUrl}
                title="Medical Report Preview"
                className="report-pdf-preview"
              />
            ) : (
              <img
                src={selectedReport.previewUrl}
                alt="Uploaded medical report preview"
                className="report-image-preview"
              />
            )}
          </div>
        </div>
      )}

      <div className="report-note">
        <FileText size={18} />

        <p>
          Reports are stored in this browser on this device.
          Doctor review is not performed by this application.
          Consult a qualified healthcare professional for medical
          interpretation. This prototype is not a secure medical
          records service.
        </p>
      </div>

    </div>
  );
}

export default MedicalReports;
