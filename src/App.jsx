import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import Home from "./pages/Home.jsx";
import CodingScreen from "./pages/CodingScreen.jsx";
import EventDetails from "./pages/EventDetails.jsx";
import ProtectedRoute from "./components/ProtectedRoute.jsx";
import ParticipatedEvents from "./pages/ParticipatedEvents";

export default function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/event/:id" element={<EventDetails />} />
        <Route path="/participated-events" element={<ParticipatedEvents />} />
        <Route
          path="/coding"
          element={
            <ProtectedRoute>
              <CodingScreen />
            </ProtectedRoute>
          }
        />
      </Routes>
    </Router>
  );
}