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

  // Spotlight effect - more subtle
  useEffect(() => {
    const handleMouseMove = (e) => {
      const spotlight = document.querySelector(".spotlight");
      if (spotlight) {
        spotlight.style.background = `radial-gradient(circle 300px at ${e.clientX}px ${e.clientY}px, rgba(20, 20, 20, 0.3), transparent)`;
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
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="page-container">
      <div className="spotlight"></div>
      <div className="content-wrapper">
        <div className="content-column">
          <h1 className="main-title">Confess</h1>
          <p className="subtitle">
            anonymous. permanent. irreversible.
          </p>

          <form onSubmit={handleSubmit} className="confession-form">
            <div className="textarea-wrapper">
              <textarea
                value={confession}
                onChange={(e) => setConfession(e.target.value)}
                placeholder="type here..."
                className="confession-textarea"
                disabled={isSubmitting}
              />
              <button
                type="submit"
                className="submit-button"
                disabled={isSubmitting || !confession.trim()}
                title="Submit"
              >
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <line x1="5" y1="12" x2="19" y2="12"></line>
                  <polyline points="12 5 19 12 12 19"></polyline>
                </svg>
              </button>
            </div>
          </form>

          {showSuccess && (
            <div className="success-message">
              released into the void
            </div>
          )}

          <button
            onClick={() => navigate("/wall")}
            className="link-button"
          >
            view wall
          </button>
        </div>
      </div>
    </div>
  );
};

export default Booth;
