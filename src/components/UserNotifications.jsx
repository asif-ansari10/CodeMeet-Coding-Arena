import React, { useEffect, useState, useRef } from "react";
import { collection, onSnapshot } from "firebase/firestore";
import { db } from "../firebase/firebaseConfig";
import "./Notifications.css";

export default function UserNotifications({ user }) {
  const [notifs, setNotifs] = useState([]);
  const [open, setOpen] = useState(false);

  const prevCount = useRef(0);
  const audioRef = useRef(null);
  const audioReady = useRef(false);

  // Load sound file
  useEffect(() => {
    audioRef.current = new Audio("/sounds/notif.mp3");
    audioRef.current.volume = 1.0;
    audioRef.current.preload = "auto";
  }, []);

  // Enable audio playback only after user interacts (browser rule)
  const enableAudio = () => {
    if (!audioReady.current && audioRef.current) {
      audioRef.current.play().catch(() => {});
      audioRef.current.pause();
      audioReady.current = true;
      console.log("🔊 Audio unlocked after user interaction");
    }
  };

  // Real-time listener
  useEffect(() => {
    if (!user) return;

    const notifRef = collection(db, "users", user.uid, "notifications");

    const unsub = onSnapshot(notifRef, (snap) => {
      const arr = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      arr.sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

      // Play sound on new notification
      if (arr.length > prevCount.current && audioReady.current) {
        audioRef.current.currentTime = 0;
        audioRef.current.play().catch(() => {});
      }

      prevCount.current = arr.length;
      setNotifs(arr);
    });

    return () => unsub();
  }, [user]);

  return (
    <div className="notifications-container">

      {/* Bell Icon */}
      <button
        className="notif-btn"
        onClick={() => {
          enableAudio();   // Unlock audio
          setOpen(!open);
        }}
      >
        🔔 {notifs.length > 0 && <span className="badge">{notifs.length}</span>}
      </button>

      {/* Dropdown */}
      {open && (
        <div className="notif-dropdown">
          <h4>My Notifications</h4>

          {notifs.length === 0 ? (
            <p>No new notifications</p>
          ) : (
            notifs.map((n) => (
              <div
                key={n.id}
                className={`notif-item ${
                  n.status === "accepted" ? "notif-success" : "notif-error"
                }`}
              >
                <p>{n.message}</p>
                <small>
                  <strong>{n.eventTitle}</strong> — {n.teamName}
                </small>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
