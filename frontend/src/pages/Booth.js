import { useState } from "react";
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
    <div className="void-landing">
      <div className="void-landing-content">
        <h1 className="void-landing-title">The Void</h1>

        <form onSubmit={handleSubmit} className="void-landing-form">
          <textarea
            value={confession}
            onChange={(e) => setConfession(e.target.value)}
            placeholder="Type your hot take, random thought, or unpopular opinion..."
            className="void-landing-textarea"
            disabled={isSubmitting}
          />
          
          <button
            type="submit"
            className="void-landing-button"
            disabled={isSubmitting || !confession.trim()}
          >
            {isSubmitting ? "Releasing..." : "Release >"}
          </button>
        </form>

        {showSuccess && (
          <div className="void-landing-success">
            released into the void
          </div>
        )}

        <a
          onClick={() => navigate("/wall")}
          className="void-landing-link"
        >
          See The Echoes
        </a>
      </div>
    </div>
  );
};

export default Booth;
