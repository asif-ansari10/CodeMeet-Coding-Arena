import { useEffect, useState } from "react";
import { db, storage } from "../firebase/firebaseConfig";
import { doc, getDoc, updateDoc } from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { useAuth } from "../context/AuthContext";
import "./ProfileModal.css";

export default function ProfileModal({ onClose }) {
  const { user, logout } = useAuth();
  const [profile, setProfile] = useState(null);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    const fetchProfile = async () => {
      if (!user) return;
      try {
        const docRef = doc(db, "Users", user.uid);
        const docSnap = await getDoc(docRef);
        if (docSnap.exists()) setProfile(docSnap.data());
      } catch (error) {
        console.error("Error loading profile:", error);
      }
    };
    fetchProfile();
  }, [user]);

  // ✅ Handle profile picture upload
  const handleFileChange = async (e) => {
    const file = e.target.files[0];
    if (!file || !user) return;

    try {
      setUploading(true);
      const storageRef = ref(storage, `profilePictures/${user.uid}`);
      await uploadBytes(storageRef, file);
      const downloadURL = await getDownloadURL(storageRef);

      // Update Firestore user document
      const userRef = doc(db, "Users", user.uid);
      await updateDoc(userRef, { photoURL: downloadURL });

      setProfile((prev) => ({ ...prev, photoURL: downloadURL }));
      setUploading(false);
    } catch (error) {
      console.error("Error uploading profile picture:", error);
      setUploading(false);
    }
  };

  // ✅ Fallback: First letter of name or email
  const getInitial = () => {
    if (user?.displayName) return user.displayName[0].toUpperCase();
    if (user?.email) return user.email[0].toUpperCase();
    return "U";
  };

  // ✅ Logout handler (closes modal after logout)
  const handleLogout = async () => {
    try {
      await logout();
      onClose(); // Close the modal after logout
    } catch (error) {
      console.error("Logout failed:", error);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="profile-popup"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="profile-header">
          <h2>User Profile</h2>
          <button className="close-btn" onClick={onClose}>
            ✕
          </button>
        </div>

        {/* Avatar Section */}
        <div className="profile-avatar-container">
          <label htmlFor="fileUpload" className="profile-avatar uploadable">
            {uploading ? (
              <div className="loader"></div>
            ) : profile?.photoURL ? (
              <img src={profile.photoURL} alt="Profile" />
            ) : (
              <div className="avatar-placeholder">{getInitial()}</div>
            )}
            <div className="upload-overlay">Change</div>
          </label>
          <input
            type="file"
            id="fileUpload"
            accept="image/*"
            onChange={handleFileChange}
            style={{ display: "none" }}
          />

          <div>
            <h3 className="profile-name">{user?.displayName || "User"}</h3>
            <p className="profile-email">{user?.email}</p>
          </div>
        </div>

        {/* Info Section */}
        <div className="profile-info-box">
          <label>NAME:</label>
          <div className="info-field">{user?.displayName || "N/A"}</div>

          <label>EMAIL:</label>
          <div className="info-field">{user?.email || "N/A"}</div>
        </div>

        {/* ✅ Logout Button */}
        <div className="profile-actions">
          <button className="logout-btn" onClick={handleLogout}>
            Logout
          </button>
        </div>
      </div>
    </div>
  );
}
