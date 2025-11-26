import React, { useState, useEffect, useRef, useCallback } from 'react';

const sieveOfEratosthenes = (n) => {
  if (n < 2) return new Set();
  const limit = Math.min(n, 1000000);
  const isPrime = new Array(limit + 1).fill(true);
  isPrime[0] = isPrime[1] = false;
  for (let p = 2; p * p <= limit; p++) {
    if (isPrime[p]) {
      for (let i = p * p; i <= limit; i += p)
        isPrime[i] = false;
    }
  }
  const primes = new Set();
  for (let p = 2; p <= limit; p++) {
    if (isPrime[p]) primes.add(p);
  }
  return primes;
};

// Configuration for each cyclotomic field
const FIELD_CONFIGS = {
  3: {
    name: 'Eisenstein (ℤ[ω], ω³=1)',
    directions: 6,
    lattice: 'hexagonal',
    ramified: 3,
    inertClasses: [2], // p ≡ 2 (mod 3) stays prime
    splitClasses: [1],  // p ≡ 1 (mod 3) splits
    colors: {
      inert: ['#1E90FF', '#00CED1'],
      split: ['#8B0000', '#FF69B4'],
      ramified: '#FFD700'
    }
  },
  4: {
    name: 'Gaussian (ℤ[i], i⁴=1)',
    directions: 4,
    lattice: 'square',
    ramified: 2,
    inertClasses: [3], // p ≡ 3 (mod 4) stays prime
    splitClasses: [1],  // p ≡ 1 (mod 4) splits
    colors: {
      inert: ['#4169E1'],
      split: ['#DC143C'],
      ramified: '#FFD700'
    }
  },
  5: {
    name: 'Quintic (ℤ[ζ₅], ζ₅⁵=1)',
    directions: 5,
    lattice: 'pentagonal',
    ramified: 5,
    inertClasses: [2, 3], // p ≡ 2,3 (mod 5) stays prime
    splitClasses: [1],     // p ≡ 1 (mod 5) splits into 4
    colors: {
      inert: ['#1E90FF', '#00CED1'],
      split: ['#8B0000'],
      ramified: '#FFD700'
    }
  },
  7: {
    name: 'Septic (ℤ[ζ₇], ζ₇⁷=1)',
    directions: 7,
    lattice: 'heptagonal',
    ramified: 7,
    inertClasses: [2, 3, 4, 5, 6], // p ≡ 2,3,4,5,6 (mod 7) stays prime
    splitClasses: [1],              // p ≡ 1 (mod 7) splits into 6
    colors: {
      inert: ['#1E90FF', '#00CED1', '#4169E1', '#6495ED', '#87CEEB'],
      split: ['#8B0000'],
      ramified: '#FFD700'
    }
  },
  11: {
    name: 'Undecic (ℤ[ζ₁₁], ζ₁₁¹¹=1)',
    directions: 11,
    lattice: 'hendecagonal',
    ramified: 11,
    inertClasses: [2, 3, 4, 5, 6, 7, 8, 9, 10],
    splitClasses: [1],
    colors: {
      inert: ['#1E90FF', '#00CED1', '#4169E1', '#6495ED', '#87CEEB', '#4682B4', '#5F9EA0', '#7B68EE', '#6A5ACD', '#483D8B'],
      split: ['#8B0000'],
      ramified: '#FFD700'
    }
  }
};

const CyclotomicSpiral = () => {
  const [fieldOrder, setFieldOrder] = useState(3);
  const [start, setStart] = useState(1);
  const [end, setEnd] = useState(15000);
  const [zoom, setZoom] = useState(1);
  const [dotSize, setDotSize] = useState(2);
  const [showNumbers, setShowNumbers] = useState(false);
  const [onlyInert, setOnlyInert] = useState(false);
  const [onlySplit, setOnlySplit] = useState(false);
  const [selectedNumber, setSelectedNumber] = useState(null);
  const [primesSet, setPrimesSet] = useState(new Set());
  const [isLoading, setIsLoading] = useState(false);
  
  const canvasRef = useRef(null);
  const containerRef = useRef(null);
  const mousePos = useRef({ x: 0, y: 0 });
  const isDragging = useRef(false);
  const offset = useRef({ x: 0, y: 0 });
  const SPACING_FACTOR = 10;

  const config = FIELD_CONFIGS[fieldOrder];

  useEffect(() => {
    setIsLoading(true);
    const timer = setTimeout(() => {
      const newPrimes = sieveOfEratosthenes(end);
      setPrimesSet(newPrimes);
      if (selectedNumber && selectedNumber > end) {
        setSelectedNumber(null);
      }
      setIsLoading(false);
    }, 100);
    return () => clearTimeout(timer);
  }, [end, selectedNumber]);

  const classifyPrime = useCallback((n) => {
    if (!primesSet.has(n)) return { type: 'composite', color: '#AAAAAA' };
    
    if (n === config.ramified) {
      return { type: 'ramified', color: config.colors.ramified, residue: 0 };
    }
    
    const mod = n % fieldOrder;
    
    if (config.inertClasses.includes(mod)) {
      const colorIndex = config.inertClasses.indexOf(mod) % config.colors.inert.length;
      return { 
        type: 'inert', 
        color: config.colors.inert[colorIndex],
        residue: mod
      };
    }
    
    if (config.splitClasses.includes(mod)) {
      const colorIndex = config.splitClasses.indexOf(mod) % config.colors.split.length;
      return { 
        type: 'split', 
        color: config.colors.split[colorIndex],
        residue: mod
      };
    }
    
    return { type: 'composite', color: '#AAAAAA' };
  }, [primesSet, fieldOrder, config]);

  const getCoords = useCallback((N, start) => {
    if (N < start) return { x: 0, y: 0, isValid: false };
    const k = N - start + 1;
    if (k === 1) return { x: 0, y: 0, isValid: true };

    const numDirections = config.directions;
    let x = 0, y = 0;
    let number = 1;
    let steps_to_turn = 1;
    let d = 0;
    let steps_taken = 0;
    
    // Generate direction vectors based on n-fold symmetry
    const angleStep = (2 * Math.PI) / numDirections;
    const directions = [];
    for (let i = 0; i < numDirections; i++) {
      const angle = i * angleStep;
      directions.push({
        dx: Math.cos(angle),
        dy: Math.sin(angle)
      });
    }
    
    while (number < k) {
      const num_steps = steps_to_turn;
      for (let i = 0; i < num_steps && number < k; i++) {
        const dir = directions[d % numDirections];
        x += dir.dx;
        y += dir.dy;
        number++;
      }
      
      if (number === k) break;
      d++;
      steps_taken++;
      if (steps_taken % 2 === 0) {
        steps_to_turn++;
      }
    }

    return { x, y, isValid: true };
  }, [config]);

  const drawSpiral = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    const width = canvas.width;
    const height = canvas.height;
    const halfWidth = width / 2;
    const halfHeight = height / 2;

    ctx.clearRect(0, 0, width, height);
    ctx.save();
    ctx.translate(halfWidth + offset.current.x, halfHeight + offset.current.y);
    ctx.scale(zoom, zoom);

    for (let n = start; n <= end; n++) {
      const { x: coordsX, y: coordsY, isValid } = getCoords(n, start);
      if (!isValid) continue;

      const drawX = coordsX * SPACING_FACTOR;
      const drawY = coordsY * SPACING_FACTOR;
      
      const classification = classifyPrime(n);
      let color = classification.color;
      let radius = dotSize;
      
      const showThisDot = (
        classification.type === 'composite' ||
        (!onlyInert && !onlySplit) ||
        (onlyInert && classification.type === 'inert') ||
        (onlySplit && classification.type === 'split')
      );
      
      if (n === start) {
        color = '#FFD700';
        radius = dotSize + 0.5;
      }

      if (showThisDot || n === start || classification.type === 'ramified') {
        ctx.beginPath();
        ctx.arc(drawX, drawY, radius, 0, 2 * Math.PI);
        ctx.fillStyle = color;
        ctx.fill();
        
        if (n === start) {
          ctx.beginPath();
          ctx.arc(drawX, drawY, radius + 3, 0, 2 * Math.PI);
          ctx.strokeStyle = '#FF4500';
          ctx.lineWidth = 2.5;
          ctx.stroke();
        }

        if (selectedNumber === n) {
          ctx.strokeStyle = '#FF00FF';
          ctx.lineWidth = 2.5;
          ctx.stroke();
        }

        if (showNumbers && zoom > 2) {
          ctx.fillStyle = '#90EE90';
          ctx.font = `${Math.max(5, 6 / zoom)}px Arial`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(n.toString(), drawX, drawY);
        }
      }
    }
    ctx.restore();
  }, [end, zoom, dotSize, showNumbers, onlyInert, onlySplit, selectedNumber, start, config, getCoords, classifyPrime]);

  useEffect(() => {
    drawSpiral();
  }, [drawSpiral, primesSet, start, fieldOrder]);

  const resizeCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (canvas && container) {
      canvas.width = container.clientWidth;
      canvas.height = container.clientHeight;
      drawSpiral();
    }
  }, [drawSpiral]);

  useEffect(() => {
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
    return () => window.removeEventListener('resize', resizeCanvas);
  }, [resizeCanvas]);

  const handleMouseDown = (e) => {
    if (e.button === 0) {
      isDragging.current = true;
      mousePos.current = { x: e.clientX, y: e.clientY };
      e.preventDefault();
    }
  };

  const handleMouseMove = (e) => {
    if (!isDragging.current) return;
    const dx = e.clientX - mousePos.current.x;
    const dy = e.clientY - mousePos.current.y;
    offset.current = {
      x: offset.current.x + dx,
      y: offset.current.y + dy,
    };
    mousePos.current = { x: e.clientX, y: e.clientY };
    drawSpiral();
  };

  const handleMouseUp = () => {
    isDragging.current = false;
  };

  const handleWheel = (e) => {
    e.preventDefault();
    const newZoom = zoom * (e.deltaY < 0 ? 1.1 : 0.9);
    setZoom(Math.max(0.1, Math.min(10, newZoom)));
  };
    
  const resetView = () => {
    setZoom(1);
    offset.current = { x: 0, y: 0 };
    setStart(1);
    setSelectedNumber(null);
    drawSpiral();
  };

  const handleCanvasClick = (e) => {
    const canvas = canvasRef.current;
    if (!canvas || isDragging.current) return;

    const rect = canvas.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;
    const width = canvas.width;
    const height = canvas.height;
    const halfWidth = width / 2;
    const halfHeight = height / 2;

    let closestNumber = null;
    let minDistanceSq = Infinity;
    const maxClickDistance = 15;

    for (let n = start; n <= end; n++) {
      if (primesSet.has(n) || n === start) {
        const { x: coordsX, y: coordsY, isValid } = getCoords(n, start);
        if (!isValid) continue;
        
        const drawX = coordsX * SPACING_FACTOR;
        const drawY = coordsY * SPACING_FACTOR;
        const transformedX = halfWidth + offset.current.x + drawX * zoom;
        const transformedY = halfHeight + offset.current.y + drawY * zoom;

        const dx = transformedX - clickX;
        const dy = transformedY - clickY;
        const distSq = dx * dx + dy * dy;

        if (distSq < minDistanceSq && distSq < maxClickDistance * maxClickDistance) {
          minDistanceSq = distSq;
          closestNumber = n;
        }
      }
    }

    if (closestNumber === selectedNumber) {
      setSelectedNumber(null);
    } else if (closestNumber !== null) {
      setSelectedNumber(closestNumber);
    }
  };

  const getSelectedInfo = () => {
    if (!selectedNumber) return null;

    const n = selectedNumber;
    const classification = classifyPrime(n);

    let typeText = 'Composite';
    if (classification.type === 'ramified') {
      typeText = `Ramified (p=${config.ramified})`;
    } else if (classification.type === 'inert') {
      typeText = `Inert Prime (p ≡ ${classification.residue} mod ${fieldOrder})`;
    } else if (classification.type === 'split') {
      typeText = `Split Prime (p ≡ ${classification.residue} mod ${fieldOrder})`;
    }
    
    if (n === start) {
      typeText = 'ORIGIN';
    }

    return (
      <div style={{ padding: '12px', backgroundColor: 'rgba(255,255,255,0.95)', backdropFilter: 'blur(4px)', border: '1px solid #ccc', borderRadius: '8px', boxShadow: '0 4px 12px rgba(0,0,0,0.3)', fontSize: '11px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
          <h3 style={{ fontSize: '16px', fontWeight: 'bold', color: classification.color, margin: 0 }}>N = {n}</h3>
          <button onClick={() => setSelectedNumber(null)} style={{ background: 'none', border: 'none', color: '#999', cursor: 'pointer', fontSize: '16px' }}>✕</button>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
          <p style={{ margin: 0 }}><span style={{ fontWeight: 600 }}>Type:</span> {typeText}</p>
          <p style={{ margin: 0 }}><span style={{ fontWeight: 600 }}>Field:</span> {config.name}</p>
          <p style={{ margin: 0 }}><span style={{ fontWeight: 600 }}>mod {fieldOrder}:</span> {n % fieldOrder}</p>
        </div>
      </div>
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100vh', width: '100vw', overflow: 'hidden', backgroundColor: '#1a1a1a', color: 'white', fontFamily: 'system-ui, -apple-system, sans-serif' }}>
      <div style={{ backgroundColor: '#2d2d2d', borderBottom: '1px solid #444', padding: '8px 16px', flexShrink: 0 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
          <h1 style={{ fontSize: '18px', fontWeight: 'bold', color: '#60a5fa', margin: 0 }}>Cyclotomic Prime Spiral</h1>
          
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <label style={{ fontSize: '11px', color: '#999' }}>Field:</label>
              <select
                value={fieldOrder}
                onChange={(e) => {
                  setFieldOrder(Number(e.target.value));
                  resetView();
                }}
                style={{ padding: '4px 6px', backgroundColor: '#3d3d3d', border: '1px solid #555', borderRadius: '4px', color: 'white', fontSize: '12px' }}
              >
                <option value={3}>ℤ[ω] (n=3, Hexagonal)</option>
                <option value={4}>ℤ[i] (n=4, Square)</option>
                <option value={5}>ℤ[ζ₅] (n=5, Pentagonal)</option>
                <option value={7}>ℤ[ζ₇] (n=7, Heptagonal)</option>
                <option value={11}>ℤ[ζ₁₁] (n=11, Hendecagonal)</option>
              </select>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <label style={{ fontSize: '11px', color: '#999' }}>Origin:</label>
              <input
                type="number"
                value={start}
                onChange={(e) => setStart(Math.max(1, Math.min(end, Number(e.target.value))))}
                style={{ width: '70px', padding: '4px 6px', backgroundColor: '#3d3d3d', border: '1px solid #555', borderRadius: '4px', color: 'white', fontSize: '12px' }}
              />
            </div>
            
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <label style={{ fontSize: '11px', color: '#999' }}>Max:</label>
              <input
                type="number"
                value={end}
                onChange={(e) => setEnd(Math.max(start, Math.min(100000, Number(e.target.value))))}
                style={{ width: '80px', padding: '4px 6px', backgroundColor: '#3d3d3d', border: '1px solid #555', borderRadius: '4px', color: 'white', fontSize: '12px' }}
              />
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <label style={{ fontSize: '11px', color: '#999' }}>Size:</label>
              <input
                type="range"
                value={dotSize}
                onChange={(e) => setDotSize(Number(e.target.value))}
                min="1"
                max="5"
                step="0.1"
                style={{ width: '70px' }}
              />
              <span style={{ fontSize: '11px', color: '#999', width: '30px' }}>{dotSize.toFixed(1)}</span>
            </div>

            <div style={{ display: 'flex', gap: '4px' }}>
              <button
                onClick={() => setShowNumbers(!showNumbers)}
                style={{ padding: '4px 8px', fontSize: '11px', borderRadius: '4px', border: 'none', backgroundColor: showNumbers ? '#2563eb' : '#3d3d3d', color: 'white', cursor: 'pointer' }}
                title="Show numbers (zoom > 2)"
              >
                #
              </button>
              <button
                onClick={() => {
                  setOnlyInert(!onlyInert);
                  if (!onlyInert) setOnlySplit(false);
                }}
                style={{ padding: '4px 8px', fontSize: '11px', borderRadius: '4px', border: 'none', backgroundColor: onlyInert ? '#2563eb' : '#3d3d3d', color: 'white', cursor: 'pointer' }}
                title="Only Inert Primes"
              >
                I
              </button>
              <button
                onClick={() => {
                  setOnlySplit(!onlySplit);
                  if (!onlySplit) setOnlyInert(false);
                }}
                style={{ padding: '4px 8px', fontSize: '11px', borderRadius: '4px', border: '4px', border: 'none', backgroundColor: onlySplit ? '#dc2626' : '#3d3d3d', color: 'white', cursor: 'pointer' }}
                title="Only Split Primes"
              >
                S
              </button>
            </div>

            <div style={{ display: 'flex', gap: '4px' }}>
              <button
                onClick={() => setZoom(Math.min(10, zoom * 1.2))}
                style={{ padding: '4px 10px', fontSize: '12px', borderRadius: '4px', border: 'none', backgroundColor: '#16a34a', color: 'white', cursor: 'pointer' }}
              >
                +
              </button>
              <button
                onClick={() => setZoom(Math.max(0.1, zoom * 0.8))}
                style={{ padding: '4px 12px', fontSize: '12px', borderRadius: '4px', border: 'none', backgroundColor: '#dc2626', color: 'white', cursor: 'pointer' }}
              >
                −
              </button>
              <button
                onClick={resetView}
                style={{ padding: '4px 8px', fontSize: '11px', borderRadius: '4px', border: 'none', backgroundColor: '#ca8a04', color: 'white', cursor: 'pointer' }}
              >
                Reset
              </button>
            </div>
          </div>

          <div style={{ fontSize: '11px', color: '#999' }}>
            {isLoading ? 'Computing...' : `${primesSet.size} primes`}
          </div>
        </div>
      </div>

      <div ref={containerRef} style={{ flex: 1, position: 'relative', overflow: 'hidden' }}>
        <canvas
          ref={canvasRef}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          onWheel={handleWheel}
          onClick={handleCanvasClick}
          style={{ width: '100%', height: '100%', cursor: isDragging.current ? 'grabbing' : 'grab', display: 'block' }}
        />

        {selectedNumber && (
          <div style={{ position: 'absolute', top: '16px', left: '16px', width: '240px' }}>
            {getSelectedInfo()}
          </div>
        )}

        <div style={{ position: 'absolute', bottom: '16px', right: '16px', padding: '10px', backgroundColor: 'rgba(45, 45, 45, 0.9)', backdropFilter: 'blur(4px)', borderRadius: '8px', fontSize: '11px', maxWidth: '200px' }}>
          <div style={{ fontWeight: 'bold', marginBottom: '6px', color: '#60a5fa' }}>{config.name}</div>
          <div style={{ fontSize: '10px', color: '#ccc', marginBottom: '8px' }}>
            {config.directions}-fold symmetry • p={config.ramified} ramifies
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: config.colors.inert[0] }}></div>
              <span>Inert (p ≡ {config.inertClasses.join(', ')} mod {fieldOrder})</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: config.colors.split[0] }}></div>
              <span>Split (p ≡ {config.splitClasses.join(', ')} mod {fieldOrder})</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <div style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: config.colors.ramified }}></div>
              <span>Ramified (p = {config.ramified})</span>
            </div>
          </div>
        </div>

        {isLoading && (
          <div style={{ position: 'absolute', inset: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <div style={{ backgroundColor: '#2d2d2d', padding: '24px', borderRadius: '8px', boxShadow: '0 10px 25px rgba(0,0,0,0.3)' }}>
              <div style={{ width: '48px', height: '48px', border: '4px solid transparent', borderTopColor: '#3b82f6', borderBottomColor: '#3b82f6', borderRadius: '50%', animation: 'spin 1s linear infinite', margin: '0 auto' }}></div>
              <p style={{ marginTop: '16px', fontSize: '14px' }}>Calculating primes...</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default CyclotomicSpiral;
