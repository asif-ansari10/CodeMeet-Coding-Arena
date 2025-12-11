import { useParams, useNavigate } from "react-router-dom";
import Navbar from "../components/Navbar.jsx";
import { demoData } from "../data/demoData.js";

export default function EventDetails() {
  const { id } = useParams();
  const navigate = useNavigate();

  // Find the event
  const event = demoData.events.find((e) => e.id === id);

  if (!event) {
    return (
      <>
        <Navbar />
        <div className="container" style={{ marginTop: "100px", textAlign: "center" }}>
          <h2>Event not found</h2>
          <button className="btn btn-secondary" onClick={() => navigate("/")}>
            Back to Home
          </button>
        </div>
      </>
    );
  }

  const handleJoin = () => {
    alert(`✅ Joined ${event.title}!`);
    navigate("/coding");
  };

  return (
    <>
      <Navbar />
      <section className="event-details-section">
        <div className="container">
          <button className="btn btn-secondary back-btn" onClick={() => navigate("/")}>
            ← Back to Events
          </button>

          <div className="event-details-header">
            <h1>{event.title}</h1>
            <p className="event-status-tag status-active">{event.status}</p>
          </div>

          <div className="event-meta-info">
            <span><strong>Start Date:</strong> {event.startDate}</span>
            <span><strong>End Date:</strong> {event.endDate}</span>
            <span><strong>Participants:</strong> {event.participants}/{event.maxParticipants}</span>
          </div>

          <div className="event-description">
            <h2>Description</h2>
            <p>{event.description}</p>
          </div>

          {event.rules && (
            <div className="event-rules">
              <h2>Rules</h2>
              <ul>
                {event.rules.map((rule, index) => (
                  <li key={index}>{rule}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="event-actions">
            <button className="btn btn-primary" onClick={handleJoin}>
              {event.status === "active" ? "Start Competition" : "Join Event"}
            </button>
          </div>
        </div>
      </section>
    </>
  );
}
