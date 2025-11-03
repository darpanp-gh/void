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

  // Enhanced spotlight effect - smoother cursor following with better text revelation
  useEffect(() => {
    const handleMouseMove = (e) => {
      const spotlight = document.querySelector(".spotlight-wall");
      if (spotlight) {
        spotlight.style.background = `radial-gradient(circle 280px at ${e.clientX}px ${e.clientY}px, rgba(0, 255, 255, 0.35), transparent 75%)`;
      }
    };

    document.addEventListener("mousemove", handleMouseMove);
    document.body.style.cursor = "none";
    
    return () => {
      document.removeEventListener("mousemove", handleMouseMove);
      document.body.style.cursor = "auto";
    };
  }, []);

  // Robust overlap detection with generous spacing
  const checkOverlap = (pos1, pos2) => {
    const isMobile = window.innerWidth < 768;
    
    // Conservative dimensions to ensure no overlap
    const width = isMobile ? 240 : 320;
    const height = isMobile ? 120 : 150;
    
    // Convert percentage to pixels
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    
    const x1 = (parseFloat(pos1.left) / 100) * viewportWidth;
    const y1 = (parseFloat(pos1.top) / 100) * viewportHeight;
    const x2 = (parseFloat(pos2.left) / 100) * viewportWidth;
    const y2 = (parseFloat(pos2.top) / 100) * viewportHeight;
    
    // Very generous padding to guarantee no overlaps
    const padding = isMobile ? 80 : 120;
    
    // Check if boxes with padding overlap
    return !(
      x1 + width + padding < x2 ||
      x2 + width + padding < x1 ||
      y1 + height + padding < y2 ||
      y2 + height + padding < y1
    );
  };

  // Enhanced position generation to prevent overlaps and keep thoughts within viewport
  const getRandomPosition = (existingPositions = []) => {
    const isMobile = window.innerWidth < 768;
    let attempts = 0;
    const maxAttempts = 150; // More attempts to find non-overlapping position
    
    while (attempts < maxAttempts) {
      let position;
      
      if (isMobile) {
        // Mobile: tighter constraints to prevent overflow
        position = {
          top: `${Math.random() * 50 + 20}%`,
          left: `${Math.random() * 40 + 15}%`,
        };
      } else {
        // Desktop: well-distributed across viewport with safe margins
        position = {
          top: `${Math.random() * 55 + 18}%`,
          left: `${Math.random() * 65 + 15}%`,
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
    
    // Enhanced grid-based fallback with better spacing
    const gridIndex = existingPositions.length;
    const cols = isMobile ? 2 : 5;
    const rows = Math.floor(gridIndex / cols);
    const col = gridIndex % cols;
    
    if (isMobile) {
      return {
        top: `${22 + (rows * 28)}%`,
        left: `${18 + (col * 42)}%`,
      };
    }
    
    return {
      top: `${22 + (rows * 22)}%`,
      left: `${18 + (col * 18)}%`,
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
        <h1 className="void-title">thought board</h1>
        <button onClick={() => navigate("/")} className="void-link">
          return to booth
        </button>
      </div>

      <div className="void-space" ref={containerRef}>
        {isLoading ? (
          <div className="void-loading">loading thoughts...</div>
        ) : confessions.length === 0 ? (
          <div className="void-empty">the board awaits your thoughts</div>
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
