import { useState } from "react";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
  GoogleAuthProvider,
  signInWithPopup,
} from "firebase/auth";
import { auth } from "../firebase/firebaseConfig";

export default function AuthModal({ onClose }) {
  const [activeTab, setActiveTab] = useState("login");
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    teamName: "",
  });
  const [error, setError] = useState("");

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleGoogleLogin = async () => {
    try {
      const provider = new GoogleAuthProvider();
      await signInWithPopup(auth, provider);
      onClose();
    } catch (err) {
  let msg = "Something went wrong. Please try again.";

  switch (err.code) {
    case "auth/invalid-email":
      msg = "Invalid email address.";
      break;
    case "auth/user-disabled":
      msg = "This account has been disabled.";
      break;
    case "auth/user-not-found":
      msg = "No account found with this email.";
      break;
    case "auth/wrong-password":
      msg = "Incorrect password. Please try again.";
      break;
    case "auth/email-already-in-use":
      msg = "This email is already registered.";
      break;
    case "auth/weak-password":
      msg = "Password must be at least 6 characters.";
      break;
    case "auth/invalid-credential":
      msg = "Invalid credentials. Please check your email and password.";
      break;
    default:
      msg = "Login failed. Please check your details.";
  }

  setError(msg);
}

  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    try {
      if (activeTab === "register") {
        const userCred = await createUserWithEmailAndPassword(
          auth,
          formData.email,
          formData.password
        );

        await updateProfile(userCred.user, {
          displayName: formData.name || "User",
        });

        onClose();
      } else {
        await signInWithEmailAndPassword(
          auth,
          formData.email,
          formData.password
        );
        onClose();
      }
    } catch (err) {
  let msg = "Something went wrong. Please try again.";

  switch (err.code) {
    case "auth/invalid-email":
      msg = "Invalid email address.";
      break;
    case "auth/user-disabled":
      msg = "This account has been disabled.";
      break;
    case "auth/user-not-found":
      msg = "No account found with this email.";
      break;
    case "auth/wrong-password":
      msg = "Incorrect password. Please try again.";
      break;
    case "auth/email-already-in-use":
      msg = "This email is already registered.";
      break;
    case "auth/weak-password":
      msg = "Password must be at least 6 characters.";
      break;
    case "auth/invalid-credential":
      msg = "Invalid credentials. Please check your email and password.";
      break;
    default:
      msg = "Login failed. Please check your details.";
  }

  setError(msg);
}

  };

  return (
    <div className="modal-overlay">
      <div className="auth-modal">
        <div className="modal-header">
          <div className="tabs">
            <button
              className={activeTab === "login" ? "active" : ""}
              onClick={() => setActiveTab("login")}
            >
              Login
            </button>
            <button
              className={activeTab === "register" ? "active" : ""}
              onClick={() => setActiveTab("register")}
            >
              Register
            </button>
          </div>
          <button className="close-btn" onClick={onClose}>
            &times;
          </button>
        </div>

        <form onSubmit={handleSubmit} className="auth-form">
          {activeTab === "register" && (
            <>
              <input
                type="text"
                name="name"
                placeholder="Full Name"
                value={formData.name}
                onChange={handleChange}
                required
              />
            </>
          )}

          <input
            type="email"
            name="email"
            placeholder="Email"
            value={formData.email}
            onChange={handleChange}
            required
          />

          <input
            type="password"
            name="password"
            placeholder="Password"
            value={formData.password}
            onChange={handleChange}
            required
          />

          {activeTab === "register" && (
            <input
              type="text"
              name="teamName"
              placeholder="Team Name"
              value={formData.teamName}
              onChange={handleChange}
              required
            />
          )}

          {error && <p className="error-text">{error}</p>}

          <button type="submit" className="btn btn-primary">
            {activeTab === "login" ? "Login" : "Register"}
          </button>

          <div className="divider">or</div>

          <button
            type="button"
            className="btn google-btn"
            onClick={handleGoogleLogin}
          >
            <img
              src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg"
              alt="Google logo"
              className="google-logo"
            />
            Continue with Google
          </button>
        </form>
      </div>
    </div>
  );
}
