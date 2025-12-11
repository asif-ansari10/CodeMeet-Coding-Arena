import { useState, useEffect, useRef } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { db } from "../firebase/firebaseConfig";
import { doc, getDoc } from "firebase/firestore";
import AuthModal from "./AuthModal";
import ProfileModal from "./ProfileModal";
import UnifiedNotifications from "../components/UnifiedNotifications";
import "./Navbar.css";

export default function Navbar() {
  const { user } = useAuth();
  const [showModal, setShowModal] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [showDropdownDesktop, setShowDropdownDesktop] = useState(false);
  const [showDropdownMobile, setShowDropdownMobile] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileData, setProfileData] = useState(null);
  const navigate = useNavigate();
  const location = useLocation();
  const dropdownTimeout = useRef(null);

  useEffect(() => {
    const fetchProfile = async () => {
      if (user) {
        try {
          const docRef = doc(db, "Users", user.uid);
          const docSnap = await getDoc(docRef);
          if (docSnap.exists()) setProfileData(docSnap.data());
        } catch (error) {
          console.error("Error fetching profile:", error);
        }
      } else {
        setProfileData(null);
      }
    };
    fetchProfile();
  }, [user]);

  const scrollToSection = (id) => {
    if (location.pathname !== "/") {
      navigate("/");
      setTimeout(() => {
        document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
      }, 500);
    } else {
      document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
    }
    setMenuOpen(false);
    setShowDropdownMobile(false);
    setShowDropdownDesktop(false);
  };

  const getInitial = () => {
    if (user?.displayName) return user.displayName[0].toUpperCase();
    if (user?.email) return user.email[0].toUpperCase();
    return "U";
  };

  const handleMouseEnter = () => {
    if (window.innerWidth > 768) {
      clearTimeout(dropdownTimeout.current);
      dropdownTimeout.current = setTimeout(() => setShowDropdownDesktop(true), 100);
    }
  };

  const handleMouseLeave = () => {
    if (window.innerWidth > 768) {
      clearTimeout(dropdownTimeout.current);
      dropdownTimeout.current = setTimeout(() => setShowDropdownDesktop(false), 150);
    }
  };

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (!e.target.closest(".nav-dropdown")) setShowDropdownDesktop(false);
    };
    document.addEventListener("click", handleClickOutside);
    return () => document.removeEventListener("click", handleClickOutside);
  }, []);

  return (
    <>
      <nav className="navbar">
        <div className="nav-container">
          {/* === Logo === */}
          <Link to="/" className="nav-logo">
            <i className="fas fa-code"></i>
            <span>CodeMeet Arena</span>
          </Link>

          {/* === Desktop Nav Links === */}
          <div className="nav-links-desktop">
            <button onClick={() => scrollToSection("hero")} className="nav-link">
              Home
            </button>

            <div
              className="nav-dropdown"
              onMouseEnter={handleMouseEnter}
              onMouseLeave={handleMouseLeave}
            >
              <button className="nav-link dropdown-btn">
                Events{" "}
                <i
                  className={`fas fa-chevron-down ${
                    showDropdownDesktop ? "rotate" : ""
                  }`}
                ></i>
              </button>

              <div
                className={`dropdown-menu ${
                  showDropdownDesktop ? "show" : ""
                }`}
              >
                <button
                  className="dropdown-item"
                  onClick={() => scrollToSection("events")}
                >
                  <i className="fas fa-list"></i> All Events
                </button>
                <Link
  to="/participated-events"
  className="dropdown-item"
  onClick={() => setShowDropdownDesktop(false)}
>
  <i className="fas fa-user-check"></i> Participated Events
</Link>

                <Link
                  to="/created-events"
                  className="dropdown-item"
                  onClick={() => setShowDropdownDesktop(false)}
                >
                  <i className="fas fa-calendar-plus"></i> Created Events
                </Link>
              </div>
            </div>
          </div>

          {/* === Right Side === */}
          <div className="nav-right">
            {/* 🟢 Notification (always visible if logged in) */}
            {user && (
              <div className="notif-wrapper">
                <UnifiedNotifications user={user} />
              </div>
            )}

            {/* 🟢 Profile */}
            {user ? (
              <div
                className="profile-avatar-circle"
                onClick={() => setShowProfile(true)}
              >
                {profileData?.photoURL ? (
                  <img src={profileData.photoURL} alt="Profile" />
                ) : (
                  <span>{getInitial()}</span>
                )}
              </div>
            ) : (
              <button className="login-btn" onClick={() => setShowModal(true)}>
                Login
              </button>
            )}

            {/* 🟢 Hamburger (mobile only) */}
            <div
              className={`hamburger ${menuOpen ? "active" : ""}`}
              onClick={() => {
                setMenuOpen(!menuOpen);
                setShowDropdownMobile(false);
              }}
            >
              <span></span>
              <span></span>
              <span></span>
            </div>
          </div>
        </div>

        {/* === Mobile Dropdown === */}
        <div className={`nav-links-mobile ${menuOpen ? "open" : ""}`}>
          <button onClick={() => scrollToSection("hero")} className="nav-link">
            Home
          </button>

          <div className="mobile-dropdown">
            <button
              className="nav-link dropdown-btn"
              onClick={() => setShowDropdownMobile((prev) => !prev)}
            >
              Events{" "}
              <i
                className={`fas fa-chevron-down ${
                  showDropdownMobile ? "rotate" : ""
                }`}
              ></i>
            </button>

            {showDropdownMobile && (
              <div className="mobile-dropdown-content">
                <button
                  className="dropdown-item"
                  onClick={() => scrollToSection("events")}
                >
                  All Events
                </button>
                <Link
                  to="/participated-events"
                  className="dropdown-item"
                  onClick={() => setMenuOpen(false)}
                >
                  Participated Events
                </Link>
                <Link
                  to="/created-events"
                  className="dropdown-item"
                  onClick={() => setMenuOpen(false)}
                >
                  Created Events
                </Link>
              </div>
            )}
          </div>
        </div>
      </nav>

      {/* === Modals === */}
      {showModal && <AuthModal onClose={() => setShowModal(false)} />}
      {showProfile && <ProfileModal onClose={() => setShowProfile(false)} />}
    </>
  );
}
