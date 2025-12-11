// CreateTeam.jsx
import React, { useState } from "react";
import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore";
import { db } from "../firebase/firebaseConfig";
import { useNavigate } from "react-router-dom";

export default function CreateTeam({ eventId, user }) {
  const [teamName, setTeamName] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleCreateTeam = async () => {
    if (!teamName.trim()) {
      setMessage("⚠️ Enter a valid team name.");
      return;
    }

    const teamDocId = teamName.trim().replace(/\s+/g, "-").toLowerCase();
    setLoading(true);

    try {
      const teamRef = doc(db, "events", eventId, "registrations", teamDocId);
      const teamSnap = await getDoc(teamRef);
      if (teamSnap.exists()) {
        setMessage("❌ Team name already exists!");
        return;
      }

      await setDoc(teamRef, {
        teamName: teamName.trim(),
        admin: user.uid,
        adminIds: [user.uid],
        createdBy: user.uid,
        members: [
          {
            uid: user.uid,
            name: user.displayName,
            email: user.email,
            joinedAt: serverTimestamp(),
          },
        ],
        joinRequests: [],
        createdAt: serverTimestamp(),
        finalSubmission: false,
      });

      setMessage("✅ Team created successfully!");
      setTimeout(() => {
        navigate(`/register/${eventId}?team=${encodeURIComponent(teamDocId)}`);
      }, 1200);
    } catch (err) {
      console.error(err);
      setMessage("❌ Failed to create team.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="team-create">
      <label>Enter Team Name</label>
      <input
        value={teamName}
        onChange={(e) => setTeamName(e.target.value)}
        placeholder="Team name"
        className="team-input"
      />
      <button onClick={handleCreateTeam} disabled={loading} className="view-btn">
        {loading ? "Creating..." : "Create & Continue"}
      </button>
      {message && <p className="message">{message}</p>}
    </div>
  );
}
