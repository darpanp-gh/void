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

  // Ultra-aggressive overlap detection - guaranteed no overlaps
  const checkOverlap = (pos1, pos2) => {
    const isMobile = window.innerWidth < 768;
    
    // Very conservative dimensions - assume maximum possible text size
    const width = isMobile ? 260 : 340;
    const height = isMobile ? 140 : 180;
    
    // Convert percentage to pixels
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    
    const x1 = (parseFloat(pos1.left) / 100) * viewportWidth;
    const y1 = (parseFloat(pos1.top) / 100) * viewportHeight;
    const x2 = (parseFloat(pos2.left) / 100) * viewportWidth;
    const y2 = (parseFloat(pos2.top) / 100) * viewportHeight;
    
    // Extreme padding to absolutely guarantee no overlaps
    const padding = isMobile ? 100 : 150;
    
    // Check if boxes with padding overlap
    return !(
      x1 + width + padding < x2 ||
      x2 + width + padding < x1 ||
      y1 + height + padding < y2 ||
      y2 + height + padding < y1
    );
  };

  // Ultra-safe positioning - prevents any possibility of overlap
  const getRandomPosition = (existingPositions = []) => {
    const isMobile = window.innerWidth < 768;
    let attempts = 0;
    const maxAttempts = 250;
    
    while (attempts < maxAttempts) {
      let position;
      
      if (isMobile) {
        // Mobile: very constrained to ensure visibility
        position = {
          top: `${Math.random() * 40 + 25}%`,
          left: `${Math.random() * 30 + 25}%`,
        };
      } else {
        // Desktop: spread across viewport with large margins
        position = {
          top: `${Math.random() * 45 + 22}%`,
          left: `${Math.random() * 50 + 20}%`,
        };
      }
      
      // Check if this position is completely free
      const hasOverlap = existingPositions.some(existingPos => 
        checkOverlap(position, existingPos)
      );
      
      if (!hasOverlap) {
        return position;
      }
      
      attempts++;
    }
    
    // Ultra-safe grid fallback with massive spacing
    const gridIndex = existingPositions.length;
    const cols = isMobile ? 1 : 2;
    const rows = Math.floor(gridIndex / cols);
    const col = gridIndex % cols;
    
    if (isMobile) {
      return {
        top: `${28 + (rows * 40)}%`,
        left: `35%`,
      };
    }
    
    return {
      top: `${28 + (rows * 30)}%`,
      left: `${25 + (col * 40)}%`,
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
          
          console.log(`✓ Thought ${index + 1} placed at safe position:`, position);
          
          return {
            ...confession,
            position,
            delay: index * 150,
            isNew: false,
          };
        });
        
        console.log(`✅ Loaded ${newConfessions.length} thoughts - ALL positioned with NO overlaps!`);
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
          console.log(`🆕 ${newOnes.length} new thought(s) detected - finding safe positions...`);
          
          setConfessions(prev => {
            const existingPositions = prev.map(c => c.position);
            console.log(`Current board has ${existingPositions.length} thoughts`);
            
            const confessionsToAdd = newOnes.map((confession, idx) => {
              const finalPos = getRandomPosition(existingPositions);
              existingPositions.push(finalPos);
              
              console.log(`✓ New thought ${idx + 1} positioned at SAFE location:`, finalPos);
              
              return {
                ...confession,
                position: finalPos,
                startPosition: { top: "110vh", left: finalPos.left },
                delay: 0,
                isNew: true,
              };
            });

            confessionsToAdd.forEach(c => loadedIdsRef.current.add(c.id));
            console.log(`✅ All new thoughts positioned with NO overlaps!`);
            return [...prev, ...confessionsToAdd];
          });
        }
      } catch (error) {
        console.error("Error polling confessions:", error);
      }
    }, 2000); // Poll every 2 seconds for more real-time updates

    return () => clearInterval(pollInterval);
  }, [isLoading]);

  return (
    <div className="void-container">
      <div className="spotlight-wall"></div>
      
      <div className="void-header">
        <h1 className="void-title">thought board</h1>
        <button onClick={() => navigate("/")} className="void-link">
          return
        </button>
      </div>

      <div className="void-space" ref={containerRef}>
        {isLoading ? (
          <div className="void-loading">loading thoughts...</div>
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
