import { useState, useEffect, useRef } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import "@/App.css";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const Wall = () => {
  const [confessions, setConfessions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const navigate = useNavigate();
  const loadedIdsRef = useRef(new Set());
  const containerRef = useRef(null);

  // Spotlight effect - hide cursor and follow with glow
  useEffect(() => {
    const handleMouseMove = (e) => {
      const spotlight = document.querySelector(".spotlight-wall");
      if (spotlight) {
        spotlight.style.background = `radial-gradient(circle 250px at ${e.clientX}px ${e.clientY}px, rgba(0, 255, 255, 0.4), transparent 70%)`;
      }
    };

    document.addEventListener("mousemove", handleMouseMove);
    document.body.style.cursor = "none";
    
    return () => {
      document.removeEventListener("mousemove", handleMouseMove);
      document.body.style.cursor = "auto";
    };
  }, []);

  // Get random position that doesn't overlap too much
  const getRandomPosition = () => {
    const isMobile = window.innerWidth < 768;
    
    if (isMobile) {
      return {
        top: `${Math.random() * 70 + 10}%`,
        left: `${Math.random() * 60 + 5}%`,
      };
    }
    
    return {
      top: `${Math.random() * 70 + 15}%`,
      left: `${Math.random() * 80 + 10}%`,
    };
  };

  // Initial fetch
  useEffect(() => {
    const fetchConfessions = async () => {
      try {
        const response = await axios.get(`${API}/confessions`);
        const newConfessions = response.data.map((confession, index) => ({
          ...confession,
          position: getRandomPosition(),
          delay: index * 150,
          isNew: false,
        }));
        
        newConfessions.forEach(c => loadedIdsRef.current.add(c.id));
        setConfessions(newConfessions);
      } catch (error) {
        console.error("Error fetching confessions:", error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchConfessions();
  }, []);

  // Poll for new confessions every 4 seconds
  useEffect(() => {
    if (isLoading) return;

    const pollInterval = setInterval(async () => {
      try {
        const response = await axios.get(`${API}/confessions`);
        const fetchedConfessions = response.data;
        
        // Find new confessions
        const newOnes = fetchedConfessions.filter(
          (confession) => !loadedIdsRef.current.has(confession.id)
        );

        if (newOnes.length > 0) {
          const confessionsToAdd = newOnes.map((confession) => {
            const finalPos = getRandomPosition();
            return {
              ...confession,
              position: finalPos,
              startPosition: { top: "110vh", left: finalPos.left },
              delay: 0,
              isNew: true,
            };
          });

          confessionsToAdd.forEach(c => loadedIdsRef.current.add(c.id));
          setConfessions(prev => [...prev, ...confessionsToAdd]);
        }
      } catch (error) {
        console.error("Error polling confessions:", error);
      }
    }, 4000);

    return () => clearInterval(pollInterval);
  }, [isLoading]);

  return (
    <div className="void-container">
      <div className="spotlight-wall"></div>
      
      <div className="void-header">
        <h1 className="void-title">the wall</h1>
        <button onClick={() => navigate("/")} className="void-link">
          return
        </button>
      </div>

      <div className="void-space" ref={containerRef}>
        {isLoading ? (
          <div className="void-loading">loading whispers...</div>
        ) : confessions.length === 0 ? (
          <div className="void-empty">the void is silent</div>
        ) : (
          confessions.map((confession) => (
            <div
              key={confession.id}
              className={`whisper ${confession.isNew ? "whisper-drift" : "whisper-fade"}`}
              style={{
                top: confession.startPosition?.top || confession.position.top,
                left: confession.position.left,
                animationDelay: `${confession.delay}ms`,
                "--final-top": confession.position.top,
              }}
            >
              {confession.text}
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default Wall;
