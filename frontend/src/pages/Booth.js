import { useState, useEffect } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import "@/App.css";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const Booth = () => {
  const [confession, setConfession] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const navigate = useNavigate();

  // Spotlight effect
  useEffect(() => {
    const handleMouseMove = (e) => {
      const spotlight = document.querySelector(".spotlight");
      if (spotlight) {
        spotlight.style.background = `radial-gradient(circle 400px at ${e.clientX}px ${e.clientY}px, rgba(0, 255, 255, 0.15), transparent)`;
      }
    };

    document.addEventListener("mousemove", handleMouseMove);
    return () => document.removeEventListener("mousemove", handleMouseMove);
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!confession.trim()) return;

    setIsSubmitting(true);
    try {
      await axios.post(`${API}/confessions`, { text: confession });
      setConfession("");
      setShowSuccess(true);
      setTimeout(() => setShowSuccess(false), 3000);
    } catch (error) {
      console.error("Error submitting confession:", error);
      alert("Failed to submit confession. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="page-container">
      <div className="spotlight"></div>
      <div className="content-wrapper">
        <div className="content-column">
          <h1 className="main-title">The Confession Booth</h1>
          <p className="subtitle">
            Your secret is safe. Your submission is 100% anonymous.
          </p>

          <form onSubmit={handleSubmit} className="confession-form">
            <textarea
              value={confession}
              onChange={(e) => setConfession(e.target.value)}
              placeholder="Share your secret..."
              className="confession-textarea"
              rows="8"
              disabled={isSubmitting}
            />
            <button
              type="submit"
              className="submit-button"
              disabled={isSubmitting || !confession.trim()}
            >
              {isSubmitting ? "Sending..." : "Submit"}
            </button>
          </form>

          {showSuccess && (
            <div className="success-message">
              Your confession has been released into the void.
            </div>
          )}

          <button
            onClick={() => navigate("/wall")}
            className="link-button"
          >
            View The Wall →
          </button>
        </div>
      </div>
    </div>
  );
};

export default Booth;
