import { useState, useEffect } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import "@/App.css";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const Wall = () => {
  const [confessions, setConfessions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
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

  // Fetch confessions
  useEffect(() => {
    const fetchConfessions = async () => {
      try {
        const response = await axios.get(`${API}/confessions`);
        setConfessions(response.data);
      } catch (error) {
        console.error("Error fetching confessions:", error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchConfessions();
  }, []);

  return (
    <div className="page-container">
      <div className="spotlight"></div>
      <div className="content-wrapper">
        <div className="content-column">
          <h1 className="main-title">The Wall</h1>
          
          <button
            onClick={() => navigate("/")}
            className="link-button"
          >
            ← Back to Booth
          </button>

          <div className="confessions-container">
            {isLoading ? (
              <p className="loading-text">Loading secrets...</p>
            ) : confessions.length === 0 ? (
              <p className="empty-text">The void is empty. Be the first to confess.</p>
            ) : (
              confessions.map((confession) => (
                <div key={confession.id} className="confession-item">
                  <p className="confession-text">{confession.text}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Wall;
