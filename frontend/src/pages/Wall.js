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

  // Spotlight effect removed - cards now highlight on hover instead
  useEffect(() => {
    // No spotlight needed anymore
  }, []);

  // Minimal overlap detection with tighter spacing
  const checkOverlap = (pos1, pos2) => {
    const isMobile = window.innerWidth < 768;
    
    // Smaller dimensions for tighter packing
    const width = isMobile ? 200 : 280;
    const height = isMobile ? 80 : 100;
    
    // Convert percentage to pixels
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    
    const x1 = (parseFloat(pos1.left) / 100) * viewportWidth;
    const y1 = (parseFloat(pos1.top) / 100) * viewportHeight;
    const x2 = (parseFloat(pos2.left) / 100) * viewportWidth;
    const y2 = (parseFloat(pos2.top) / 100) * viewportHeight;
    
    // Minimal padding for closer cards
    const padding = isMobile ? 30 : 40;
    
    // Check if boxes with padding overlap
    return !(
      x1 + width + padding < x2 ||
      x2 + width + padding < x1 ||
      y1 + height + padding < y2 ||
      y2 + height + padding < y1
    );
  };

  // Truly random positioning across entire viewport (avoiding header at top and badge at bottom-right)
  const getRandomPosition = (existingPositions = []) => {
    const isMobile = window.innerWidth < 768;
    let attempts = 0;
    const maxAttempts = 150;
    
    while (attempts < maxAttempts) {
      let position;
      
      if (isMobile) {
        // Mobile: more random, avoiding header at top
        position = {
          top: `${Math.random() * 73 + 12}%`,  // 12-85% - avoid header and allow bottom
          left: `${Math.random() * 60 + 5}%`,  // 5-65% - avoid right edge and badge
        };
      } else {
        // Desktop: truly random, avoiding header at top and badge at bottom-right
        position = {
          top: `${Math.random() * 73 + 12}%`,  // 12-85% - avoid header at top
          left: `${Math.random() * 80 + 5}%`,  // 5-85% - avoid badge at bottom-right
        };
      }
      
      // Check if this position is free
      const hasOverlap = existingPositions.some(existingPos => 
        checkOverlap(position, existingPos)
      );
      
      if (!hasOverlap) {
        return position;
      }
      
      attempts++;
    }
    
    // Random fallback - still scatter them, not in grid (avoid header)
    const randomOffset = Math.random() * 20;
    return {
      top: `${Math.random() * 60 + 15 + randomOffset}%`,  // Start at 15% to avoid header
      left: `${Math.random() * 70 + 5 + randomOffset}%`,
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
            isNew: false,
            isInitial: true, // Mark initial load cards
          };
        });
        
        console.log(`✅ Loaded ${newConfessions.length} thought cards - Ready to float and drag!`);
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
            
            console.log(`🆕 REAL-TIME: New thought card received instantly!`);
            
            setConfessions(prev => {
              const existingPositions = prev.map(c => c.position);
              
              const finalPos = getRandomPosition(existingPositions);
              console.log(`✓ Positioned at:`, finalPos);
              
              const newConfession = {
                ...confession,
                position: finalPos,
                isNew: true, // Mark as new for highlight effect
                isInitial: false,
              };
              
              loadedIdsRef.current.add(confession.id);
              
              // Remove highlight after 0.3 seconds (matches CSS animation duration and hover transition)
              setTimeout(() => {
                setConfessions(current => 
                  current.map(c => 
                    c.id === confession.id ? { ...c, isNew: false } : c
                  )
                );
              }, 300);
              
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

  // Drag handlers - ultra-smooth position updates (no transforms, no scale)
  const handleDragStart = (e, confessionId) => {
    e.preventDefault();
    e.stopPropagation();
    
    const card = e.currentTarget;
    const rect = card.getBoundingClientRect();
    const containerRect = containerRef.current.getBoundingClientRect();
    
    // Support both mouse and touch
    const clientX = e.type.includes('touch') ? e.touches[0].clientX : e.clientX;
    const clientY = e.type.includes('touch') ? e.touches[0].clientY : e.clientY;
    
    setDraggedCard(confessionId);
    setDragOffset({
      x: clientX - rect.left,
      y: clientY - rect.top,
      containerLeft: containerRect.left,
      containerTop: containerRect.top,
      containerWidth: containerRect.width,
      containerHeight: containerRect.height
    });
  };

  const handleDragMove = (e) => {
    if (!draggedCard) return;
    
    e.preventDefault();
    
    // Support both mouse and touch
    const clientX = e.type.includes('touch') ? e.touches[0].clientX : e.clientX;
    const clientY = e.type.includes('touch') ? e.touches[0].clientY : e.clientY;
    
    // Use requestAnimationFrame for smooth 60fps updates
    requestAnimationFrame(() => {
      // Calculate new position as percentage directly
      const left = ((clientX - dragOffset.containerLeft - dragOffset.x) / dragOffset.containerWidth) * 100;
      const top = ((clientY - dragOffset.containerTop - dragOffset.y) / dragOffset.containerHeight) * 100;
      
      // Update position directly via style (no React state during drag)
      // Allow dragging closer to bottom (92%) and slightly less to right (85%)
      const draggedElement = document.querySelector(`[data-confession-id="${draggedCard}"]`);
      if (draggedElement) {
        draggedElement.style.left = `${Math.max(0, Math.min(85, left))}%`;
        draggedElement.style.top = `${Math.max(0, Math.min(92, top))}%`;
      }
    });
  };

  const handleDragEnd = (e) => {
    if (!draggedCard) return;
    
    // Support both mouse and touch
    const clientX = e.type.includes('touch') ? e.changedTouches[0].clientX : e.clientX;
    const clientY = e.type.includes('touch') ? e.changedTouches[0].clientY : e.clientY;
    
    // Calculate final position
    const left = ((clientX - dragOffset.containerLeft - dragOffset.x) / dragOffset.containerWidth) * 100;
    const top = ((clientY - dragOffset.containerTop - dragOffset.y) / dragOffset.containerHeight) * 100;
    
    // Update React state with final position (allow near bottom, avoid right edge)
    setConfessions(prev =>
      prev.map(c =>
        c.id === draggedCard
          ? {
              ...c,
              position: {
                left: `${Math.max(0, Math.min(85, left))}%`,
                top: `${Math.max(0, Math.min(92, top))}%`
              }
            }
          : c
      )
    );
    
    setDraggedCard(null);
  };

  // Add global mouse and touch handlers for dragging
  useEffect(() => {
    if (draggedCard) {
      // Mouse events
      document.addEventListener('mousemove', handleDragMove, { passive: false });
      document.addEventListener('mouseup', handleDragEnd);
      
      // Touch events
      document.addEventListener('touchmove', handleDragMove, { passive: false });
      document.addEventListener('touchend', handleDragEnd);
      
      return () => {
        document.removeEventListener('mousemove', handleDragMove);
        document.removeEventListener('mouseup', handleDragEnd);
        document.removeEventListener('touchmove', handleDragMove);
        document.removeEventListener('touchend', handleDragEnd);
      };
    }
  }, [draggedCard, dragOffset]);

  return (
    <div className="void-container">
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
              data-confession-id={confession.id}
              className={`whisper whisper-card ${
                confession.isInitial ? 'whisper-fade' : ''
              } ${
                confession.isNew ? 'whisper-new-highlight' : ''
              } ${
                draggedCard === confession.id ? 'whisper-dragging' : ''
              }`}
              style={{
                top: confession.position.top,
                left: confession.position.left,
              }}
              onMouseDown={(e) => handleDragStart(e, confession.id)}
              onTouchStart={(e) => handleDragStart(e, confession.id)}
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
