import React, { useEffect, useState, useRef, useCallback } from "react";
import {
  collection,
  doc,
  getDocs,
  getDoc,
  updateDoc,
  arrayUnion,
  setDoc,
  onSnapshot,
  query,
  orderBy,
} from "firebase/firestore";
import { db } from "../firebase/firebaseConfig";

// NOTE: the file you uploaded (screenshot) is available at this path.
// The surrounding system will transform this local path into a URL for preview if needed.
const DEBUG_SCREENSHOT = "/mnt/data/8fb8fa1d-b0a8-488d-bd6f-a24c54716588.png";

// Notification system requirements handled in this component:
// - Realtime listening for admin "join_request" notifications across events
// - Realtime listening for user notifications under users/{uid}/notifications
// - Reliable timestamp handling (Firestore Timestamp, ISO string, or number)
// - Sorting newest-first using createdAt (fallbacks included)
// - Audio bell that respects browser autoplay rules (unlocked on first click)
// - Count badge, per-item actions (accept/reject), and helper UI states

export default function Notifications({ user }) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  // Admin requests (join requests where current user is admin)
  const [adminRequests, setAdminRequests] = useState([]);

  // User notifications (my personal notifications)
  const [userNotifs, setUserNotifs] = useState([]);

  // local processing state for accept/reject
  const processingRef = useRef(new Set());
  const [processingId, setProcessingId] = useState(null);

  // audio handling
  const audioRef = useRef(null);
  const audioUnlocked = useRef(false);

  // keep previous counts to detect new notifications
  const prevCounts = useRef({ admin: 0, user: 0 });

  // ------------------------------
  // Helper: robust timestamp parser
  // Accepts: Firestore Timestamp (has toDate), ISO strings, numbers, Date
  // ------------------------------
const parseTimestamp = useCallback((value) => {
  if (!value) return null;

  // Firestore Timestamp
  if (typeof value === "object" && typeof value.toDate === "function") {
    return value.toDate();
  }

  // If epoch number is too small, convert to ms
  if (typeof value === "number") {
    // If it's 10 or 13 digits
    if (value.toString().length === 10) return new Date(value * 1000);
    if (value.toString().length === 13) return new Date(value);
    return null;
  }

  // ISO string
  if (typeof value === "string") {
    const d = new Date(value);
    return isNaN(d.getTime()) ? null : d;
  }

  return null;
}, []);


  const formatTimestamp = useCallback(
    (value) => {
      const dt = parseTimestamp(value);
      if (!dt) return "";
      return dt.toLocaleString();
    },
    [parseTimestamp]
  );

  // ------------------------------
  // AUDIO: create and preload audio, unlock on user interaction
  // ------------------------------
  useEffect(() => {
    audioRef.current = new Audio("/sounds/notif.mp3"); // put your audio file under public/sounds/notif.mp3
    audioRef.current.preload = "auto";
    audioRef.current.volume = 0.8;
  }, []);

  const unlockAudio = () => {
    if (!audioRef.current || audioUnlocked.current) return;
    audioRef.current
      .play()
      .then(() => {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
        audioUnlocked.current = true;
        // console.log("Audio unlocked");
      })
      .catch(() => {
        // If browser disallows play -- still mark unlocked after a click attempt
        audioUnlocked.current = true;
      });
  };

  const playBell = () => {
    try {
      if (!audioRef.current) return;
      audioRef.current.currentTime = 0;
      audioRef.current.play().catch(() => {});
    } catch (e) {}
  };

  // ------------------------------
  // Realtime: Admin join requests across all events where user is admin
  // We listen to /events -> each event's notifications collection using onSnapshot.
  // For performance in a very large dataset, restructure to store admin-relevant notifications
  // in a central place (for example /admins/{uid}/notifications) — but this works for typical sizes.
  // ------------------------------
  useEffect(() => {
    if (!user) return;
    setLoading(true);

    const unsubscribers = [];

    (async () => {
      // fetch all events (could be narrowed by your logic)
      const eventsSnap = await getDocs(collection(db, "events"));

      eventsSnap.forEach((eventDoc) => {
        const eventId = eventDoc.id;
        const eventData = eventDoc.data() || {};

        // subscribe to notifications for this event
        const notifCol = collection(db, "events", eventId, "notifications");
        // We do not order on server because some notifications may not have createdAt yet.
        const unsub = onSnapshot(
          notifCol,
          async (notifSnap) => {
            // collect all notifications first
            const all = [];
            notifSnap.forEach((d) => {
              all.push({ notifId: d.id, raw: d.data(), eventId, eventTitle: eventData.title || "" });
            });

            // fetch registrations to know which teams the current user administers
            const regsSnap = await getDocs(collection(db, "events", eventId, "registrations"));
            const adminTeamIds = new Set();
            regsSnap.forEach((r) => {
              const rd = r.data() || {};
              if ((rd.adminIds || []).includes(user.uid)) adminTeamIds.add(r.id);
            });

            // filter relevant notifications (join_request with pending status for admin view)
            const relevant = all
              .filter((n) => n.raw && n.raw.type === "join_request")
              .filter((n) => adminTeamIds.has(n.raw.teamId))
              .map((n) => ({
                notifId: n.notifId,
                eventId: n.eventId,
                eventTitle: n.eventTitle,
                teamId: n.raw.teamId,
                teamName: n.raw.teamName,
                requester: n.raw.requester,
                raw: n.raw,
              }));

            setAdminRequests((prev) => {
              // keep non-updated event entries and replace for this event
              const others = prev.filter((p) => p.eventId !== eventId);
              const merged = [...others, ...relevant];

              // detect added ids for audio
              const newIds = merged.map((m) => m.notifId);
              const prevIds = prev.map((p) => p.notifId);
              const added = newIds.filter((id) => !prevIds.includes(id));
              if (added.length > 0 && audioUnlocked.current) playBell();

              return merged;
            });

            setLoading(false);
          },
          (err) => {
            console.error("Event notifications listener error:", err);
          }
        );

        unsubscribers.push(unsub);
      });
    })();

    return () => {
      unsubscribers.forEach((u) => u && u());
    };
  }, [user]);

  // ------------------------------
  // Realtime: User notifications (users/{uid}/notifications)
  // ------------------------------
  useEffect(() => {
    if (!user) return;
    const userNotifCol = collection(db, "users", user.uid, "notifications");

    const unsub = onSnapshot(
      userNotifCol,
      (snap) => {
        const arr = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        // sort newest first using createdAt or resolvedAt as fallback
        arr.sort((a, b) => {
          const A = parseTimestamp(a.createdAt || a.createdAT || a.resolvedAt) || new Date(0);
          const B = parseTimestamp(b.createdAt || b.createdAT || b.resolvedAt) || new Date(0);
          return B - A;
        });

        // play sound if new notifications arrived and audio unlocked
        if (arr.length > prevCounts.current.user && audioUnlocked.current) {
          playBell();
        }
        prevCounts.current.user = arr.length;
        setUserNotifs(arr);
      },
      (err) => console.error("User notifications listener failed:", err)
    );

    return () => unsub();
  }, [user, parseTimestamp]);

  // ------------------------------
  // Combined list for simple rendering: adminRequests + userNotifs
  // We normalize items with a source flag so UI can show different actions
  // ------------------------------
  const combined = React.useMemo(() => {
    const admin = adminRequests.map((r) => ({ ...r, _source: "admin" }));
    const userN = userNotifs.map((n) => ({ ...n, _source: "user" }));

    // when showing combined, keep newest-first by timestamp (try createdAt/resolvedAt/raw.createdAt)
    const all = [
      ...admin.map((a) => ({
        id: a.notifId,
        ts: parseTimestamp(a.raw?.createdAt || a.raw?.createdAT || a.raw?.resolvedAt) || new Date(0),
        payload: a,
      })),
      ...userN.map((u) => ({
        id: u.id,
        ts: parseTimestamp(u.createdAt || u.createdAT || u.resolvedAt) || new Date(0),
        payload: u,
      })),
    ];

    all.sort((x, y) => y.ts - x.ts);
    return all.map((x) => x.payload);
  }, [adminRequests, userNotifs, parseTimestamp]);

  // ------------------------------
  // Accept / Reject handler for admin join requests
  // Mark notifications as resolved and optionally create user confirmation
  // ------------------------------
  const handleResponse = async (req, accept) => {
    if (!req || !req.notifId || processingRef.current.has(req.notifId)) return;
    processingRef.current.add(req.notifId);
    setProcessingId(req.notifId);

    try {
      const regRef = doc(db, "events", req.eventId, "registrations", req.teamId);
      const regSnap = await getDoc(regRef);
      if (!regSnap.exists()) throw new Error("Registration not found");

      const regData = regSnap.data() || {};
      const joinReq = (regData.joinRequests || []).find((r) => r.uid === req.requester.uid);
      if (!joinReq) throw new Error("Join request not found");
      if (joinReq.status !== "pending") {
        // already resolved, remove from UI
        setAdminRequests((prev) => prev.filter((x) => x.notifId !== req.notifId));
        return;
      }

      const updated = (regData.joinRequests || []).map((r) =>
        r.uid === req.requester.uid ? { ...r, status: accept ? "accepted" : "rejected" } : r
      );

      await updateDoc(regRef, { joinRequests: updated });

      if (accept) {
        await updateDoc(regRef, {
          members: arrayUnion({ uid: req.requester.uid, name: req.requester.name, email: req.requester.email, joinedAt: new Date().toISOString() }),
        });
      }

      // update original notification document with responder and resolvedAt
      const notifRef = doc(db, "events", req.eventId, "notifications", req.notifId);
      await updateDoc(notifRef, {
        "requester.status": accept ? "accepted" : "rejected",
        responder: { uid: user.uid, name: user.displayName || "Admin" },
        resolvedAt: new Date().toISOString(),
      });

      // create a user-level confirmation notification for the requester
      const userNotifRef = doc(db, "users", req.requester.uid, "notifications", `${req.teamId}-${Date.now()}`);
      await setDoc(userNotifRef, {
        type: "join_confirmation",
        status: accept ? "accepted" : "rejected",
        teamId: req.teamId,
        teamName: req.teamName,
        eventId: req.eventId,
        eventTitle: req.eventTitle,
        responder: { uid: user.uid, name: user.displayName || "Admin" },
        message: accept ? `✅ Your request to join "${req.teamName}" was accepted.` : `❌ Your request to join "${req.teamName}" was rejected.`,
        createdAt: new Date().toISOString(),
      });

      // remove from adminRequests UI (it will also be reflected by backend change)
      setAdminRequests((prev) => prev.filter((x) => x.notifId !== req.notifId));
    } catch (err) {
      console.error("handleResponse error:", err);
      alert("Failed to process request: " + (err.message || err));
    } finally {
      processingRef.current.delete(req.notifId);
      setProcessingId(null);
    }
  };

  // ------------------------------
  // Simple UI render helpers
  // ------------------------------
  const renderAdminItem = (r) => {
    const isProcessing = processingId === r.notifId;
    return (
      <div key={r.notifId} className={`notif-item border p-3 rounded mb-3 bg-white shadow`}>
        <div className="flex justify-between items-start">
          <div>
            <div className="font-semibold">Join Request</div>
            <div className="text-sm text-gray-700">{r.requester?.name} wants to join <strong>{r.teamName}</strong></div>
            <div className="text-xs text-gray-500">{r.eventTitle} · {formatTimestamp(r.raw?.createdAt || r.raw?.createdAT || r.raw?.resolvedAt)}</div>
          </div>
          <div className="flex gap-2">
            <button disabled={isProcessing} onClick={() => handleResponse(r, true)} className={`px-3 py-1 rounded ${isProcessing ? 'opacity-60' : 'bg-green-500 text-white'}`}>
              {isProcessing ? '...' : 'Accept'}
            </button>
            <button disabled={isProcessing} onClick={() => handleResponse(r, false)} className={`px-3 py-1 rounded ${isProcessing ? 'opacity-60' : 'bg-red-500 text-white'}`}>
              {isProcessing ? '...' : 'Reject'}
            </button>
          </div>
        </div>
      </div>
    );
  };

  const renderUserItem = (n) => {
    return (
      <div key={n.id} className={`notif-item border p-3 rounded mb-3 ${n.status === 'accepted' ? 'bg-green-50' : n.status === 'rejected' ? 'bg-red-50' : 'bg-white'}`}>
        <div>
          <div className="text-sm">{n.message}</div>
          <div className="text-xs text-gray-500">{n.eventTitle || ''} · {n.teamName || ''} · {formatTimestamp(n.createdAt || n.createdAT || n.resolvedAt)}</div>
        </div>
      </div>
    );
  };

  // ------------------------------
  // Render
  // ------------------------------
  const totalCount = adminRequests.length + userNotifs.length;

  return (
    <div className="notifications-container relative">
      <button
        className="notif-btn relative px-3 py-2 rounded-full bg-transparent hover:bg-gray-100"
        onClick={() => {
          unlockAudio();
          setOpen((s) => !s);
        }}
        aria-label="Open notifications"
      >
        <span className="text-2xl">🔔</span>
        {totalCount > 0 && (
          <span className="badge absolute -top-1 -right-1 inline-flex items-center justify-center px-2 py-1 text-xs font-bold leading-none text-white bg-red-500 rounded-full">{totalCount}</span>
        )}
      </button>

      {open && (
        <div className="notif-dropdown absolute right-0 mt-2 w-96 max-h-[70vh] overflow-auto bg-white border rounded shadow-lg p-4 z-50">
          <div className="flex items-center justify-between mb-3">
            <h4 className="font-bold">Notifications</h4>
            <button className="text-xs text-gray-500" onClick={() => { setOpen(false); }}>Close</button>
          </div>

          {loading && <div>Loading…</div>}

          {!loading && combined.length === 0 && (
            <div className="text-center text-gray-500 py-6">No new notifications</div>
          )}

          {!loading && combined.map((item) => {
            if (item._source === 'admin') return renderAdminItem(item);
            return renderUserItem(item);
          })}

          {/* Optional: debug screenshot link (system will transform local path to URL) */}
          <div className="mt-3 text-xs text-gray-400">Debug screenshot: <em>{DEBUG_SCREENSHOT}</em></div>
        </div>
      )}
    </div>
  );
}
