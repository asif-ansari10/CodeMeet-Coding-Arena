export default function EventCard({ title, description, status, participants, capacity }) {
  return (
    <div className="event-card">
      <h3>{title}</h3>
      <p>{description}</p>
      <div className="event-meta">
        <span className={`event-status ${status.toLowerCase()}`}>{status}</span>
        <span className="participants">{participants}/{capacity} participants</span>
      </div>
      <button className="join-btn">
        {status === "active" ? "Join Now" : "View Details"}
      </button>
    </div>
  );
}
