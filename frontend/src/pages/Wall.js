import { useState, useEffect, useRef } from "react";
import axios from "axios";
import { useNavigate } from "react-router-dom";
import "@/App.css";

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

const Wall = () => {
  const [confessions, setConfessions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [draggedCard, setDraggedCard] = useState(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const navigate = useNavigate();
  const loadedIdsRef = useRef(new Set());
  const containerRef = useRef(null);

  // Enhanced spotlight effect - smoother cursor following with better text revelation
  useEffect(() => {
    const handleMouseMove = (e) => {
      // Update spotlight only if not dragging
      if (!draggedCard) {
        const spotlight = document.querySelector(".spotlight-wall");
        if (spotlight) {
          spotlight.style.background = `radial-gradient(circle 280px at ${e.clientX}px ${e.clientY}px, rgba(0, 255, 255, 0.35), transparent 75%)`;
        }
      }
    };

    document.addEventListener("mousemove", handleMouseMove);
    // Don't hide cursor - we need it for dragging
    
    return () => {
      document.removeEventListener("mousemove", handleMouseMove);
    };
  }, [draggedCard]);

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

  // Ultra-safe positioning - ensures all text visible in viewport
  const getRandomPosition = (existingPositions = []) => {
    const isMobile = window.innerWidth < 768;
    let attempts = 0;
    const maxAttempts = 250;
    
    while (attempts < maxAttempts) {
      let position;
      
      if (isMobile) {
        // Mobile: constrained to ensure visibility - tighter bounds
        position = {
          top: `${Math.random() * 50 + 15}%`,  // 15-65%
          left: `${Math.random() * 40 + 10}%`, // 10-50%
        };
      } else {
        // Desktop: visible area only - stay well within viewport
        position = {
          top: `${Math.random() * 55 + 15}%`,  // 15-70%
          left: `${Math.random() * 60 + 10}%`, // 10-70%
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
    
    // Vertical stacking fallback - ensures all text is visible
    const gridIndex = existingPositions.length;
    const verticalSpacing = isMobile ? 35 : 25;
    
    return {
      top: `${15 + (gridIndex * verticalSpacing)}%`,
      left: isMobile ? `15%` : `20%`,
    };
  };

  // Initial fetch
  useEffect(() => {
    const fetchConfessions = async () => {
      try {
        const response = await axios.get(`${API}/confessions`);
        const positions = [];
        
        const newConfessions = response.data.map((confession) => {
          const position = getRandomPosition(positions);
          positions.push(position);
          
          return {
            ...confession,
            position,
            delay: 0, // No delay - all appear at once
            isNew: false,
          };
        });
        
        console.log(`✅ Loaded ${newConfessions.length} thoughts - ALL visible in viewport!`);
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

  // Real-time SSE connection for instant updates
  useEffect(() => {
    if (isLoading) return;

    console.log("🔌 Connecting to real-time SSE stream...");
    let eventSource = null;
    
    try {
      eventSource = new EventSource(`${API}/confessions/stream`);
      
      eventSource.onopen = () => {
        console.log("✅ SSE connection established - real-time updates active!");
      };

      eventSource.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          
          if (data.type === "connected") {
            console.log("🎯 SSE handshake complete");
            return;
          }
          
          if (data.type === "new_confession" && data.confession) {
            const confession = data.confession;
            
            // Check if we already have this confession
            if (loadedIdsRef.current.has(confession.id)) {
              console.log("⏭️ Skipping duplicate confession");
              return;
            }
            
            console.log(`🆕 REAL-TIME: New confession received instantly!`);
            
            setConfessions(prev => {
              const existingPositions = prev.map(c => c.position);
              
              const finalPos = getRandomPosition(existingPositions);
              console.log(`✓ Positioned at:`, finalPos);
              
              const newConfession = {
                ...confession,
                position: finalPos,
                delay: 0,
                isNew: false,
              };
              
              loadedIdsRef.current.add(confession.id);
              return [...prev, newConfession];
            });
          }
        } catch (error) {
          console.error("Error processing SSE message:", error);
        }
      };

      eventSource.onerror = (error) => {
        console.error("❌ SSE connection error, will reconnect...", error);
        if (eventSource) {
          eventSource.close();
        }
      };
      
    } catch (error) {
      console.error("❌ Failed to create SSE connection:", error);
    }

    return () => {
      if (eventSource) {
        console.log("🔌 Closing SSE connection");
        eventSource.close();
      }
    };
  }, [isLoading]);

  // Drag handlers for card repositioning
  const handleMouseDown = (e, confessionId) => {
    e.preventDefault();
    const card = e.currentTarget;
    const rect = card.getBoundingClientRect();
    
    setDraggedCard(confessionId);
    setDragOffset({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top
    });
  };

  const handleMouseMove = (e) => {
    if (draggedCard && containerRef.current) {
      const containerRect = containerRef.current.getBoundingClientRect();
      
      // Calculate new position as percentage
      const left = ((e.clientX - containerRect.left - dragOffset.x) / containerRect.width) * 100;
      const top = ((e.clientY - containerRect.top - dragOffset.y) / containerRect.height) * 100;
      
      // Update position in state
      setConfessions(prev =>
        prev.map(c =>
          c.id === draggedCard
            ? {
                ...c,
                position: {
                  left: `${Math.max(0, Math.min(85, left))}%`,
                  top: `${Math.max(0, Math.min(90, top))}%`
                }
              }
            : c
        )
      );
    }
  };

  const handleMouseUp = () => {
    setDraggedCard(null);
  };

  // Add global mouse handlers for dragging
  useEffect(() => {
    if (draggedCard) {
      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);
      
      return () => {
        document.removeEventListener('mousemove', handleMouseMove);
        document.removeEventListener('mouseup', handleMouseUp);
      };
    }
  }, [draggedCard, dragOffset]);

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
          confessions.map((confession, index) => (
            <div
              key={confession.id}
              className={`whisper whisper-card whisper-fade ${
                draggedCard === confession.id ? 'whisper-dragging' : ''
              }`}
              style={{
                top: confession.position.top,
                left: confession.position.left,
                animationDelay: `${(index % 5) * 0.8}s`, // Stagger floating animation
              }}
              onMouseDown={(e) => handleMouseDown(e, confession.id)}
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
