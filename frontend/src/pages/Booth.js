import { useState, useRef } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import "@/App.css";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const Booth = () => {
  const [confession, setConfession] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState(""); // 1. ADD: Error State
  const navigate = useNavigate();
  const textareaRef = useRef(null);
  const MAX_CHARS = 200;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!confession.trim() || confession.length > MAX_CHARS) return;

    setIsSubmitting(true);
    setErrorMessage(""); // Clear previous error

    try {
      await axios.post(`${API}/confessions`, { text: confession.trim() });
      setConfession("");
      setShowSuccess(true);
      setTimeout(() => setShowSuccess(false), 3000);

      // Refocus textarea after submission
      setTimeout(() => {
        if (textareaRef.current) {
          textareaRef.current.focus();
        }
      }, 100);
    } catch (error) {
      // 2. MODIFIED: Error Handling
      console.error("Error submitting confession:", error);
      if (error.response && error.response.status === 400) {
        // Capture the 'detail' message sent by FastAPI's HTTPException
        setErrorMessage(error.response.data.detail);
      } else {
        setErrorMessage("An unknown error occurred. Try again later.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleChange = (e) => {
    const text = e.target.value;
    if (text.length <= MAX_CHARS) {
      setConfession(text);
    }
    setErrorMessage(""); // Clear error message when user starts typing
  };

  const handleKeyDown = (e) => {
    // Submit on Enter (without Shift)
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (confession.trim() && confession.length <= MAX_CHARS && !isSubmitting) {
        handleSubmit(e);
      }
    }
    // Allow Shift+Enter for new lines (default behavior)
  };

  return (
    <div className="void-landing">
      <div className="void-landing-content">
        <h1 className="void-landing-title">THE VOID.</h1>

        <form onSubmit={handleSubmit} className="void-landing-form">
          <div className="void-textarea-wrapper">
            <textarea
              ref={textareaRef}
              value={confession}
              onChange={handleChange}
              onKeyDown={handleKeyDown}
              placeholder="Type your hot take, random thought, or unpopular opinion..."
              className="void-landing-textarea"
              disabled={isSubmitting}
              maxLength={MAX_CHARS}
            />
            <button
              type="submit"
              className="void-arrow-button"
              disabled={isSubmitting || !confession.trim()}
              title="Release"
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
          {/* 3. ADD: Conditional Error Message Display */}
          {errorMessage && (
            <div className="void-landing-success" style={{ color: '#FF4444', fontSize: '0.8rem', marginTop: '10px' }}>
              {errorMessage}
            </div>
          )}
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
          Thought Board
        </a>
      </div>
    </div>
  );
};

export default Booth;
