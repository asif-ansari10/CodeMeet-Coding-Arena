import "../components/EventList.css";

import React, { useEffect, useState } from "react";
import EventList from "../components/EventList";
import Navbar from "../components/Navbar";
import { useAuth } from "../context/AuthContext";
import { collection, getDocs } from "firebase/firestore";
import { db } from "../firebase/firebaseConfig";

export default function ParticipatedEvents() {
  const [filteredEvents, setFilteredEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const { user } = useAuth();

  useEffect(() => {
    if (!user) return;

    const fetchFilteredEvents = async () => {
      try {
        const q = collection(db, "events");
        const snap = await getDocs(q);
        const userId = user.uid;
        const list = [];

        for (const docSnap of snap.docs) {
          const ev = { id: docSnap.id, ...docSnap.data() };

          // Fetch subcollections
          const regCol = collection(db, "events", docSnap.id, "registrations");
          const regSnap = await getDocs(regCol);
          ev.registrations = [];
          regSnap.forEach((r) => ev.registrations.push({ id: r.id, ...r.data() }));

          const finalCol = collection(db, "events", docSnap.id, "final teams");
          const finalSnap = await getDocs(finalCol);
          ev.finalTeams = [];
          finalSnap.forEach((f) => ev.finalTeams.push({ id: f.id, ...f.data() }));

          // Check participation
          const inFinal = (ev.finalTeams || []).some((team) =>
            (team.members || []).some(
              (m) =>
                typeof m === "string"
                  ? m === userId
                  : m?.uid === userId || m?.id === userId
            )
          );

          const inRegistered = (ev.registrations || []).some((team) =>
            (team.members || []).some(
              (m) =>
                typeof m === "string"
                  ? m === userId
                  : m?.uid === userId || m?.id === userId
            )
          );

          const hasPendingJoin = (ev.registrations || []).some((team) =>
            (team.joinRequests || []).some(
              (req) => req.uid === userId && req.status === "pending"
            )
          );

          if (inFinal || inRegistered || hasPendingJoin) {
            list.push(ev);
          }
        }

        setFilteredEvents(list);
      } catch (err) {
        console.error("Error fetching participated events:", err);
      } finally {
        setLoading(false);
      }
    };

    fetchFilteredEvents();
  }, [user]);

  if (!user) {
    return (
      <>
        <Navbar />
        <section className="events-section">
          <h2 className="events-title">My Participated Events</h2>
          <p style={{ textAlign: "center", color: "#555" }}>
            Please log in to view your participated events.
          </p>
        </section>
      </>
    );
  }

  if (loading) {
    return (
      <>
        <Navbar />
        <section className="events-section">
          <h2 className="events-title">My Participated Events</h2>
          <p>Loading events...</p>
        </section>
      </>
    );
  }

  if (filteredEvents.length === 0) {
    return (
      <>
        <Navbar />
        <section className="events-section">
          <h2 className="events-title">My Participated Events</h2>
          <p style={{ textAlign: "center", color: "#777" }}>
            You haven’t registered or participated in any events yet.
          </p>
        </section>
      </>
    );
  }

  return (
    <>
      <Navbar />
      {/* ✅ Reuse EventList fully with filtered data */}
      <EventList customEvents={filteredEvents} title="My Participated Events" />
    </>
  );
}
