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

  // Enhanced overlap detection with better spacing
  const checkOverlap = (pos1, pos2, confessionWidth = 300, confessionHeight = 140) => {
    const isMobile = window.innerWidth < 768;
    const width = isMobile ? 220 : confessionWidth;
    const height = isMobile ? 110 : confessionHeight;
    
    // Convert percentage to pixels
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    
    const x1 = (parseFloat(pos1.left) / 100) * viewportWidth;
    const y1 = (parseFloat(pos1.top) / 100) * viewportHeight;
    const x2 = (parseFloat(pos2.left) / 100) * viewportWidth;
    const y2 = (parseFloat(pos2.top) / 100) * viewportHeight;
    
    // Increased padding for much better spacing - prevents any overlap
    const padding = isMobile ? 60 : 100;
    
    return !(
      x1 + width + padding < x2 ||
      x2 + width + padding < x1 ||
      y1 + height + padding < y2 ||
      y2 + height + padding < y1
    );
  };

  // Get random position that doesn't overlap with existing confessions
  const getRandomPosition = (existingPositions = []) => {
    const isMobile = window.innerWidth < 768;
    let attempts = 0;
    const maxAttempts = 100; // Increased attempts
    
    while (attempts < maxAttempts) {
      let position;
      
      if (isMobile) {
        position = {
          top: `${Math.random() * 60 + 15}%`,
          left: `${Math.random() * 50 + 10}%`,
        };
      } else {
        // Wider distribution area
        position = {
          top: `${Math.random() * 65 + 15}%`,
          left: `${Math.random() * 75 + 12}%`,
        };
      }
      
      // Check if this position overlaps with any existing positions
      const hasOverlap = existingPositions.some(existingPos => 
        checkOverlap(position, existingPos)
      );
      
      if (!hasOverlap) {
        return position;
      }
      
      attempts++;
    }
    
    // If we couldn't find a non-overlapping position, use a grid-based fallback
    const gridIndex = existingPositions.length;
    const cols = isMobile ? 2 : 4;
    const rows = Math.floor(gridIndex / cols);
    const col = gridIndex % cols;
    
    if (isMobile) {
      return {
        top: `${20 + (rows * 25)}%`,
        left: `${15 + (col * 40)}%`,
      };
    }
    
    return {
      top: `${20 + (rows * 20)}%`,
      left: `${15 + (col * 22)}%`,
    };
  };

  // Initial fetch
  useEffect(() => {
    const fetchConfessions = async () => {
      try {
        const response = await axios.get(`${API}/confessions`);
        const positions = [];
        
        const newConfessions = response.data.map((confession, index) => {
          const position = getRandomPosition(positions);
          positions.push(position);
          
          return {
            ...confession,
            position,
            delay: index * 150,
            isNew: false,
          };
        });
        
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
          setConfessions(prev => {
            const existingPositions = prev.map(c => c.position);
            
            const confessionsToAdd = newOnes.map((confession) => {
              const finalPos = getRandomPosition(existingPositions);
              existingPositions.push(finalPos);
              
              return {
                ...confession,
                position: finalPos,
                startPosition: { top: "110vh", left: finalPos.left },
                delay: 0,
                isNew: true,
              };
            });

            confessionsToAdd.forEach(c => loadedIdsRef.current.add(c.id));
            return [...prev, ...confessionsToAdd];
          });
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
