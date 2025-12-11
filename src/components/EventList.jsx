// EventList.jsx (updated with Group modal / exit / admin remove)
import React, { useEffect, useState } from "react";
import {
  collection,
  getDocs,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  arrayUnion,
  serverTimestamp,
  deleteDoc,
} from "firebase/firestore";
import { db } from "../firebase/firebaseConfig";
import { useAuth } from "../context/AuthContext";
import "./EventList.css";
import { useNavigate } from "react-router-dom";

export default function EventList({
  customEvents = null,
  title = "Available Events",
}) {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [showPopup, setShowPopup] = useState(false);
  const [showRegisterChooser, setShowRegisterChooser] = useState(false);
  const [showJoinModal, setShowJoinModal] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showRegisterForm, setShowRegisterForm] = useState(false);
  const [teamCodeInput, setTeamCodeInput] = useState("");
  const [createTeamName, setCreateTeamName] = useState("");
  const [actionLoading, setActionLoading] = useState(false);
  const [message, setMessage] = useState("");

  // NEW: Group modal state
  const [showGroupModal, setShowGroupModal] = useState(false);
  const [groupDetails, setGroupDetails] = useState(null); // { teamId, teamName, members, adminIds, finalSubmission }

  const { user, loginWithGoogle } = useAuth();
  const navigate = useNavigate();

  const userId = user?.uid;
  const userDisplayName = user?.displayName || "Anonymous User";
  const userEmail = user?.email || "unknown@example.com";

  const [registerFormData, setRegisterFormData] = useState({
    mobile: "",
    gender: "",
    institute: "",
    type: "",
    course: "",
    specialization: "",
    year: "",
    duration: "",
    differentlyAbled: "",
    location: "",
    agree: false,
  });

  // 🟢 Fetch Events + registrations + final teams
  useEffect(() => {
    if (!user) return;

    const fetchEventsWithSubs = async () => {
      try {
        const q = collection(db, "events");
        const snap = await getDocs(q);
        const list = [];

        for (const docSnap of snap.docs) {
          const ev = { id: docSnap.id, ...docSnap.data() };

          // Dates parsing (your existing logic)
          if (ev.startDate) {
            const [sD, sM, sY] = ev.startDate.split("/");
            ev._start = new Date(`${sM}/${sD}/${sY}`);
          }
          if (ev.endDate) {
            const [eD, eM, eY] = ev.endDate.split("/");
            ev._end = new Date(`${eM}/${eD}/${eY}`);
          }
          const today = new Date();
          if (ev._start && ev._end) {
            if (today < ev._start) ev.status = "upcoming";
            else if (today >= ev._start && today <= ev._end) ev.status = "open";
            else ev.status = "closed";
          } else ev.status = "upcoming";

          // Fetch registrations
          ev.registrations = [];
          try {
            const regCol = collection(db, "events", docSnap.id, "registrations");
            const regSnap = await getDocs(regCol);
            regSnap.forEach((r) => ev.registrations.push({ id: r.id, ...r.data() }));
          } catch (err) {
            // swallow
          }

          // Fetch final teams
          ev.finalTeams = [];
          try {
            const finalCol = collection(db, "events", docSnap.id, "final teams");
            const finalSnap = await getDocs(finalCol);
            finalSnap.forEach((f) => ev.finalTeams.push({ id: f.id, ...f.data() }));
          } catch (err) {}

          list.push(ev);
        }

        if (!customEvents) setEvents(list);
      } catch (err) {
        console.error("Error fetching events:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchEventsWithSubs();
  }, [user]);

  // Determine user status helper (unchanged)
  const getUserEventStatus = (event) => {
    if (event.adminIds?.includes(userId)) return "admin";

    const inFinal = (event.finalTeams || []).some((team) =>
      (team.members || []).some((m) =>
        typeof m === "string" ? m === userId : m?.uid === userId || m?.id === userId
      )
    );
    if (inFinal) return "team_submitted";

    const inReg = (event.registrations || []).some((team) =>
      (team.members || []).some((m) =>
        typeof m === "string" ? m === userId : m?.uid === userId || m?.id === userId
      )
    );
    if (inReg) return "registered_not_submitted";

    const hasPendingJoin = (event.registrations || []).some((team) =>
      (team.joinRequests || []).some((req) => req.uid === userId && req.status === "pending")
    );
    if (hasPendingJoin) return "join_pending";

    const rejectedJoin = (event.registrations || []).some((team) =>
      (team.joinRequests || []).some((req) => req.uid === userId && req.status === "rejected")
    );
    if (rejectedJoin) return "rejected";

    return "not_registered";
  };

  const openEventModal = async (event) => {
    setSelectedEvent(event);
    setShowPopup(true);
    document.body.classList.add("no-scroll");
  };

  const closeModal = () => {
    setShowPopup(false);
    setSelectedEvent(null);
    setShowRegisterChooser(false);
    setShowJoinModal(false);
    setShowCreateModal(false);
    setShowRegisterForm(false);
    setTeamCodeInput("");
    setCreateTeamName("");
    setMessage("");
    document.body.classList.remove("no-scroll");
  };

  // Re-fetch registrations for currently selected event (helper)
  const refreshSelectedEventRegistrations = async () => {
    if (!selectedEvent) return;
    try {
      const regCol = collection(db, "events", selectedEvent.id, "registrations");
      const regSnap = await getDocs(regCol);
      const regs = [];
      regSnap.forEach((r) => regs.push({ id: r.id, ...r.data() }));
      // update events state and selectedEvent
      setEvents((prev) =>
        prev.map((ev) => (ev.id === selectedEvent.id ? { ...ev, registrations: regs } : ev))
      );
      setSelectedEvent((prev) => (prev ? { ...prev, registrations: regs } : prev));
    } catch (err) {
      console.error("Failed refresh regs:", err);
    }
  };

  // -----------------------
  // Group Feature
  // -----------------------

  // openGroupPopup(teamId) - reads team doc and shows modal
  const openGroupPopup = async (teamId) => {
    if (!selectedEvent || !teamId) return;
    setActionLoading(true);
    try {
      const teamRef = doc(db, "events", selectedEvent.id, "registrations", teamId);
      const teamSnap = await getDoc(teamRef);
      if (!teamSnap.exists()) {
        setMessage("Team not found");
        return;
      }
      const t = teamSnap.data();
      setGroupDetails({
        teamId,
        teamName: t.teamName || teamId,
        members: t.members || [],
        adminIds: t.adminIds || (t.admin ? [t.admin] : []),
        finalSubmission: !!t.finalSubmission,
      });
      setShowGroupModal(true);
      document.body.classList.add("no-scroll");
    } catch (err) {
      console.error("openGroupPopup:", err);
      setMessage("Failed to load group");
    } finally {
      setActionLoading(false);
    }
  };

  const closeGroupModal = () => {
    setShowGroupModal(false);
    setGroupDetails(null);
    document.body.classList.remove("no-scroll");
  };

  // ADMIN — Delete Entire Group
const handleDeleteGroup = async (teamId) => {
  if (!selectedEvent || !teamId) return;

  if (!window.confirm("Are you sure you want to DELETE this entire group? All members will be removed.")) {
    return;
  }

  setActionLoading(true);

  try {
    const teamRef = doc(db, "events", selectedEvent.id, "registrations", teamId);
    const teamSnap = await getDoc(teamRef);

    if (!teamSnap.exists()) {
      setMessage("Group not found.");
      setActionLoading(false);
      return;
    }

    const teamData = teamSnap.data();
    const members = teamData.members || [];

    // 🔔 Notify all members that group was deleted
    for (const member of members) {
      const uid = typeof member === "string" ? member : member.uid;

      const notifRef = doc(collection(db, "users", uid, "notifications"));
      await setDoc(notifRef, {
        type: "group_deleted",
        eventId: selectedEvent.id,
        teamId,
        teamName: teamData.teamName,
        message: `Your group "${teamData.teamName}" was deleted by the admin. Please join or create a new group to participate.`,
        createdAt: new Date().toISOString(),
      });
    }

    // ❌ Delete the group doc
    await deleteDoc(teamRef);

    setMessage("Group deleted successfully.");

    // Close modal + refresh event registrations
    closeGroupModal();
    await refreshSelectedEventRegistrations();

  } catch (err) {
    console.error("Delete Group Error:", err);
    setMessage("Failed to delete group.");
  } finally {
    setActionLoading(false);
  }
};


  // Exit group - for members
const handleExitGroup = async (teamId) => {
  if (!selectedEvent || !teamId) return;
  if (!window.confirm("Are you sure you want to exit this group?")) return;

  setActionLoading(true);

  try {
    const teamRef = doc(db, "events", selectedEvent.id, "registrations", teamId);
    const teamSnap = await getDoc(teamRef);
    if (!teamSnap.exists()) {
      setMessage("Team not found.");
      return;
    }

    const teamData = teamSnap.data();

    const newMembers = (teamData.members || []).filter(
      (m) => !(m?.uid === userId || m === userId || m?.id === userId)
    );

    await updateDoc(teamRef, { members: newMembers });

    // 🔔 SEND NOTIFICATION TO ALL ADMINS
    const adminIds = teamData.adminIds || [teamData.admin];

    for (const adminId of adminIds) {
      const adminNotifRef = doc(
        collection(db, "users", adminId, "notifications")
      );

      await setDoc(adminNotifRef, {
        type: "member_exit",
        eventId: selectedEvent.id,
        teamId,
        teamName: teamData.teamName,
        member: {
          uid: userId,
          name: userDisplayName,
          email: userEmail,
        },
        message: `${userDisplayName} has exited the group.`,
        createdAt: new Date().toISOString(),
      });
    }

    setMessage("You have exited the group.");
    await refreshSelectedEventRegistrations();
    closeGroupModal();
  } catch (err) {
    console.error("handleExitGroup:", err);
    setMessage("Failed to exit group.");
  } finally {
    setActionLoading(false);
  }
};


  // Admin: remove a member (cannot remove admin themself)
const handleRemoveMember = async (teamId, memberUid) => {
  if (!selectedEvent || !teamId) return;

  if (!window.confirm("Remove this member from the group?")) return;

  setActionLoading(true);

  try {
    const teamRef = doc(db, "events", selectedEvent.id, "registrations", teamId);
    const teamSnap = await getDoc(teamRef);

    if (!teamSnap.exists()) {
      setMessage("Team not found.");
      return;
    }

    const teamData = teamSnap.data();
    const admins = teamData.adminIds || [teamData.admin];

    if (admins.includes(memberUid)) {
      setMessage("Cannot remove an admin.");
      setActionLoading(false);
      return;
    }

    const newMembers = (teamData.members || []).filter(
      (m) => !(m?.uid === memberUid || m === memberUid || m?.id === memberUid)
    );

    await updateDoc(teamRef, { members: newMembers });

    // 🔔 SEND NOTIFICATION TO REMOVED USER
    const removedNotifRef = doc(
      collection(db, "users", memberUid, "notifications")
    );

    await setDoc(removedNotifRef, {
      type: "removed_from_team",
      eventId: selectedEvent.id,
      teamId,
      teamName: teamData.teamName,
      admin: {
        uid: user.uid,
        name: userDisplayName,
      },
      message: `You were removed from the group "${teamData.teamName}" by ${userDisplayName}.`,
      createdAt: new Date().toISOString(),
    });

    setMessage("Member removed.");
    await refreshSelectedEventRegistrations();

    // Update group modal data
    if (groupDetails && groupDetails.teamId === teamId) {
      setGroupDetails((g) => ({ ...g, members: newMembers }));
    }
  } catch (err) {
    console.error("handleRemoveMember:", err);
    setMessage("Failed to remove member.");
  } finally {
    setActionLoading(false);
  }
};


  // -----------------------
  // Existing functions (join/create/revoke/submit) — unchanged except minor refreshes
  // -----------------------

  const handleRevokeRequest = async (teamId) => {
    if (!selectedEvent || !teamId) return;
    try {
      setActionLoading(true);
      const teamRef = doc(db, "events", selectedEvent.id, "registrations", teamId);
      const teamSnap = await getDoc(teamRef);
      if (!teamSnap.exists()) return;
      const team = teamSnap.data();

      const userReq = (team.joinRequests || []).find((r) => r.uid === userId);

      const updatedRequests = (team.joinRequests || []).map((r) =>
        r.uid === userId ? { ...r, status: "cancelled" } : r
      );
      await updateDoc(teamRef, { joinRequests: updatedRequests });

      if (userReq?.notifId) {
        const oldNotifRef = doc(db, "events", selectedEvent.id, "notifications", userReq.notifId);
        await updateDoc(oldNotifRef, {
          "requester.status": "cancelled",
          revokedAt: new Date().toISOString(),
        });
      }

      const newNotifRef = doc(collection(db, "events", selectedEvent.id, "notifications"));
      await setDoc(newNotifRef, {
        type: "join_cancelled",
        eventId: selectedEvent.id,
        teamId,
        teamName: team.teamName,
        createdAt: new Date().toISOString(),
        requester: { uid: userId, name: userDisplayName, email: userEmail, status: "cancelled" },
      });

      setMessage("🔴 You have revoked your join request.");
      await refreshSelectedEventRegistrations();
    } catch (err) {
      console.error("Revoke Error:", err);
      setMessage("❌ Failed to revoke request.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleJoinTeam = async () => {
    if (!teamCodeInput || !selectedEvent) {
      setMessage("⚠️ Please enter a valid team name.");
      return;
    }
    setActionLoading(true);
    try {
      const enteredName = teamCodeInput.trim().toLowerCase();
      const regCol = collection(db, "events", selectedEvent.id, "registrations");
      const regSnap = await getDocs(regCol);

      let matchedTeam = null;

regSnap.forEach((docSnap) => {
  const team = docSnap.data();

  const teamIdLower = (team.teamId || docSnap.id || "").toLowerCase();

  // ✅ ONLY MATCH BY teamId
  if (teamIdLower === enteredName) {
    matchedTeam = { id: docSnap.id, ...team };
  }
});


      if (!matchedTeam) {
        setMessage("❌ No team found with that ID.");
        setActionLoading(false);
        return;
      }

      const teamRef = doc(db, "events", selectedEvent.id, "registrations", matchedTeam.id);
      const joinRequests = matchedTeam.joinRequests || [];
      const pendingRequest = joinRequests.some((req) => req.uid === userId && req.status === "pending");
      const alreadyMember = (matchedTeam.members || []).some((mem) => mem.uid === userId);

      if (alreadyMember) {
        setMessage("⚠️ You are already a member of this team.");
        setActionLoading(false);
        return;
      }
      if (pendingRequest) {
        setMessage("⚠️ You already sent a join request. Wait for admin.");
        setActionLoading(false);
        return;
      }

      const notifRef = doc(collection(db, "events", selectedEvent.id, "notifications"));
      await setDoc(notifRef, {
        type: "join_request",
        eventId: selectedEvent.id,
        teamId: matchedTeam.id,
        teamName: matchedTeam.teamName,
        createdAt: new Date().toISOString(),
        requester: { uid: userId, name: userDisplayName, email: userEmail, status: "pending" },
      });

      await updateDoc(teamRef, {
        joinRequests: arrayUnion({
          uid: userId,
          name: userDisplayName,
          email: userEmail,
          createdAt: new Date().toISOString(),
          status: "pending",
          notifId: notifRef.id,
        }),
      });

      setMessage(`🟢 Join request sent to "${matchedTeam.teamName}".`);
      await refreshSelectedEventRegistrations();
    } catch (err) {
      console.error("Join Team Error:", err);
      setMessage("❌ Failed to send join request.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleCreateTeam = async () => {
    if (!createTeamName || !selectedEvent) {
      setMessage("Enter a team name.");
      return;
    }
    setShowRegisterForm(true);
  };

const handleSubmitRegistration = async () => {
  if (!createTeamName || !selectedEvent) {
    setMessage("Please enter a team name first.");
    return;
  }

  if (!registerFormData.agree) {
    setMessage("Please agree to the Terms before proceeding.");
    return;
  }

  setActionLoading(true);

  try {
    // 🔥 CREATE UNIQUE TEAM ID
    const teamDocRef = doc(collection(db, "events", selectedEvent.id, "registrations"));
    const teamDocId = teamDocRef.id;  

    await setDoc(teamDocRef, {
      teamId: teamDocId,
      teamName: createTeamName.trim(),
      admin: userId,
      adminIds: [userId],
      createdBy: userId,
      members: [
        {
          uid: userId,
          name: userDisplayName,
          email: userEmail,
          joinedAt: new Date().toISOString(),
          ...registerFormData,
        },
      ],
      joinRequests: [],
      createdAt: new Date().toISOString(), 
      finalSubmission: false,
    });

    setShowRegisterForm(false);
    setMessage("Team created successfully!");

  } catch (err) {
    console.error("Create team error:", err);
    setMessage("Failed to create team.");
  } finally {
    setActionLoading(false);
  }
};


  const handleSubmitGroup = async (teamId) => {
    if (!selectedEvent || !teamId) return;
    setActionLoading(true);
    try {
      const regRef = doc(db, "events", selectedEvent.id, "registrations", teamId);
      const regSnap = await getDoc(regRef);
      if (!regSnap.exists()) {
        setMessage("❌ Registration not found.");
        setActionLoading(false);
        return;
      }
      const regData = regSnap.data();
      const finalRef = doc(db, "events", selectedEvent.id, "final teams", teamId);

      await setDoc(finalRef, {
        ...regData,
        finalSubmittedAt: serverTimestamp(),
        migratedFrom: `registrations/${teamId}`,
      });

      await updateDoc(regRef, { finalSubmission: true });
      await new Promise((res) => setTimeout(res, 500));
      try {
        await deleteDoc(regRef);
      } catch (err) {}

      setMessage("✅ Group submitted successfully!");
      setTimeout(() => window.location.reload(), 1200);
    } catch (err) {
      console.error("Error submitting group:", err);
      setMessage("❌ Failed to submit group.");
    } finally {
      setActionLoading(false);
    }
  };

  // If no user logged in
  if (!user) {
    return (
      <section className="events-section">
        <h2 className="events-title">{title}</h2>
        <p style={{ textAlign: "center", color: "#444" }}>
          Please{" "}
          <span
            style={{ color: "#667eea", cursor: "pointer", fontWeight: 600 }}
            onClick={() => loginWithGoogle()}
          >
            log in with Google
          </span>{" "}
          to view and register for events.
        </p>
      </section>
    );
  }

  if (loading) {
    return (
      <section className="events-section">
        <h2 className="events-title">Available Events</h2>
        <p>Loading events...</p>
      </section>
    );
  }

  // Render
  return (
    <section id="events" className="events-section">
      <h2 className="events-title">Available Events</h2>

      <div className="events-grid">
        {(customEvents || events).map((event) => {
          const userStatus = getUserEventStatus(event);

          return (
            <div className="event-card" key={event.id}>
              {event.logoUrl && <img src={event.logoUrl} alt={event.title} className="event-logo" />}
              <h3>{event.title}</h3>
              <p>{event.description}</p>

              <div className="event-dates">
                <div>
                  <strong>Start:</strong> {event.startDate || "-"}
                </div>
                <div>
                  <strong>End:</strong> {event.endDate || "-"}
                </div>
              </div>

              <div className={`event-status-badge ${event.status}`}>
                {event.status === "open" ? "Active" : event.status === "upcoming" ? "Upcoming" : "Closed"}
              </div>

              <div className="event-meta">
                <div>
                  <strong>Theme:</strong> {event.theme || "-"}
                </div>
                <div>
                  <strong>Venue:</strong> {event.venueType || "-"}
                </div>
              </div>

              <div
                className={`event-user-status ${
                  userStatus === "not_registered"
                    ? "not-registered"
                    : userStatus === "registered_not_submitted"
                    ? "registered-pending"
                    : userStatus === "join_pending"
                    ? "waiting-confirmation"
                    : "team-submitted"
                }`}
              >
                {userStatus === "not_registered" && "Not Registered"}
                {userStatus === "registered_not_submitted" && "Registered (Team Not Submitted)"}
                {userStatus === "join_pending" && "⏳ Waiting for Request Confirmation"}
                {userStatus === "team_submitted" && "Registered & Group Submitted"}
              </div>

              <button className="view-btn" onClick={() => openEventModal(event)}>
                View Details
              </button>
            </div>
          );
        })}
      </div>

      {/* Event popup (existing) */}
      {showPopup && selectedEvent && (
        <div className="popup-overlay" onClick={closeModal}>
          <div className="popup-content" onClick={(e) => e.stopPropagation()}>
            <button className="close-btn" onClick={closeModal}>
              ✕
            </button>

            {selectedEvent.logoUrl && <img className="popup-logo" src={selectedEvent.logoUrl} alt={selectedEvent.title} />}
            <h2>{selectedEvent.title}</h2>
            <p>{selectedEvent.description}</p>

            <div className="popup-info">
              <p>
                <strong>Start:</strong> {selectedEvent.startDate}
              </p>
              <p>
                <strong>End:</strong> {selectedEvent.endDate}
              </p>
              <p>
                <strong>Theme:</strong> {selectedEvent.theme}
              </p>
              <p>
                <strong>Venue:</strong> {selectedEvent.venueType}
              </p>
              <p>
                <strong>Prizes:</strong> {selectedEvent.prizes}
              </p>
              <p>
                <strong>Rules:</strong> {selectedEvent.participationRules}
              </p>
              <p>
                <strong>Judging:</strong> {selectedEvent.judgingCriteria}
              </p>
              <p>
                <strong>Contact:</strong> {selectedEvent.contactEmail}
              </p>
            </div>

            <div className="popup-actions">
              {selectedEvent.status === "open" && (
                <>
                  {(() => {
                    const finalTeam = (selectedEvent.finalTeams || []).find((t) =>
                      (t.members || []).some((m) =>
                        typeof m === "string" ? m === userId : m?.uid === userId || m?.id === userId
                      )
                    );
                    if (finalTeam) {
                      return (
                        <>
                          <button className="exam-btn" onClick={() => navigate(`/exam/${selectedEvent.id}`)}>
                            Go to Exam
                          </button>
                        </>
                      );
                    }

                    const regTeam = (selectedEvent.registrations || []).find((t) =>
                      (t.members || []).some((m) =>
                        typeof m === "string" ? m === userId : m?.uid === userId || m?.id === userId
                      )
                    );

                    if (regTeam) {
                      const isAdmin = regTeam.admin === userId || (regTeam.adminIds || []).includes(userId);

                      // Admin area: Submit Group + Group Button
                      if (isAdmin) {
                        return (
                          <>
                            <button className="register-btn" onClick={() => handleSubmitGroup(regTeam.id)} disabled={actionLoading}>
                              {actionLoading ? "Submitting..." : "Submit Group"}
                            </button>

                            {/* Show Group button for admin (always, when in reg) */}
                            <button
                              className="register-btn"
                              style={{ marginLeft: 8 }}
                              onClick={() => openGroupPopup(regTeam.id)}
                            >
                              Group
                            </button>
                          </>
                        );
                      } else {
                        // Member view: Show group button to view group + message
                        return (
                          <>
                            <p style={{ color: "#ff9800", marginTop: 12 }}>You are registered but team not submitted yet.</p>
                            <button className="register-btn" style={{ marginTop: 8 }} onClick={() => openGroupPopup(regTeam.id)}>
                              Group
                            </button>
                          </>
                        );
                      }
                    }

                    // Helper: find user pending request team
                    const findUserRequestTeam = () => {
                      if (!selectedEvent) return null;
                      for (const team of selectedEvent.registrations || []) {
                        if ((team.joinRequests || []).some((r) => r.uid === userId && r.status === "pending")) {
                          return team;
                        }
                      }
                      return null;
                    };

                    const currentRequestedTeam = findUserRequestTeam();

                    // Not registered → show Register chooser
                    return (
                      <>
                        {!showRegisterChooser && (
                          <button
                            className="register-btn"
                            onClick={() => {
                              setShowRegisterChooser(true);
                              setMessage("");
                            }}
                          >
                            Register (Join / Create)
                          </button>
                        )}

                        {showRegisterChooser && (
                          <>
                            <div style={{ display: "flex", gap: 12, marginTop: 12 }}>
                              <button
                                className="register-btn"
                                onClick={() => {
                                  setShowJoinModal(true);
                                  setShowCreateModal(false);
                                }}
                              >
                                Join Team
                              </button>
                              <button
                                className="register-btn"
                                onClick={() => {
                                  setShowCreateModal(true);
                                  setShowJoinModal(false);
                                }}
                              >
                                Create Team
                              </button>
                            </div>

                            {showJoinModal && (
                              <div style={{ marginTop: 14 }}>
                                {currentRequestedTeam ? (
                                  <>
                                    <p style={{ color: "#ff9800", fontWeight: 600 }}>
                                      ⏳ Request sent to team: <strong>{currentRequestedTeam.teamName}</strong>
                                    </p>

                                    <button
                                      onClick={() => handleRevokeRequest(currentRequestedTeam.id)}
                                      className="view-btn"
                                      style={{ marginTop: 10, background: "#e53935" }}
                                      disabled={actionLoading}
                                    >
                                      {actionLoading ? "Revoking..." : "Revoke Request"}
                                    </button>
                                  </>
                                ) : (
                                  <>
                                    <label>Enter Team Name</label>
                                    <input
                                      value={teamCodeInput}
                                      onChange={(e) => setTeamCodeInput(e.target.value)}
                                      placeholder="team-code"
                                      style={{
                                        width: "100%",
                                        padding: "10px",
                                        marginTop: 8,
                                        borderRadius: 6,
                                        border: "1px solid #ddd",
                                      }}
                                    />
                                    <button onClick={handleJoinTeam} className="view-btn" style={{ marginTop: 10 }} disabled={actionLoading}>
                                      {actionLoading ? "Sending..." : "Send Join Request"}
                                    </button>
                                  </>
                                )}
                              </div>
                            )}

                            {showCreateModal && (
                              <div style={{ marginTop: 14 }}>
                                <label>Enter Team Name</label>
                                <input
                                  value={createTeamName}
                                  onChange={(e) => setCreateTeamName(e.target.value)}
                                  placeholder="Team name"
                                  style={{
                                    width: "100%",
                                    padding: "10px",
                                    marginTop: 8,
                                    borderRadius: 6,
                                    border: "1px solid #ddd",
                                  }}
                                />
                                <p style={{ fontSize: 13, color: "#666", marginTop: 8 }}>
                                  After creating the team, you’ll be redirected to the registration form.
                                </p>
                                <button onClick={handleCreateTeam} className="view-btn" style={{ marginTop: 10 }} disabled={actionLoading}>
                                  {actionLoading ? "Creating..." : "Create & Continue"}
                                </button>
                              </div>
                            )}
                          </>
                        )}
                      </>
                    );
                  })()}
                </>
              )}
            </div>

            {message && (
              <p style={{ marginTop: 12, color: /(fail|error|not|used|choose)/i.test(message) ? "#b71c1c" : "#27ae60", fontWeight: 600 }}>
                {message}
              </p>
            )}
          </div>
        </div>
      )}

      {/* GROUP Modal */}
      {showGroupModal && groupDetails && (
        <div className="popup-overlay" onClick={closeGroupModal}>
          <div className="popup-content" onClick={(e) => e.stopPropagation()}>
            
            <button className="close-btn" onClick={closeGroupModal}>
              ✕
            </button>

            <h2>Group: {groupDetails.teamName}</h2>
            <p style={{ fontSize: 13, color: "#666" }}>
              <strong>Group ID:</strong> {groupDetails.teamId}
            </p>

            <div style={{ marginTop: 12 }}>
              <h4>Members ({(groupDetails.members || []).length})</h4>
              <ul style={{ listStyle: "none", paddingLeft: 0 }}>
                {(groupDetails.members || []).map((m) => {
                  const memUid = typeof m === "string" ? m : m.uid;
                  const memName = typeof m === "string" ? m : m.name || m.email || memUid;
                  const isAdmin = (groupDetails.adminIds || []).includes(memUid);
                  return (
                    <li key={memUid} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "6px 0" }}>
                      <div>
                        {isAdmin && <strong style={{ color: "#3f51b5", marginRight: 8 }}>Admin</strong>}
                        <span>{memName}</span>
                        <div style={{ fontSize: 12, color: "#666" }}>{typeof m === "object" && m.email ? m.email : null}</div>
                      </div>

                      <div>
                        {/* Remove button only visible to admin viewing and when not submitted */}
                        {((groupDetails.adminIds || []).includes(userId) && !groupDetails.finalSubmission) ? (
                          <>
                            {!isAdmin && (
                              <button
                                className="view-btn"
                                style={{ background: "#e53935", marginLeft: 8, padding: "6px 10px" }}
                                onClick={() => handleRemoveMember(groupDetails.teamId, memUid)}
                                disabled={actionLoading}
                              >
                                {actionLoading ? "Removing..." : "Remove"}
                              </button>
                            )}
                            {isAdmin && <span style={{ fontSize: 12, color: "#999", marginLeft: 8 }}>— admin</span>}
                          </>
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>

            <div style={{ marginTop: 14, display: "flex", gap: 12 }}>
              {/* If member (not admin), show Exit Group */}
              {(groupDetails.members || []).some((m) => (typeof m === "string" ? m === userId : m.uid === userId)) && !((groupDetails.adminIds || []).includes(userId)) && (
                <button className="view-btn" style={{ background: "#e53935" }} onClick={() => handleExitGroup(groupDetails.teamId)} disabled={actionLoading}>
                  {actionLoading ? "Exiting..." : "Exit Group"}
                </button>
              )}

              {/* If admin, show Submit Group (if not submitted) */}
              {((groupDetails.adminIds || []).includes(userId) && !groupDetails.finalSubmission) && (
                <button className="view-btn" style={{ background: "#6a1b9a" }} onClick={() => handleSubmitGroup(groupDetails.teamId)} disabled={actionLoading}>
                  {actionLoading ? "Submitting..." : "Submit Group"}
                </button>
              )}

              <button className="view-btn" onClick={closeGroupModal} style={{ background: "#777" }}>
                Close
              </button>

              
            </div>

            {/* ADMIN Delete Group button */}
{(groupDetails.adminIds || []).includes(userId) && !groupDetails.finalSubmission && (
  <button
    className="view-btn"
    style={{ background: "#d32f2f" }}
    onClick={() => handleDeleteGroup(groupDetails.teamId)}
    disabled={actionLoading}
  >
    {actionLoading ? "Deleting..." : "Delete Group"}
  </button>
)}


            {message && (
              <p style={{ marginTop: 12, color: /(fail|error|not|used|choose)/i.test(message) ? "#b71c1c" : "#27ae60", fontWeight: 600 }}>
                {message}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Registration form (existing) */}
      {showRegisterForm && (
        <div className="popup-overlay" onClick={() => setShowRegisterForm(false)}>
          <div className="popup-content register-popup" onClick={(e) => e.stopPropagation()}>
            <button className="close-btn" onClick={() => setShowRegisterForm(false)}>
              ✕
            </button>
            <h2>Complete Your Registration</h2>
            <p style={{ color: "#666", fontSize: "14px" }}>Please fill in your details to create a team. You can add members later.</p>

            <div className="form-group">
              <label>Name</label>
              <input type="text" value={userDisplayName} disabled />
            </div>
            <div className="form-group">
              <label>Email</label>
              <input type="email" value={userEmail} disabled />
            </div>

            {/* rest of your form fields */}
            <div className="form-group">
              <label>Mobile Number</label>
              <input type="text" value={registerFormData.mobile} onChange={(e) => setRegisterFormData({ ...registerFormData, mobile: e.target.value })} />
            </div>

            <div className="form-group">
              <label>Gender</label>
              <select value={registerFormData.gender} onChange={(e) => setRegisterFormData({ ...registerFormData, gender: e.target.value })}>
                <option value="">Select Gender</option>
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
              </select>
            </div>

            <div className="form-group">
              <label>Institute Name</label>
              <input type="text" value={registerFormData.institute} onChange={(e) => setRegisterFormData({ ...registerFormData, institute: e.target.value })} />
            </div>

            <div className="form-group">
              <label>Course</label>
              <input type="text" value={registerFormData.course} onChange={(e) => setRegisterFormData({ ...registerFormData, course: e.target.value })} />
            </div>

            <div className="form-group">
              <label>Graduating Year</label>
              <input type="number" value={registerFormData.year} onChange={(e) => setRegisterFormData({ ...registerFormData, year: e.target.value })} />
            </div>

            <div className="form-group">
              <label>Location</label>
              <input type="text" value={registerFormData.location} onChange={(e) => setRegisterFormData({ ...registerFormData, location: e.target.value })} />
            </div>

            <div className="form-group agree-section">
              <label className="agree-label">
                <input type="checkbox" checked={registerFormData.agree} onChange={(e) => setRegisterFormData({ ...registerFormData, agree: e.target.checked })} />
                <span>I agree to the <a href="#">Terms of Use</a> and <a href="#">Privacy Policy</a></span>
              </label>
            </div>

            <button className="view-btn" style={{ marginTop: 10 }} disabled={!registerFormData.agree || actionLoading} onClick={handleSubmitRegistration}>
              {actionLoading ? "Submitting..." : "Submit Registration"}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
