// JoinTeam.jsx
import React, { useState } from "react";
import { doc, getDoc, updateDoc, arrayUnion, serverTimestamp } from "firebase/firestore";
import { db } from "../firebase/firebaseConfig";

export default function JoinTeam({ eventId, user }) {
  const [teamCode, setTeamCode] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  const handleJoinTeam = async () => {
    if (!teamCode) {
      setMessage("⚠️ Please enter a valid team code.");
      return;
    }

    setLoading(true);
    try {
      const teamRef = doc(db, "events", eventId, "registrations", teamCode);
      const teamSnap = await getDoc(teamRef);
      if (!teamSnap.exists()) {
        setMessage("❌ Team not found.");
        return;
      }

      await updateDoc(teamRef, {
        joinRequests: arrayUnion({
          uid: user.uid,
          name: user.displayName,
          email: user.email,
          createdAt: serverTimestamp(),
          status: "pending",
        }),
      });

      setMessage("✅ Join request sent to team admin!");
      setTeamCode("");
    } catch (err) {
      console.error(err);
      setMessage("❌ Failed to send join request.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="team-join">
      <label>Enter Team Code</label>
      <input
        value={teamCode}
        onChange={(e) => setTeamCode(e.target.value)}
        placeholder="team-code (doc id)"
        className="team-input"
      />
      <button onClick={handleJoinTeam} disabled={loading} className="view-btn">
        {loading ? "Sending..." : "Send Join Request"}
      </button>
      {message && <p className="message">{message}</p>}
    </div>
  );
}
