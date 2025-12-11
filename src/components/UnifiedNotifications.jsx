import React, { useEffect, useState } from "react";
import {
  collection,
  getDocs,
  getDoc,
  updateDoc,
  doc,
  arrayUnion,
  setDoc,
  onSnapshot,
} from "firebase/firestore";
import { db } from "../firebase/firebaseConfig";
import "./Notifications.css";

export default function UnifiedNotifications({ user }) {
  const [requests, setRequests] = useState([]); // Admin requests
  const [userNotifs, setUserNotifs] = useState([]); // User confirmations
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  // 🟢 Fetch Admin Join Requests
  useEffect(() => {
    if (!user) return;
    const unsubscribers = [];

    const loadRequests = async () => {
      const eventsSnap = await getDocs(collection(db, "events"));
      eventsSnap.forEach((eventDoc) => {
        const eventId = eventDoc.id;

        const notifRef = collection(db, "events", eventId, "notifications");
        const unsub = onSnapshot(notifRef, async (notifSnap) => {
          const allReqs = [];

          notifSnap.forEach((n) => {
            const notif = n.data();
            if (
              notif.type === "join_request" &&
              notif.requester?.status === "pending"
            ) {
              allReqs.push({
                notifId: n.id,
                eventId,
                teamId: notif.teamId,
                teamName: notif.teamName,
                requester: notif.requester,
                eventTitle: eventDoc.data().title,
              });
            }
          });

          // Filter only teams where this user is admin
          const regSnap = await getDocs(
            collection(db, "events", eventId, "registrations")
          );

          const adminTeams = [];
          regSnap.forEach((r) => {
            const team = r.data();
            if ((team.adminIds || []).includes(user.uid)) adminTeams.push(r.id);
          });

          const filtered = allReqs.filter((req) =>
            adminTeams.includes(req.teamId)
          );

          setRequests((prev) => {
            const others = prev.filter((p) => p.eventId !== eventId);
            return [...others, ...filtered];
          });
          setLoading(false);
        });
        unsubscribers.push(unsub);
      });
    };

    loadRequests();
    return () => unsubscribers.forEach((u) => u());
  }, [user]);

  // 🟢 Fetch Applicant Notifications
  useEffect(() => {
    if (!user) return;
    const userNotifRef = collection(db, "users", user.uid, "notifications");
    const unsub = onSnapshot(userNotifRef, (snap) => {
      const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      setUserNotifs(list);
    });
    return () => unsub();
  }, [user]);

  // 🟢 Accept/Reject Requests
  const handleResponse = async (req, accept) => {
    try {
      const regRef = doc(db, "events", req.eventId, "registrations", req.teamId);
      const regSnap = await getDoc(regRef);
      if (!regSnap.exists()) return alert("Team not found!");
      const regData = regSnap.data();

      const updatedRequests = (regData.joinRequests || []).map((r) =>
        r.uid === req.requester.uid
          ? { ...r, status: accept ? "accepted" : "rejected" }
          : r
      );
      await updateDoc(regRef, { joinRequests: updatedRequests });

      if (accept) {
        await updateDoc(regRef, {
          members: arrayUnion({
            uid: req.requester.uid,
            name: req.requester.name,
            email: req.requester.email,
            joinedAt: new Date().toISOString(),
          }),
        });
      }

      const notifRef = doc(
        db,
        "events",
        req.eventId,
        "notifications",
        req.notifId
      );
      await updateDoc(notifRef, {
        "requester.status": accept ? "accepted" : "rejected",
        resolvedAt: new Date().toISOString(),
      });

      const userNotifRef = doc(
        db,
        "users",
        req.requester.uid,
        "notifications",
        `${req.teamId}-${Date.now()}`
      );
      await setDoc(userNotifRef, {
        type: "join_confirmation",
        status: accept ? "accepted" : "rejected",
        teamName: req.teamName,
        eventTitle: req.eventTitle,
        message: accept
          ? `✅ Your request to join "${req.teamName}" was accepted!`
          : `❌ Your request to join "${req.teamName}" was rejected.`,
        createdAt: new Date().toISOString(),
      });

      setRequests((prev) =>
        prev.filter((r) => r.notifId !== req.notifId)
      );
    } catch (err) {
      console.error("Error handling request:", err);
      alert("Failed to update request.");
    }
  };

  const totalCount = requests.length + userNotifs.length;

  return (
    <div className="notifications-container">
      <button className="notif-btn" onClick={() => setOpen(!open)}>
        🔔 {totalCount > 0 && <span className="badge">{totalCount}</span>}
      </button>

      {open && (
        <div className="notif-dropdown">
          <h4>Notifications</h4>

          {/* Admin Join Requests */}
          {requests.length > 0 && (
            <>
              <h5>Join Requests</h5>
              {requests.map((req, index) => (
                <div key={index} className="notif-item">
                  <p>
                    <strong>{req.requester.name}</strong> requested to join{" "}
                    <strong>{req.teamName}</strong> ({req.eventTitle})
                  </p>
                  <div className="notif-actions">
                    <button
                      className="accept-btn"
                      onClick={() => handleResponse(req, true)}
                    >
                      Accept
                    </button>
                    <button
                      className="reject-btn"
                      onClick={() => handleResponse(req, false)}
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ))}
            </>
          )}

          {/* User Join Confirmations */}
          {userNotifs.length > 0 && (
            <>
              <h5>My Notifications</h5>
              {userNotifs.map((n, i) => (
                <div
                  key={i}
                  className={`notif-item ${
                    n.status === "accepted" ? "notif-success" : "notif-error"
                  }`}
                >
                  <p>{n.message}</p>
                  <small>
                    <strong>{n.eventTitle}</strong> — {n.teamName}
                  </small>
                </div>
              ))}
            </>
          )}

          {requests.length === 0 && userNotifs.length === 0 && !loading && (
            <p>No new notifications</p>
          )}
        </div>
      )}
    </div>
  );
}
